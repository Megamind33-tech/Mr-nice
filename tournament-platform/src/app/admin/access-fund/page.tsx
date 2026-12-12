import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { decideAccess } from "@/app/actions/access-fund";
import { WsField, WsForm } from "@/components/workspace/forms";
import { PageHead, Panel, Stat } from "@/components/workspace/ui";
import { requireAdmin } from "@/lib/admin";
import { ageOnDate, formatMoney } from "@/lib/billing/rules";
import { REQUEST_STATUS, type RequestStatus } from "@/lib/access-fund";
import { allRequests, fundSummary, grantablePlans } from "@/lib/access-fund-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Access Fund | ${BRAND.name}` };
const day = (d: Date | null) => d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";

export default async function AdminAccessFund() {
  await connection();
  if (!(await requireAdmin())) return null;
  const [sum, rows, plans] = await Promise.all([fundSummary(), allRequests(), grantablePlans()]);
  const monthOf = new Map(plans.map((p) => [p.id, p.monthMinor]));
  const open = rows.filter((r) => r.r.status === "requested");
  const done = rows.filter((r) => r.r.status !== "requested");
  return (
    <>
      <PageHead title="Player Access Fund" sub={<>Gifts come in through payments and count once the provider confirms them. Approving a request draws the plan&apos;s cost from the fund and turns the plan on. <Link href="/access-fund" className="underline">Public page</Link></>} />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="In the fund" value={formatMoney(sum.balance, sum.currency)} />
        <Stat label="Gifts received" value={sum.gifts} hint={`${formatMoney(sum.given, sum.currency)} after provider fees`} />
        <Stat label="Players helped" value={sum.players} />
        <Stat label="Months granted" value={sum.months} />
      </div>
      <Panel title={`Waiting for a decision (${open.length})`} pad={false} className="mb-6">
        {open.length ? <ul className="divide-y divide-black/5">{open.map(({ r, plan, player, club, dob }) => {
          const month = monthOf.get(r.planId);
          const cost = month ? month * r.months : null;
          return (
            <li key={r.id} className="grid gap-2 px-4 py-4 text-sm">
              <p><b>{player}</b>, {club} · age {ageOnDate(dob)} · <Link href={`/players/${r.playerId}`} className="underline">channel</Link></p>
              <p className="text-black/70">{plan}, {r.months} month{r.months > 1 ? "s" : ""} · {cost ? `costs the fund ${formatMoney(cost, sum.currency)}` : "no kwacha monthly price"} · asked {day(r.createdAt)}</p>
              <p className="whitespace-pre-line rounded bg-black/[.03] p-2">{r.reason}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <WsForm action={decideAccess.bind(null, r.id, true)} submit={cost ? `Approve (${formatMoney(cost, sum.currency)})` : "Approve"} pendingText="Approving..." saved="Approved.">
                  <WsField label="Note to the player (optional)" name="note" maxLength={500} />
                </WsForm>
                <WsForm action={decideAccess.bind(null, r.id, false)} submit="Decline" pendingText="Declining..." saved="Declined.">
                  <WsField label="Reason for the player (optional)" name="note" maxLength={500} />
                </WsForm>
              </div>
            </li>);
        })}</ul> : <p className="p-4 text-sm text-black/60">No requests are waiting.</p>}
      </Panel>
      {done.length > 0 && <Panel title="Decided" pad={false}>
        <ul className="divide-y divide-black/5">{done.map(({ r, plan, player }) => (
          <li key={r.id} className="flex flex-wrap gap-x-3 px-4 py-3 text-sm"><b>{player}</b><span className="text-black/65">{plan}, {r.months} mo</span>
            <span className="text-black/65">{REQUEST_STATUS[r.status as RequestStatus]}{r.amountMinor ? ` · ${formatMoney(r.amountMinor, r.currency!)}` : ""}</span>
            <span className="ml-auto text-black/50">{day(r.decidedAt ?? r.createdAt)}</span></li>))}</ul>
      </Panel>}
    </>
  );
}
