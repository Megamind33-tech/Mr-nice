"use client";
import Image, { type StaticImageData } from "next/image";
import { useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";

export type Slide = { img: StaticImageData; alt: string; kicker: string; title: string; text: string; cta: string; href: string; pos?: string };

export function HeroSlider({ slides }: { slides: Slide[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const go = (n: number) => setI((n + slides.length) % slides.length);

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setI((v) => (v + 1) % slides.length), 7000);
    return () => clearInterval(t);
  }, [paused, slides.length]);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured"
      className="relative isolate h-[560px] overflow-hidden bg-[#0d0710] text-white md:h-[680px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {slides.map((s, n) => (
        <div key={s.title} aria-hidden={n !== i} className={`absolute inset-0 transition-opacity duration-700 ${n === i ? "opacity-100" : "pointer-events-none opacity-0"}`}>
          <Image src={s.img} alt={s.alt} fill priority={n === 0} sizes="100vw" className="object-cover" style={{ objectPosition: s.pos ?? "center" }} />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(13,7,16,0.95)_0%,rgba(13,7,16,0.75)_38%,rgba(13,7,16,0.1)_75%)]" />
          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#0d0710] to-transparent" />
          <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-center px-5 pt-24">
            <span className="mb-4 w-fit bg-[#ff2d78] px-3 py-1 text-sm font-bold uppercase tracking-widest">{s.kicker}</span>
            <h1 className="display max-w-3xl text-6xl sm:text-7xl md:text-9xl">{s.title}</h1>
            <p className="mt-5 max-w-xl text-lg text-white/85 md:text-xl">{s.text}</p>
            <div className="mt-8">
              <a href={s.href} className="inline-flex items-center gap-2 bg-[#00ff85] px-8 py-4 text-lg font-bold uppercase tracking-wide text-[#2a0a33] transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                {s.cta} <ArrowRight className="size-5" />
              </a>
            </div>
          </div>
        </div>
      ))}
      <div className="absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3">
        <button aria-label="Previous slide" onClick={() => go(i - 1)} className="flex size-10 items-center justify-center border border-white/40 hover:bg-white/15"><ChevronLeft className="size-5" /></button>
        <div className="flex gap-2">
          {slides.map((s, n) => (
            <button key={s.title} aria-label={`Slide ${n + 1}`} onClick={() => setI(n)} className={`h-2 transition-all ${n === i ? "w-8 bg-[#00ff85]" : "w-2 bg-white/50"}`} />
          ))}
        </div>
        <button aria-label="Next slide" onClick={() => go(i + 1)} className="flex size-10 items-center justify-center border border-white/40 hover:bg-white/15"><ChevronRight className="size-5" /></button>
      </div>
    </section>
  );
}
