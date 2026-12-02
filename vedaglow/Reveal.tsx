"use client";
import { motion } from "motion/react";
import { ANIM, useAnimLevel } from "./AnimProvider";
const M = { div: motion.div, li: motion.li } as const;
/** Fades + slides its content up once, when it scrolls into view. `index` staggers neighbours (cards in a row). When animations are off it is a plain element. */
export default function Reveal({ children, index = 0, className, as = "div" }: { children: React.ReactNode; index?: number; className?: string; as?: "div" | "li" }) {
  const level = useAnimLevel();
  if (level === "off") { const T = as; return <T className={className}>{children}</T>; }
  const a = ANIM[level]; const T = M[as];
  return <T className={className} initial={{ opacity: 0, y: a.y }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "0px 0px -6% 0px" }}
    transition={{ duration: a.dur, delay: Math.min(index % 6, 5) * a.stagger, ease: [0.22, 1, 0.36, 1] }}>{children}</T>;
}
