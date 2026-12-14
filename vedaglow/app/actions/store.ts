"use server";
import type { CartItem, CheckoutData, Coupon, OrderItem, TemporaryOrder } from "@/types";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { publicClient } from "@/lib/supabase/public";
import { serviceClient } from "@/lib/supabase/server";
import { cleanTiers } from "@/lib/cart/bulk";
import { findCoupon, calculateSummary, calculateSubtotal } from "@/lib/cart/cartCalculations";
import { deliveryRange, lineFromProduct, toShippingMethod, type ShipLine } from "@/lib/shipping/rules";
import { shipConfigOf, shipFromOf } from "@/lib/shipping/settings";
import { detailFor, quoteShipping } from "@/lib/shipping/quote";
import { adjustStock } from "@/lib/orderStock";
import { getSiteSettings, getSettingsWithPrivate } from "@/lib/data/site";
import { getActiveDeals } from "@/lib/data/deals";
import { rowToProduct } from "@/lib/data/mappers";
import { getProductBySlug } from "@/lib/data/products";
import { answerQuestion } from "@/lib/chatbot";
import { validateAddress, validateContact } from "@/lib/checkout/validation";
import { adminNewOrder, confirmSubscriptionEmail, orderConfirmation, welcomeEmail, brandOf, notifyEmail, contactNotify, contactAck } from "@/lib/emailTemplates";
import { siteUrl } from "@/lib/site";
import { emailConfigured, sendEmail } from "@/lib/email";
import { stripeConfigured } from "@/lib/payments/stripe";
import { rateLimitOk } from "@/lib/rateLimit";
import { ymdStore } from "@/lib/format";

/** Coupon check. Database coupons when Supabase is configured, otherwise the demo coupons. */
export async function lookupCoupon(code: string): Promise<Coupon | null> {
  const c = String(code ?? "").trim();
  if (!c || c.length > 40) return null;
  if (!(await rateLimitOk("coupon", 30, 60))) return null; // stops people guessing coupon codes
  if (!isSupabaseConfigured) return findCoupon(c) ?? null;
  const { data } = await (serviceClient() ?? publicClient()).rpc("get_coupon", { p_code: c });
  const r = Array.isArray(data) ? data[0] : null;
  return r ? { code: r.code, percent_off: r.percent_off ? Number(r.percent_off) : undefined, amount_off: r.amount_off ? Number(r.amount_off) : undefined, min_subtotal: r.min_subtotal ? Number(r.min_subtotal) : undefined, product_id: r.product_id ?? undefined } : null;
}

export type SubmitResult = { status: "ok"; order: TemporaryOrder } | { status: "error"; message: string } | { status: "local" };
type Line = { product_id: string; variant_id?: string; quantity: number };
const newId = () => {
  const ymd = ymdStore();
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let s = ""; for (let i = 0; i < 5; i++) s += abc[Math.floor(Math.random() * abc.length)];
  return `VDG-${ymd}-${s}`;
};

/**
 * Creates the order in the database. Prices, stock and coupon are ALL re-checked here from the database;
 * whatever the browser sent for prices is ignored. Returns {status:"local"} when Supabase / the service key is not set up.
 */
