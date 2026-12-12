import type { ReactNode } from "react";

/** Photo-led page hero: a backdrop photo (an upload or a stock scene), dark wash for legible type, content at the bottom. */
export function SceneHero({ src, children, aside }: { src: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="relative isolate overflow-hidden rounded-lg bg-[#14160f] text-white">
      {/* eslint-disable-next-line @next/next/no-img-element -- uploaded or static scene photo */}
      <img src={src} alt="" className="absolute inset-0 -z-10 size-full object-cover" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-black/90 via-black/65 to-black/15" />
      <div className="flex flex-wrap items-end gap-5 px-5 pb-6 pt-12 sm:px-8 sm:pt-20">
        <div className="min-w-0 flex-1">{children}</div>
        {aside && <div className="flex flex-wrap gap-2">{aside}</div>}
      </div>
    </section>
  );
}
