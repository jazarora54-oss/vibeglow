import type { BulkTier, CartItem } from "@/types";
const r2 = (n: number) => Math.round(n * 100) / 100;
/** Price each at a given normal price: from the % off when the admin typed a %, otherwise the fixed price. */
export const tierEach = (t: BulkTier, unit: number) => (t.percent_off ? r2(unit * (1 - t.percent_off / 100)) : t.price);
/** The % saved at a given normal price (whole number). */
export const tierPct = (t: BulkTier, unit: number) => (t.percent_off ? Math.round(t.percent_off * 10) / 10 : unit > 0 ? Math.round((1 - t.price / unit) * 100) : 0);
/** Cleans what the admin typed or the database holds: quantity 2 or more, a % off (1 to 99) or a price below the normal price, and bigger quantity = bigger saving. */
export function cleanTiers(v: unknown, basePrice: number): BulkTier[] {
  if (!Array.isArray(v)) return [];
  const t: BulkTier[] = []; for (const x of v as any[]) {
    const min_qty = Math.floor(Number(x?.min_qty)); const pct = Math.round(Number(x?.percent_off) * 10) / 10;
    if (!(min_qty >= 2 && min_qty <= 999)) continue;
    if (pct > 0 && pct < 100) t.push({ min_qty, percent_off: pct, price: r2(basePrice * (1 - pct / 100)) });
    else { const price = r2(Number(x?.price)); if (price > 0 && price < basePrice) t.push({ min_qty, price }); }
  }
  t.sort((a, b) => a.min_qty - b.min_qty);
  const out: BulkTier[] = []; for (const x of t) { if (out.length && out[out.length - 1].min_qty === x.min_qty) continue; if (out.length && x.price >= out[out.length - 1].price) continue; if (!(x.price > 0)) continue; out.push(x); }
  return out.slice(0, 6);
}
/** The tier that applies to this many units (the best one reached), or undefined. */
export const activeTier = (tiers: BulkTier[] | undefined, qty: number) => (tiers ?? []).filter(t => qty >= t.min_qty).sort((a, b) => b.min_qty - a.min_qty)[0];
export interface BulkResult { total: number; byProduct: Record<string, number>; applied: { name: string; amount: number }[] }
/** Bulk prices per product: all units of one product (any variant) count together, like eBay. The same code runs in the cart AND on the server at checkout. */
export function calculateBulk(items: CartItem[]): BulkResult {
  const out: BulkResult = { total: 0, byProduct: {}, applied: [] };
  const lines = new Map<string, CartItem[]>(); for (const i of items) if (i.bulk?.length) lines.set(i.product_id, [...(lines.get(i.product_id) ?? []), i]);
  for (const [pid, ls] of lines) {
    const qty = ls.reduce((s, i) => s + Math.max(0, Math.floor(i.quantity)), 0); const tier = activeTier(ls[0].bulk, qty); if (!tier) continue;
    const off = r2(ls.reduce((s, i) => s + Math.max(i.unit_price - tierEach(tier, i.unit_price), 0) * Math.max(0, Math.floor(i.quantity)), 0)); if (off <= 0) continue;
    out.byProduct[pid] = off; out.total += off; out.applied.push({ name: `Bulk price: ${ls[0].name ?? "item"} (buy ${tier.min_qty}+)`, amount: off });
  }
  out.total = r2(out.total); return out;
}
