import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Check, ShieldAlert } from "lucide-react";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { CheckoutForm } from "@/components/workspace/checkout-form";
import { CountryPick } from "@/components/workspace/country-pick";
import { getUser } from "@/lib/auth";
import { buyerCountry, plansFor, pricedCountries, subjectsFor } from "@/lib/billing/server";
import { providersFor } from "@/lib/billing/providers";
import { isAdminEmail } from "@/lib/admin";
import { FEATURES, formatMoney, INTERVALS, savingVsMonthly, type Interval } from "@/lib/billing/rules";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Checkout | ${BRAND.name}` };
const METHOD = { card: "Card", mobile_money: "Mobile money" } as const;

export default async function Checkout({ searchParams }: PageProps<"/billing/checkout">) {
  await connection();
  const user = await getUser();
  const sp = await searchParams;
  const code = typeof sp.plan === "string" ? sp.plan : "player_pro";
  if (!user) redirect(`/login?next=${encodeURIComponent(`/billing/checkout?plan=${code}`)}`);
  const country = await buyerCountry(sp.country);
  const audience = code.startsWith("club") ? "club" : code.startsWith("fan") ? "fan" : "player";
  const [plans, subjects, countries] = await Promise.all([plansFor(audience, country || null), subjectsFor(user.id), pricedCountries()]);
  const plan = plans.find((p) => p.code === code);
  if (!plan) return <><PageHead title="Checkout" /><Panel><Empty title="That plan is not available" action={<Link href="/pricing" className="underline">See plans</Link>} /></Panel></>;
  const subject = audience === "player" ? subjects.player : audience === "fan" ? subjects.fan : subjects.club;
  const providers = plan.prices[0] ? await providersFor(country || null, plan.prices[0].currency, { includeSandbox: isAdminEmail(user.email) }) : [];

  return (
    <>
      <PageHead title={`Get ${plan.name}`} sub={subject ? `For ${subject.name}` : undefined} crumbs={[["Plans and billing", "/billing"], ["Checkout"]]} />
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Panel className="min-w-0 self-start">
          {!subject ? <Empty title={audience === "player" ? `${plan.name} is for players with a channel` : "Club plans are bought by the club"}
              body={audience === "player" ? "Ask your club for a claim link, open it while signed in, and your channel becomes yours. Then come back here." : "Only the club's owner or an admin on its staff can buy a club plan."} />
            : subject.minor ? <div className="flex gap-3 text-sm"><ShieldAlert className="size-5 shrink-0 text-amber-700" /><div><p className="font-semibold">Players under 18 cannot pay here.</p><p className="mt-1 text-black/65">A parent or guardian needs to arrange paid features with your club. Everything free stays open to you.</p></div></div>
            : !plan.prices.length ? <Empty title="Not sold in this country yet" body="Choose another country you can pay from." />
            : !providers.length ? <Empty title="No payment method yet" body="Payments are not open in this country yet. Please check back soon." />
            : <>
              <div className="mb-5"><CountryPick countries={countries} value={country} hidden={{ plan: code }} /></div>
              <CheckoutForm plan={plan.code} askAdult={audience === "fan"} country={country} providers={providers.map((p) => ({ id: p.id, name: p.name, methods: p.methods.map((m) => METHOD[m]).join(" or "), test: p.testMode, mode: p.mode }))}
                prices={plan.prices.map((p) => { const s = savingVsMonthly(plan.prices, p); return { id: p.id, label: INTERVALS[p.interval as Interval].label, amount: formatMoney(p.amountMinor, p.currency), note: [s ? `Save ${s}%` : "", p.trialDays ? `${p.trialDays} days free` : ""].filter(Boolean).join(" · ") }; })} />
              <p className="mt-4 text-xs text-black/55">You pay once for the period you choose. It does not renew by itself; we remind you a week before it ends. Your access starts as soon as the provider confirms the payment. You can ask for a refund from Plans and billing.</p>
            </>}
        </Panel>
        <Panel title="What you get" className="min-w-0 self-start">
          <ul className="grid gap-3 text-sm">{plan.features.map((f) => { const x = FEATURES[f as keyof typeof FEATURES]; return x && <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-emerald-700" /><span><b className="font-medium">{x.name}.</b> <span className="text-black/60">{x.body}</span></span></li>; })}</ul>
          <p className="mt-4 border-t border-black/10 pt-3 text-xs text-black/55">A plan makes you more visible and gives you better tools. It does not guarantee selection, a trial, a contract or a sponsorship.</p>
        </Panel>
      </div>
    </>
  );
}
