import { NextResponse } from "next/server";
import { serviceClient } from "@/lib/supabase/server";
import { syncBatch } from "@/lib/systeme";
import { timingSafeEqual } from "crypto";
export const dynamic = "force-dynamic"; export const maxDuration = 26;
/** Called every 15 minutes by the Netlify scheduled job (production only). Protected by SYSTEME_CRON_SECRET; without it this does nothing. */
export async function POST(req: Request) {
  const secret = process.env.SYSTEME_CRON_SECRET || ""; const got = req.headers.get("x-cron-secret") || "";
  const a = Buffer.from(secret), b = Buffer.from(got); if (!secret || a.length !== b.length || !timingSafeEqual(a, b)) return NextResponse.json({ ok: false }, { status: 401 });
  const db = serviceClient(); if (!db) return NextResponse.json({ ok: false, error: "no service key" }, { status: 500 });
  return NextResponse.json({ ok: true, ...(await syncBatch(db, 5)) });
}
