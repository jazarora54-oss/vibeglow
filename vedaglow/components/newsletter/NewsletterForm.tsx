"use client";
import { useState, useTransition } from "react";
import { subscribeNewsletter } from "@/app/actions/store";
/** Compact sign-up form with an explicit consent box. Used in the footer and on the contact page.
 *  The same server action as the homepage: double opt-in, nobody is subscribed until they click the link in the email. */
export default function NewsletterForm({ source, dark = false }: { source: "footer-form" | "contact-form"; dark?: boolean }) {
  const [email, setEmail] = useState(""), [agree, setAgree] = useState(false), [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null), [pending, start] = useTransition();
  const id = `nl-${source}`;
  if (msg?.ok) return <p role="status" className={`text-sm font-semibold ${dark ? "text-goldonforest" : "text-forest"}`}>{msg.t}</p>;
  return (
    <form onSubmit={e => { e.preventDefault(); start(async () => { try { const r = await subscribeNewsletter(email, source, agree); setMsg({ ok: r.ok, t: r.message }); } catch { setMsg({ ok: false, t: "Something went wrong. Please try again." }); } }); }} className="w-full max-w-sm">
      <div className="flex gap-2"><label htmlFor={id} className="sr-only">Email address</label>
        <input id={id} type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="Your email" className="min-w-0 flex-1 rounded-md border border-forest/20 bg-white px-3 py-2 text-sm text-ink" />
        <button disabled={pending || !agree} className="rounded-md bg-gold px-4 py-2 text-sm font-semibold text-ongold hover:bg-gold-dark disabled:opacity-60">{pending ? "…" : "JOIN"}</button></div>
      <label className={`mt-2 flex items-start gap-2 text-xs ${dark ? "text-onforest/70" : "text-ink/70"}`}><input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} className="mt-0.5" />
        <span>I agree to receive VEDAGLOW marketing emails and can unsubscribe at any time.</span></label>
      {msg && !msg.ok && <p role="alert" className={`mt-2 text-xs ${dark ? "text-red-200" : "text-red-700"}`}>⚠ {msg.t}</p>}
    </form>
  );
}
