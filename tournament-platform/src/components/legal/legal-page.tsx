import Link from "next/link";
import { MkHeader, MkFooter } from "@/components/marketing";
import { LEGAL } from "@/lib/brand";

/** Shared frame for the Terms, Privacy and Credits pages: one readable column with a contents list. */
export function LegalPage({ title, intro, sections, children }: { title: string; intro: React.ReactNode; sections?: { id: string; t: string }[]; children: React.ReactNode }) {
  return (
    <main className="mk bg-white text-black">
      <MkHeader />
      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-14 lg:grid-cols-[14rem_1fr]">
        {sections && <nav aria-label="On this page" className="hidden lg:block"><ol className="sticky top-24 space-y-2 text-sm text-black/60">{sections.map((s, i) => <li key={s.id}><a href={`#${s.id}`} className="hover:text-black">{i + 1}. {s.t}</a></li>)}</ol></nav>}
        <article className="legal max-w-3xl">
          <h1 className="mk-h text-5xl">{title}</h1>
          <p className="mt-3 text-sm text-black/50">Last updated {LEGAL.updated}</p>
          <div className="mt-6 text-lg text-black/70">{intro}</div>
          {children}
          <p className="mt-14 border-t border-black/10 pt-6 text-sm text-black/55">Questions? Write to <a href={`mailto:${LEGAL.contactEmail}`} className="underline">{LEGAL.contactEmail}</a>. See also our <Link href="/terms" className="underline">Terms</Link>, <Link href="/privacy" className="underline">Privacy policy</Link> and <Link href="/credits" className="underline">Credits</Link>.</p>
        </article>
      </div>
      <MkFooter />
    </main>
  );
}

export function Sec({ id, n, t, children }: { id: string; n: number; t: string; children: React.ReactNode }) {
  return <section id={id} className="mt-12 scroll-mt-24"><h2 className="text-2xl font-bold">{n}. {t}</h2><div className="mt-4 space-y-4 text-[17px] leading-relaxed text-black/75 [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-2">{children}</div></section>;
}
