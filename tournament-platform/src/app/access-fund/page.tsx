import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ShieldCheck } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { WsField, WsForm } from "@/components/workspace/forms";
import { giveToFund } from "@/app/actions/access-fund";
import { getUser } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { buyerCountry } from "@/lib/billing/server";
import { providersFor } from "@/lib/billing/providers";
import { formatMoney } from "@/lib/billing/rules";
import { FUND_CURRENCY } from "@/lib/access-fund";
import { fundSummary, grantablePlans } from "@/lib/access-fund-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Player Access Fund | ${BRAND.name}`, description: "Pay for player plans for players who can't afford them." };
const METHOD = { card: "Card", mobile_money: "Mobile money" } as const;

export default function AccessFund() {
  return (
    <div className="min-h-screen bg-[#f4f5ef] text-black"><SiteHeader />
      <main className="mx-auto max-w-2xl px-4 py-10">
        <h1 className="text-3xl font-bold tracking-tight">Player Access Fund</h1>
        <p className="mt-3 text-black/75">Some players can&apos;t pay for a player plan. Donors and sponsors give to this fund, and GSN uses it to pay for plans for players who ask. Players apply privately. We never publish their names or reasons.</p>
        <Suspense fallback={<p className="mt-8 text-sm text-black/55">Loading...</p>}><Body /></Suspense>
      </main>
    </div>
  );
}

async function Body() {
  await connection();
  const [sum, plans, user, country] = await Promise.all([fundSummary(), grantablePlans(), getUser(), buyerCountry(undefined)]);
  const providers = user ? await providersFor(country || null, FUND_CURRENCY, { includeSandbox: isAdminEmail(user.email) }) : [];
  const cheapest = plans.length ? Math.min(...plans.map((p) => p.monthMinor)) : null;
  return (
    <>
      <dl className="mt-8 grid grid-cols-3 gap-3 text-center">
        {([["In the fund", formatMoney(sum.balance, sum.currency)], ["Players helped", String(sum.players)], ["Months of plans paid", String(sum.months)]] as const).map(([k, v]) => (
          <div key={k} className="rounded-lg border border-black/10 bg-white p-3"><dt className="text-xs text-black/60">{k}</dt><dd className="mt-1 text-xl font-semibold">{v}</dd></div>))}
      </dl>
      {cheapest && <p className="mt-3 text-sm text-black/65">{formatMoney(cheapest, FUND_CURRENCY)} pays for one month of a player plan.</p>}
      <section className="mt-8 rounded-lg border border-black/10 bg-white p-5">
        <h2 className="mb-4 font-semibold">Give to the fund</h2>
        {!user ? <p className="text-sm"><Link href="/login?next=/access-fund" className="font-semibold underline">Sign in</Link> or <Link href="/signup?next=/access-fund" className="font-semibold underline">create a free account</Link> to give.</p>
          : !providers.length ? <p className="text-sm text-black/60">Payments in kwacha aren&apos;t open in your country yet.</p>
          : <WsForm action={giveToFund} submit="Give" pendingText="Starting payment...">
            <input type="hidden" name="country" value={country} />
            <WsField label="Amount (ZMW)" name="amount" inputMode="decimal" required placeholder="60" hint="From K10. All of it goes to the fund, less the payment provider's fee. GSN takes no commission." />
            <fieldset className="grid gap-2"><legend className="mb-1 text-[13px] font-semibold text-black/75">Pay with</legend>{providers.map((p, i) => (
              <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-md border border-black/15 bg-white p-3 has-[:checked]:border-[#14160f]">
                <input type="radio" name="provider" value={p.id} defaultChecked={i === 0} className="accent-black" />
                <span className="flex-1"><b className="font-semibold">{p.methods.map((m) => METHOD[m]).join(" or ")}</b><span className="block text-xs text-black/55">Processed securely by {p.name}.</span></span>
                {p.testMode && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">{p.mode === "sandbox" ? "Sandbox: admins only" : "Test mode"}</span>}</label>))}</fieldset>
          </WsForm>}
      </section>
      <div className="mt-6 flex gap-3 rounded-lg border border-black/10 bg-white p-4 text-sm text-black/70"><ShieldCheck className="size-5 shrink-0 text-emerald-700" />
        <p>Your gift counts once the payment provider confirms it. GSN administrators review each player&apos;s request, and a plan is paid for only when the fund holds enough to cover it.</p></div>
      <p className="mt-6 text-sm">Are you a player who can&apos;t pay? <Link href="/player/access-fund" className="font-semibold underline">Ask the fund</Link>.</p>
    </>
  );
}
