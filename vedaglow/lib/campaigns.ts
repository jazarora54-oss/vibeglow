import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { money } from "@/lib/format";
/**
 * "Ready to send" email drafts built ONLY from real shop data: new products, restocked products, real coupons, real sales.
 * Nothing is invented. A draft is never sent by itself: the admin looks at it and presses the button.
 */
export type Kind = "new_arrivals" | "back_in_stock" | "coupon" | "sale";
export interface CItem { name: string; slug: string; image?: string; price: number; compareAt?: number }
export interface CCoupon { code: string; offer: string; note: string }
export interface CDraft { kind: Kind; key: string; title: string; subject: string; headline: string; message: string; items: CItem[]; coupon?: CCoupon; cta: { url: string; label: string } }
const DAY = 864e5, WINDOW = 14 * DAY, MAX_ITEMS = 6, COLS = "id,name,slug,price,compare_at_price,images,stock,created_at";
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const hash = (s: string) => createHash("sha1").update(s).digest("hex").slice(0, 12);
const toItem = (p: Row): CItem => { const im = p.images?.[0]; const price = Number(p.price), cmp = p.compare_at_price != null ? Number(p.compare_at_price) : 0; return { name: String(p.name), slug: String(p.slug), image: typeof im === "string" && /^https:\/\//.test(im) ? im : undefined, price, compareAt: cmp > price ? cmp : undefined }; };
const more = (items: CItem[]) => (items.length > 1 ? ` and ${items.length - 1} more` : "");
const dateOf = (iso: string) => new Date(iso).toLocaleDateString("en-US", { timeZone: "America/Los_Angeles", month: "short", day: "numeric", year: "numeric" });
async function safe<T>(f: () => Promise<T>, fallback: T): Promise<T> { try { return await f(); } catch { return fallback; } }

export async function buildDrafts(sb: SupabaseClient): Promise<CDraft[]> {
  const now = Date.now(), since = new Date(now - WINDOW).toISOString(), out: CDraft[] = [];
  // 1) New arrivals: active, in stock, added in the last 14 days.
  const neu = await safe(async () => (await sb.from("products").select(COLS).eq("is_active", true).gt("stock", 0).gte("created_at", since).order("created_at", { ascending: false }).limit(MAX_ITEMS)).data ?? [], [] as Row[]);
  if (neu.length) { const items = neu.map(toItem); out.push({ kind: "new_arrivals", key: hash("new:" + neu.map(p => p.id).join(",")), title: `New arrivals (${items.length})`, subject: `New at VedaGlow: ${items[0].name}${more(items)}`, headline: "Just arrived at VedaGlow", message: "Fresh on the shelf this week. Take a look.", items, cta: { url: "/new-arrivals", label: "See new arrivals" } }); }
  // 2) Back in stock: the stock history shows a count going from 0 to more than 0 in the last 14 days, and the product is in stock now.
  const ids = await safe(async () => [...new Set(((await sb.from("stock_movements").select("product_id").eq("qty_before", 0).gt("qty_after", 0).gte("created_at", since).order("created_at", { ascending: false }).limit(60)).data ?? []).map(r => String(r.product_id)))], [] as string[]);
  if (ids.length) {
    const back = await safe(async () => (await sb.from("products").select(COLS).in("id", ids).eq("is_active", true).gt("stock", 0).limit(MAX_ITEMS)).data ?? [], [] as Row[]);
    const fresh = back.filter(p => !neu.some(n => n.id === p.id));
    if (fresh.length) { const items = fresh.map(toItem); out.push({ kind: "back_in_stock", key: hash("back:" + fresh.map(p => p.id).sort().join(",")), title: `Back in stock (${items.length})`, subject: `Back in stock: ${items[0].name}${more(items)}`, headline: "Back in stock", message: "These were sold out. They are available again, while stock lasts.", items, cta: { url: "/shop", label: "Shop now" } }); }
  }
  // 3) Coupons: real, active, not expired, not used up, and not the first-order-only kind.
  const cps = await safe(async () => (await sb.from("coupons").select("code,percent_off,amount_off,min_subtotal,usage_limit,used_count,expires_at").eq("is_active", true).eq("first_order_only", false).order("created_at", { ascending: false }).limit(10)).data ?? [], [] as Row[]);
  for (const c of cps.filter(c => (c.percent_off || c.amount_off) && (!c.expires_at || Date.parse(c.expires_at) > now + DAY) && (c.usage_limit == null || Number(c.used_count) < Number(c.usage_limit))).slice(0, 3)) {
    const offer = c.percent_off ? `${Number(c.percent_off)}% off` : `${money(Number(c.amount_off))} off`;
    const note = [c.min_subtotal ? `On orders over ${money(Number(c.min_subtotal))}.` : "", c.expires_at ? `Valid until ${dateOf(c.expires_at)}.` : "", c.usage_limit != null ? "Limited number of uses." : ""].filter(Boolean).join(" ");
    out.push({ kind: "coupon", key: hash(`coupon:${c.code}:${c.expires_at ?? ""}`), title: `Coupon ${c.code}`, subject: `${offer} at VedaGlow with code ${c.code}`, headline: `${offer} with code ${c.code}`, message: "Enter the code in your cart at checkout.", items: [], coupon: { code: String(c.code), offer, note }, cta: { url: "/shop", label: "Shop now" } });
  }
  // 4) Sale: a deal that is running right now, and/or products with a real reduced price.
  const deals = await safe(async () => ((await sb.from("deals").select("id,name,kind,buy_qty,get_qty,percent_off,starts_at,ends_at").eq("is_active", true)).data ?? []).filter(d => (!d.starts_at || Date.parse(d.starts_at) <= now) && (!d.ends_at || Date.parse(d.ends_at) > now)), [] as Row[]);
  const sale = await safe(async () => ((await sb.from("products").select(COLS).eq("is_active", true).gt("stock", 0).order("updated_at", { ascending: false }).limit(150)).data ?? []).filter(p => p.compare_at_price != null && Number(p.compare_at_price) > Number(p.price)).slice(0, MAX_ITEMS), [] as Row[]);
  if (deals.length || sale.length) {
    const label = (d: Row) => d.kind === "buy_get" ? (Number(d.percent_off) >= 100 ? `Buy ${d.buy_qty}, get ${d.get_qty} free` : `Buy ${d.buy_qty}, get ${d.get_qty} at ${Number(d.percent_off)}% off`) : `${Number(d.percent_off)}% off`;
    const lines = deals.slice(0, 3).map(d => `${d.name}: ${label(d)}`); const items = sale.map(toItem);
    out.push({ kind: "sale", key: hash("sale:" + deals.map(d => d.id).sort().join(",") + "|" + sale.map(p => p.id).sort().join(",")), title: "Sale is on", subject: deals.length ? `Sale at VedaGlow: ${label(deals[0])}` : "Sale at VedaGlow: special prices", headline: "Sale at VedaGlow", message: lines.length ? lines.join("\n") : "Special prices on selected products.", items, cta: { url: "/sale", label: "See the sale" } });
  }
  return out;
}
