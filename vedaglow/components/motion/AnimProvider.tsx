"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { MotionConfig } from "motion/react";
import AnimLab from "./AnimLab";
/** Website animation level, chosen by the owner in admin -> Brand & Logo -> Animations. */
export type AnimLevel = "off" | "subtle" | "rich";
/** How things appear when they scroll into view. "classic" is the original look and the default. */
export type AnimStyle = "classic" | "zoom" | "slide" | "blur" | "flip" | "pop";
export const DEFAULT_STYLE: AnimStyle = "classic";
export const STYLE_LIST: { id: AnimStyle; name: string; note: string }[] = [
  { id: "classic", name: "Classic rise", note: "Fades in while moving up (original)" },
  { id: "zoom", name: "Soft zoom", note: "Grows gently into place" },
  { id: "slide", name: "Slide from left", note: "Glides in sideways" },
  { id: "blur", name: "Focus blur", note: "Comes into focus, luxury feel" },
  { id: "flip", name: "Card tilt", note: "Tilts up like a card" },
  { id: "pop", name: "Bouncy pop", note: "Springs in, playful" },
];
/** Strength of each level. "off" never animates. */
export const ANIM = {
  subtle: { y: 14, dur: 0.5, stagger: 0.04, kenBurns: 1.03 },
  rich: { y: 28, dur: 0.75, stagger: 0.08, kenBurns: 1.07 },
} as const;
/** Start pose of a reveal for each style (the end pose is always "in place"). */
export function hiddenPose(style: AnimStyle, y: number): Record<string, number | string> {
  switch (style) {
    case "zoom": return { opacity: 0, scale: 0.9 };
    case "slide": return { opacity: 0, x: -y * 2 };
    case "blur": return { opacity: 0, filter: "blur(10px)", y: y / 2 };
    case "flip": return { opacity: 0, rotateX: -30, y: y / 2, transformPerspective: 800 };
    case "pop": return { opacity: 0, scale: 0.82, y };
    default: return { opacity: 0, y };
  }
}
type Value = { level: AnimLevel; style: AnimStyle; labOn: boolean; setStyle: (s: AnimStyle) => void; setLevel: (l: AnimLevel | null) => void; adminLevel: AnimLevel };
const Ctx = createContext<Value>({ level: "subtle", style: DEFAULT_STYLE, labOn: false, setStyle: () => {}, setLevel: () => {}, adminLevel: "subtle" });
/** The level in force for this visitor (phones that are low-powered or in data-saver mode get "subtle" even if the owner chose "rich"). */
export const useAnimLevel = () => useContext(Ctx).level;
export const useAnimStyle = () => useContext(Ctx).style;
export const useAnimLab = () => useContext(Ctx);
const store = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* storage blocked: choice lasts until reload */ } };
const load = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
export default function AnimProvider({ level, style: shopStyle, children }: { level: AnimLevel; style?: AnimStyle; children: React.ReactNode }) {
  const [low, setLow] = useState(false);
  const [labStyle, setStyleState] = useState<AnimStyle | null>(null);
  const [override, setOverride] = useState<AnimLevel | null>(null);
  const [labOn, setLabOn] = useState(false);
  useEffect(() => {
    const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    setLow((n.hardwareConcurrency ?? 8) <= 2 || (n.deviceMemory ?? 8) <= 2 || n.connection?.saveData === true);
    // Animation Lab: add ?lab=1 to any page address to try styles on this device only (?lab=0 turns it off and forgets the choices).
    const q = new URLSearchParams(window.location.search).get("lab");
    if (q === "1") store("vg_lab", "1");
    if (q === "0") { store("vg_lab", null); store("vg_style", null); store("vg_level", null); }
    if (q !== "0" && load("vg_lab") === "1") {
      setLabOn(true);
      const s = load("vg_style") as AnimStyle | null; if (s && STYLE_LIST.some(x => x.id === s)) setStyleState(s);
      const l = load("vg_level"); if (l === "off" || l === "subtle" || l === "rich") setOverride(l);
    }
  }, []);
  // The shop style is the one saved in admin; the Animation Lab (?lab=1) can override it on this device only.
  const style: AnimStyle = labStyle ?? (shopStyle && STYLE_LIST.some(x => x.id === shopStyle) ? shopStyle : DEFAULT_STYLE);
  const base: AnimLevel = override ?? level;
  const eff: AnimLevel = base === "rich" && low ? "subtle" : base;
  useEffect(() => { if (labOn) document.documentElement.setAttribute("data-anim", eff); }, [labOn, eff]);
  const value: Value = {
    level: eff, style, labOn, adminLevel: level,
    setStyle: s => { setStyleState(s); store("vg_style", s); },
    setLevel: l => { setOverride(l); store("vg_level", l); },
  };
  // reducedMotion="user": visitors who asked their device for less motion get no movement (only gentle fades).
  return <Ctx.Provider value={value}><MotionConfig reducedMotion="user">{children}</MotionConfig>{labOn && <AnimLab />}</Ctx.Provider>;
}
