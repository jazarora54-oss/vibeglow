import { serverClient } from "@/lib/supabase/server";
import { card } from "@/components/admin/ui";
import SystemePanel from "@/components/admin/SystemePanel";
import { systemeConfigured, TAG_NEWS, TAG_UNSUB } from "@/lib/systeme";
export const dynamic = "force-dynamic";
const when = (s?: string) => (s ? new Date(s).toLocaleString() : "Never");
export default async function Page() {
  const sb = serverClient(); const sub = () => sb.from("newsletter_subscribers").select("id", { count: "exact", head: true });
  const [stateR, consented, synced, pending, failed, unsub, logs] = await Promise.all([
    sb.from("integration_state").select("value").eq("key", "systeme").maybeSingle(),
    sub().eq("unsubscribed", false).not("confirmed_at", "is", null), sub().eq("unsubscribed", false).not("systeme_synced_at", "is", null),
    sub().eq("unsubscribed", false).not("confirmed_at", "is", null).is("systeme_synced_at", null), sub().not("systeme_error", "is", null).is("systeme_synced_at", null),
    sub().eq("unsubscribed", true), sb.from("integration_log").select("level,action,message,created_at").eq("provider", "systeme").eq("level", "error").order("created_at", { ascending: false }).limit(20)]);
  const missing = Boolean(stateR.error || consented.error); const st = (stateR.data?.value ?? {}) as { enabled?: boolean; last_ok_at?: string; last_test?: { ok: boolean; at: string; message: string } };
  const configured = systemeConfigured(); const n = (r: { count: number | null }) => r.count ?? 0;
  const health = !configured ? "Not connected: the key is not set yet" : missing ? "Database step missing" : !st.enabled ? "Connected key found, sync is OFF" : st.last_test && !st.last_test.ok ? "Problem: last test failed" : st.last_test ? "Healthy" : "Key found, not tested yet";
  const row = (l: string, v: React.ReactNode, hint?: string) => <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-forest/10 py-2 text-sm last:border-0"><span className="text-ink/70">{l}{hint && <span className="block text-xs text-ink/50">{hint}</span>}</span><b>{v}</b></div>;
  return (<div className="space-y-5"><h1 className="font-display text-4xl font-semibold text-forest">Systeme.io</h1>
    <p className="text-sm text-ink/60">Email marketing helper. VedaGlow stays your shop and your list of record; only people who <b>confirmed</b> their newsletter subscription (double opt-in) are sent to Systeme.io. Nothing is sent until you switch sync ON.</p>
    {missing && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Run <b>supabase/migration-18-systeme.sql</b> once in Supabase, SQL Editor, then reload this page.</p>}
    <section className={card}><h2 className="mb-2 font-display text-2xl font-semibold text-forest">Status</h2>
      {row("Integration health", health)}{row("API key in Netlify", configured ? "Found (hidden)" : "Not set", "Variable name: SYSTEME_API_KEY. The key itself is never shown here.")}
      {row("Last connection test", st.last_test ? `${st.last_test.ok ? "OK" : "Failed"}, ${when(st.last_test.at)}` : "Not tested yet", st.last_test && !st.last_test.ok ? st.last_test.message : undefined)}
      {row("Marketing sync", st.enabled ? "ON" : "OFF")}{row("Last successful sync", when(st.last_ok_at))}
      {row("Active campaigns", "Not available here", "Systeme.io does not give this to the website. Open your Systeme.io account to see campaigns.")}</section>
    <section className={card}><h2 className="mb-2 font-display text-2xl font-semibold text-forest">Subscribers (real numbers from your database)</h2>
      {row("Confirmed subscribers (marketing consent)", missing ? "Unavailable" : n(consented))}{row("Already in Systeme.io", missing ? "Unavailable" : n(synced), `Tagged "${TAG_NEWS}"`)}
      {row("Waiting to be sent", missing ? "Unavailable" : n(pending))}{row("Failed (will retry)", missing ? "Unavailable" : n(failed))}{row("Unsubscribed", missing ? "Unavailable" : n(unsub), `Contacts already in Systeme.io get the tag "${TAG_UNSUB}"`)}</section>
    <SystemePanel configured={configured} enabled={Boolean(st.enabled)} disabled={missing} />
    <section className={card}><h2 className="mb-2 font-display text-2xl font-semibold text-forest">Recent errors</h2>
      {(logs.data ?? []).length === 0 ? <p className="text-sm text-ink/60">No errors recorded.</p> : <ul className="divide-y divide-forest/10 text-sm">{(logs.data ?? []).map((l, i) => <li key={i} className="py-2"><span className="text-xs text-ink/50">{when(l.created_at)} · {l.action}</span><br />{l.message}</li>)}</ul>}</section></div>);
}
