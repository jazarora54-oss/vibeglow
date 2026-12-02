"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, Heart } from "lucide-react";
import { motion } from "motion/react";
import type { Product } from "@/types";
import { discountPct, money } from "@/lib/format";
import { useCart } from "@/components/CartProvider";
import Stars from "@/components/ui/Stars";
import HoverSlider from "./HoverSlider";
import { shippingBadge } from "@/lib/shipping/rules";
import Reveal from "@/components/motion/Reveal";
import { useAnimLevel } from "@/components/motion/AnimProvider";
import { useAddFx } from "@/components/motion/useAddFx";
export default function ProductCard({ product, layout = "grid", index = 0 }: { product: Product; layout?: "grid" | "list"; index?: number }) {
  const list = layout === "list";
  const { addToCart, toggleWishlist, wishlist, shipCfg } = useCart(); const anim = useAnimLevel() !== "off"; const [added, setAdded] = useState(false); const addFx = useAddFx(); const ship = shippingBadge(product, shipCfg);
  const pct = discountPct(product); const liked = wishlist.includes(product.id);
  useEffect(() => { if (!added) return; const t = setTimeout(() => setAdded(false), 1700); return () => clearTimeout(t); }, [added]);
  // "Added" and the cart animation only happen when the cart really took the item (not when it already holds all the stock there is).
  const onAdd = (e: React.MouseEvent<HTMLElement>) => { const ok = addToCart(product); if (ok) setAdded(true); addFx(ok, e.currentTarget.closest("article")?.querySelector("img, svg[role='img']")); };
  return (
    <Reveal index={index} className="h-full">
    <article className={`group flex ${list ? "flex-row gap-4 sm:gap-6" : "flex-col"} rounded-2xl border border-forest/10 bg-white p-3 shadow-card transition-all duration-300 hover:-translate-y-1 hover:shadow-lift motion-reduce:transform-none sm:p-4 h-full`}>
      <div className={`relative ${list ? "w-32 shrink-0 sm:w-44" : ""}`}>
        {pct > 0 && <span className="vg-pop absolute left-0 top-0 rounded-md bg-red-700 px-2 py-0.5 text-xs font-semibold text-white">-{pct}%</span>}
        <button onClick={() => toggleWishlist(product.id)} aria-pressed={liked} aria-label={liked ? "Remove from wishlist" : "Add to wishlist"}
          className="absolute right-0 top-0 z-10 grid h-8 w-8 place-items-center rounded-full border border-forest/10 bg-white text-forest hover:text-red-700">
          <motion.span className="grid place-items-center" animate={anim && liked ? { scale: [1, 1.35, 1] } : { scale: 1 }} transition={{ duration: 0.35 }}><Heart size={16} className={liked ? "fill-red-700 text-red-700" : ""} /></motion.span>
        </button>
        <Link href={`/product/${product.slug}`} className="relative block"><div className={product.stock <= 0 ? "opacity-55 grayscale" : ""}><HoverSlider product={product} className="mx-auto h-40 w-full sm:h-48" /></div>
          {product.stock <= 0 && <span className="absolute inset-x-0 top-1/2 mx-auto w-fit -translate-y-1/2 rounded-full bg-ink/85 px-4 py-1.5 text-xs font-bold tracking-[0.14em] text-white shadow-lg">OUT OF STOCK</span>}
          {product.stock > 0 && product.stock <= 5 && <span className="absolute bottom-1 left-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">Only {product.stock} left</span>}</Link>
      </div>
      <div className={list ? "flex min-w-0 flex-1 flex-col justify-center" : "contents"}>
      <Link href={`/product/${product.slug}`} className="mt-3 text-sm font-semibold leading-snug hover:text-forest">{product.name}</Link>
      <p className="mt-0.5 text-xs text-ink/60">{product.short_description}</p>
      {product.review_count > 0 && <div className="mt-2"><Stars value={product.rating} count={product.review_count} /></div>}
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-lg font-bold text-forest">{money(product.price)}</span>
        {pct > 0 && <span className="text-xs text-ink/50 line-through">{money(product.compare_at_price!)}</span>}
      </div>
      <p className={`mt-1 text-xs ${ship.kind === "free" ? "font-semibold text-forest-500" : "text-ink/60"}`}>{ship.kind === "free" ? "🚚 " : ""}{ship.text}</p>
      <button onClick={onAdd} disabled={product.stock <= 0} className="mt-3 w-full disabled:cursor-not-allowed disabled:bg-ink/30 sm:disabled:hover:bg-ink/30 rounded-md bg-forest py-2.5 text-xs font-semibold tracking-wide text-onforest transition-colors hover:bg-forest-500">{product.stock <= 0 ? "OUT OF STOCK" : added ? <motion.span key="added" className="inline-flex items-center justify-center gap-1.5" initial={anim ? { opacity: 0, y: 6 } : false} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}><Check size={14} />ADDED</motion.span> : "ADD TO CART"}</button>
      </div>
    </article>
    </Reveal>
  );
}
