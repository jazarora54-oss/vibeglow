"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { runSystemeSync, setSystemeEnabled, testSystemeConnection } from "@/app/admin/systeme-actions";
import { btn, btn2, card } from "./ui";
/** Controls for the Systeme.io page. Sync sends a few contacts at a time and waits between rounds (the free plan allows 30 requests a minute). */
export default function SystemePanel({ configured, enabled, disabled }: { configured: boolean; enabled: boolean; disabled: boolean }) {
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null), [busy, setBusy] = useState(false), [pending, go] = useTransition(); const router = useRouter();
  const off = pending || busy || disabled;
  const sync = async () => {
    setBusy(true); setMsg({ ok: true, t: "Sending…" });
    for (let round = 1; round <= 40; round++) {
      const r = await runSystemeSync(); if (!r.ok) { setMsg({ ok: false, t: r.message ?? "Failed" }); break; }
      if (!r.remaining) { setMsg({ ok: true, t: "Done. Nothing left to send." }); break; }
      if (r.pushed === 0 && r.failed) { setMsg({ ok: false, t: `${r.failed} contact(s) failed. See Recent errors below.` }); break; }
      setMsg({ ok: true, t: `${r.remaining} left. Waiting a few seconds so Systeme.io is not overloaded…` }); await new Promise(x => setTimeout(x, 15000));
    }
    setBusy(false); router.refresh();
  };
  return (<section className={card}><h2 className="mb-3 font-display text-2xl font-semibold text-forest">Controls</h2>
    <div className="flex flex-wrap items-center gap-3">
      <button className={btn2} disabled={off || !configured} onClick={() => go(async () => { const r = await testSystemeConnection(); setMsg({ ok: r.ok, t: r.message ?? "" }); router.refresh(); })}>Test connection</button>
      <button className={enabled ? btn2 : btn} disabled={off} onClick={() => go(async () => { const r = await setSystemeEnabled(!enabled); setMsg({ ok: r.ok, t: r.message ?? "" }); router.refresh(); })}>{enabled ? "Switch sync OFF" : "Switch sync ON"}</button>
      <button className={btn} disabled={off || !configured || !enabled} onClick={sync}>Sync opted-in contacts now</button></div>
    {!configured && <p className="mt-3 text-sm text-amber-800">Add SYSTEME_API_KEY in Netlify, Site configuration, Environment variables, then redeploy. See docs/SYSTEME-SETUP.md.</p>}
    {msg && <p role="status" className={`mt-3 text-sm font-medium ${msg.ok ? "text-green-700" : "text-red-700"}`}>{msg.t}</p>}
    <p className="mt-3 text-xs text-ink/50">Every 15 minutes (live site only) newly confirmed subscribers are sent automatically while sync is ON. Only people who clicked the confirmation link are ever sent.</p></section>);
}
