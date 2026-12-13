import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { desc, inArray } from "drizzle-orm";
import { btnGhost, btnLime, Empty, PageHead, Panel } from "@/components/workspace/ui";
import { ActButton, WsArea, WsForm } from "@/components/workspace/forms";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { cancelSubscription, requestRefund } from "@/app/actions/billing";
import { expireDue, mySubscriptions, myPayments, subjectsFor } from "@/lib/billing/server";
import { formatMoney, INTERVALS, type Interval } from "@/lib/billing/rules";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Plans and billing | ${BRAND.name}` };
const PAY: Record<string, [string, string]> = {
  initiated: ["Not finished", "bg-black/5 text-black/60"], succeeded: ["Paid", "bg-emerald-100 text-emerald-900"], failed: ["Failed", "bg-red-100 text-red-900"],
  refunded: ["Refunded", "bg-sky-100 text-sky-900"], partially_refunded: ["Part refunded", "bg-sky-100 text-sky-900"],
};
const day = (d: Date | null) => d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "-";

export default async function Billing() {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/billing");
  await expireDue();
  const [subs, pays, subjects] = await Promise.all([mySubscriptions(user.id), myPayments(user.id), subjectsFor(user.id)]);
  const db = await getDb();
  const refunds = pays.length ? await db.select().from(S.billingRefunds).where(inArray(S.billingRefunds.paymentId, pays.map((p) => p.id))).orderBy(desc(S.billingRefunds.createdAt)) : [];
  const live = subs.filter((s) => (s.s.status === "active" || s.s.status === "canceled") && s.s.currentPeriodEnd && s.s.currentPeriodEnd > new Date());
  const offer = [subjects.player && !subjects.player.minor && !live.some((s) => s.plan.audience === "player") ? ["player_standard", "Player plans", "Standard: a pinned clip and social links. Pro adds analytics and a Featured spot."] : null,
    !subjects.fan.minor && !live.some((s) => s.plan.audience === "fan") ? ["fan_plus", "Fan plans", "Back the game with a supporter badge in the Fan Lounge."] : null,
    subjects.club && !live.some((s) => s.plan.audience === "club") ? ["club_premium", "Club Premium", `Your own web address and a Featured spot for ${subjects.club.name}.`] : null].filter(Boolean) as string[][];

  return (
    <>
      <PageHead title="Plans and billing" sub="Your plans, payments and receipts." actions={<Link href="/pricing" className={btnGhost}>Compare plans</Link>} />
      {offer.length > 0 && <div className="mb-6 grid gap-3 md:grid-cols-2">{offer.map(([code, name, body]) => (
        <div key={code} className="flex flex-wrap items-center gap-3 rounded-lg border border-black/10 bg-white p-4"><div className="min-w-0 flex-1"><p className="font-semibold">{name}</p><p className="text-sm text-black/60">{body}</p></div>
          <Link href={code === "club_premium" ? `/billing/checkout?plan=${code}` : `/pricing?for=${code.startsWith("fan") ? "fans" : "players"}`} className={btnLime}>{code === "club_premium" ? "See price" : "Compare"}</Link></div>))}</div>}

      <Panel title="Your plans" pad={false} className="mb-6">
        {subs.length ? <ul className="divide-y divide-black/5">{subs.map(({ s, plan, interval, amountMinor, currency }) => {
          const on = live.some((l) => l.s.id === s.id);
          return (
            <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1"><p className="font-semibold">{plan.name} {s.complimentary && <span className="ml-1 rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-semibold text-sky-900">Gift</span>}</p>
                <p className="text-xs text-black/55">{on ? (s.status === "canceled" ? `Cancelled: ends ${day(s.currentPeriodEnd)}` : `Active until ${day(s.currentPeriodEnd)}`) : `Ended ${day(s.currentPeriodEnd)}`}
                  {interval && amountMinor && currency ? ` · ${formatMoney(amountMinor, currency)} ${INTERVALS[interval as Interval].label.toLowerCase()}` : ""}</p></div>
              <span className={`inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold ${on ? (s.status === "canceled" ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-900") : "bg-black/5 text-black/60"}`}>{on ? (s.status === "canceled" ? "Ending" : "Active") : "Ended"}</span>
              {!s.complimentary && <Link href={`/billing/checkout?plan=${plan.code}`} className={btnGhost}>{on ? "Renew early" : "Renew"}</Link>}
              {on && !s.complimentary && (s.status === "active"
                ? <ActButton act={cancelSubscription.bind(null, s.id, true)} confirm={`Cancel ${plan.name}? You keep it until ${day(s.currentPeriodEnd)} and will not be reminded to renew.`}>Cancel</ActButton>
                : <ActButton act={cancelSubscription.bind(null, s.id, false)}>Keep my plan</ActButton>)}
            </li>);
        })}</ul> : <div className="p-4"><Empty title="You are on the free plan" body="Everything free stays free. Paid plans add analytics and visibility." action={<Link href="/pricing" className={btnLime}>See plans</Link>} /></div>}
      </Panel>

      <Panel title="Payments" pad={false}>
        {pays.length ? <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-black/10 text-left text-xs text-black/50"><tr><th scope="col" className="px-4 py-2 font-medium">Date</th><th scope="col" className="px-3 py-2 font-medium">What</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Amount</th><th scope="col" className="px-3 py-2 font-medium">Status</th><th scope="col" className="px-4 py-2"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody className="divide-y divide-black/5">{pays.map((p) => {
            const [label, tone] = PAY[p.status] ?? [p.status, ""];
            const rf = refunds.find((r) => r.paymentId === p.id);
            return (
              <tr key={p.id} className="align-top">
                <td className="px-4 py-2.5 text-black/60">{day(p.createdAt)}</td>
                <td className="px-3 py-2.5">{p.description}<span className="block text-xs text-black/45">{p.provider === "test" ? "Test mode · " : ""}{p.receiptNo ?? ""}</span>
                  {rf && <span className="block text-xs text-black/55">Refund {rf.status === "requested" ? "requested" : rf.status}</span>}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(p.amountMinor, p.currency)}</td>
                <td className="px-3 py-2.5"><span className={`inline-flex h-5 items-center rounded-full px-2 text-[11px] font-semibold ${tone}`}>{label}</span></td>
                <td className="px-4 py-2.5"><div className="flex flex-wrap justify-end gap-2">
                  {p.receiptNo && <Link href={`/billing/receipts/${p.id}`} className="text-sm underline">Receipt</Link>}
                  {p.status === "initiated" && <Link href={`/billing/return/${p.id}`} className="text-sm underline">Check status</Link>}
                  {p.status === "succeeded" && p.amountMinor > 0 && !rf && <details className="text-sm"><summary className="cursor-pointer underline">Ask for a refund</summary>
                    <div className="mt-2 w-72"><WsForm action={requestRefund.bind(null, p.id)} submit="Send request" saved="Request sent. We reply within 5 working days."><WsArea label="Why?" name="reason" rows={2} required /></WsForm></div></details>}
                </div></td>
              </tr>);
          })}</tbody></table></div> : <p className="px-4 py-6 text-center text-sm text-black/55">No payments yet.</p>}
      </Panel>
    </>
  );
}
