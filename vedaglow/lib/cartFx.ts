/** Tells <FlyToCart/> that something was really added to the cart: the product picture flies to the bag, then the bag bounces. `from` may be null (the bag still bounces). */
export function flyToCart(from: Element | null | undefined) {
  if (typeof window === "undefined") return;
  const r = from?.getBoundingClientRect();
  window.dispatchEvent(new CustomEvent("vg:fly", { detail: { el: from ?? null, rect: r && r.width > 8 && r.height > 8 ? { x: r.x, y: r.y, w: r.width, h: r.height } : null } }));
}
