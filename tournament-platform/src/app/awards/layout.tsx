import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { AW, Laurel, cond, foil, head } from "@/components/awards/ui";

export default function AwardsLayout({ children }: LayoutProps<"/awards">) {
  return (
    <div className="aw min-h-screen" style={{ background: AW.ground, color: AW.ivory }}>
      <style>{`
        .aw ::selection{background:#d8b25a;color:#1a1206}
        .aw-btn{transition:filter .2s ease, transform .2s ease}.aw-btn:hover{filter:brightness(1.08)}
        .aw-card{transition:border-color .25s ease, background-color .25s ease}.aw-card:hover{border-color:rgba(216,178,90,.7);background-color:#0e271e}
        @keyframes aw-rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
        .aw-rise{animation:aw-rise .9s cubic-bezier(.2,.7,.2,1) both}
        @media (prefers-reduced-motion: reduce){.aw-rise{animation:none}.aw-btn,.aw-card{transition:none}}
      `}</style>
      <header className="absolute inset-x-0 top-auto z-20">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-5">
          <Link href="/awards" className="flex items-center gap-2.5"><Laurel className="size-9" /><span className="text-2xl" style={head}><span style={foil}>{BRAND.name} Awards</span></span></Link>
          <nav className="flex items-center gap-5 text-sm" style={cond}>
            <Link href="/awards/winners" className="hover:underline">Past winners</Link>
            <Link href="/" className="hidden hover:underline sm:inline">{BRAND.name} home</Link>
            <Suspense fallback={null}><Account /></Suspense>
          </nav>
        </div>
      </header>
      {children}
      <footer style={{ borderTop: `1px solid ${AW.hair}` }}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-5 py-10 text-sm" style={{ color: AW.mist }}>
          <Laurel className="size-8" />
          <p className="max-w-3xl">The {BRAND.name} Awards are run by {BRAND.name}. Fans nominate, a panel shortlists, fans vote once per award, and a jury adds its share. Tallies stay hidden until the winners are announced.</p>
        </div>
      </footer>
    </div>
  );
}

async function Account() {
  await connection();
  const user = await getUser();
  return user ? <Link href="/me" className="hover:underline">My account</Link>
    : <Link href="/login?next=/awards" className="rounded-full px-4 py-2" style={{ border: `1px solid ${AW.line}`, color: AW.gold }}>Sign in</Link>;
}
