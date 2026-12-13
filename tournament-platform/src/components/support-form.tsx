import Link from "next/link";
import { HandHeart, Lock } from "lucide-react";
import { buyPass, buyVideo, supportCreator } from "@/app/actions/media";
import { WsForm } from "@/components/workspace/forms";
import { getUser } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { buyerCountry } from "@/lib/billing/server";
import { providersWithWallet } from "@/lib/billing/providers";
import { formatGrands, walletDiscount, WALLET_PROVIDER } from "@/lib/wallet";
import { walletBalance, walletRate } from "@/lib/wallet-server";
import { ageOnDate, formatMoney } from "@/lib/billing/rules";
import { eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { feeRate } from "@/lib/sponsorship-data";
import { ADULT_AGE, DEFAULT_MEDIA_BP, keepPercent, passLabel, SUPPORT_PRESETS_MINOR } from "@/lib/media-earnings";

const METHOD = { card: "Card", mobile_money: "Mobile money" } as const;

/** "Support this club / player": a one-off payment through GSN, most of which goes to the creator. */
export async function SupportForm({ kind, id, name, currency, back, ownerUserId }: { kind: "video" | "player"; id: string; name: string; currency: string; back: string; ownerUserId: string | null }) {
  const [user, country, bp] = await Promise.all([getUser(), buyerCountry(undefined), feeRate("media")]);
  const keep = keepPercent(bp ?? DEFAULT_MEDIA_BP);
  if (user && user.id === ownerUserId) return null;
  const providers = user ? await providersWithWallet(country || null, currency, { includeSandbox: isAdminEmail(user.email) }) : [];
  const wallet = await walletInfo(user?.id ?? null, currency);
  return (
    <section aria-labelledby={`support-${id}`} className="rounded-2xl border border-black/10 bg-white p-5">
      <h2 id={`support-${id}`} className="flex items-center gap-2 font-semibold"><HandHeart className="size-5" aria-hidden />Support {name}</h2>
      <p className="mt-1 text-sm text-black/65">{name} keeps {keep}% of what you give. GSN keeps {100 - keep}%, and the payment provider takes its own small fee.</p>
      {!user ? <p className="mt-3 text-sm"><Link href={`/login?next=${encodeURIComponent(back)}`} className="font-semibold underline">Sign in</Link> to send support.</p>
        : !providers.length ? <p className="mt-3 text-sm text-black/60">Payments in {currency} aren&apos;t open in your country yet.</p>
        : <div className="mt-4"><WsForm action={supportCreator.bind(null, kind, id)} submit="Send support" pendingText="Starting payment...">
          <input type="hidden" name="country" value={country} />
          <fieldset><legend className="mb-1.5 text-[13px] font-semibold text-black/75">Amount ({currency})</legend>
            <div className="flex flex-wrap gap-2">{SUPPORT_PRESETS_MINOR.map((m, i) => (
              <label key={m} className="cursor-pointer rounded-full px-3 py-1.5 text-sm ring-1 ring-black/15 has-[:checked]:bg-[#14160f] has-[:checked]:text-white has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#7aa300]">
                <input type="radio" name="amount" value={String(m / 100)} defaultChecked={i === 1} className="sr-only" />{formatMoney(m, currency)}</label>))}</div>
          </fieldset>
          <fieldset className="grid gap-2"><legend className="mb-1 text-[13px] font-semibold text-black/75">Pay with</legend>{providers.map((p, i) => (
            <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-md border border-black/15 bg-white p-3 has-[:checked]:border-[#14160f]">
              <input type="radio" name="provider" value={p.id} defaultChecked={i === preferred(providers, wallet)} className="accent-black" />
              <ProviderLabel p={p} wallet={wallet} />
              {p.testMode && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">{p.mode === "sandbox" ? "Sandbox: admins only" : "Test mode"}</span>}</label>))}</fieldset>
          <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="adult" required className="accent-black" />I am 18 or over</label>
        </WsForm></div>}
    </section>
  );
}

/** Support on a player's channel: only for claimed profiles of players aged 18 and over. */
export async function PlayerSupport({ playerId }: { playerId: string }) {
  const db = await getDb();
  const [p] = await db.select({ name: S.players.name, dob: S.players.dateOfBirth, userId: S.players.userId, currency: S.clubs.currency })
    .from(S.players).innerJoin(S.clubs, eq(S.clubs.id, S.players.clubId)).where(eq(S.players.id, playerId));
  if (!p?.userId || ageOnDate(p.dob) < ADULT_AGE) return null;
  return <div className="mx-auto max-w-6xl px-5 py-8"><SupportForm kind="player" id={playerId} name={p.name} currency={p.currency} back={`/players/${playerId}`} ownerUserId={p.userId} /></div>;
}

/** What the viewer holds in Grands, and what a price comes to in Grands after the pay-with-Grands discount. */
type WalletInfo = { balance: number; rate: number; due: (gross: number) => number } | null;
async function walletInfo(userId: string | null, currency: string): Promise<WalletInfo> {
  if (!userId) return null;
  const [rate, balance, bp] = await Promise.all([walletRate(currency), walletBalance(userId, currency), feeRate("media")]);
  return rate ? { balance, rate, due: (gross) => gross - walletDiscount({ grossMinor: gross, commissionBp: bp ?? DEFAULT_MEDIA_BP, toGsn: false }) } : null;
}
/** Grands are chosen first only when the fan holds some; otherwise the first real provider. */
function preferred(providers: Providers, wallet: WalletInfo) {
  const w = providers.findIndex((p) => p.id === WALLET_PROVIDER);
  if (w >= 0 && wallet && wallet.balance > 0) return w;
  const other = providers.findIndex((p) => p.id !== WALLET_PROVIDER);
  return other >= 0 ? other : 0;
}
function ProviderLabel({ p, wallet, gross }: { p: Providers[number]; wallet: WalletInfo; gross?: number }) {
  if (p.id !== WALLET_PROVIDER) return <span className="flex-1 text-sm"><b className="font-semibold">{p.methods.map((m) => METHOD[m]).join(" or ")}</b><span className="block text-xs text-black/55">Processed securely by {p.name}.</span></span>;
  return <span className="flex-1 text-sm"><b className="font-semibold">GSN Grands{gross && wallet ? `: ${formatGrands(wallet.due(gross), wallet.rate)}` : ""}</b>
    <span className="block text-xs text-black/55">Balance {wallet ? formatGrands(wallet.balance, wallet.rate) : "G0"} · 5% off, no payment fee · <Link href="/me/wallet" className="underline">Top up</Link></span></span>;
}

/** Shown in place of the player when a club has priced its video and the viewer hasn't paid for it. */
type Providers = Awaited<ReturnType<typeof providersWithWallet>>;
function PayFields({ providers, country, wallet, gross }: { providers: Providers; country: string; wallet: WalletInfo; gross: number }) {
  return <>
    <input type="hidden" name="country" value={country} />
    <fieldset className="grid gap-2"><legend className="mb-1 text-[13px] font-semibold text-black/75">Pay with</legend>{providers.map((p, i) => (
      <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-md border border-black/15 bg-white p-3 has-[:checked]:border-[#14160f]">
        <input type="radio" name="provider" value={p.id} defaultChecked={i === preferred(providers, wallet)} className="accent-black" />
        <ProviderLabel p={p} wallet={wallet} gross={gross} />
        {p.testMode && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">{p.mode === "sandbox" ? "Sandbox: admins only" : "Test mode"}</span>}</label>))}</fieldset>
    <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="adult" required className="accent-black" />I am 18 or over</label>
  </>;
}

export async function PayToWatch({ videoId, title, clubName, priceMinor, currency, poster, pass }: { videoId: string; title: string; clubName: string; priceMinor: number; currency: string; poster?: string; pass?: { clubId: string; priceMinor: number; days: number } | null }) {
  const [user, country] = await Promise.all([getUser(), buyerCountry(undefined)]);
  const providers = user ? await providersWithWallet(country || null, currency, { includeSandbox: isAdminEmail(user.email) }) : [];
  const wallet = await walletInfo(user?.id ?? null, currency);
  const back = `/watch/${videoId}`;
  return (
    <section aria-labelledby="ppv-title" className="overflow-hidden rounded-2xl bg-[#14160f] text-white">
      <div className="relative flex aspect-video items-center justify-center bg-cover bg-center" style={poster ? { backgroundImage: `linear-gradient(rgba(20,22,15,.72), rgba(20,22,15,.88)), url(${poster})` } : undefined}>
        <div className="px-6 text-center">
          <Lock className="mx-auto size-8" aria-hidden />
          <h2 id="ppv-title" className="mk-h mt-3 text-2xl">Pay {formatMoney(priceMinor, currency)} to watch</h2>
          <p className="mt-1 text-sm text-white/75">{clubName} charges to watch {title}. Pay once and watch it as often as you like.</p>
        </div>
      </div>
      <div className="bg-white p-5 text-black">
        {!user ? <p className="text-sm"><Link href={`/login?next=${encodeURIComponent(back)}`} className="font-semibold underline">Sign in</Link> to buy this video.</p>
          : !providers.length ? <p className="text-sm text-black/60">Payments in {currency} aren&apos;t open in your country yet.</p>
          : <div className="grid gap-6">
            <WsForm action={buyVideo.bind(null, videoId)} submit={`Pay ${formatMoney(priceMinor, currency)}`} pendingText="Starting payment...">
              <PayFields providers={providers} country={country} wallet={wallet} gross={priceMinor} />
              <p className="text-xs text-black/55">The video unlocks once the payment provider confirms your payment.</p>
            </WsForm>
            {pass && <div className="border-t border-black/10 pt-5">
              <h3 className="font-semibold">Or get a season pass: {formatMoney(pass.priceMinor, currency)} for {passLabel(pass.days)}</h3>
              <p className="mt-1 text-sm text-black/65">Watch every pay-to-watch video from {clubName}, including new ones, for {passLabel(pass.days)} from when your payment is confirmed.</p>
              <div className="mt-3"><WsForm action={buyPass.bind(null, pass.clubId)} submit={`Buy season pass for ${formatMoney(pass.priceMinor, currency)}`} pendingText="Starting payment...">
                <PayFields providers={providers} country={country} wallet={wallet} gross={priceMinor} />
              </WsForm></div></div>}
          </div>}
      </div>
    </section>
  );
}
