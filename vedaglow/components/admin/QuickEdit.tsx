"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setStock } from "@/app/admin/actions";
import { setProductPrice } from "@/app/admin/quick-actions";
/** A number you can change right in the products table: press Enter or click away to save, Esc to undo. Like eBay's Seller Hub, no Edit page needed. */
export default function QuickEdit({ id, kind, value }: { id: string; kind: "price" | "stock"; value: number }) {
  const start0 = kind === "price" ? value.toFixed(2) : String(value);
  const [v, setV] = useState(start0), [saved, setSaved] = useState(start0), [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null), [pending, go] = useTransition(); const router = useRouter();
  const commit = () => {
    if (v === saved || pending) return; const n = Number(v);
    const valid = kind === "price" ? v.trim() !== "" && Number.isFinite(n) && n >= 0 && n <= 100000 : /^\d+$/.test(v.trim()) && n <= 100000;
    if (!valid) { setMsg({ ok: false, t: kind === "price" ? "Use a price like 12.99" : "Whole number, 0 or more" }); return; }
    go(async () => {
      const r = kind === "price" ? await setProductPrice(id, n) : await setStock(id, "", n, "Quick edit (products list)");
      if (r.ok) { const s = kind === "price" ? n.toFixed(2) : String(n); setV(s); setSaved(s); setMsg({ ok: true, t: "Saved ✓" }); router.refresh(); setTimeout(() => setMsg(m => (m?.ok ? null : m)), 2000); }
      else { setV(saved); setMsg({ ok: false, t: r.message ?? "Failed" }); }
    });
  };
  const low = kind === "stock" && Number(saved) <= 0 ? "text-red-700" : kind === "stock" && Number(saved) <= 5 ? "text-amber-700" : "";
  return (<div className="flex flex-col items-start gap-0.5"><div className="flex items-center gap-1">{kind === "price" && <span className="text-ink/50">$</span>}
    <input aria-label={kind === "price" ? "Price" : "Stock quantity"} inputMode={kind === "price" ? "decimal" : "numeric"} value={v} disabled={pending} onChange={e => { setV(e.target.value); setMsg(null); }} onBlur={commit}
      onKeyDown={e => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") { setV(saved); setMsg(null); } }}
      className={`w-20 rounded-md border bg-white px-2 py-1 text-right text-sm font-semibold focus:border-forest focus:outline-none ${v !== saved ? "border-gold" : "border-forest/20"} ${low}`} /></div>
    {msg && <span role="status" className={`text-[11px] ${msg.ok ? "text-green-700" : "text-red-700"}`}>{msg.t}</span>}</div>);
}
