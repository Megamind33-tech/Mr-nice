import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { SiteHeader } from "@/components/site-header";
import { getDb, schema as S } from "@/db";
import { formatMoney, parseMajor } from "@/lib/billing/rules";
import { feeBreakdown, TRANSACTION_MODELS, type TransactionModel } from "@/lib/demand";
import { industryDemand } from "@/lib/demand-data";
import { visitorRegion } from "@/lib/region";
import { percentLabel, type FeeKind } from "@/lib/sponsor";
import { feeRate } from "@/lib/sponsorship-data";
import { needLabel } from "@/lib/supply";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `GSN for business | ${BRAND.name}` };

export default function Industry({ params, searchParams }: PageProps<"/business/[key]">) {
  return <div className="min-h-screen bg-[#f5f6f1] text-black"><SiteHeader /><Suspense fallback={<p className="mx-auto max-w-5xl px-5 py-10 text-black/60">Loading...</p>}><Body params={params} searchParams={searchParams} /></Suspense></div>;
}

async function Body({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  const { key } = await params;
  const [t] = await (await getDb()).select().from(S.industryTemplates).where(eq(S.industryTemplates.key, key));
  if (!t || !t.active) notFound();
  const sp = await searchParams;
  const region = await visitorRegion();
  const currency = /^[A-Z]{3}$/.test(String(sp.currency ?? "")) ? String(sp.currency) : region.currency;
  const [demand, bp] = await Promise.all([industryDemand(t.needKinds), feeRate(t.feeKind as FeeKind)]);
  const amount = sp.amount ? parseMajor(String(sp.amount), currency) : null;
  const calc = amount ? feeBreakdown(amount, bp) : null;
  return (
    <main className="mx-auto grid max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[1.4fr_1fr]">
      <article>
        <Link href="/business" className="text-sm underline">All industries</Link>
        <h1 className="mk-h mt-3 text-5xl md:text-6xl">{t.name}</h1>
        <p className="mt-3 text-lg">{t.offer}</p>
        <dl className="mt-6 grid gap-4 text-sm">
          <div><dt className="font-semibold">What your business gets</dt><dd className="mt-1 text-black/75">{t.businessBenefit}</dd></div>
          <div><dt className="font-semibold">What clubs and players get</dt><dd className="mt-1 text-black/75">{t.beneficiaryBenefit}</dd></div>
          <div><dt className="font-semibold">How it works</dt><dd className="mt-1 text-black/75">{TRANSACTION_MODELS[t.model as TransactionModel]}. Payments go through GSN and count only once the payment provider confirms them.</dd></div>
          <div><dt className="font-semibold">What you can measure</dt><dd className="mt-1 text-black/75">{t.metrics}</dd></div>
        </dl>
        {t.licensed && <p className="mt-6 border-l-4 border-amber-400 bg-amber-50 p-3 text-sm">Regulated industry: your listings must show your licence or registration number. GSN shows your offer; it does not quote, advise, underwrite or treat anyone.</p>}
        <section className="mt-8">
          <h2 className="mk-h text-3xl">Demand right now</h2>
          {t.needKinds.length ? <p className="mt-2"><b>{demand.needs}</b> open need{demand.needs === 1 ? "" : "s"} from <b>{demand.clubs}</b> club{demand.clubs === 1 ? "" : "s"} for {t.needKinds.map(needLabel).join(" and ").toLowerCase()}. {t.needKinds.map((k) => <Link key={k} href={`/demand/${k}`} className="mr-2 underline">See {needLabel(k).toLowerCase()}</Link>)}</p>
            : <p className="mt-2 text-black/70">Clubs don&apos;t post needs for this industry; businesses reach them and their fans through ad campaigns and sponsorship.</p>}
        </section>
        <p className="mt-8"><Link href="/brands/register" className="mk-h inline-block bg-[#c9f53b] px-4 py-2 text-lg">Register your business</Link></p>
      </article>
      <aside className="h-fit border border-black/10 bg-white p-5">
        <h2 className="mk-h text-2xl">What GSN takes</h2>
        <p className="mt-1 text-sm text-black/65">{bp == null ? "No fee is set for this kind of payment right now." : `${percentLabel(bp)} of each payment, from the live fee rule. The payment provider's own fee is separate.`}</p>
        <form className="mt-4 grid gap-3" action={`/business/${t.key}`}>
          <label className="grid gap-1 text-sm font-semibold">Amount<input name="amount" inputMode="decimal" defaultValue={String(sp.amount ?? "")} placeholder="1000" className="h-11 border border-black/20 px-3 font-normal" /></label>
          <label className="grid gap-1 text-sm font-semibold">Currency<input name="currency" defaultValue={currency} maxLength={3} className="h-11 border border-black/20 px-3 font-normal uppercase" /></label>
          <button className="mk-h h-11 bg-[#14160f] text-lg text-white">Calculate</button>
        </form>
        {calc && <dl className="mt-4 grid grid-cols-2 gap-y-1 text-sm"><dt>Payment</dt><dd className="text-right tabular-nums">{formatMoney(calc.amount, currency)}</dd><dt>GSN fee</dt><dd className="text-right tabular-nums">{formatMoney(calc.fee, currency)}</dd><dt className="font-semibold">To the other side</dt><dd className="text-right font-semibold tabular-nums">{formatMoney(calc.net, currency)}</dd></dl>}
        {sp.amount && !calc && <p role="alert" className="mt-3 text-sm text-red-700">Enter the amount as a number, for example 1000.</p>}
      </aside>
    </main>
  );
}
