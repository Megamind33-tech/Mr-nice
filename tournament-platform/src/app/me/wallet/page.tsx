import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { headers } from "next/headers";
import { desc, eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { redirect } from "next/navigation";
import { askGuardian, setWalletLimit, topUp } from "@/app/actions/wallet";
import { WsField, WsForm } from "@/components/workspace/forms";
import { Empty, Panel } from "@/components/workspace/ui";
import { isAdminEmail } from "@/lib/admin";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { buyerCountry } from "@/lib/billing/server";
import { providersFor } from "@/lib/billing/providers";
import { formatMoney } from "@/lib/billing/rules";
import { visitorRegion } from "@/lib/region";
import { bonusGrands, BUNDLES, formatGrands, GUARDIAN_LINK_DAYS, grandsToMinor, WALLET_DISCOUNT_BP } from "@/lib/wallet";
import { walletBalances, walletLimit, walletRates, walletStatement } from "@/lib/wallet-server";

export const metadata: Metadata = { title: `GSN Wallet | ${BRAND.name}` };
const KIND = { topup: "Top-up", spend: "Paid", refund: "Refunded to your wallet", topup_refund: "Top-up refunded", bonus: "Bonus Grands", bonus_reversed: "Bonus Grands taken back" } as const;
const METHOD = { card: "Card", mobile_money: "Mobile money" } as const;

export default async function WalletPage({ searchParams }: PageProps<"/me/wallet">) {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/me/wallet");
  const sp = await searchParams;
  const rates = await walletRates();
  const region = (await visitorRegion()).currency;
  const want = String(sp.currency ?? "").toUpperCase();
  const rate = rates.find((r) => r.currency === want) ?? rates.find((r) => r.currency === region) ?? rates.find((r) => r.currency === "USD") ?? rates[0];
  const [balances, statement, limit, country] = await Promise.all([walletBalances(user.id), walletStatement(user.id), walletLimit(user.id), buyerCountry(undefined)]);
  const link = /^[A-Za-z0-9_-]{20,64}$/.test(String(sp.link ?? "")) ? String(sp.link) : null;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const base = `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https")}://${host}`;
  const asks = await (await getDb()).select().from(S.walletTopupRequests).where(eq(S.walletTopupRequests.childUserId, user.id)).orderBy(desc(S.walletTopupRequests.createdAt)).limit(5);
  const rateOf = (c: string) => rates.find((r) => r.currency === c)?.minorPerGrand ?? 1;
  const providers = rate ? await providersFor(country || null, rate.currency, { includeSandbox: isAdminEmail(user.email) }) : [];
  return (
    <main className="mx-auto max-w-4xl px-5 py-10">
      <h1 className="mk-h text-5xl">GSN Wallet</h1>
      <p className="mt-2 max-w-2xl text-black/65">Top up once with Grands (G), then pay for clips, passes and support across GSN with no payment fee each time, and {WALLET_DISCOUNT_BP / 100}% off. A Grand has a fixed price{rate ? `: G1 = ${formatMoney(rate.minorPerGrand, rate.currency)}` : ""}. It never rises or falls in value.</p>

      <section aria-label="Balance" className="mt-6 grid gap-3 sm:grid-cols-2">
        {balances.length ? balances.map((b) => (
          <div key={b.currency} className="rounded-2xl bg-[#14160f] p-5 text-white">
            <p className="text-sm text-white/65">Balance in {b.currency}</p>
            <p className="mk-h mt-1 text-5xl tabular-nums">{formatGrands(b.minor, rateOf(b.currency))}</p>
            <p className="mt-1 text-sm text-white/65">Worth {formatMoney(b.minor, b.currency)}</p>
          </div>)) : <div className="rounded-2xl bg-[#14160f] p-5 text-white"><p className="text-sm text-white/65">Balance</p><p className="mk-h mt-1 text-5xl">G0</p><p className="mt-1 text-sm text-white/65">Top up below to start.</p></div>}
      </section>

      <div className="mt-8 grid gap-6">
        <Panel title="Buy Grands">
          {!rate ? <Empty title="Grands aren't on sale yet" body="GSN publishes a Grand price for each currency before it opens there." />
            : !providers.length ? <p className="text-sm text-black/60">Payments in {rate.currency} aren&apos;t open in your country yet.</p> : (
            <WsForm action={topUp} submit="Continue to payment" pendingText="Starting payment...">
              <input type="hidden" name="currency" value={rate.currency} />
              <input type="hidden" name="country" value={country} />
              {rates.length > 1 && <p className="text-sm">Currency: {rates.map((r) => <Link key={r.currency} href={`/me/wallet?currency=${r.currency}`} aria-current={r === rate ? "true" : undefined} className={`mr-2 underline ${r === rate ? "font-semibold" : ""}`}>{r.currency}</Link>)}</p>}
              <fieldset><legend className="mb-1.5 text-[13px] font-semibold text-black/75">How many Grands</legend>
                <div className="flex flex-wrap gap-2">{BUNDLES.map((g, i) => (
                  <label key={g} className="cursor-pointer rounded-xl px-3 py-2 text-sm ring-1 ring-black/15 has-[:checked]:bg-[#14160f] has-[:checked]:text-white has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#7aa300]">
                    <input type="radio" name="grands" value={g} defaultChecked={i === 1} className="sr-only" />
                    <b className="block">G{g.toLocaleString("en-US")}</b><span className="text-xs opacity-75">{formatMoney(grandsToMinor(g, rate.minorPerGrand), rate.currency)}</span>{bonusGrands(g) > 0 && <span className="block text-xs font-semibold">+G{bonusGrands(g)} bonus</span>}</label>))}</div>
              </fieldset>
              <fieldset className="grid gap-2"><legend className="mb-1 text-[13px] font-semibold text-black/75">Pay with</legend>{providers.map((p, i) => (
                <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-md border border-black/15 bg-white p-3 has-[:checked]:border-[#14160f]">
                  <input type="radio" name="provider" value={p.id} defaultChecked={i === 0} className="accent-black" />
                  <span className="flex-1 text-sm"><b className="font-semibold">{p.methods.map((m) => METHOD[m]).join(" or ")}</b><span className="block text-xs text-black/55">Processed securely by {p.name}.</span></span>
                  {p.testMode && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">{p.mode === "sandbox" ? "Sandbox: admins only" : "Test mode"}</span>}</label>))}</fieldset>
              <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="adult" required className="accent-black" />I am 18 or over</label>
              <p className="text-xs text-black/55">Bonus Grands come from GSN and are added with the bundle. If you ask for the top-up back, its bonus Grands go too, so they must be unspent.</p>
              <p className="text-xs text-black/55">The payment provider&apos;s own fee comes out of the top-up, so you may receive slightly fewer Grands than you pay for. Grands are added only when the provider confirms your payment. Unspent Grands can be refunded on request; they can&apos;t be cashed out or sent to other people.</p>
            </WsForm>)}
        </Panel>

        {rate && <Panel title="Under 18? Ask a parent or guardian">
          <div id="guardian" className="grid gap-4">
            {link && <div className="rounded-md bg-[#eef7d8] p-3 text-sm"><p className="font-semibold">Send this link to your parent or guardian</p>
              <p className="mt-1 break-all font-mono text-xs" data-testid="guardian-link">{`${base}/wallet/for/${link}`}</p>
              <p className="mt-1 text-xs text-black/60">It works once and lasts {GUARDIAN_LINK_DAYS} days. They sign in, check the amount and pay. The Grands come to you.</p></div>}
            <WsForm action={askGuardian} submit="Create a link for my guardian" pendingText="Creating link...">
              <input type="hidden" name="currency" value={rate.currency} />
              <WsField label="How many Grands" name="grands" inputMode="numeric" defaultValue="100" hint={`G10 to G1,000. G100 is ${formatMoney(grandsToMinor(100, rate.minorPerGrand), rate.currency)}.`} />
              <WsField label="Message (optional)" name="note" placeholder="For the season pass" />
            </WsForm>
            {asks.length > 0 && <ul className="divide-y divide-black/5 text-sm">{asks.map((a) => <li key={a.id} className="flex justify-between py-1.5"><span>G{a.grands.toLocaleString("en-US")} in {a.currency}</span><span className="text-black/60">{a.status === "open" && a.expiresAt < new Date() ? "expired" : a.status}</span></li>)}</ul>}
          </div>
        </Panel>}

        {rate && <Panel title="Monthly spending limit">
          <WsForm action={setWalletLimit} submit="Save limit" saved="Saved.">
            <input type="hidden" name="currency" value={rate.currency} />
            <WsField label="Most Grands I can spend in a month" name="limit" inputMode="numeric" placeholder="No limit" defaultValue={limit?.monthlyLimitMinor && limit.currency === rate.currency ? String(limit.monthlyLimitMinor / rate.minorPerGrand) : ""} hint="Leave empty for no limit. A payment that would pass it is refused." />
          </WsForm>
        </Panel>}

        <Panel title="Statement" pad={false}>
          {!statement.length ? <p className="p-4 text-sm text-black/60">No top-ups or payments yet.</p> : (
            <ul className="divide-y divide-black/5">{statement.map((e, i) => (
              <li key={`${e.paymentId}${e.kind}${i}`} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-2.5 text-sm">
                <span className="min-w-0"><b>{KIND[e.kind as keyof typeof KIND]}</b> · {e.memo}<span className="block text-xs text-black/55">{new Date(e.at).toISOString().slice(0, 16).replace("T", " ")}{e.paymentId ? <> · <Link href={`/billing/receipts/${e.paymentId}`} className="underline">Receipt</Link></> : null}</span></span>
                <span className={`tabular-nums ${Number(e.minor) < 0 ? "" : "text-[#3c6e00]"}`}>{Number(e.minor) > 0 ? "+" : "−"}{formatGrands(Math.abs(Number(e.minor)), rateOf(e.currency))} <span className="text-black/50">({formatMoney(Math.abs(Number(e.minor)), e.currency)})</span></span>
              </li>))}</ul>)}
        </Panel>
      </div>
    </main>
  );
}
