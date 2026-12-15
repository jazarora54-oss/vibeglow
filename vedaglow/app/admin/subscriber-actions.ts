"use server";
import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { serverClient } from "@/lib/supabase/server";
import { audit } from "@/lib/audit";
import { emailConfigured, marketingEnabled, sendEmail } from "@/lib/email";
import { brandOf, campaignEmail, subscriberAlertEmail } from "@/lib/emailTemplates";
import { buildDrafts } from "@/lib/campaigns";
import { getSiteSettings } from "@/lib/data/site";
import { siteUrl } from "@/lib/site";
type Res = { ok: boolean; message?: string; sent?: number; remaining?: number };
const PER_CLICK = 40; // keeps one click inside the server time limit; click again to continue
/** Same rule as every admin action: signed in AND listed in `admins`. */
async function admin() {
  const sb = serverClient(); const { data: { user } } = await sb.auth.getUser(); if (!user) throw new Error("Not signed in.");
  const { data } = await sb.from("admins").select("user_id").eq("user_id", user.id).maybeSingle(); if (!data) throw new Error("Not an admin.");
  return { sb, email: user.email ?? "" };
}
const fail = (e: unknown): Res => ({ ok: false, message: e instanceof Error ? e.message : "Something went wrong." });
export interface AlertInput { product_id?: string; subject: string; headline: string; message: string; test: boolean }
/**
 * Emails confirmed, not-unsubscribed newsletter subscribers. Test mode sends one copy to the signed-in admin only.
 * Real send is blocked unless MARKETING_EMAILS_ENABLED=true. Nobody receives the same alert twice (dedupe key per alert + address).
 */
export async function sendSubscriberAlert(i: AlertInput): Promise<Res> {
  try {
    const { sb, email: me } = await admin();
    const subject = String(i.subject ?? "").replace(/[\r\n]/g, " ").trim().slice(0, 120), headline = String(i.headline ?? "").replace(/[\r\n]/g, " ").trim().slice(0, 120), message = String(i.message ?? "").trim().slice(0, 600);
    if (!subject || !headline) return { ok: false, message: "Enter an email subject and a headline." };
    if (!emailConfigured()) return { ok: false, message: "Email is not set up yet (Admin → Business Email)." };
    let product: { name: string; slug: string; image?: string; price: number; compareAt?: number } | undefined;
    if (i.product_id) {
      const { data: p } = await sb.from("products").select("name,slug,price,compare_at_price,images,is_active").eq("id", i.product_id).maybeSingle();
      if (!p) return { ok: false, message: "Product not found." }; if (!p.is_active) return { ok: false, message: "That product is not active, so it is not shown on the shop." };
      const im = (p.images as unknown[] | null)?.[0]; const image = typeof im === "string" ? im : (im as { url?: string } | undefined)?.url;
      product = { name: p.name, slug: p.slug, image, price: Number(p.price), compareAt: p.compare_at_price != null ? Number(p.compare_at_price) : undefined };
    }
    const brand = brandOf(await getSiteSettings());
    if (i.test) {
      if (!me) return { ok: false, message: "Your admin email could not be read." };
      const m = subscriberAlertEmail(brand, { subject: `[TEST] ${subject}`, headline, message, product, unsubscribeUrl: `${siteUrl()}/unsubscribe` });
      const r = await sendEmail({ to: me, kind: "alert_test", ...m }); return r.ok ? { ok: true, message: `Test sent to ${me}. Check inbox and spam. Nothing went to subscribers.` } : { ok: false, message: r.error ?? "Test could not be sent." };
    }
    if (!marketingEnabled()) return { ok: false, message: "Promotional emails are switched OFF (safety setting MARKETING_EMAILS_ENABLED). Nothing was sent. Use “Send test to me” meanwhile." };
    const { data: subs, error } = await sb.from("newsletter_subscribers").select("email,token").eq("unsubscribed", false).not("confirmed_at", "is", null).limit(5000);
    if (error) return { ok: false, message: error.message };
    const key = createHash("sha1").update(`${i.product_id ?? ""}|${subject}|${headline}|${message}`).digest("hex").slice(0, 16);
    const { data: done } = await sb.from("email_log").select("to_email").like("dedupe_key", `alert:${key}:%`).eq("ok", true).limit(5000);
    const already = new Set((done ?? []).map(r => String(r.to_email).toLowerCase()));
    const todo = (subs ?? []).filter(s => !already.has(String(s.email).toLowerCase()));
    if (!todo.length) return { ok: false, message: (subs ?? []).length ? "Everyone confirmed has already received this exact alert." : "There are no confirmed subscribers yet." };
    let sent = 0, last = "";
    for (const s of todo.slice(0, PER_CLICK)) {
      const m = subscriberAlertEmail(brand, { subject, headline, message, product, unsubscribeUrl: `${siteUrl()}/unsubscribe?t=${s.token}` });
      const r = await sendEmail({ to: s.email, kind: "alert", dedupeKey: `alert:${key}:${String(s.email).toLowerCase()}`, ...m });
      if (r.ok) sent++; else { last = r.error ?? ""; if (/limit/i.test(last)) break; }
    }
    const remaining = Math.max(0, todo.length - sent);
    await audit(sb, "alert.sent", `${subject}: ${sent} sent, ${remaining} left`); revalidatePath("/admin/subscribers"); revalidatePath("/admin/emails");
    return { ok: sent > 0, sent, remaining, message: `Sent to ${sent} subscriber${sent === 1 ? "" : "s"}.${remaining ? ` ${remaining} still waiting: press the button again to continue.` : " Done."}${last ? ` Last error: ${last}` : ""}` };
  } catch (e) { return fail(e); }
}
const REST_HOURS = 72; // nobody gets more than one of these campaign mails every 3 days
/**
 * Sends one "ready to send" draft (new arrivals, back in stock, coupon, sale). The draft is rebuilt here from the database,
 * so nothing typed into the browser can change what goes out. Same safety rules as above: confirmed + not unsubscribed only,
 * switched off unless MARKETING_EMAILS_ENABLED=true, test copy goes to the admin only, never twice to the same person.
 */
