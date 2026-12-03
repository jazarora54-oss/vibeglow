"use client";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useAnimationControls } from "motion/react";
import { useAnimLevel } from "@/components/motion/AnimProvider";
import { usePathname } from "next/navigation";
import Link from "next/link";
import SiteLogo, { type LogoProps } from "./SiteLogo";
import { Search, User, Heart, ShoppingCart, Menu, X } from "lucide-react";
import SearchBox from "./SearchBox";
import Navigation, { navItemsFrom, type NavCat } from "./Navigation";
import { useCart } from "@/components/CartProvider";
import { money } from "@/lib/format";
const Badge = ({ n }: { n: number }) => { const level = useAnimLevel();
  if (n <= 0) return null;
  return <span className="absolute -right-2 -top-2 grid h-5 w-5 place-items-center overflow-hidden rounded-full bg-forest text-[11px] font-bold text-onforest">
    {level === "off" ? n : <AnimatePresence mode="popLayout" initial={false}><motion.span key={n} initial={{ y: "80%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "-80%", opacity: 0 }} transition={{ duration: 0.25 }}>{n}</motion.span></AnimatePresence>}</span>; };
/** The bag icon: bounces when a product lands in it (see FlyToCart). */
const Bag = () => { const level = useAnimLevel(); const ctl = useAnimationControls();
  useEffect(() => { if (level === "off") return; const on = () => { ctl.start({ scale: [1, 1.28, 0.92, 1], rotate: [0, -10, 7, 0], transition: { duration: 0.55 } }); }; window.addEventListener("vg:land", on); return () => window.removeEventListener("vg:land", on); }, [level, ctl]);
  return <motion.span data-cart-icon animate={ctl} className="inline-flex"><ShoppingCart size={24} strokeWidth={1.5} /></motion.span>; };
export default function Header({ categories = [], logo }: { categories?: NavCat[]; logo?: LogoProps }) {
  const navItems = navItemsFrom(categories);
  const [open, setOpen] = useState(false); const [q, setQ] = useState(false);
  const level = useAnimLevel(); const d = level === "off" ? 0 : 0.35; const { count, subtotal, wishlist, setMiniOpen } = useCart(); const path = usePathname(); const onCartPage = path === "/cart" || path === "/checkout";
  return (
    <header className="sticky top-0 z-40 bg-cream shadow-sm transition-shadow duration-300">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2 sm:px-6 lg:gap-8">
        <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu /></button>
        <Link href="/" aria-label="VEDAGLOW home" className="vg-rise mx-auto shrink-0 lg:mx-0"><SiteLogo {...logo} /></Link>
        <SearchBox className="hidden flex-1 lg:block" />
        <div className="flex items-center gap-4 sm:gap-6">
          <button className="lg:hidden" onClick={() => setQ(!q)} aria-label="Search"><Search size={22} /></button>
          <Link href="/account" className="flex items-center gap-2" aria-label="My account"><User size={24} strokeWidth={1.5} /><span className="hidden text-xs leading-tight xl:block">My Account<br /><span className="text-ink/60">Sign in / Register</span></span></Link>
          <Link href="/wishlist" className="relative flex items-center gap-2" aria-label="Wishlist"><Heart size={24} strokeWidth={1.5} /><Badge n={wishlist.length} /><span className="hidden text-xs xl:block">Wishlist</span></Link>
          {(() => { const inner = <><Bag /><Badge n={count} /><span className="hidden text-xs leading-tight xl:block">Cart<br /><b>{money(subtotal)}</b></span></>;
            return onCartPage ? <Link href="/cart" className="relative flex items-center gap-2" aria-label={`Cart, ${count} items`}>{inner}</Link> : <button type="button" onClick={() => setMiniOpen(true)} className="relative flex items-center gap-2" aria-label={`Open cart, ${count} items`} aria-haspopup="dialog">{inner}</button>; })()}
        </div>
      </div>
      <AnimatePresence initial={false}>{q && <motion.div key="msearch" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: d * 0.7 }} className="px-4 pb-3 lg:hidden"><SearchBox autoFocus onDone={() => setQ(false)} /></motion.div>}</AnimatePresence>
      <Navigation items={navItems} />
      <AnimatePresence>{open && <motion.div key="mmenu" className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 1 }} animate={{ opacity: 1 }} exit={{ opacity: 1 }} transition={{ duration: d }}><motion.div className="absolute inset-0 bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: d }} onClick={() => setOpen(false)} />
        <motion.div className="absolute inset-y-0 left-0 w-72 bg-forest p-5 text-onforest" initial={{ x: "-100%" }} animate={{ x: 0 }} exit={{ x: "-100%" }} transition={{ duration: d, ease: [0.22, 1, 0.36, 1] }}><button onClick={() => setOpen(false)} aria-label="Close menu" className="mb-4"><X /></button>
          <ul>{navItems.map((n, k) => <motion.li key={n.label} initial={level === "off" ? false : { opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.35, delay: level === "off" ? 0 : 0.12 + k * 0.04 }}><Link onClick={() => setOpen(false)} href={n.href} className="block border-b border-white/10 py-3 text-sm font-semibold tracking-wide">{n.label}</Link></motion.li>)}</ul></motion.div></motion.div>}</AnimatePresence>
    </header>
  );
}
