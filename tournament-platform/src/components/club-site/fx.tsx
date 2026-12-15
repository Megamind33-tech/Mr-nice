"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isYear = (t: string) => /^(18|19|20)\d\d$/.test(t.trim());

function countUp(el: HTMLElement) {
  const raw = el.textContent ?? "", m = raw.match(/^([^\d-]*)(\d[\d,.]*)(.*)$/);
  if (!m || isYear(raw) || reduced()) return;
  const target = parseFloat(m[2].replace(/,/g, "")), dec = m[2].includes(".") ? m[2].split(".")[1].length : 0, comma = m[2].includes(",");
  const start = performance.now(), dur = 1400;
  const tick = (t: number) => {
    const k = Math.min(1, (t - start) / dur), v = target * (1 - Math.pow(1 - k, 3));
    el.textContent = `${m[1]}${comma ? v.toLocaleString("en-US", { maximumFractionDigits: dec, minimumFractionDigits: dec }) : v.toFixed(dec)}${m[3]}`;
    if (k < 1) requestAnimationFrame(tick); else el.textContent = raw;
  };
  el.textContent = `${m[1]}0${m[3]}`; requestAnimationFrame(tick);
}

/**
 * The motion layer of a club site: sections fade and rise as they scroll into view, photos drift, numbers count up.
 * Content is fully visible without it (no script, reduced motion, or the editor). Anything on screen when it appears
 * is shown at once instead of animating, and sections that stream in later are picked up as they arrive.
 */
export function Fx() {
  const path = usePathname();
  useEffect(() => {
    const root = document.documentElement, motion = !reduced(), vh = window.innerHeight;
    const seen = new WeakSet<Element>(), paras = new Set<HTMLElement>();
    const reveal = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.setAttribute("data-in", ""); reveal.unobserve(e.target); } }), { rootMargin: "0px 0px -12% 0px", threshold: 0.08 });
    const counters = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { counters.unobserve(e.target); countUp(e.target as HTMLElement); } }), { threshold: 0.6 });
    let raf = 0;
    const drift = () => { raf = 0; paras.forEach((el) => { if (!el.isConnected) { paras.delete(el); return; } const r = el.parentElement!.getBoundingClientRect(); if (r.bottom < 0 || r.top > window.innerHeight) return; el.style.transform = `translate3d(0, ${((r.top + r.height / 2 - window.innerHeight / 2) * -parseFloat(el.dataset.parallax ?? "0")).toFixed(1)}px, 0)`; }); };
    const tick = () => { if (!raf) raf = requestAnimationFrame(drift); };
    const scan = (scope: ParentNode) => {
      scope.querySelectorAll<HTMLElement>("[data-count]").forEach((el) => { if (!seen.has(el)) { seen.add(el); counters.observe(el); } });
      if (!motion) return;
      scope.querySelectorAll<HTMLElement>("[data-anim]").forEach((el) => {
        if (seen.has(el)) return; seen.add(el);
        el.querySelectorAll(":scope > :is(ul,ol,.grid,.fx-rail) > *").forEach((c, i) => (c as HTMLElement).style.setProperty("--i", String(Math.min(i, 8))));
        if (el.getBoundingClientRect().top < vh * 0.9) el.setAttribute("data-in", ""); else reveal.observe(el);
      });
      scope.querySelectorAll<HTMLElement>("[data-parallax]").forEach((el) => { if (!seen.has(el)) { seen.add(el); paras.add(el); } });
      tick();
    };
    scan(document);
    if (motion) root.classList.add("fx-on");
    const watch = new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n instanceof HTMLElement) { scan(n); if (n.hasAttribute("data-anim") && !seen.has(n)) scan(n.parentElement ?? document); } })));
    watch.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("scroll", tick, { passive: true }); window.addEventListener("resize", tick);
    return () => { watch.disconnect(); reveal.disconnect(); counters.disconnect(); window.removeEventListener("scroll", tick); window.removeEventListener("resize", tick); root.classList.remove("fx-on"); };
  }, [path]);
  return null;
}
