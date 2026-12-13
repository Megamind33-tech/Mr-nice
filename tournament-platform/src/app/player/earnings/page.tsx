import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Handshake, Shirt } from "lucide-react";
import { MediaEarningsPanel } from "@/components/media-earnings-panel";
import { PageHead, Panel, Stat } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { myMerch, myPlayer, mySponsorship } from "@/lib/player-studio";
import { money } from "@/lib/site-data";
import { BRAND } from "@/lib/brand";
import { CommissionList } from "@/components/workspace/commission-list";
import { commissionsOfPlayer } from "@/lib/shop-checkout-data";
import { bonusesForPlayer } from "@/lib/bonuses-data";
import { BONUS_STATUS } from "@/lib/bonuses";
import { formatMoney } from "@/lib/billing/rules";

export const metadata: Metadata = { title: `Earnings | ${BRAND.name}` };
const sum = (rows: { currency: string; cents: number }[]) => {
  const by = new Map<string, number>(); for (const r of rows) by.set(r.currency, (by.get(r.currency) ?? 0) + r.cents);
  return by.size ? [...by].map(([c, n]) => money(n, c)).join(" + ") : "0";
};

export default async function EarningsPage() {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/me");
  const [deals, merch, comm, bonuses] = await Promise.all([mySponsorship(me.p.id), myMerch(me.p.id), commissionsOfPlayer(me.p.id), bonusesForPlayer(me.p.id)]);
  const agreed = deals.filter((d) => d.status !== "sent");
  const waiting = deals.filter((d) => d.status === "sent");
  return (
    <>
      <PageHead title="Earnings" sub="Money linked to your name on this platform." />
      <div className="grid gap-3 sm:grid-cols-2">
        <Stat label="Sponsorship agreed" value={sum(agreed)} icon={Handshake} hint={`${agreed.reduce((n, d) => n + d.n, 0)} live or completed deal(s) · ${waiting.reduce((n, d) => n + d.n, 0)} offer(s) waiting`} />
        <Stat label="Merch sales (to your club)" value={sum(merch.flatMap((m) => m.revenue))} icon={Shirt} hint={`${merch.reduce((n, m) => n + m.sold, 0)} items sold`} />
      </div>
      <Panel title="Bonuses from your club" className="mt-6">
        {!bonuses.filter((b) => b.b.status !== "cancelled").length ? <p className="text-sm text-black/60">No bonuses yet. When your club pays a bonus through GSN it shows here, and the money reaches your <Link href="/me/payouts?party=player" className="underline">payouts</Link> after the 14-day refund hold.</p> : (
          <ul className="divide-y divide-black/5 text-sm">{bonuses.filter((b) => b.b.status !== "cancelled").map(({ b, club }) => (
            <li key={b.id} className="flex flex-wrap justify-between gap-2 py-2"><span><b>{club}</b> · {b.reason}</span><span className="text-black/60"><span className="tabular-nums text-black">{formatMoney(b.amountMinor, b.currency)}</span> · {b.status === "awaiting_payment" ? "Set, not paid yet" : BONUS_STATUS[b.status as keyof typeof BONUS_STATUS]}</span></li>))}</ul>)}
      </Panel>
      <Panel title="Shop links and commissions" className="mt-6">
        {!comm.links.length ? <p className="text-sm text-black/60">Your club hasn&apos;t given you a shop link yet. With one, you earn a commission when fans buy through it.</p> : <>
          <ul className="grid gap-1 text-sm">{comm.links.map(({ l, club }) => <li key={l.id}><b>{club}</b>: share <span className="font-mono">{`/r/${l.code}`}</span> · {l.commissionBp / 100}% · {l.clicks} visit{l.clicks === 1 ? "" : "s"}{l.active ? "" : " · switched off"}</li>)}</ul>
          {comm.rows.length ? <div className="mt-3"><CommissionList rows={comm.rows} /></div> : <p className="mt-2 text-sm text-black/60">No sales through your links yet.</p>}
          <p className="mt-2 text-xs text-black/55">Earned only on payments GSN confirms; pending until the refund window passes; then your club pays you, through GSN or directly.</p></>}
      </Panel>
      <Panel title="How you get paid" className="mt-6">
        <ul className="grid gap-2 text-sm text-black/75">
          <li><b>Sponsorship:</b> brands pay you through GSN as agreed in the offer; a payment counts once the provider confirms it. <Link href="/offers" className="underline">See your offers</Link>.</li>
          <li><b>Bonuses:</b> your club pays them through GSN; each counts once the provider confirms it, then reaches your payouts after the refund hold.</li>
          <li><b>Merch:</b> shop sales are paid to your club. Your share is agreed with them.</li>
          <li><b>Views:</b> there is no payout per view yet. Views and followers make your channel more attractive to sponsors.</li>
        </ul>
      </Panel>
      <MediaEarningsPanel type="player" id={me.p.id} />
    </>
  );
}
