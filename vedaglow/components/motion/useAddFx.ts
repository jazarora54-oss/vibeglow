"use client";
import { useCart } from "@/components/CartProvider";
import { flyToCart } from "@/lib/cartFx";
import { useAnimLevel } from "./AnimProvider";
/** Call with the result of addToCart(): does nothing unless the cart really took the item. With animations on: picture flies to the bag, a confirmation appears, then the cart drawer slides in. With animations off the site behaves exactly as before. */
export function useAddFx() {
  const level = useAnimLevel(); const { setMiniOpen, notify } = useCart();
  return (ok: boolean, from?: Element | null) => {
    if (level === "off") return;
    if (!ok) { notify("Your cart already has all the stock we have of this item."); return; }
    flyToCart(from ?? null); notify("Added to your cart.");
    setTimeout(() => setMiniOpen(true), from ? 950 : 350);
  };
}
