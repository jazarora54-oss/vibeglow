"use client";
import { useState } from "react";
import { STYLE_LIST, useAnimLab, type AnimLevel } from "./AnimProvider";
/** Private test panel for the owner (opens with ?lab=1 on any page). Choices are saved only in this browser, so visitors never see it and nothing on the live shop changes. */
export default function AnimLab() {
  const { style, level, setStyle, setLevel, adminLevel } = useAnimLab();
  const [open, setOpen] = useState(true);
  const lv: { id: AnimLevel; name: string }[] = [{ id: "off", name: "Off" }, { id: "subtle", name: "Gentle" }, { id: "rich", name: "Rich" }];
  return <div className="fixed bottom-4 left-4 z-[80] w-[17rem] max-w-[calc(100vw-2rem)] rounded-2xl border border-black/10 bg-white/95 p-3 text-[13px] text-neutral-800 shadow-2xl backdrop-blur" role="region" aria-label="Animation Lab">
    <button type="button" onClick={() => setOpen(o => !o)} className="flex w-full items-center justify-between font-semibold">Animation Lab <span className="text-xs font-normal text-neutral-500">{open ? "hide" : "show"}</span></button>
    {open && <div className="mt-2 space-y-3">
      <div><p className="mb-1 text-[11px] uppercase tracking-wide text-neutral-500">Strength (admin is set to {adminLevel === "subtle" ? "Gentle" : adminLevel === "rich" ? "Rich" : "Off"})</p>
        <div className="flex gap-1">{lv.map(l => <button key={l.id} type="button" onClick={() => setLevel(l.id)} className={`flex-1 rounded-lg border px-2 py-1 ${level === l.id ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300"}`}>{l.name}</button>)}</div></div>
      <div><p className="mb-1 text-[11px] uppercase tracking-wide text-neutral-500">Style (scroll the page to see it)</p>
        <div className="grid gap-1">{STYLE_LIST.map(s => <button key={s.id} type="button" onClick={() => setStyle(s.id)} className={`rounded-lg border px-2 py-1.5 text-left ${style === s.id ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300"}`}><span className="font-medium">{s.name}</span><span className={`block text-[11px] ${style === s.id ? "text-white/70" : "text-neutral-500"}`}>{s.note}</span></button>)}</div></div>
      <p className="text-[11px] text-neutral-500">Only on this device. Tell Claude your favourite and it becomes the shop's style. Turn off: add ?lab=0 to the address.</p>
    </div>}
  </div>;
}
