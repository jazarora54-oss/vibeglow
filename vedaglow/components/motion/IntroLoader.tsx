"use client";
import { useEffect } from "react";
import { Leaf } from "lucide-react";
/** A short branded welcome (logo, drifting leaves, golden light) that plays on the first page of a visit, about a second. The server skips it when the cookie below exists, so people moving around the shop never see it twice. Pure CSS, so it can never get stuck: see .vg-intro in globals.css. */
export default function IntroLoader({ children }: { children: React.ReactNode }) {
  useEffect(() => { try { document.cookie = "vg_intro=1; path=/; max-age=21600; SameSite=Lax"; } catch { /* cookies blocked: the intro just plays again next time */ } }, []);
  return <div className="vg-intro" aria-hidden="true">
    <span className="vg-intro-glow" />
    <Leaf className="vg-intro-leaf -translate-x-24 -translate-y-8" size={46} strokeWidth={1.2} style={{ animationDelay: ".05s" }} />
    <Leaf className="vg-intro-leaf translate-x-24 translate-y-6 scale-x-[-1]" size={38} strokeWidth={1.2} style={{ animationDelay: ".2s" }} />
    <div className="vg-intro-logo">{children}</div>
  </div>;
}
