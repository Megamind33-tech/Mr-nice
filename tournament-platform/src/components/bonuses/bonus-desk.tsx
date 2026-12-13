import { cancelBonus, createBonusRun, payAllBonuses, payBonus } from "@/app/actions/bonuses";
import { ActButton, WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { Empty, Panel } from "@/components/workspace/ui";
import { isAdminEmail } from "@/lib/admin";
import { buyerCountry } from "@/lib/billing/server";
import { providersFor } from "@/lib/billing/providers";
import { formatMoney } from "@/lib/billing/rules";
import { BONUS_REASONS, BONUS_STATUS, bonusTotals } from "@/lib/bonuses";
import { bonusSquad, clubBonuses } from "@/lib/bonuses-data";
import { feeRate } from "@/lib/sponsorship-data";

const day = (d: Date) => d.toISOString().slice(0, 10);
const METHOD = { card: "card", mobile_money: "mobile money" } as const;
const PAY = { initiated: "with the provider", failed: "last attempt failed", abandoned: "last attempt not finished" } as Record<string, string>;

/** Set bonuses for several players at once, then pay each one through GSN. Used by the club studio and the treasurer desk. */
export async function BonusDesk({ club, email }: { club: { id: string; currency: string }; email: string }) {
  const [squad, rows, country, bp] = await Promise.all([bonusSquad(club.id), clubBonuses(club.id), buyerCountry(undefined), feeRate("bonuses")]);
  const providers = await providersFor(country || null, club.currency, { includeSandbox: isAdminEmail(email) });
  const waiting = rows.filter((r) => r.b.status === "awaiting_payment");
  const totals = bonusTotals(rows.map((r) => ({ status: r.b.status, currency: r.b.currency, amountMinor: r.b.amountMinor })));
  const payable = squad.filter((p) => p.userId);
  const together = waiting.filter((r) => r.payStatus !== "initiated" && r.b.currency === club.currency);
  const togetherTotal = together.reduce((a, r) => a + r.b.amountMinor, 0);
  return (
    <div className="grid gap-6">
      {Object.keys(totals).length > 0 && <p className="text-sm text-black/70">{Object.entries(totals).map(([cur, t]) => `${formatMoney(t.paid, cur)} paid, ${formatMoney(t.waiting, cur)} waiting`).join(" · ")}</p>}

      {together.length >= 2 && providers.length > 0 && (
        <Panel title="Pay all waiting bonuses at once">
          <p className="mb-3 text-sm text-black/70">One payment of <b className="tabular-nums">{formatMoney(togetherTotal, club.currency)}</b> covers {together.length} bonuses. When the provider confirms it, each player&apos;s share goes to their own payouts.</p>
          <WsForm action={payAllBonuses} submit={`Pay ${formatMoney(togetherTotal, club.currency)} in one payment`} pendingText="Starting payment..." className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="country" value={country} />
            <label className="sr-only" htmlFor="prov-all">Pay with</label>
            <select id="prov-all" name="provider" className="h-9 rounded-md border border-black/15 bg-white px-2 text-sm">{providers.map((p) => <option key={p.id} value={p.id}>{p.methods.map((m) => METHOD[m]).join(" or ")} ({p.name}{p.testMode ? `, ${p.mode === "sandbox" ? "sandbox" : "test"}` : ""})</option>)}</select>
          </WsForm>
        </Panel>
      )}

      <Panel title="Waiting for payment" pad={false}>
        {!waiting.length ? <div className="p-4"><Empty title="Nothing waiting" body="Set a bonus below, then pay it here. A bonus counts as paid only when the payment provider confirms it." /></div> : (
          <ul className="divide-y divide-black/5">{waiting.map((r) => (
            <li key={r.b.id} className="grid gap-3 px-4 py-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
              <span className="min-w-0"><b>{r.player}</b> · <span className="tabular-nums">{formatMoney(r.b.amountMinor, r.b.currency)}</span><span className="block text-sm text-black/60">{r.b.reason} · set {day(r.b.createdAt)}{r.payStatus && PAY[r.payStatus] ? ` · ${PAY[r.payStatus]}` : ""}</span></span>
              <span className="flex flex-wrap items-end gap-2">
                {providers.length ? <WsForm action={payBonus.bind(null, r.b.id)} submit={`Pay ${formatMoney(r.b.amountMinor, r.b.currency)}`} pendingText="Starting payment..." className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="country" value={country} />
                  <label className="sr-only" htmlFor={`prov-${r.b.id}`}>Pay with</label>
                  <select id={`prov-${r.b.id}`} name="provider" className="h-9 rounded-md border border-black/15 bg-white px-2 text-sm">{providers.map((p) => <option key={p.id} value={p.id}>{p.methods.map((m) => METHOD[m]).join(" or ")} ({p.name}{p.testMode ? `, ${p.mode === "sandbox" ? "sandbox" : "test"}` : ""})</option>)}</select>
                </WsForm> : <span className="text-sm text-black/60">Payments in {r.b.currency} aren&apos;t open in your country yet.</span>}
                <ActButton act={cancelBonus.bind(null, r.b.id)} confirm={`Cancel the ${formatMoney(r.b.amountMinor, r.b.currency)} bonus for ${r.player}?`}>Cancel</ActButton>
              </span>
            </li>))}</ul>)}
      </Panel>

      <Panel title="Set a bonus">
        {!payable.length ? <Empty title="No players can be paid yet" body="Bonuses go to players who have set up their GSN account. Send them their invite from Squad." /> : (
          <WsForm action={createBonusRun} submit="Set bonuses" saved="Set. Pay them above.">
            <fieldset><legend className="mb-2 text-[13px] font-semibold text-black/75">Players</legend>
              <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">{squad.map((p) => (
                <label key={p.id} className={`flex items-center gap-2 rounded-md border border-black/10 px-3 py-2 text-sm ${p.userId ? "cursor-pointer has-[:checked]:border-[#14160f]" : "text-black/45"}`}>
                  <input type="checkbox" name="playerId" value={p.id} disabled={!p.userId} className="accent-black" />
                  <span>{p.shirt != null ? `${p.shirt}. ` : ""}{p.name}{!p.userId && <span className="block text-xs">No GSN account yet</span>}</span>
                </label>))}</div>
            </fieldset>
            <div className="grid gap-3 sm:grid-cols-3">
              <WsField label={`Bonus for each player (${club.currency})`} name="amount" inputMode="decimal" required placeholder="250" />
              <WsSelect label="For" name="reason" options={Object.entries(BONUS_REASONS)} />
              <WsField label="Note" name="note" maxLength={200} placeholder="3-1 v Lusaka City" hint="Required when the bonus is for something else." />
            </div>
            <p className="text-xs text-black/55">{bp ? `GSN keeps ${bp / 100}% of each bonus` : "No GSN fee on bonuses"}, and the payment provider&apos;s own fee applies; both come out of what the player receives. Each player gets their bonus in their payouts after the 14-day refund hold.</p>
          </WsForm>)}
      </Panel>

      <Panel title="History" pad={false}>
        {!rows.filter((r) => r.b.status !== "awaiting_payment").length ? <p className="p-4 text-sm text-black/60">No paid or cancelled bonuses yet.</p> : (
          <ul className="divide-y divide-black/5">{rows.filter((r) => r.b.status !== "awaiting_payment").map((r) => (
            <li key={r.b.id} className="flex flex-wrap justify-between gap-2 px-4 py-2.5 text-sm">
              <span><b>{r.player}</b> · {r.b.reason}</span>
              <span className="text-black/60"><span className="tabular-nums text-black">{formatMoney(r.b.amountMinor, r.b.currency)}</span> · {BONUS_STATUS[r.b.status as keyof typeof BONUS_STATUS]}{r.b.paidAt ? ` ${day(r.b.paidAt)}` : ""}</span>
            </li>))}</ul>)}
      </Panel>
    </div>
  );
}
