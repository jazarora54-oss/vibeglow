"use server";
import { revalidatePath } from "next/cache";
import { serverClient } from "@/lib/supabase/server";
import { audit } from "@/lib/audit";
type Res = { ok: boolean; message?: string };
/** Same rule as every admin action: signed in AND listed in `admins`. */
async function admin() {
  const sb = serverClient(); const { data: { user } } = await sb.auth.getUser(); if (!user) throw new Error("Not signed in.");
  const { data } = await sb.from("admins").select("user_id").eq("user_id", user.id).maybeSingle(); if (!data) throw new Error("Not an admin."); return sb;
}
/** Products list: change one product's price straight from the table (no need to open Edit). Products with options keep their prices inside Edit. */
export async function setProductPrice(id: string, price: number): Promise<Res> {
  try {
    const sb = await admin(); const n = Math.round(Number(price) * 100) / 100;
    if (!Number.isFinite(n) || n < 0 || n > 100000) return { ok: false, message: "Enter a price from 0 to 100000." };
    const { data: prev } = await sb.from("products").select("price,variants").eq("id", String(id).slice(0, 80)).maybeSingle();
    if (!prev) return { ok: false, message: "Product not found." };
    if (Array.isArray(prev.variants) && prev.variants.length) return { ok: false, message: "This product has options. Open Edit to change each option's price." };
    const { error } = await sb.from("products").update({ price: n, updated_at: new Date().toISOString() }).eq("id", String(id).slice(0, 80));
    if (error) return { ok: false, message: error.message };
    await audit(sb, "product.update", `${id}: price ${prev.price} -> ${n} (quick edit)`); revalidatePath("/", "layout"); revalidatePath("/admin/products");
    return { ok: true, message: "Saved" };
  } catch (e) { return { ok: false, message: e instanceof Error ? e.message : "Something went wrong." }; }
}
