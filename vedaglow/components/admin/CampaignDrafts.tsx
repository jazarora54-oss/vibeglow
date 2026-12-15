"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { sendCampaign } from "@/app/admin/subscriber-actions";
import type { CDraft } from "@/lib/campaigns";
import { money } from "@/lib/format";
import { btn, btn2, card } from "./ui";
const KIND: Record<CDraft["kind"], string> = { new_arrivals: "New arrivals", back_in_stock: "Back in stock", coupon: "Coupon", sale: "Sale" };
export default function CampaignDrafts({ drafts, confirmed, marketingOn, emailReady }: { drafts: CDraft[]; confirmed: number; marketingOn: boolean; emailReady: boolean }) {
  const [msgs, setMsgs] = useState<Record<string, { ok: boolean; t: string }>>({}); const [busy, setBusy] = useState(""); const [pending, start] = useTransition(); const router = useRouter();
  const go = (key: string, test: boolean) => { setBusy(key); start(async () => { const r = await sendCampaign(key, test); setMsgs(m => ({ ...m, [key]: { ok: r.ok, t: r.message ?? (r.ok ? "Done" : "Failed") } })); setBusy(""); router.refresh(); }); };
  return (<section className={card}>
    <h2 className="mb-1 font-display text-2xl font-semibold text-forest">Ready-to-send emails</h2>
    <p className="mb-4 text-sm text-ink/60">VedaGlow looks at your real shop and prepares these by itself: new products, restocked products, coupons and sales. Nothing is sent until you press the button. Only confirmed subscribers who have not unsubscribed receive it, and nobody gets more than one of these every 3 days.</p>
    {drafts.length === 0 ? <p className="rounded-lg bg-cream-dark p-4 text-sm text-ink/60">Nothing to announce right now. When you add a product, restock one, create a coupon or start a sale, a draft shows up here.</p> :
      <ul className="space-y-4">{drafts.map(d => { const m = msgs[d.key], mine = busy === d.key && pending; return (
        <li key={d.key} className="rounded-xl border border-forest/15 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-gold-dark">{KIND[d.kind]}</p>
          <h3 className="font-semibold text-forest">{d.title}</h3>
          <p className="mt-1 text-sm"><span className="text-ink/50">Subject:</span> {d.subject}</p>
          {d.coupon && <p className="mt-1 text-sm"><span className="text-ink/50">Code:</span> <b>{d.coupon.code}</b> · {d.coupon.offer}{d.coupon.note ? ` · ${d.coupon.note}` : ""}</p>}
          {d.message && <p className="mt-1 whitespace-pre-line text-sm text-ink/70">{d.message}</p>}
          {d.items.length > 0 && <ul className="mt-2 space-y-1 text-sm">{d.items.map(i => <li key={i.slug}>{i.name} · <b>{money(i.price)}</b>{i.compareAt ? <span className="text-ink/50 line-through"> {money(i.compareAt)}</span> : null}</li>)}</ul>}
          <p className="mt-1 text-xs text-ink/50">Button in the email: “{d.cta.label}” ({d.cta.url})</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button className={btn2} disabled={pending || !emailReady} onClick={() => go(d.key, true)}>{mine ? "Working…" : "Send test to me"}</button>
            <button className={btn} disabled={pending || !emailReady || !marketingOn || confirmed === 0} onClick={() => confirm(`Send “${d.subject}” to up to ${confirmed} confirmed subscriber(s)?`) && go(d.key, false)}>{`Approve & send to ${confirmed}`}</button>
          </div>
          {m && <p role="status" className={`mt-2 text-sm font-medium ${m.ok ? "text-green-700" : "text-red-700"}`}>{m.ok ? "✓ " : "⚠ "}{m.t}</p>}
        </li>); })}</ul>}
    {!emailReady && <p className="mt-3 text-sm text-amber-800">Email is not set up yet (Business Email).</p>}
    {emailReady && !marketingOn && <p className="mt-3 text-sm text-amber-800">Real sending is OFF for safety (MARKETING_EMAILS_ENABLED is not true). Test emails still work.</p>}
    <p className="mt-3 text-xs text-ink/50">Up to 40 emails per press; press again to continue. The same mail is never sent twice to the same person. Gmail allows about 400 a day.</p>
  </section>);
}