export async function submitOrder(input: { items: Line[]; checkout: CheckoutData; coupon_code?: string; expected_shipping?: number; expected_deal_discount?: number; idem?: string }): Promise<SubmitResult> {
  const db = serviceClient();
  if (!isSupabaseConfigured || !db) return { status: "local" };
  if (!(await rateLimitOk("order", 10, 3600))) return { status: "error", message: "Too many orders from this connection. Please try again in a little while, or contact us." };
  // Same checkout attempt sent twice (double click, bad connection, back button) -> give back the first order instead of making a second one.
  const idem = typeof input?.idem === "string" && /^[A-Za-z0-9_-]{16,64}$/.test(input.idem) ? input.idem : undefined;
  if (idem) { const { data: prev } = await db.from("orders").select("data").eq("data->>idem", idem).maybeSingle(); if (prev?.data) return { status: "ok", order: prev.data as TemporaryOrder }; }
  const lines = (input?.items ?? []).filter(l => l && typeof l.product_id === "string" && Number.isInteger(l.quantity) && l.quantity >= 1 && l.quantity <= 99).slice(0, 50);
  if (!lines.length) return { status: "error", message: "Your cart is empty." };
  const co = input.checkout;
  if (!co?.contact || !co?.shipping_address || !co?.billing_address) return { status: "error", message: "Missing checkout details." };
  if (Object.keys(validateContact(co.contact)).length || Object.keys(validateAddress(co.shipping_address)).length || Object.keys(validateAddress(co.billing_address)).length) return { status: "error", message: "Please check your contact and address details." };

  const { data: rows, error } = await db.from("products").select("*").in("id", [...new Set(lines.map(l => l.product_id))]).eq("is_active", true);
  if (error || !rows) return { status: "error", message: "Could not verify your items. Please try again." };
  const byId = new Map(rows.map((r: any) => [r.id as string, r]));
  const items: OrderItem[] = []; const cart: CartItem[] = []; const shipLines: ShipLine[] = []; const stockUpdates = new Map<string, any>();
  for (const l of lines) {
    const p: any = byId.get(l.product_id);
    if (!p) return { status: "error", message: "An item in your cart is no longer available. Please remove it and try again." };
    const variants: any[] = Array.isArray(p.variants) ? p.variants : [];
    const v = l.variant_id ? variants.find(x => x.id === l.variant_id) : undefined;
    if (l.variant_id && !v) return { status: "error", message: `${p.name} option is no longer available.` };
    if (!l.variant_id && variants.length) return { status: "error", message: `Please choose an option for ${p.name}.` };
    const stock = v ? v.stock : p.stock;
    const already = (stockUpdates.get(p.id)?.used?.[l.variant_id ?? "-"] ?? 0) as number;
    if (l.quantity + already > stock) return { status: "error", message: stock <= 0 ? `${p.name} is out of stock.` : `Only ${stock} of ${p.name} available.` };
    const u = stockUpdates.get(p.id) ?? { row: p, used: {} as Record<string, number> }; u.used[l.variant_id ?? "-"] = already + l.quantity; stockUpdates.set(p.id, u);
    const unit = Math.round(Number(v ? v.price : p.price) * 100) / 100;
    const base = { product_id: p.id, variant_id: v?.id, name: p.name, slug: p.slug, variant_label: v?.label, sku: v?.sku ?? p.sku ?? undefined, image: p.images?.[0], visual: p.visual, quantity: l.quantity, unit_price: unit, ...(cleanTiers(p.bulk_tiers, Number(p.price)).length ? { bulk: cleanTiers(p.bulk_tiers, Number(p.price)) } : {}) };
    const sl = lineFromProduct(rowToProduct(p), l.quantity); shipLines.push(sl);
    items.push({ ...base, line_total: Math.round(unit * l.quantity * 100) / 100, weight_g: sl.weight_g ?? undefined, pkg: sl.pkg ?? undefined, ship_mode: sl.mode }); cart.push(base);
  }
  const coupon = input.coupon_code ? await lookupCoupon(input.coupon_code) : null;
  if (coupon) { // "first order only" coupons: checked here (the email is known now). If migration-12 is not run yet the column is simply absent and nothing is enforced.
    const { data: fo } = await db.from("coupons").select("first_order_only").eq("code", coupon.code).maybeSingle();
    if (fo?.first_order_only) { const em = co.contact.email.trim().toLowerCase().replace(/[%_\\]/g, "\\$&"); const { data: prev } = await db.from("orders").select("id").ilike("email", em).neq("status", "cancelled").limit(1);
      if (prev && prev.length) return { status: "error", message: "This coupon is for a customer's first order only. Please remove it to continue." }; }
  }
  // Shipping is worked out again here, on the server, from the database. The browser only says which option the customer picked.
  const settings = await getSettingsWithPrivate();
  const q = await quoteShipping({ lines: shipLines, subtotal: calculateSubtotal(cart), to: co.shipping_address, contact: co.contact, cfg: shipConfigOf(settings), from: shipFromOf(settings) });
  if (!q.ok || !q.options.length) return { status: "error", message: q.message ?? "Please choose a shipping option." };
  const opt = q.options.find(o => o.id === co.shipping_method_id);
  if (!opt) return { status: "error", message: "The shipping options changed. Please choose your shipping again." };
  if (typeof input.expected_shipping === "number" && Math.abs(input.expected_shipping - opt.price) > 0.009) return { status: "error", message: `The shipping price is now $${opt.price.toFixed(2)}. Please review your total and place the order again.` };
  // Sales (admin -> Deals) are worked out again here from the database; the browser only says what it showed the customer.
  const deals = await getActiveDeals();
  const summary = calculateSummary(cart, coupon, { amount: opt.price }, deals);
  if (typeof input.expected_deal_discount === "number" && Math.abs(input.expected_deal_discount - (summary.deal_discount ?? 0)) > 0.009) return { status: "error", message: `A sale has changed, so your discount is now $${(summary.deal_discount ?? 0).toFixed(2)}. Please review your total and place the order again.` };
  const method = toShippingMethod(opt);
  const detail = detailFor(q, opt); const eta = deliveryRange(detail.handling_days, opt.days_min, opt.days_max);

  for (let attempt = 0; attempt < 4; attempt++) {
    const order: TemporaryOrder = { id: newId(), created_at: new Date().toISOString(), status: "pending-payment", items, summary, checkout: { ...co, payment_method: stripeConfigured() ? "Card (Stripe)" : String(co.payment_method ?? "").slice(0, 60) }, shipping_method: method, estimated_delivery: eta, shipping_detail: detail, ...(idem ? { idem } : {}) };
    const { error: e } = await db.from("orders").insert({ id: order.id, status: "pending", payment_status: "unpaid", email: co.contact.email.trim(), phone: co.contact.phone.trim(), customer_name: `${co.shipping_address.first_name} ${co.shipping_address.last_name}`.trim(), total: summary.total, data: order });
    if (e?.code === "23505") {
      if (idem) { const { data: prev } = await db.from("orders").select("data").eq("data->>idem", idem).maybeSingle(); if (prev?.data) return { status: "ok", order: prev.data as TemporaryOrder }; } // two clicks at once: the other one won
      continue; // id collision, try a new one
    }
    if (e) { console.error("order insert failed:", e.message); return { status: "error", message: "Could not save your order. Please try again." }; }
    // Reduce stock and count the coupon use ATOMICALLY in the database (migration 9). If either fails the order is cancelled, never left half-done.
    const reserved = await adjustStock(db, items, -1, true);
    if (!reserved) { await db.from("orders").update({ status: "cancelled" }).eq("id", order.id); return { status: "error", message: "Sorry, one of your items just sold out. Please review your cart." }; }
    if (summary.coupon_code) {
      const { data: ok, error: ce } = await db.rpc("redeem_coupon", { p_code: summary.coupon_code });
      const missing = ce && (ce.code === "PGRST202" || ce.code === "42883" || /could not find the function/i.test(ce.message ?? ""));
      if (missing) { const { data: c } = await db.from("coupons").select("used_count").eq("code", summary.coupon_code).maybeSingle(); if (c) await db.from("coupons").update({ used_count: (c.used_count ?? 0) + 1 }).eq("code", summary.coupon_code); }
      else if (ce || ok !== true) { await adjustStock(db, items, 1); await db.from("orders").update({ status: "cancelled" }).eq("id", order.id); return { status: "error", message: "Sorry, that coupon has just reached its usage limit. Please remove it and try again." }; }
    }
    // Emails never block or break an order: failures are only logged.
    if (emailConfigured() && !stripeConfigured()) { // with card payment the emails go out when Stripe confirms the payment
      try {
        const st = await getSiteSettings(); const brand = brandOf(st);
        const mc = orderConfirmation(brand, order); const notify = notifyEmail(st); const ma = adminNewOrder(brand, order);
        await Promise.allSettled([sendEmail({ to: co.contact.email.trim(), kind: "order_confirmation", dedupeKey: `order_confirmation:${order.id}`, orderId: order.id, ...mc }), notify ? sendEmail({ to: notify, kind: "admin_new_order", dedupeKey: `admin_new_order:${order.id}`, orderId: order.id, ...ma }) : Promise.resolve()]);
      } catch (err) { console.error("order email error:", err); }
    }
    return { status: "ok", order };
  }
  return { status: "error", message: "Could not create an order number. Please try again." };
}

