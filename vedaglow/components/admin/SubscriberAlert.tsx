"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { sendSubscriberAlert } from "@/app/admin/subscriber-actions";
import { btn, btn2, card, inp, lbl } from "./ui";
export interface AlertProduct { id: string; name: string }
export default function SubscriberAlert({ products, confirmed, marketingOn, emailReady }: { products: AlertProduct[]; confirmed: number; marketingOn: boolean; emailReady: boolean }) {
  const [pid, setPid] = useState(""), [subject, setSubject] = useState(""), [headline, setHeadline] = useState(""), [message, setMessage] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null); const [pending, start] = useTransition(); const router = useRouter();
  const pick = (id: string) => { setPid(id); const p = products.find(x => x.id === id); if (p) { if (!subject) setSubject(`New at VedaGlow: ${p.name}`); if (!headline) setHeadline(`New: ${p.name}`); } };
  const go = (test: boolean) => start(async () => { const r = await sendSubscriberAlert({ product_id: pid || undefined, subject, headline, message, test }); setMsg({ ok: r.ok, t: r.message ?? (r.ok ? "Done" : "Failed") }); router.refresh(); });
  const ready = emailReady && subject.trim() && headline.trim();
  return (<section className={card}>
    <h2 className="mb-1 font-display text-2xl font-semibold text-forest">Email subscribers</h2>
    <p className="mb-4 text-sm text-ink/60">Tell confirmed subscribers about a new product or news. Only people who confirmed and have not unsubscribed receive it, each with an unsubscribe link. Always send a test to yourself first.</p>
    <div className="grid gap-4 md:grid-cols-2">
      <div className="md:col-span-2"><label className={lbl} htmlFor="sp">Product (optional)</label><select id="sp" className={inp} value={pid} onChange={e => pick(e.target.value)}><option value="">No product, just news</option>{products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select><p className="mt-1 text-xs text-ink/50">The real photo, price and any sale price of the product are shown automatically. Nothing is made up.</p></div>
      <div><label className={lbl} htmlFor="ss">Email subject</label><input id="ss" maxLength={120} className={inp} value={subject} onChange={e => setSubject(e.target.value)} /></div>
      <div><label className={lbl} htmlFor="sh">Headline inside the email</label><input id="sh" maxLength={120} className={inp} value={headline} onChange={e => setHeadline(e.target.value)} /></div>
      <div className="md:col-span-2"><label className={lbl} htmlFor="sm">Message <span className="font-normal normal-case">({message.length}/600)</span></label><textarea id="sm" rows={4} maxLength={600} className={inp} value={message} onChange={e => setMessage(e.target.value)} /></div></div>
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <button className={btn2} disabled={pending || !ready} onClick={() => go(true)}>{pending ? "Working…" : "Send test to me"}</button>
      <button className={btn} disabled={pending || !ready || !marketingOn || confirmed === 0} onClick={() => confirm(`Send this email to ${confirmed} confirmed subscriber(s)?`) && go(false)}>{`Send to ${confirmed} subscriber${confirmed === 1 ? "" : "s"}`}</button>
      {!emailReady && <span className="text-sm text-amber-800">Email is not set up yet (Business Email).</span>}
      {emailReady && !marketingOn && <span className="text-sm text-amber-800">Real sending is OFF for safety (MARKETING_EMAILS_ENABLED is not true). Test emails still work.</span>}
      {msg && <p role="status" className={`text-sm font-medium ${msg.ok ? "text-green-700" : "text-red-700"}`}>{msg.ok ? "✓ " : "⚠ "}{msg.t}</p>}</div>
    <p className="mt-3 text-xs text-ink/50">Up to 40 emails per press; press again to continue. The same alert is never sent twice to the same person. Gmail allows about 400 a day.</p>
  </section>);
}
