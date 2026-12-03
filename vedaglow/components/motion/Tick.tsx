"use client";
import { AnimatePresence, motion } from "motion/react";
import { useAnimLevel } from "./AnimProvider";
/** Shows a number/price; when it changes the old value slides out and the new one slides in. Plain text when animations are off. */
export default function Tick({ value, className }: { value: string | number; className?: string }) {
  const level = useAnimLevel();
  if (level === "off") return <span className={className}>{value}</span>;
  return <span className={`inline-flex overflow-hidden align-bottom ${className ?? ""}`}><AnimatePresence mode="popLayout" initial={false}>
    <motion.span key={String(value)} initial={{ y: "70%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "-70%", opacity: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>{value}</motion.span>
  </AnimatePresence></span>;
}
