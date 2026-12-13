import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { AW, head } from "@/components/awards/ui";

export default function AwardsLayout({ children }: LayoutProps<"/awards">) {
  return (
    <div className="min-h-screen" style={{ background: AW.ground, color: AW.ivory }}>
      <header className="border-b" style={{ borderColor: AW.line }}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <Link href="/awards" className="text-3xl" style={head}>{BRAND.name} <span style={{ color: AW.brass }}>Awards</span></Link>
          <nav className="flex items-center gap-5 text-sm font-semibold">
            <Link href="/awards/winners" className="hover:underline">Past winners</Link>
            <Link href="/" className="hover:underline">{BRAND.name} home</Link>
            <Suspense fallback={null}><Account /></Suspense>
          </nav>
        </div>
      </header>
      {children}
      <footer className="border-t" style={{ borderColor: AW.line }}>
        <div className="mx-auto max-w-6xl px-5 py-8 text-sm" style={{ color: AW.sage }}>
          The {BRAND.name} Awards are run by {BRAND.name}. Fans nominate, a panel shortlists, fans vote once per award, and a jury adds its share. Tallies stay hidden until the winners are announced.
        </div>
      </footer>
    </div>
  );
}

async function Account() {
  await connection();
  const user = await getUser();
  return user ? <Link href="/me" className="hover:underline">My account</Link> : <Link href="/login?next=/awards" className="px-3 py-1.5" style={{ border: `1px solid ${AW.brass}`, color: AW.brass }}>Sign in</Link>;
}
