"use client";
import { useEffect, useState } from "react";
import { ArrowUp } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useAnimLevel } from "./AnimProvider";
/** A small button that appears after scrolling down and glides back to the top. */
export default function BackToTop() {
  const level = useAnimLevel(); const [show, setShow] = useState(false);
  useEffect(() => { const on = () => setShow(window.scrollY > 700); on(); window.addEventListener("scroll", on, { passive: true }); return () => window.removeEventListener("scroll", on); }, []);
  const d = level === "off" ? 0 : 0.25;
  return <AnimatePresence>{show && <motion.button key="top" type="button" aria-label="Back to top" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: d }}
    onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches || level === "off" ? "auto" : "smooth" })}
    className="fixed bottom-24 right-5 z-40 grid h-11 w-11 place-items-center rounded-full border border-forest/15 bg-white text-forest shadow-lift hover:bg-forest hover:text-onforest md:bottom-24"><ArrowUp size={18} /></motion.button>}</AnimatePresence>;
}
