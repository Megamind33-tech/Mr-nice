import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { MoneyTable, RangeForm } from "@/components/reports/money-table";
import { PageHead, Panel } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { formatMoney } from "@/lib/billing/rules";
import { clubForUser } from "@/lib/club-studio";
import { BRAND } from "@/lib/brand";
import { parseRange } from "@/lib/reports";
import { moneySummary, payoutState } from "@/lib/reports-data";

export const metadata: Metadata = { title: `Commercial report | ${BRAND.name}` };
const PAYOUT: Record<string, string> = { pending: "Waiting for the provider", held_by_provider: "Held by the payment provider", settled: "Paid out to you", not_applicable: "Not paid out" };

export default async function Commercial({ searchParams }: PageProps<"/dashboard/commercial">) {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login?next=/dashboard/commercial");
  const sp = await searchParams;
  const r = parseRange(sp.from, sp.to);
  const id = ctx.club.id;
  const [money_in, money_out, payout] = await Promise.all([
    moneySummary({ ...r, beneficiary: { type: "club", id } }), moneySummary({ ...r, owner: { type: "club", id } }), payoutState("club", id),
  ]);
  return (
    <>
      <PageHead title="Commercial report" sub="Money that reached your club through GSN and money your club paid through GSN, counted once the payment provider confirmed it. Amounts recorded as paid outside GSN are not included." />
      <RangeForm action="/dashboard/commercial" from={r.from} to={r.to} />
      <Panel title="Money in" pad={false} className="mb-6"><MoneyTable lines={money_in} emptyText="Nothing paid to the club through GSN in this period." /></Panel>
      <Panel title="Money out" pad={false} className="mb-6"><MoneyTable lines={money_out} emptyText="The club paid nothing through GSN in this period." /></Panel>
      <Panel title="Where your share is (all time)">
        {!payout.length ? <p className="text-sm text-black/60">No confirmed payments to the club yet.</p> : (
          <ul className="grid gap-1 text-sm">{payout.map((p) => <li key={`${p.currency}${p.status}`} className="flex justify-between gap-3"><span>{PAYOUT[p.status] ?? p.status}</span><span className="tabular-nums">{formatMoney(Number(p.n), p.currency)}</span></li>)}</ul>)}
      </Panel>
    </>
  );
}