export async function sendCampaign(key: string, test: boolean): Promise<Res & { rested?: number }> {
  try {
    const { sb, email: me } = await admin();
    if (!emailConfigured()) return { ok: false, message: "Email is not set up yet (Admin → Business Email)." };
    const d = (await buildDrafts(sb)).find(x => x.key === String(key));
    if (!d) return { ok: false, message: "This draft is out of date (the products, coupon or sale changed). Refresh the page." };
    const brand = brandOf(await getSiteSettings());
    const mail = (unsubscribeUrl: string, subject = d.subject) => campaignEmail(brand, { subject, headline: d.headline, message: d.message, items: d.items, coupon: d.coupon, cta: d.cta, unsubscribeUrl });
    if (test) {
      if (!me) return { ok: false, message: "Your admin email could not be read." };
      const r = await sendEmail({ to: me, kind: "campaign_test", ...mail(`${siteUrl()}/unsubscribe`, `[TEST] ${d.subject}`) });
      return r.ok ? { ok: true, message: `Test sent to ${me}. Check inbox and spam. Nothing went to subscribers.` } : { ok: false, message: r.error ?? "Test could not be sent." };
    }
    if (!marketingEnabled()) return { ok: false, message: "Promotional emails are switched OFF (safety setting MARKETING_EMAILS_ENABLED). Nothing was sent. Use “Send test to me” meanwhile." };
    const { data: subs, error } = await sb.from("newsletter_subscribers").select("email,token").eq("unsubscribed", false).not("confirmed_at", "is", null).limit(5000);
    if (error) return { ok: false, message: error.message };
    const { data: got } = await sb.from("email_log").select("to_email").like("dedupe_key", `camp:${d.key}:%`).eq("ok", true).limit(5000);
    const { data: rest } = await sb.from("email_log").select("to_email").eq("kind", "campaign").eq("ok", true).gte("created_at", new Date(Date.now() - REST_HOURS * 36e5).toISOString()).limit(5000);
    const had = new Set((got ?? []).map(r => String(r.to_email).toLowerCase())), resting = new Set((rest ?? []).map(r => String(r.to_email).toLowerCase()));
    const eligible = (subs ?? []).filter(s => !had.has(String(s.email).toLowerCase()));
    const todo = eligible.filter(s => !resting.has(String(s.email).toLowerCase())), rested = eligible.length - todo.length;
    if (!todo.length) return { ok: false, rested, message: !(subs ?? []).length ? "There are no confirmed subscribers yet." : rested ? `Nobody to send to right now: ${rested} subscriber(s) already got a campaign mail in the last ${REST_HOURS} hours. Try again later.` : "Everyone confirmed has already received this mail." };
    let sent = 0, last = "";
    for (const s of todo.slice(0, PER_CLICK)) {
      const r = await sendEmail({ to: s.email, kind: "campaign", dedupeKey: `camp:${d.key}:${String(s.email).toLowerCase()}`, ...mail(`${siteUrl()}/unsubscribe?t=${s.token}`) });
      if (r.ok) sent++; else { last = r.error ?? ""; if (/limit/i.test(last)) break; }
    }
    const remaining = Math.max(0, todo.length - sent);
    await audit(sb, "campaign.sent", `${d.title}: ${sent} sent, ${remaining} left`); revalidatePath("/admin/subscribers"); revalidatePath("/admin/emails");
    return { ok: sent > 0, sent, remaining, rested, message: `Sent to ${sent} subscriber${sent === 1 ? "" : "s"}.${remaining ? ` ${remaining} still waiting: press the button again to continue.` : " Done."}${rested ? ` ${rested} skipped: they got a campaign mail in the last ${REST_HOURS} hours.` : ""}${last ? ` Last error: ${last}` : ""}` };
  } catch (e) { return fail(e); }
}
