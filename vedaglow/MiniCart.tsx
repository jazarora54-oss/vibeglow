"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useAnimLevel } from "@/components/motion/AnimProvider";
import Tick from "@/components/motion/Tick";
import { lineKey, useCart } from "@/components/CartProvider";
import QuantitySelector from "@/components/product/QuantitySelector";
import { cartSummary } from "@/lib/cart/cartCalculations";
import { money } from "@/lib/format";
import CartThumb from "./CartThumb"; import ShippingProgress from "./ShippingProgress";
export default function MiniCart() {
  const { miniOpen, setMiniOpen, items, coupon, count, setQuantity, removeItem, notify, shipCfg, deals } = useCart(); const closeRef = useRef<HTMLButtonElement>(null); const path = usePathname(); const level = useAnimLevel(); const d = level === "off" ? 0 : 0.42;
  useEffect(() => { setMiniOpen(false); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [path]);
  useEffect(() => {
    if (!miniOpen) return; closeRef.current?.focus(); const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    const on = (e: KeyboardEvent) => e.key === "Escape" && setMiniOpen(false); window.addEventListener("keydown", on);
    return () => { document.body.style.overflow = prev; window.removeEventListener("keydown", on); };
  }, [miniOpen, setMiniOpen]);
  const s = cartSummary(items, coupon, shipCfg, deals);
  const li = level === "off" ? {} : { layout: true, initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, x: 70 }, transition: { duration: 0.3 } };
  return (
    <AnimatePresence>{miniOpen && <motion.div key="mini-cart" className="fixed inset-0 z-[55]" initial={{ opacity: 1 }} animate={{ opacity: 1 }} exit={{ opacity: 1 }} transition={{ duration: d }}>
      <motion.div className="absolute inset-0 bg-black/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: d }} onClick={() => setMiniOpen(false)} aria-hidden="true" />
      <motion.aside initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }} transition={{ duration: d, ease: [0.22, 1, 0.36, 1] }} role="dialog" aria-modal="true" aria-label="Shopping cart" className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-cream shadow-lift">
        <div className="flex items-center justify-between border-b border-forest/10 px-5 py-4"><h2 className="font-display text-2xl font-semibold text-forest">Your Cart ({count})</h2>
          <button ref={closeRef} type="button" onClick={() => setMiniOpen(false)} aria-label="Close cart" className="grid h-10 w-10 place-items-center rounded-full hover:bg-forest-100"><X /></button></div>
        {!items.length ? <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center"><p className="text-ink/70">Your cart is empty.</p><Link href="/shop" className="rounded-lg bg-forest px-6 py-3 text-sm font-semibold text-onforest">CONTINUE SHOPPING</Link></div> : <>
          <ul className="relative flex-1 space-y-3 overflow-y-auto p-4"><AnimatePresence initial={false} mode="popLayout">{items.map(i => { const k = lineKey(i); return (
            <motion.li key={k} {...li} className="flex gap-3 rounded-xl bg-white p-3 shadow-card"><CartThumb item={i} className="h-16 w-16" />
              <div className="min-w-0 flex-1"><div className="flex justify-between gap-2"><Link href={`/product/${i.slug}`} className="truncate text-sm font-semibold text-forest">{i.name}</Link>
                <button type="button" onClick={() => { removeItem(k); notify("Item removed."); }} aria-label={`Remove ${i.name}`} className="text-ink/40 hover:text-red-700"><X size={16} /></button></div>
                {i.variant_label && <p className="text-xs text-ink/60">{i.variant_label}</p>}
                {(i.max_stock ?? 1) <= 0 ? <p className="mt-1 text-xs font-semibold text-red-700">⚠ OUT OF STOCK</p> : <div className="mt-1.5 flex items-center justify-between"><QuantitySelector value={i.quantity} max={i.max_stock ?? 99} onChange={q => setQuantity(k, q)} /><b className="text-sm"><Tick value={money(i.unit_price * i.quantity)} /></b></div>}
              </div></motion.li>); })}</AnimatePresence></ul>
          <div className="space-y-3 border-t border-forest/10 bg-white p-4"><ShippingProgress subtotal={s.subtotal} />
            <div className="flex justify-between text-lg"><span>Subtotal</span><b className="text-forest"><Tick value={money(s.subtotal)} /></b></div>
            {(s.deal_discount ?? 0) > 0 && <div className="flex justify-between text-sm font-semibold text-forest-500"><span>Sale savings</span><span>-<Tick value={money(s.deal_discount ?? 0)} /></span></div>}
            <div className="grid grid-cols-2 gap-3"><Link href="/cart" className="rounded-lg border-2 border-forest py-3 text-center text-sm font-semibold text-forest">VIEW CART</Link><Link href="/checkout" className="rounded-lg bg-forest py-3 text-center text-sm font-semibold text-onforest transition duration-200 hover:-translate-y-0.5 hover:shadow-lg">CHECKOUT</Link></div>
            <button type="button" onClick={() => setMiniOpen(false)} className="w-full text-center text-sm font-semibold text-forest underline-offset-4 hover:underline">Continue shopping</button></div></>}
      </motion.aside></motion.div>}</AnimatePresence>
  );
}
