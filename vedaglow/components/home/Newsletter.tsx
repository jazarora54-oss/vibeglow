"use client";
import { useState, useTransition } from "react";
import { subscribeNewsletter } from "@/app/actions/store";
import { motion } from "motion/react";
import { useAnimLevel } from "@/components/motion/AnimProvider";
/** Real sign-up: the address is saved in the database (admin -> Subscribers). Texts come from admin -> Popup & Top bar. */
export default function Newsletter({ title, text }: { title: string; text: string }) {
  const [email, setEmail] = useState(""); const [agree, setAgree] = useState(false); const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null); const [pending, start] = useTransition(); const off = useAnimLevel() === "off";
  return (
    <section className="bg-forest py-14 text-onforest"><div className="mx-auto flex max-w-7xl flex-col items-center gap-6 px-4 text-center sm:px-6 md:flex-row md:justify-between md:text-left">
      <div><h2 className="font-display text-3xl font-semibold">{title}</h2><p className="mt-1 text-onforest/70">{text}</p></div>
      {msg?.ok ? <motion.p role="status" initial={off ? false : { opacity: 0, scale: 0.94, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }} className="font-semibold text-goldonforest">{msg.t}</motion.p> :
      <form onSubmit={e => { e.preventDefault(); start(async () => { try { const r = await subscribeNewsletter(email, "homepage-form", agree); setMsg({ ok: r.ok, t: r.message }); } catch { setMsg({ ok: false, t: "Something went wrong. Please try again." }); } }); }} className="w-full max-w-md">
        <div className="flex gap-2"><label htmlFor="nl" className="sr-only">Email address</label>
          <input id="nl" type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="Enter your email" className="min-w-0 flex-1 rounded-md border-0 px-4 py-3 text-ink" />
          <button disabled={pending || !agree} className="rounded-md bg-gold px-6 py-3 text-sm font-semibold text-ongold hover:bg-gold-dark disabled:opacity-60">{pending ? "…" : "SUBSCRIBE"}</button></div>
        <label className="mt-2 flex items-start gap-2 text-left text-xs text-onforest/70"><input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} className="mt-0.5" /><span>I agree to receive VEDAGLOW marketing emails and can unsubscribe at any time.</span></label>
        {msg && !msg.ok && <p role="alert" className="mt-2 text-sm text-red-200">⚠ {msg.t}</p>}</form>}
    </div></section>
  );
}
