"use server";
import { revalidatePath } from "next/cache";
import { serverClient } from "@/lib/supabase/server";
import { audit } from "@/lib/audit";
import { getSiteSettings } from "@/lib/data/site";
import type { SiteSettings } from "@/lib/data/defaults";
type Res = { ok: boolean; message?: string };
/** Same rule as every admin action: signed in AND listed in `admins`. */
async function admin() {
  const sb = serverClient(); const { data: { user } } = await sb.auth.getUser(); if (!user) throw new Error("Not signed in.");
  const { data } = await sb.from("admins").select("user_id").eq("user_id", user.id).maybeSingle(); if (!data) throw new Error("Not an admin."); return sb;
}
const STYLES: SiteSettings["anim_style"][] = ["classic", "zoom", "slide", "blur", "flip", "pop"];
/** Brand & Logo -> Animations -> Animation style: how things appear while scrolling. Only this one setting changes; everything else stays as it was. */
export async function saveAnimStyle(style: string): Promise<Res> {
  try {
    const sb = await admin(); const st = STYLES.find(s => s === style); if (!st) return { ok: false, message: "Unknown animation style." };
    const prev = await getSiteSettings(); const data: SiteSettings = { ...prev, anim_style: st };
    const { error } = await sb.from("site_settings").upsert({ id: 1, data }, { onConflict: "id" }); if (error) return { ok: false, message: error.message };
    await audit(sb, "brand.update", `Animation style: ${st}`); revalidatePath("/", "layout"); revalidatePath("/admin/brand"); return { ok: true };
  } catch (e) { return { ok: false, message: e instanceof Error ? e.message : "Something went wrong." }; }
}
