import type { SupabaseClient } from "@supabase/supabase-js";
/** Systeme.io connection. SERVER ONLY: the key is read from the environment and never sent to the browser or stored in the database.
 *  Env: SYSTEME_API_KEY (required), SYSTEME_API_BASE_URL (optional, default https://api.systeme.io/api). */
const base = () => (process.env.SYSTEME_API_BASE_URL || "https://api.systeme.io/api").replace(/\/+$/, "");
export const systemeConfigured = () => Boolean(process.env.SYSTEME_API_KEY);
export const TAG_NEWS = "VedaGlow Newsletter", TAG_UNSUB = "VedaGlow Unsubscribed";
type R = { ok: boolean; status: number; data: any; error?: string };
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const mask = (e: string) => e.replace(/^(.).*(@.*)$/, "$1***$2");
const short = (d: any, status: number) => { const m = typeof d === "string" ? d : d?.message || d?.detail || d?.title || d?.error || ""; return `HTTP ${status}${m ? `: ${String(m).slice(0, 140)}` : ""}`; };
/** One API call with a timeout, retry on network errors / 5xx, and a polite wait when Systeme.io says "too many requests" (429). */
async function call(method: string, path: string, body?: unknown): Promise<R> {
  const key = process.env.SYSTEME_API_KEY; if (!key) return { ok: false, status: 0, data: null, error: "SYSTEME_API_KEY is not set." };
  let last: R = { ok: false, status: 0, data: null, error: "No response" };
  for (let i = 0; i < 3; i++) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
    try {
      const res = await fetch(base() + path, { method, headers: { "X-API-Key": key, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: ctl.signal, cache: "no-store" });
      const text = await res.text(); let data: any = null; try { data = text ? JSON.parse(text) : null; } catch { data = text.slice(0, 200); }
      last = { ok: res.ok, status: res.status, data, error: res.ok ? undefined : short(data, res.status) };
      if (res.status === 429) { await sleep(Math.min(Math.max(Number(res.headers.get("retry-after")) || 2, 1), 5) * 1000); continue; }
      if (res.status >= 500) { await sleep(500 * (i + 1)); continue; }
      return last;
    } catch (e) { last = { ok: false, status: 0, data: null, error: e instanceof Error && e.name === "AbortError" ? "Timed out" : "Network error" }; await sleep(500 * (i + 1)); }
    finally { clearTimeout(t); }
  }
  return last;
}
const items = (d: any): any[] => (Array.isArray(d) ? d : Array.isArray(d?.items) ? d.items : Array.isArray(d?.data) ? d.data : []);
export async function log(db: SupabaseClient, level: "info" | "error", action: string, message: string) {
  try { await db.from("integration_log").insert({ provider: "systeme", level, action, message: message.slice(0, 300) }); } catch { /* logging must never break anything */ }
}
export async function getState(db: SupabaseClient): Promise<Record<string, any>> { const { data } = await db.from("integration_state").select("value").eq("key", "systeme").maybeSingle(); return (data?.value as Record<string, any>) ?? {}; }
export async function patchState(db: SupabaseClient, patch: Record<string, any>) { const cur = await getState(db); await db.from("integration_state").upsert({ key: "systeme", value: { ...cur, ...patch }, updated_at: new Date().toISOString() }, { onConflict: "key" }); }
/** Checks the key against Systeme.io (a read-only request). */
export async function testConnection(db: SupabaseClient): Promise<{ ok: boolean; message: string }> {
  if (!systemeConfigured()) return { ok: false, message: "SYSTEME_API_KEY is not set in the Netlify environment variables." };
  const r = await call("GET", "/contacts?limit=10");
  const out = r.ok ? { ok: true, message: "Connected to Systeme.io." } : { ok: false, message: r.status === 401 || r.status === 403 ? "Systeme.io rejected the key (check the key and that it is a Public API key)." : r.error || "Could not connect." };
  await patchState(db, { last_test: { ok: out.ok, at: new Date().toISOString(), message: out.message } });
  if (!out.ok) await log(db, "error", "test", out.message);
  return out;
}
async function tagId(db: SupabaseClient, name: string): Promise<{ id?: number | string; error?: string; planLimit?: boolean }> {
  const st = await getState(db); const known = st.tags?.[name]; if (known) return { id: known };
  const list = await call("GET", "/tags?limit=100"); let id = list.ok ? items(list.data).find(t => t?.name === name)?.id : undefined;
  if (!id) { const c = await call("POST", "/tags", { name }); if (!c.ok) return { error: `Tag "${name}": ${c.error}`, planLimit: c.status === 422 && /upgrade|plan|limit/i.test(c.error ?? "") }; id = c.data?.id; }
  if (!id) return { error: `Tag "${name}": no id returned` };
  await patchState(db, { tags: { ...(st.tags ?? {}), [name]: id } }); return { id };
}
/** Creates the contact (or finds it when it already exists, so there are no duplicates) and puts the tag on it. */
async function pushContact(db: SupabaseClient, email: string, tag: string): Promise<{ ok: boolean; contactId?: string; error?: string }> {
  let id: string | undefined; const c = await call("POST", "/contacts", { email, locale: "en" });
  if (c.ok && c.data?.id != null) id = String(c.data.id);
  else if (c.status >= 400 && c.status < 500) { // most likely "already exists": look the contact up by email
    const f = await call("GET", `/contacts?email=${encodeURIComponent(email)}&limit=10`); const hit = f.ok ? items(f.data).find(x => String(x?.email ?? "").toLowerCase() === email.toLowerCase()) : undefined;
    if (hit?.id != null) id = String(hit.id); else return { ok: false, error: c.error || "Could not create the contact" };
  } else return { ok: false, error: c.error || "Could not create the contact" };
  const t = await tagId(db, tag); if (!t.id) return { ok: false, contactId: id, error: t.error };
  const a = await call("POST", `/contacts/${id}/tags`, { tagId: t.id });
  if (!a.ok && !(a.status === 409 || a.status === 422)) return { ok: false, contactId: id, error: `Tag: ${a.error}` }; // 409/422 = already tagged
  return { ok: true, contactId: id };
}
/** One small batch (kept small: the free plan allows 30 requests a minute). Only people who CONFIRMED their subscription are sent. People who unsubscribed get the "Unsubscribed" tag. */
export async function syncBatch(db: SupabaseClient, limit = 5): Promise<{ pushed: number; failed: number; tagged: number; remaining: number; note?: string; warn?: string }> {
  const st = await getState(db);
  if (!systemeConfigured()) return { pushed: 0, failed: 0, tagged: 0, remaining: 0, note: "SYSTEME_API_KEY is not set." };
  if (!st.enabled) return { pushed: 0, failed: 0, tagged: 0, remaining: 0, note: "Marketing sync is switched off." };
  let pushed = 0, failed = 0, tagged = 0;
  const { data: todo } = await db.from("newsletter_subscribers").select("id,email").eq("unsubscribed", false).not("confirmed_at", "is", null).is("systeme_synced_at", null).order("systeme_error", { ascending: true, nullsFirst: true }).order("created_at").limit(limit);
  for (const r of todo ?? []) {
    const o = await pushContact(db, r.email, TAG_NEWS);
    if (o.ok) { pushed++; await db.from("newsletter_subscribers").update({ systeme_contact_id: o.contactId, systeme_synced_at: new Date().toISOString(), systeme_error: null }).eq("id", r.id); }
    else { failed++; await db.from("newsletter_subscribers").update({ systeme_error: (o.error ?? "failed").slice(0, 200) }).eq("id", r.id); await log(db, "error", "sync", `${mask(r.email)}: ${o.error}`); }
  }
  // The free plan has room for only one tag. When Systeme.io refuses the "Unsubscribed" tag, say so clearly once and pause that part for 24 hours instead of failing on every run.
  const PLAN_NOTE = `Your Systeme.io plan has no room for the "${TAG_UNSUB}" tag (free plan). Unsubscribed people were NOT tagged there. Send marketing from VedaGlow (Admin → Subscribers) or remove unsubscribed contacts in Systeme.io by hand.`;
  const blockedAt = st.unsub_blocked_at ? Date.parse(st.unsub_blocked_at) : 0; let blocked = Boolean(blockedAt && Date.now() - blockedAt < 864e5), warn: string | undefined = blocked ? PLAN_NOTE : undefined;
  const { data: un } = blocked ? { data: [] as { id: number | string; email: string; systeme_contact_id: string }[] } : await db.from("newsletter_subscribers").select("id,email,systeme_contact_id").eq("unsubscribed", true).not("systeme_contact_id", "is", null).is("systeme_unsub_at", null).limit(Math.max(1, limit - (todo?.length ?? 0)));
  for (const r of un ?? []) {
    const t = await tagId(db, TAG_UNSUB);
    if (t.planLimit) { blocked = true; warn = PLAN_NOTE; await patchState(db, { unsub_blocked_at: new Date().toISOString() }); await log(db, "error", "unsubscribe-tag", PLAN_NOTE); break; }
    const a = t.id ? await call("POST", `/contacts/${r.systeme_contact_id}/tags`, { tagId: t.id }) : { ok: false, status: 0, error: t.error } as R;
    if (a.ok || a.status === 409 || a.status === 422) { tagged++; await db.from("newsletter_subscribers").update({ systeme_unsub_at: new Date().toISOString() }).eq("id", r.id); } else { failed++; await log(db, "error", "unsubscribe-tag", `${mask(r.email)}: ${a.error}`); }
  }
  const { count: c1 } = await db.from("newsletter_subscribers").select("id", { count: "exact", head: true }).eq("unsubscribed", false).not("confirmed_at", "is", null).is("systeme_synced_at", null);
  const { count: c2 } = blocked ? { count: 0 } : await db.from("newsletter_subscribers").select("id", { count: "exact", head: true }).eq("unsubscribed", true).not("systeme_contact_id", "is", null).is("systeme_unsub_at", null);
  if (pushed + tagged > 0) { await patchState(db, { last_ok_at: new Date().toISOString() }); await log(db, "info", "sync", `Sent ${pushed} contact(s), tagged ${tagged} unsubscribed.`); }
  return { pushed, failed, tagged, remaining: (c1 ?? 0) + (c2 ?? 0), warn };
}
