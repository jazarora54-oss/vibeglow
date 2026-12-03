"use client";
import { motion } from "motion/react";
import { ANIM, hiddenPose, useAnimLevel, useAnimStyle } from "./AnimProvider";
const M = { div: motion.div, li: motion.li } as const;
/** Fades + moves its content in once, when it scrolls into view, in the chosen style. `index` staggers neighbours (cards in a row). When animations are off it is a plain element. */
export default function Reveal({ children, index = 0, className, as = "div" }: { children: React.ReactNode; index?: number; className?: string; as?: "div" | "li" }) {
  const level = useAnimLevel(); const style = useAnimStyle();
  if (level === "off") { const T = as; return <T className={className}>{children}</T>; }
  const a = ANIM[level]; const T = M[as];
  const hidden = hiddenPose(style, a.y);
  const shown = Object.fromEntries(Object.keys(hidden).map(k => [k, k === "opacity" ? 1 : k === "scale" ? 1 : k === "filter" ? "blur(0px)" : k === "transformPerspective" ? 800 : 0]));
  const spring = style === "pop" ? { type: "spring" as const, stiffness: 260, damping: 15, delay: Math.min(index % 6, 5) * a.stagger } : { duration: a.dur, delay: Math.min(index % 6, 5) * a.stagger, ease: [0.22, 1, 0.36, 1] as [number, number, number, number] };
  // key: choosing another style in the Animation Lab restarts the reveal so the change is visible straight away.
  return <T key={`${style}-${level}`} className={className} initial={hidden} whileInView={shown} viewport={{ once: true, margin: "0px 0px -6% 0px" }} transition={spring}>{children}</T>;
}
