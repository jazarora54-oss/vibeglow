import type { BulkTier, CartItem } from "@/types";
const r2 = (n: number) => Math.round(n * 100) / 100;
/** Cleans what the admin typed or the database holds: quantity 2 or more, a price below the normal price, and bigger quantity = lower price. */
export function cleanTiers(v: unknown, basePrice: number): BulkTier[] {
  if (!Array.isArray(v)) return [];
  const t = v.map((x: any) => ({ min_qty: Math.floor(Number(x?.min_qty)), price: r2(Number(x?.price)) })).filter(x => x.min_qty >= 2 && x.min_qty <= 999 && x.price > 0 && x.price < basePrice).sort((a, b) => a.min_qty - b.min_qty);
  const out: BulkTier[] = []; for (const x of t) { if (out.length && out[out.length - 1].min_qty === x.min_qty) continue; if (out.length && x.price >= out[out.length - 1].price) continue; out.push(x); }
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
    const off = r2(ls.reduce((s, i) => s + Math.max(i.unit_price - tier.price, 0) * Math.max(0, Math.floor(i.quantity)), 0)); if (off <= 0) continue;
    out.byProduct[pid] = off; out.total += off; out.applied.push({ name: `Bulk price: ${ls[0].name ?? "item"} (buy ${tier.min_qty}+)`, amount: off });
  }
  out.total = r2(out.total); return out;
}
