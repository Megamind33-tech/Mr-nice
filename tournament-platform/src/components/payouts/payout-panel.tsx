import { checkPayoutAction, requestPayoutAction, savePayoutAccount, setAutoPayout } from "@/app/actions/payouts";
import { ActButton, WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { btnLime, Empty, Panel } from "@/components/workspace/ui";
import { formatMoney, minorPerMajor } from "@/lib/billing/rules";
import { maskNumber, NETWORKS, PAYOUT_STATUS, type PayoutStatus } from "@/lib/payouts";
import { accountsOf, balanceOf, payoutsOf, type Party } from "@/lib/payouts-server";

const day = (d: Date | null) => d ? d.toISOString().slice(0, 16).replace("T", " ") + " UTC" : "";
const MODE: Record<string, string> = { live: "", sandbox: " (sandbox: no real money)", test: " (test: no real money)" };

/** Balance, payout account and payout history for one party. Used by clubs, players, sellers and organisations. */
export async function PayoutPanel({ party, defaultCurrency, canEditAccounts = true }: { party: Party; defaultCurrency: string; canEditAccounts?: boolean }) {
  const [bal, accts, history] = await Promise.all([balanceOf(party), accountsOf(party), payoutsOf(party)]);
  const now = new Date();
  return (
    <div className="grid gap-6">
      <Panel title="Your balance">
        {!bal.length ? <Empty title="Nothing owed yet" body="Money from tickets, shop sales, sponsors, fans and orders appears here once the payment provider confirms it." /> : (
          <ul className="grid gap-4">{bal.map((b) => {
            const acct = accts.find((a) => a.currency === b.currency);
            const ready = acct && acct.usableFrom <= now;
            return (
              <li key={`${b.provider}${b.mode}${b.currency}`} className="grid gap-2 border-b border-black/10 pb-4 last:border-0 last:pb-0 sm:grid-cols-[1fr_auto] sm:items-center">
                <div>
                  {b.available > 0 ? <p className="text-2xl font-semibold tabular-nums">{formatMoney(b.available, b.currency)} <span className="text-sm font-normal text-black/60">ready to pay out{MODE[b.mode] ?? ""}</span></p>
                    : <p className="font-semibold">Nothing ready to pay out yet{MODE[b.mode] ?? ""}</p>}
                  {b.held > 0 && <p className="text-sm text-black/65">{formatMoney(b.held, b.currency)} still in the refund hold{b.nextAt ? `; the next part is ready ${day(b.nextAt)}` : ""}.</p>}
                </div>
                {b.available > 0 && (ready
                  ? <ActButton act={requestPayoutAction.bind(null, party.type, party.id, b.currency, b.provider, b.mode)} className={btnLime} pendingText="Sending...">Pay out {formatMoney(b.available, b.currency)}</ActButton>
                  : <p className="text-sm text-black/65">{acct ? `Your new account can receive money from ${day(acct.usableFrom)}.` : `Add a ${b.currency} payout account below.`}</p>)}
              </li>);
          })}</ul>)}
        <p className="mt-4 text-xs text-black/55">Money is held for 14 days after the provider confirms a payment, so a refund in that time never takes back money already paid to you. Payouts come from the payment provider that took the money.</p>
      </Panel>

      <Panel title="Where we pay you">
        {accts.map((a) => (
          <div key={a.id} className="mb-5 border-b border-black/10 pb-5">
            <p className="font-semibold">{a.currency}: {a.method === "mobile_money" ? NETWORKS[a.network as keyof typeof NETWORKS] ?? "Mobile money" : "Bank"} {maskNumber(a.accountNumber)} · {a.accountName}</p>
            {a.usableFrom > now && <p className="text-sm text-amber-800">New or changed: usable from {day(a.usableFrom)}.</p>}
            {canEditAccounts && <WsForm action={setAutoPayout.bind(null, party.type, party.id, a.id)} submit="Save automatic payouts" saved="Saved." className="mt-3 grid gap-3">
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="auto" defaultChecked={a.autoPayout} className="accent-black" />Pay me automatically when my balance is ready</label>
              <WsField label={`Only when the balance is at least (${a.currency})`} name="minimum" inputMode="decimal" defaultValue={a.autoMinimumMinor ? String(a.autoMinimumMinor / minorPerMajor(a.currency)) : ""} placeholder="0" />
            </WsForm>}
          </div>))}
        {!canEditAccounts ? <p className="text-sm text-black/65">{accts.length ? "" : "No payout account yet. "}{party.type === "club" ? "Only the club's owner or an admin can add or change where the club is paid." : "Only the account holder can add or change where this money is paid."}</p> : <>
        <h3 className="mb-2 font-semibold">{accts.length ? "Change or add an account" : "Add a payout account"}</h3>
        <WsForm action={savePayoutAccount.bind(null, party.type, party.id)} submit="Save account" saved="Saved. Payouts to it start in 24 hours.">
          <div className="grid gap-3 sm:grid-cols-2">
            <WsField label="Currency" name="currency" defaultValue={defaultCurrency} maxLength={3} required />
            <WsSelect label="Paid by" name="method" options={[["mobile_money", "Mobile money"], ["bank", "Bank account"]]} />
            <WsSelect label="Mobile money network" name="network" options={[["", "Not mobile money"], ...Object.entries(NETWORKS)]} />
            <WsField label="Number" name="accountNumber" inputMode="numeric" required hint="Mobile money: with the country code, for example 260971234567." />
            <WsField label="Name on the account" name="accountName" required />
            <WsField label="Bank or network code" name="bankCode" hint="For banks, and when your payment provider asks for a network code." />
            <WsField label="Country" name="country" maxLength={2} placeholder="ZM" />
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="confirm" className="accent-black" />This account belongs to us. I understand payouts to it start 24 hours after this change.</label>
        </WsForm></>}
      </Panel>

      <Panel title="Payouts" pad={false}>
        {!history.length ? <p className="p-4 text-sm text-black/60">No payouts yet.</p> : (
          <ul className="divide-y divide-black/5">{history.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
              <span><b className="tabular-nums">{formatMoney(p.amountMinor, p.currency)}</b> to {maskNumber(p.accountNumber)} · {PAYOUT_STATUS[p.status as PayoutStatus] ?? p.status}{p.auto ? " · automatic" : ""}{p.failureReason ? ` · ${p.failureReason}` : ""}</span>
              <span className="flex items-center gap-2 text-black/55">{p.reference} · {day(p.createdAt)}{p.status === "processing" && <ActButton act={checkPayoutAction.bind(null, p.id)}>Check now</ActButton>}</span>
            </li>))}</ul>)}
      </Panel>
    </div>
  );
}
