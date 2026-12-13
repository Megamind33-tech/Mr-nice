import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { MkHeader, MkFooter } from "@/components/marketing";

export type Feature = { t: string; b: string };
export type Audience = {
  title: string; lead: string; img: StaticImageData; imgAlt: string; imgPos?: string;
  cta: { label: string; href: string }; second?: { label: string; href: string };
  features: Feature[]; steps: string[]; costs: string;
};

/** A page for one kind of member: what they get, how they start and what it costs. Same layout for every audience. */
export function AudiencePage({ a }: { a: Audience }) {
  return (
    <main className="mk bg-white text-black">
      <MkHeader />
      <section className="relative isolate overflow-hidden bg-[#06101f] text-white">
        <Image src={a.img} alt={a.imgAlt} fill priority sizes="100vw" className="-z-20 object-cover opacity-60" style={{ objectPosition: a.imgPos ?? "50% 40%" }} />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#06101f_0%,rgba(6,16,31,.85)_45%,rgba(6,16,31,.3)_100%)]" />
        <div className="mx-auto max-w-[90rem] px-5 py-20 md:py-28">
          <h1 className="mk-h max-w-3xl text-5xl md:text-7xl">{a.title}</h1>
          <p className="mt-6 max-w-2xl text-lg text-white/75 md:text-xl">{a.lead}</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Link href={a.cta.href} className="inline-flex min-h-14 items-center gap-3 rounded-xl bg-[#c9f53b] px-8 text-lg font-semibold text-black hover:bg-white">{a.cta.label}<ArrowRight className="size-5" aria-hidden /></Link>
            {a.second && <Link href={a.second.href} className="inline-flex min-h-14 items-center rounded-xl border border-white/30 px-7 text-lg font-medium hover:bg-white/10">{a.second.label}</Link>}
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-[90rem] px-5 py-20">
        <h2 className="mk-h text-4xl md:text-5xl">What you get</h2>
        <ul className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">{a.features.map((f) => (
          <li key={f.t} className="rounded-2xl bg-[#f4f5ef] p-6"><Check className="size-6 text-[#1b8a3a]" aria-hidden /><h3 className="mt-4 text-lg font-semibold">{f.t}</h3><p className="mt-2 text-[15px] text-black/65">{f.b}</p></li>))}</ul>
      </section>
      <section className="bg-[#f4f5ef]"><div className="mx-auto grid max-w-[90rem] gap-12 px-5 py-20 lg:grid-cols-2">
        <div><h2 className="mk-h text-4xl md:text-5xl">How to start</h2>
          <ol className="mt-8 space-y-5">{a.steps.map((s, i) => <li key={s} className="flex gap-4"><span className="mk-h grid size-10 shrink-0 place-items-center rounded-full bg-black text-lg text-white">{i + 1}</span><span className="pt-1.5 text-lg">{s}</span></li>)}</ol></div>
        <div className="self-start rounded-[2rem] bg-white p-8 md:p-10"><h2 className="mk-h text-3xl">What it costs</h2><p className="mt-4 text-lg text-black/70">{a.costs}</p>
          <div className="mt-8 flex flex-wrap items-center gap-4"><Link href={a.cta.href} className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-black px-6 font-semibold text-white hover:bg-[#c9f53b] hover:text-black">{a.cta.label}<ArrowRight className="size-4" aria-hidden /></Link><Link href="/pricing" className="font-semibold underline">See all prices</Link></div></div>
      </div></section>
      <MkFooter />
    </main>
  );
}
