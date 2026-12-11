"use server";
import { revalidatePath } from "next/cache";
import { serverClient, serviceClient } from "@/lib/supabase/server";
import { audit } from "@/lib/audit";
import { patchState, syncBatch, testConnection } from "@/lib/systeme";
type Res = { ok: boolean; message?: string };
/** Same rule as every admin action: signed in AND listed in `admins`. */
async function admin() {
  const sb = serverClient(); const { data: { user } } = await sb.auth.getUser(); if (!user) throw new Error("Not signed in.");
  const { data } = await sb.from("admins").select("user_id").eq("user_id", user.id).maybeSingle(); if (!data) throw new Error("Not an admin."); return sb;
}
const fail = (e: unknown): Res => ({ ok: false, message: e instanceof Error ? e.message : "Something went wrong." });
const needSvc = () => { const db = serviceClient(); if (!db) throw new Error("The server key (SUPABASE_SERVICE_ROLE_KEY) is missing in Netlify."); return db; };
export async function testSystemeConnection(): Promise<Res> {
  try { await admin(); const r = await testConnection(needSvc()); revalidatePath("/admin/systeme"); return r; } catch (e) { return fail(e); }
}
/** The master switch. Off by default: nothing is sent to Systeme.io until you turn it on. */
export async function setSystemeEnabled(on: boolean): Promise<Res> {
  try { const sb = await admin(); await patchState(needSvc(), { enabled: Boolean(on) }); await audit(sb, "settings.update", `Systeme.io marketing sync ${on ? "ON" : "OFF"}`); revalidatePath("/admin/systeme"); return { ok: true, message: on ? "Sync is ON." : "Sync is OFF." }; } catch (e) { return fail(e); }
}
/** Sends one small batch; the page calls it again until nothing is left (the free plan allows 30 requests a minute). */
export async function runSystemeSync(): Promise<Res & { remaining?: number; pushed?: number; failed?: number }> {
  try { await admin(); const r = await syncBatch(needSvc(), 5); revalidatePath("/admin/systeme"); return { ok: !r.note, message: r.note ?? `Sent ${r.pushed}, unsubscribed tagged ${r.tagged}, failed ${r.failed}.${r.warn ? ` ${r.warn}` : ""}`, remaining: r.remaining, pushed: r.pushed, failed: r.failed }; } catch (e) { return fail(e); }
}
