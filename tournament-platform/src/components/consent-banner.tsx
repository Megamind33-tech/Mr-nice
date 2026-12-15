"use client";
import { useEffect, useState } from "react";
import { ATTR_COOKIE, CONSENT_COOKIE, fromQuery } from "@/lib/consent";

const get = (n: string) => document.cookie.split("; ").find((c) => c.startsWith(n + "="))?.slice(n.length + 1);
const set = (n: string, v: string, days: number) => { document.cookie = `${n}=${v}; Max-Age=${days * 86400}; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`; };
declare global { interface Window { fbq?: ((...a: unknown[]) => void) & { callMethod?: unknown; queue?: unknown[]; loaded?: boolean; version?: string; push?: unknown }; _fbq?: unknown } }

function loadPixel(id: string) {
  if (window.fbq) return;
  const f = (...a: unknown[]) => { (f as unknown as { queue: unknown[] }).queue.push(a); };
  const fq = f as unknown as NonNullable<Window["fbq"]>;
  fq.queue = []; fq.loaded = true; fq.version = "2.0"; fq.push = f; window.fbq = fq; window._fbq = fq;
  const s = document.createElement("script"); s.async = true; s.src = "https://connect.facebook.net/en_US/fbevents.js"; document.head.appendChild(s);
  window.fbq("init", id); window.fbq("track", "PageView");
}

/**
 * Asks once whether campaign tracking is allowed. Until a visitor says yes, no Meta script loads and no campaign is remembered.
 * The choice is kept for a year and can be changed from the footer link on any page that shows this banner.
 */
export function ConsentBanner({ pixelId }: { pixelId?: string }) {
  const [choice, setChoice] = useState<"granted" | "denied" | "none" | null>(null);
  useEffect(() => {
    const c = get(CONSENT_COOKIE);
    const v = c === "granted" || c === "denied" ? c : "none";
    // The choice lives in a cookie, which only the browser can read, so it is read once after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setChoice(v);
    if (v === "granted") apply(pixelId);
  }, [pixelId]);
  function apply(id?: string) {
    const a = fromQuery(new URLSearchParams(location.search));
    if (a) set(ATTR_COOKIE, encodeURIComponent(JSON.stringify(a)), 30);
    if (id) loadPixel(id);
  }
  function answer(v: "granted" | "denied") {
    set(CONSENT_COOKIE, v, 365);
    if (v === "granted") apply(pixelId); else set(ATTR_COOKIE, "", 0);
    setChoice(v);
  }
  if (choice !== "none") return null;
  return (
    <>
    <div aria-hidden className="h-52 sm:h-28" />
    <div role="dialog" aria-label="Cookies and campaign tracking" className="fixed inset-x-0 bottom-0 z-50 border-t border-black/15 bg-white p-4 text-sm text-black shadow-lg">
      <div className="mx-auto flex max-w-3xl flex-col gap-3 sm:flex-row sm:items-center">
        <p className="min-w-0 flex-1">May we remember which campaign brought you here and measure sign-ups with Meta? Without a yes, GSN works the same and nothing is shared with Meta.</p>
        <div className="flex gap-2"><button onClick={() => answer("denied")} className="h-11 flex-1 border border-black/30 px-5 font-semibold sm:flex-none">No thanks</button><button onClick={() => answer("granted")} className="h-11 flex-1 bg-[#14160f] px-5 font-semibold text-white sm:flex-none">Allow</button></div>
      </div>
    </div>
    </>
  );
}
