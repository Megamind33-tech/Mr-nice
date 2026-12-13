import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { SiteHeader } from "@/components/site-header";
import { FREE_CLUB, FREE_FAN, FREE_PLAYER, PlanCards } from "@/components/workspace/plan-cards";
import { CountryPick } from "@/components/workspace/country-pick";
import { buyerCountry, plansFor, pricedCountries } from "@/lib/billing/server";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Plans and prices | ${BRAND.name}`, description: "Free to join. Paid plans for players, fans and clubs who want more." };

export default function Pricing({ searchParams }: PageProps<"/pricing">) {
  return (
    <div className="min-h-screen bg-[#f5f6f1] text-black"><SiteHeader />
      <main className="mx-auto max-w-5xl px-5 py-12">
        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Free to join. Pay only for more.</h1>
        <p className="mt-2 max-w-2xl text-black/65">Everyone gets a channel, the feed, competitions and offers from sponsors for free. Paid plans add analytics and visibility. A plan never guarantees selection, a contract or a sponsorship.</p>
        <Suspense fallback={<p className="mt-8 text-sm text-black/55">Loading prices...</p>}><Plans searchParams={searchParams} /></Suspense>
        <p className="mt-10 text-xs text-black/50">Prices include any taxes charged by the payment provider. Plans are paid up front and do not renew by themselves: we remind you a week before the end. Ask for a refund from Plans and billing. Players under 18 cannot pay; a parent or guardian arranges it with the club. Safety, reporting and account security are always free.</p>
        <p className="mt-3 text-sm text-black/70">Players who can&apos;t pay can ask the <Link href="/access-fund" className="font-semibold underline">Player Access Fund</Link>, where donors and sponsors pay for their plans.</p>
      </main>
    </div>
  );
}

const AUDIENCES = [
  { key: "players", label: "Players", who: "player", free: FREE_PLAYER, line: "Get seen by clubs and sponsors, and make your channel yours." },
  { key: "fans", label: "Fans", who: "fan", free: FREE_FAN, line: "Back your club, get a supporter badge and the members-only lounges." },
  { key: "clubs", label: "Clubs", who: "club", free: FREE_CLUB, line: "Your own web address and a featured spot when sponsors search." },
] as const;

async function Plans({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  const sp = await searchParams;
  const country = await buyerCountry(sp.country);
  const a = AUDIENCES.find((x) => x.key === sp.for) ?? AUDIENCES[0];
  const [plans, countries] = await Promise.all([plansFor(a.who, country || null), pricedCountries()]);
  const href = (k: string) => `/pricing?for=${k}${country ? `&country=${country}` : ""}`;
  return (
    <>
      <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <nav aria-label="Plans for" className="inline-flex rounded-full bg-black/[0.06] p-1">
          {AUDIENCES.map((x) => <Link key={x.key} href={href(x.key)} scroll={false} aria-current={x.key === a.key ? "page" : undefined}
            className={`rounded-full px-5 py-2.5 text-[15px] font-semibold transition ${x.key === a.key ? "bg-black text-white" : "text-black/60 hover:text-black"}`}>{x.label}</Link>)}
        </nav>
        <CountryPick countries={countries} value={country} hidden={{ for: a.key }} />
      </div>
      <p className="mt-6 text-lg text-black/70">{a.line}</p>
      <div className="mt-5"><PlanCards free={a.free} plans={plans} country={country} /></div>
      <p className="mt-6 text-sm text-black/60">Already on a plan? <Link href="/billing" className="font-semibold text-black underline">Plans and billing</Link></p>
    </>
  );
}
