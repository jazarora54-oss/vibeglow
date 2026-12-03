"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { MotionConfig } from "motion/react";
/** Website animation level, chosen by the owner in admin -> Brand & Logo -> Animations. */
export type AnimLevel = "off" | "subtle" | "rich";
/** Strength of each level. "off" never animates. */
export const ANIM = {
  subtle: { y: 14, dur: 0.5, stagger: 0.04, kenBurns: 1.03 },
  rich: { y: 28, dur: 0.75, stagger: 0.08, kenBurns: 1.07 },
} as const;
const Ctx = createContext<AnimLevel>("subtle");
/** The level in force for this visitor (phones that are low-powered or in data-saver mode get "subtle" even if the owner chose "rich"). */
export const useAnimLevel = () => useContext(Ctx);
export default function AnimProvider({ level, children }: { level: AnimLevel; children: React.ReactNode }) {
  const [low, setLow] = useState(false);
  useEffect(() => {
    const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    setLow((n.hardwareConcurrency ?? 8) <= 2 || (n.deviceMemory ?? 8) <= 2 || n.connection?.saveData === true);
  }, []);
  const eff: AnimLevel = level === "rich" && low ? "subtle" : level;
  // reducedMotion="user": visitors who asked their device for less motion get no movement (only gentle fades).
  return <Ctx.Provider value={eff}><MotionConfig reducedMotion="user">{children}</MotionConfig></Ctx.Provider>;
}
