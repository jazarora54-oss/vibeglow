import type { Metadata } from "next";
import Link from "next/link";
import { LayoutDashboard, Package, Image as Img, Ticket, ShoppingBag, Tag, FileText, HelpCircle, Mail, Settings, ExternalLink, LogOut, Percent, Megaphone, History, Tags, Star, Palette, LayoutList, BarChart3, CreditCard, ShieldCheck, Users, Boxes, Sparkles, Settings2 } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { serverClient } from "@/lib/supabase/server";
import AdminSetup from "@/components/admin/AdminSetup";
import { signOut } from "./actions";
export const metadata: Metadata = { title: "VEDAGLOW Admin", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
const nav = [{ href: "/admin", label: "Dashboard", I: LayoutDashboard }, { href: "/admin/products", label: "Products", I: Package }, { href: "/admin/inventory", label: "Inventory", I: Boxes }, { href: "/admin/ai-product", label: "AI Product Creator", I: Sparkles }, { href: "/admin/banner-studio", label: "Banner Studio", I: Sparkles }, { href: "/admin/category-design", label: "Category Design", I: Palette }, { href: "/admin/social", label: "Social Media", I: Megaphone }, { href: "/admin/banners", label: "Banners", I: Img }, { href: "/admin/coupons", label: "Coupons", I: Ticket }, { href: "/admin/categories", label: "Categories", I: Tags }, { href: "/admin/reviews", label: "Reviews", I: Star }, { href: "/admin/customers", label: "Customers", I: Users }, { href: "/admin/business-email", label: "Business Email", I: Settings2 }, { href: "/admin/emails", label: "Emails", I: Mail }, { href: "/admin/subscribers", label: "Subscribers", I: Mail }, { href: "/admin/systeme", label: "Systeme.io", I: Megaphone }, { href: "/admin/deals", label: "Deals & Sales", I: Percent }, { href: "/admin/brand", label: "Brand & Logo", I: Palette }, { href: "/admin/homepage", label: "Homepage", I: LayoutList }, { href: "/admin/promo", label: "Popup & Top bar", I: Megaphone }, { href: "/admin/payments", label: "Payments", I: CreditCard }, { href: "/admin/orders", label: "Orders", I: ShoppingBag }, { href: "/admin/offers", label: "Offers", I: Tag }, { href: "/admin/messages", label: "Messages", I: Mail }, { href: "/admin/pages", label: "Pages", I: FileText }, { href: "/admin/faqs", label: "FAQs & Chat", I: HelpCircle }, { href: "/admin/activity", label: "Activity log", I: History }, { href: "/admin/google", label: "Google & Analytics", I: BarChart3 }, { href: "/admin/security", label: "Security (2-step)", I: ShieldCheck }, { href: "/admin/settings", label: "Settings", I: Settings }];
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured) return <div className="min-h-screen bg-cream"><AdminSetup /></div>;
  const { data: { user } } = await serverClient().auth.getUser();
  if (!user) return <div className="min-h-screen bg-cream">{children}</div>; // login page
  const { data: aal } = await serverClient().auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") return <div className="min-h-screen bg-cream">{children}</div>; // password OK, waiting for the 6-digit code
  return (
    <div className="min-h-screen bg-cream text-ink lg:flex">
      <aside className="print:hidden bg-forest text-onforest lg:sticky lg:top-0 lg:h-screen lg:w-60 lg:shrink-0 lg:overflow-y-auto lg:overscroll-contain">
        <div className="flex items-center justify-between px-5 py-4 lg:block"><p className="font-display text-2xl font-semibold tracking-wide">VEDAGLOW</p><p className="hidden text-xs text-onforest/60 lg:block">Admin panel</p></div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:block lg:space-y-1 lg:overflow-visible">
          {nav.filter(n => n.href !== "/admin/ai-product" && n.href !== "/admin/banner-studio").map(({ href, label, I }) => <Link key={href} href={href} className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-onforest/10"><I size={18} />{label}</Link>)}
          <Link href="/" target="_blank" className="flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-onforest/10"><ExternalLink size={18} />View website</Link>
          <form action={signOut}><button type="submit" className="flex w-full shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium hover:bg-onforest/10"><LogOut size={18} />Sign out</button></form>
        </nav>
      </aside>
      <div className="min-w-0 flex-1 p-4 sm:p-8">{children}</div>
    </div>
  );
}