/** Current stock for cart lines (key -> stock). Runs on the server so stock comes straight from the database. */
export async function getStockForLines(lines: { key: string; slug?: string; variant_id?: string }[]): Promise<Record<string, number>> {
  const out: Record<string, number> = {};
  await Promise.all((lines ?? []).slice(0, 50).map(async l => {
    const p = l.slug ? await getProductBySlug(String(l.slug)) : null;
    const v = p?.variants?.find(x => x.id === l.variant_id);
    out[String(l.key)] = !p ? 0 : v ? v.stock : l.variant_id ? 0 : p.stock;
  }));
  return out;
}

/** Chat assistant (free, rule-based; answers from admin -> FAQs and the product list). */
export async function askAssistant(message: string): Promise<string> { if (!(await rateLimitOk("chat", 40, 600))) return "You are sending messages very quickly. Please wait a moment and try again."; return answerQuestion(String(message ?? "").slice(0, 500)); }

/** Contact form -> saved in the database; you read it in admin -> Messages. */
export async function submitContact(input: { name: string; email: string; subject?: string; message: string; website?: string }): Promise<{ ok: boolean; message: string }> {
  if (input?.website) return { ok: true, message: "Thank you! We will get back to you soon." }; // hidden field filled = bot
  if (!(await rateLimitOk("contact", 5, 3600))) return { ok: false, message: "You have sent several messages already. Please try again later." };
  const name = String(input?.name ?? "").trim().slice(0, 100), email = String(input?.email ?? "").trim().slice(0, 160);
  const subject = String(input?.subject ?? "").trim().slice(0, 150), message = String(input?.message ?? "").trim().slice(0, 4000);
  if (name.length < 2) return { ok: false, message: "Please enter your name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "Please enter a valid email address." };
  if (message.length < 10) return { ok: false, message: "Please write a little more in your message." };
  const db = serviceClient();
  if (!isSupabaseConfigured || !db) return { ok: false, message: "Messaging is not available right now. Please try again later." };
  const { error } = await db.from("messages").insert({ name, email, subject: subject || null, message });
  if (error) { console.error("contact insert failed:", error.message); return { ok: false, message: "Could not send your message. Please try again." }; }
  // Email notifications are best effort: the inquiry is already saved, so a mail problem never loses it.
  if (emailConfigured()) { try {
    const st = await getSiteSettings(); const b = brandOf(st); const to = (st.support_email || st.email || notifyEmail(st)).trim();
    const note = contactNotify(b, { name, email, subject, message }), ack = contactAck(b, { name, message });
    await Promise.allSettled([to ? sendEmail({ to, kind: "inquiry", replyTo: email, ...note }) : Promise.resolve(), sendEmail({ to: email, kind: "inquiry_ack", ...ack })]);
  } catch (e) { console.error("contact email error:", e); } }
  return { ok: true, message: "Thank you! Your message has been sent. We will get back to you soon." };
}

export type TrackResult =
  | { ok: true; order: { id: string; status: string; payment_status: string; tracking_info?: string; tracking_url?: string; carrier?: string; estimated_delivery?: string; total: number; items: { name: string; variant_label?: string; quantity: number }[] } }
  | { ok: false; message: string };
/** Customer order tracking. Needs BOTH the order number and the matching email, so strangers cannot browse orders. */
export async function trackOrder(orderId: string, email: string): Promise<TrackResult> {
  const nope: TrackResult = { ok: false, message: "We could not find an order with those details. Please check the order number and email." };
  if (!(await rateLimitOk("track", 10, 600))) return { ok: false, message: "Too many attempts. Please wait a few minutes and try again." };
  const id = String(orderId ?? "").trim().toUpperCase().slice(0, 40), em = String(email ?? "").trim().toLowerCase().slice(0, 160);
  if (!id || !em) return nope;
  const db = serviceClient();
  if (!isSupabaseConfigured || !db) return { ok: false, message: "Order tracking is not available yet." };
  const { data } = await db.from("orders").select("*").eq("id", id).maybeSingle();
  if (!data || String(data.email).trim().toLowerCase() !== em) return nope;
  const o = data.data as TemporaryOrder;
  return { ok: true, order: { id: data.id, status: data.status, payment_status: data.payment_status, tracking_info: data.tracking_info ?? undefined, tracking_url: data.tracking_url ?? undefined, carrier: data.carrier ?? undefined, estimated_delivery: o.estimated_delivery, total: Number(data.total), items: (o.items ?? []).map(i => ({ name: i.name, variant_label: i.variant_label, quantity: i.quantity })) } };
}

// ---------- Product views, watchers, offers ----------
/** Counts one product page view (no personal data stored). */
export async function trackView(productId: string): Promise<void> {
  if (!isSupabaseConfigured || typeof productId !== "string" || productId.length > 80) return;
  try { await (serviceClient() ?? publicClient()).rpc("track_view", { p_product_id: productId }); } catch { /* analytics must never break the page */ }
}
/** +1 when a visitor hearts a product, -1 when they remove it. Anonymous count. */
export async function trackWatch(productId: string, delta: number): Promise<void> {
  if (!isSupabaseConfigured || typeof productId !== "string" || productId.length > 80) return;
  try { await (serviceClient() ?? publicClient()).rpc("adjust_watchers", { p_product_id: productId, p_delta: delta > 0 ? 1 : -1 }); } catch { /* ignore */ }
}
/** "Get offers on this product" sign-up (email only, with consent; every offer email has an unsubscribe link). */
export async function subscribeOffers(productId: string, email: string): Promise<{ ok: boolean; message: string }> {
  const em = String(email ?? "").trim().toLowerCase().slice(0, 160);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return { ok: false, message: "Please enter a valid email address." };
  if (!(await rateLimitOk("subscribe", 10, 3600))) return { ok: false, message: "Too many sign-ups from this connection. Please try again later." };
  const db = serviceClient(); if (!isSupabaseConfigured || !db || typeof productId !== "string") return { ok: false, message: "Sign-up is not available right now." };
  const { data: p } = await db.from("products").select("id").eq("id", productId).eq("is_active", true).maybeSingle(); if (!p) return { ok: false, message: "Product not found." };
  const { error } = await db.from("offer_subscribers").upsert({ product_id: productId, email: em, unsubscribed: false }, { onConflict: "product_id,email" });
  if (error) { console.error("subscribe failed:", error.message); return { ok: false, message: "Could not sign you up. Please try again." }; }
  return { ok: true, message: "Done! We will email you if there is an offer on this product." };
}
export async function unsubscribeOffers(token: string): Promise<{ ok: boolean; message: string }> {
  const db = serviceClient(); const t = String(token ?? "").slice(0, 80); if (!db || !t) return { ok: false, message: "This link is not valid." };
  const { data } = await db.from("offer_subscribers").select("email").eq("token", t).maybeSingle();
  if (!data) { const { data: n } = await db.from("newsletter_subscribers").select("email").eq("token", t).maybeSingle(); if (!n) return { ok: false, message: "This link is not valid or already used." }; await db.from("newsletter_subscribers").update({ unsubscribed: true }).eq("email", n.email); return { ok: true, message: "You have been unsubscribed. You will not receive any more emails from our list." }; }
  await db.from("offer_subscribers").update({ unsubscribed: true }).eq("email", data.email);
  return { ok: true, message: "You have been unsubscribed. You will not receive any more offers." };
}

/** A customer writes a review. It is saved as "pending" and only shown after you approve it in admin -> Reviews. */
export async function submitReview(input: { product_id: string; rating: number; name: string; email: string; body: string; website?: string }): Promise<{ ok: boolean; message: string }> {
  if (input?.website) return { ok: true, message: "Thank you! Your review will appear once it has been checked." }; // hidden field filled = bot
  const em = String(input?.email ?? "").trim().toLowerCase().slice(0, 160), name = String(input?.name ?? "").trim().slice(0, 60), body = String(input?.body ?? "").trim().slice(0, 1500), rating = Math.floor(Number(input?.rating));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return { ok: false, message: "Please enter a valid email address." };
  if (!name) return { ok: false, message: "Please enter your name." };
  if (!(rating >= 1 && rating <= 5)) return { ok: false, message: "Please choose a star rating." };
  if (body.length < 10) return { ok: false, message: "Please write at least a short sentence (10 characters)." };
  if (/https?:\/\//i.test(body)) return { ok: false, message: "Please do not include links in a review." };
  if (!(await rateLimitOk("review", 5, 3600))) return { ok: false, message: "You have sent several reviews already. Please try again later." };
  const db = serviceClient(); if (!isSupabaseConfigured || !db || typeof input.product_id !== "string") return { ok: false, message: "Reviews are not available right now." };
  const { data: p } = await db.from("products").select("id").eq("id", input.product_id).eq("is_active", true).maybeSingle(); if (!p) return { ok: false, message: "Product not found." };
  // "Verified purchase": this email has a real (not cancelled, not test) order containing the product.
  const { data: ords } = await db.from("orders").select("status,data").ilike("email", em.replace(/[%_\\]/g, "\\$&")).neq("status", "cancelled").limit(50);
  const verified = (ords ?? []).some(o => ((o.data as TemporaryOrder)?.items ?? []).some(i => i.product_id === input.product_id));
  const { error } = await db.from("reviews").insert({ product_id: input.product_id, customer_name: name, email: em, rating, body, verified, status: "pending" });
  if (error) return error.code === "23505" ? { ok: false, message: "You have already reviewed this product. Thank you!" } : (console.error("review failed:", error.message), { ok: false, message: "Could not save your review. Please try again." });
  return { ok: true, message: "Thank you! Your review will appear once it has been checked." };
}

/** Newsletter sign-up (homepage, footer, contact page). Real list: stored in the database, with an unsubscribe link in every email. Needs the person's explicit consent. */
export async function subscribeNewsletter(email: string, source?: string, consent?: boolean): Promise<{ ok: boolean; message: string }> {
  const em = String(email ?? "").trim().toLowerCase().slice(0, 160);
  const src = ["homepage-form", "footer-form", "contact-form"].includes(String(source)) ? String(source) : "homepage-form";
  if (consent !== true) return { ok: false, message: "Please tick the box to agree to receive our emails." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return { ok: false, message: "Please enter a valid email address." };
  if (!(await rateLimitOk("newsletter", 10, 3600))) return { ok: false, message: "Too many sign-ups from this connection. Please try again later." };
  const db = serviceClient(); if (!isSupabaseConfigured || !db) return { ok: false, message: "Sign-up is not available right now." };
  // Double opt-in: nobody is subscribed (or gets the welcome code) until they click the link we email to that address.
  if (!emailConfigured()) return { ok: false, message: "Sign-up is not available right now. Please try again later." };
  const { data: cur } = await db.from("newsletter_subscribers").select("token,unsubscribed,confirmed_at,confirm_token").eq("email", em).maybeSingle();
  if (cur?.confirmed_at && !cur.unsubscribed) return { ok: true, message: "You are already subscribed. Thank you!" };
  const confirmToken = (cur?.confirm_token as string | null) || crypto.randomUUID().replace(/-/g, "");
  const fields = { confirm_token: confirmToken, unsubscribed: true, confirmed_at: null, consent_source: src };
  const { error } = cur ? await db.from("newsletter_subscribers").update(fields).eq("email", em) : await db.from("newsletter_subscribers").insert({ email: em, ...fields });
  if (error) { console.error("newsletter failed:", error.message); return { ok: false, message: "Could not sign you up. Please try again." }; }
  const st = await getSiteSettings();
  try { const m = confirmSubscriptionEmail(brandOf(st), { confirmUrl: `${siteUrl()}/newsletter/confirm?t=${confirmToken}` }); await sendEmail({ to: em, kind: "newsletter_confirm", ...m }); } catch (e) { console.error("confirm email failed:", e); return { ok: false, message: "We could not send the confirmation email. Please try again." }; }
  return { ok: true, message: "Almost done! Please check your inbox and press the confirmation link." };
}
/** Called from the link in the confirmation email. Only now does the person become a subscriber. */
export async function confirmNewsletter(token: string): Promise<{ ok: boolean; message: string }> {
  const db = serviceClient(); const t = String(token ?? "").slice(0, 80); if (!db || !isSupabaseConfigured || !/^[a-z0-9]{16,80}$/i.test(t)) return { ok: false, message: "This link is not valid." };
  const { data: row } = await db.from("newsletter_subscribers").select("email,token,confirmed_at,unsubscribed").eq("confirm_token", t).maybeSingle();
  if (!row) return { ok: false, message: "This link is not valid or has expired." };
  const st = await getSiteSettings(); const code = (st.newsletter_code ?? "").trim();
  if (row.confirmed_at && !row.unsubscribed) return { ok: true, message: code ? `You are already subscribed. Your code: ${code}` : "You are already subscribed." };
  const { error } = await db.from("newsletter_subscribers").update({ unsubscribed: false, confirmed_at: new Date().toISOString() }).eq("confirm_token", t);
  if (error) return { ok: false, message: "Could not confirm. Please try again." };
  if (emailConfigured()) { try { const m = welcomeEmail(brandOf(st), { code, unsubscribeUrl: `${siteUrl()}/unsubscribe?t=${row.token}` }); await sendEmail({ to: row.email, kind: "welcome", ...m }); } catch (e) { console.error("welcome email failed:", e); } }
  return { ok: true, message: code ? `Thank you for subscribing! Your code: ${code}` : "Thank you for subscribing!" };
}


/** Customer invoice download. Same proof as tracking (order number AND matching email), rate limited, only for paid orders. Returns the PDF as base64. */
export async function downloadInvoice(orderId: string, email: string): Promise<{ ok: true; filename: string; base64: string } | { ok: false; message: string }> {
  const nope = { ok: false as const, message: "We could not find a paid order with those details." };
  if (!(await rateLimitOk("invoice", 6, 600))) return { ok: false, message: "Too many attempts. Please wait a few minutes and try again." };
  const id = String(orderId ?? "").trim().toUpperCase().slice(0, 40), em = String(email ?? "").trim().toLowerCase().slice(0, 160);
  const db = serviceClient(); if (!id || !em || !isSupabaseConfigured || !db) return nope;
  const { data } = await db.from("orders").select("email,payment_status").eq("id", id).maybeSingle();
  if (!data || String(data.email).trim().toLowerCase() !== em || data.payment_status !== "paid") return nope;
  const s = await getSiteSettings(); const { loadInvoice, invoicePdf } = await import("@/lib/invoice");
  const inv = await loadInvoice(id, brandOf(s));
  if (!inv) return { ok: false, message: "Your invoice is not available yet. Please contact us." };
  return { ok: true, filename: `${inv.invoiceNo}.pdf`, base64: Buffer.from(await invoicePdf(inv)).toString("base64") };
}
