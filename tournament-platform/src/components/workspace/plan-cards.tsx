import Link from "next/link";
import { Check } from "lucide-react";
import { FEATURES, formatMoney, INTERVALS, savingVsMonthly, type Interval } from "@/lib/billing/rules";

type Plan = { id: string; code: string; name: string; description: string | null; features: string[]; prices: { id: string; interval: string; currency: string; amountMinor: number; trialDays: number; country: string | null; active: boolean }[] };

/** Free next to paid, with the real price for the buyer's country. */
export function PlanCards({ free, plans, country, current }: { free: { name: string; items: string[] }; plans: Plan[]; country: string; current?: Set<string> }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-lg border border-black/10 bg-white p-5">
        <p className="text-sm font-semibold">{free.name}</p>
        <p className="mt-2 text-3xl font-semibold tracking-tight">Free</p>
        <p className="text-xs text-black/55">Always. No card needed.</p>
        <ul className="mt-4 grid gap-2 text-sm">{free.items.map((t) => <li key={t} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-black/45" />{t}</li>)}</ul>
      </div>
      {plans.map((p) => {
        const month = p.prices.find((x) => x.interval === "month") ?? p.prices[0];
        return (
          <div key={p.id} className="rounded-lg border-2 border-[#14160f] bg-white p-5">
            <div className="flex items-center justify-between gap-2"><p className="text-sm font-semibold">{p.name}</p>{current?.has(p.code) && <span className="rounded-full bg-[#c9f53b] px-2 py-0.5 text-[11px] font-semibold">Your plan</span>}</div>
            {month ? <><p className="mt-2 text-3xl font-semibold tracking-tight">{formatMoney(month.amountMinor, month.currency)}<span className="text-base font-normal text-black/55"> / {INTERVALS[month.interval as Interval].per}</span></p>
              <ul className="mt-1 grid gap-0.5 text-xs text-black/60">{p.prices.filter((x) => x.id !== month.id).map((x) => { const s = savingVsMonthly(p.prices, x); return <li key={x.id}>or {formatMoney(x.amountMinor, x.currency)} {INTERVALS[x.interval as Interval].label.toLowerCase()}{s ? ` (save ${s}%)` : ""}</li>; })}</ul></>
              : <p className="mt-2 text-sm text-black/55">Not sold in your country yet.</p>}
            {p.description && <p className="mt-3 text-sm text-black/65">{p.description}</p>}
            <ul className="mt-4 grid gap-2 text-sm">{p.features.map((f) => { const x = FEATURES[f as keyof typeof FEATURES]; return x && <li key={f} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-emerald-700" /><span><b className="font-medium">{x.name}.</b> <span className="text-black/60">{x.body}</span></span></li>; })}</ul>
            {month && <Link href={`/billing/checkout?plan=${p.code}${country ? `&country=${country}` : ""}`} className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-md bg-[#c9f53b] text-sm font-semibold text-black hover:bg-[#b8e62a]">{current?.has(p.code) ? "Renew or change" : `Get ${p.name}`}</Link>}
            <p className="mt-2 text-center text-[11px] text-black/50">Paid up front for the period you choose. Nothing renews by itself. Cancel any time.</p>
          </div>);
      })}
    </div>
  );
}

export const FREE_PLAYER = { name: "Player (free)", items: ["Your own channel with photo, headline and bio", "Clips your club tags you in, in the feed", "Followers, and sponsorship offers from brands", "Your shirts in the club shop"] };
export const FREE_FAN = { name: "Fan (free)", items: ["Follow clubs and players", "Watch clips, videos and live games", "Chat in the Fan Lounge", "Buy shirts and tickets"] };
export const FREE_CLUB = { name: "Club (free)", items: ["Club studio: squad, results, competitions", "Club website, shop, tickets and donations", "Videos, clips and live match days", "Sponsorship offers from brands"] };
