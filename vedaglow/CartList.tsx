import type { CartItem as Item } from "@/types";
import { lineKey } from "@/components/CartProvider";
import { AnimatePresence } from "motion/react";
import CartItem from "./CartItem";
export default function CartList({ items }: { items: Item[] }) { return <ul className="relative space-y-4"><AnimatePresence initial={false} mode="popLayout">{items.map(i => <CartItem key={lineKey(i)} item={i} />)}</AnimatePresence></ul>; }
