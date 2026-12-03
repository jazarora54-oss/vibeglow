"use client";
import { useEffect } from "react";
import { animate, useReducedMotion } from "motion/react";
import { useAnimLevel } from "./AnimProvider";
/** Draws a copy of the product picture flying into the bag icon (the element marked data-cart-icon), then announces the landing so the bag can bounce. Pure decoration: the cart itself was already updated. */
export default function FlyToCart() {
  const level = useAnimLevel(); const reduce = useReducedMotion();
  useEffect(() => {
    if (level === "off") return;
    const land = () => window.dispatchEvent(new Event("vg:land"));
    const on = (e: Event) => {
      const { el, rect } = (e as CustomEvent<{ el: Element | null; rect: { x: number; y: number; w: number; h: number } | null }>).detail;
      const bag = [...document.querySelectorAll("[data-cart-icon]")].find(b => (b as HTMLElement).offsetParent !== null);
      if (reduce || !el || !rect || !bag) { setTimeout(land, 250); return; }
      const t = bag.getBoundingClientRect(); const pic = (el instanceof HTMLImageElement || el instanceof SVGElement ? el : el.querySelector("img, svg")) as Element | null;
      if (!pic) { setTimeout(land, 250); return; }
      const clone = pic.cloneNode(true) as HTMLElement;
      const side = Math.min(rect.w, rect.h, 170);
      Object.assign(clone.style, { position: "fixed", left: `${rect.x + rect.w / 2 - side / 2}px`, top: `${rect.y + rect.h / 2 - side / 2}px`, width: `${side}px`, height: `${side}px`, margin: "0", objectFit: "contain", zIndex: "70", pointerEvents: "none", filter: "drop-shadow(0 10px 14px rgba(0,0,0,.25))" });
      clone.setAttribute("aria-hidden", "true"); clone.removeAttribute("id"); document.body.appendChild(clone);
      const dx = t.x + t.width / 2 - (rect.x + rect.w / 2), dy = t.y + t.height / 2 - (rect.y + rect.h / 2);
      const done = () => { clone.remove(); land(); };
      animate(clone, { x: dx, y: dy, scale: 0.12, opacity: [1, 1, 0.5] }, { duration: 0.8, ease: [0.5, 0, 0.75, 0.3] }).then(done, done);
    };
    window.addEventListener("vg:fly", on); return () => window.removeEventListener("vg:fly", on);
  }, [level, reduce]);
  return null;
}
