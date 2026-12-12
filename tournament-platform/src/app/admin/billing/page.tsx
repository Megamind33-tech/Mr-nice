import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { asc, desc, eq, sql } from "drizzle-orm";
import { SiteHeader } from "@/components/site-header";
import { ActButton, WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { Panel, Stat } from "@/components/workspace/ui";
import { getDb, schema as S } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { expireDue } from "@/lib/billing/server";
import { formatMoney, INTERVALS, type Interval } from "@/lib/billing/rules";
import { providers } from "@/lib/billing/providers";
import { addPrice, addVoucher, decideRefundAction, grantPlan, setPriceActive, setVoucherActive } from "@/app/actions/billing-admin";

export const metadata: Metadata = { title: "Admin: billing", robots: { index: false } };
const th = "px-3 py-2 text-left font-medium";
const td = "px-3 py-2 align-top";
const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "-");

export default function AdminBilling() {
  return (
    <div className="ws min-h-screen bg-[#f5f6f1] text-black"><SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16 text-black/60">Loading...</p>}><Body /></Suspense></div>
  );
}

async function Body() {
  await connection();
  if (!(await requireAdmin())) return <main className="mx-auto max-w-3xl px-5 py-16"><h1 className="text-3xl font-semibold">Not available</h1><p className="mt-3 text-black/60">This page is for platform admins.</p></main>;
  await expireDue();
  const db = await getDb();
  const [plans, prices, vouchers, payments, refunds, revenue, active, hooks, log] = await Promise.all([
    db.select().from(S.billingPlans).orderBy(asc(S.billingPlans.sortOrder)),
    db.select().from(S.billingPrices).orderBy(desc(S.billingPrices.active), asc(S.billingPrices.country), asc(S.billingPrices.interval)),
    db.select().from(S.billingVouchers).orderBy(desc(S.billingVouchers.createdAt)),
    db.select({ p: S.billingPayments, email: S.users.email }).from(S.billingPayments).innerJoin(S.users, eq(S.users.id, S.billingPayments.userId)).orderBy(desc(S.billingPayments.createdAt)).limit(50),
    db.select({ r: S.billingRefunds, p: S.billingPayments }).from(S.billingRefunds).innerJoin(S.billingPayments, eq(S.billingPayments.id, S.billingRefunds.paymentId)).orderBy(desc(S.billingRefunds.createdAt)).limit(30),
    // Revenue comes from the ledger, not from payment rows: refunds are already netted out there.
    db.select({ currency: S.billingLedger.currency, net: sql<number>`coalesce(sum(case when ${S.billingLedger.account} in ('revenue','refunds') then -${S.billingLedger.amountMinor} else 0 end),0)::int` }).from(S.billingLedger).groupBy(S.billingLedger.currency),
    db.select({ code: S.billingPlans.code, n: sql<number>`count(*)::int`, gifts: sql<number>`count(*) filter (where ${S.billingSubscriptions.complimentary})::int` }).from(S.billingSubscriptions).innerJoin(S.billingPlans, eq(S.billingPlans.id, S.billingSubscriptions.planId))
      .where(sql`${S.billingSubscriptions.status} in ('active','canceled') and ${S.billingSubscriptions.currentPeriodEnd} > now()`).groupBy(S.billingPlans.code),
    db.select().from(S.billingWebhookEvents).orderBy(desc(S.billingWebhookEvents.receivedAt)).limit(20),
    db.select({ a: S.auditLog, email: S.users.email }).from(S.auditLog).leftJoin(S.users, eq(S.users.id, S.auditLog.actorId)).orderBy(desc(S.auditLog.createdAt)).limit(40),
  ]);
  const planName = new Map(plans.map((p) => [p.id, p.name]));
  const open = refunds.filter((r) => r.r.status === "requested");
  const provs = providers();

  return (
    <main className="mx-auto max-w-6xl px-5 py-10">
      <p className="text-sm"><Link href="/admin" className="underline">Admin</Link> / Billing</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">Billing</h1>
      <p className="mt-1 text-sm text-black/60">Payment providers on: {provs.map((p) => p.name + (p.testMode ? " (test mode, no real money)" : "")).join(", ") || "none"}. See docs/payments.md to connect a real one.</p>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {revenue.length ? revenue.map((r) => <Stat key={r.currency} label={`Net revenue (${r.currency})`} value={formatMoney(r.net, r.currency)} />) : <Stat label="Net revenue" value="0" />}
        {active.map((a) => <Stat key={a.code} label={`Active: ${plans.find((p) => p.code === a.code)?.name ?? a.code}`} value={a.n} hint={a.gifts ? `${a.gifts} gifted` : undefined} />)}
        <Stat label="Refunds waiting" value={open.length} />
      </div>

      <Panel id="refunds" title="Refund requests" className="mt-6" pad={false}>
        {open.length ? <ul className="divide-y divide-black/5">{open.map(({ r, p }) => (
          <li key={r.id} className="grid gap-3 px-4 py-3 md:grid-cols-[1fr_auto]">
            <div className="min-w-0"><p className="font-semibold">{p.description} · {formatMoney(r.amountMinor, p.currency)}</p><p className="text-xs text-black/55">{p.receiptNo} · asked {day(r.createdAt)}</p><p className="mt-1 text-sm">&ldquo;{r.reason}&rdquo;</p></div>
            <div className="flex flex-wrap items-start gap-2">
              <WsForm action={decideRefundAction.bind(null, r.id, true)} submit="Approve refund" className="flex items-end gap-2"><WsField label="Amount (empty = full)" name="amount" inputMode="decimal" className="w-36" /></WsForm>
              <WsForm action={decideRefundAction.bind(null, r.id, false)} submit="Decline" className="flex items-end">{null}</WsForm>
            </div>
          </li>))}</ul> : <p className="px-4 py-5 text-sm text-black/55">No refund requests waiting.</p>}
      </Panel>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Prices" pad={false} className="min-w-0">
          <div className="overflow-x-auto"><table className="w-full text-sm"><thead className="border-b border-black/10 text-xs text-black/50"><tr><th className={th}>Plan</th><th className={th}>Where</th><th className={th}>Every</th><th className={`${th} text-right`}>Price</th><th className={th}><span className="sr-only">On or off</span></th></tr></thead>
            <tbody className="divide-y divide-black/5">{prices.map((p) => (
              <tr key={p.id} className={p.active ? "" : "text-black/40"}><td className={td}>{planName.get(p.planId)}</td><td className={td}>{p.country ?? "Elsewhere"}</td><td className={td}>{INTERVALS[p.interval as Interval]?.label ?? p.interval}{p.trialDays ? ` · ${p.trialDays}-day trial` : ""}</td>
                <td className={`${td} text-right tabular-nums`}>{formatMoney(p.amountMinor, p.currency)}</td>
                <td className={`${td} whitespace-nowrap`}><ActButton act={setPriceActive.bind(null, p.id, !p.active)}>{p.active ? "Turn off" : "Turn on"}</ActButton></td></tr>))}</tbody></table></div>
          <div className="border-t border-black/10 p-4"><p className="mb-3 text-sm font-semibold">Add a price</p>
            <WsForm action={addPrice} submit="Add price" saved="Price added." className="grid gap-3 sm:grid-cols-2">
              <WsSelect label="Plan" name="plan" options={plans.map((p) => [p.id, p.name])} />
              <WsSelect label="Every" name="interval" options={[["month", "Month"], ["quarter", "3 months"], ["year", "Year"]]} />
              <WsField label="Currency" name="currency" defaultValue="ZMW" maxLength={3} required />
              <WsField label="Country" name="country" maxLength={2} hint="Empty means every other country." />
              <WsField label="Price" name="amount" inputMode="decimal" required placeholder="45.00" />
              <WsField label="Free trial days" name="trialDays" type="number" min={0} max={90} defaultValue="0" />
            </WsForm>
            <p className="mt-2 text-xs text-black/50">To change a price, add the new one and turn the old one off. Past payments keep their price.</p></div>
        </Panel>

        <Panel title="Discount codes" pad={false} className="min-w-0">
          {vouchers.length ? <ul className="divide-y divide-black/5">{vouchers.map((v) => (
            <li key={v.id} className={`flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm ${v.active ? "" : "text-black/40"}`}>
              <span className="font-mono font-semibold">{v.code}</span>
              <span className="min-w-0 flex-1">{v.percentOff ? `${v.percentOff}% off` : formatMoney(v.amountOffMinor ?? 0, v.currency ?? "USD") + " off"}{v.planId ? ` ${planName.get(v.planId)}` : ""} · used {v.used}{v.maxUses ? `/${v.maxUses}` : ""}{v.expiresAt ? ` · until ${day(v.expiresAt)}` : ""}</span>
              <ActButton act={setVoucherActive.bind(null, v.id, !v.active)}>{v.active ? "Turn off" : "Turn on"}</ActButton>
            </li>))}</ul> : <p className="px-4 py-5 text-sm text-black/55">No codes yet.</p>}
          <div className="border-t border-black/10 p-4"><p className="mb-3 text-sm font-semibold">New code</p>
            <WsForm action={addVoucher} submit="Create code" saved="Code created." className="grid gap-3 sm:grid-cols-2">
              <WsField label="Code" name="code" required placeholder="LAUNCH50" />
              <WsSelect label="Plan" name="plan" options={[["", "Any plan"], ...plans.map((p) => [p.id, p.name] as [string, string])]} />
              <WsSelect label="Kind" name="kind" options={[["percent", "Percent off"], ["amount", "Amount off"]]} />
              <WsField label="Value" name="value" required inputMode="decimal" placeholder="50" />
              <WsField label="Currency (amount off only)" name="currency" maxLength={3} />
              <WsField label="Max uses" name="maxUses" inputMode="numeric" />
              <WsField label="Ends on" name="expires" type="date" />
            </WsForm></div>
        </Panel>
      </div>

      <Panel title="Give a plan for free" className="mt-6">
        <WsForm action={grantPlan} submit="Give plan" saved="Plan given. It is recorded as a gift." className="grid gap-3 sm:grid-cols-4">
          <WsField label="Player email or club web name" name="who" required className="sm:col-span-2" />
          <WsSelect label="Plan" name="plan" options={[["player_pro", "Player Pro"], ["club_premium", "Club Premium"]]} />
          <WsField label="Months" name="months" type="number" min={1} max={24} defaultValue="1" />
        </WsForm>
      </Panel>

      <Panel title="Latest payments" className="mt-6" pad={false}>
        <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm"><thead className="border-b border-black/10 text-xs text-black/50"><tr><th className={th}>When</th><th className={th}>Who</th><th className={th}>What</th><th className={th}>Provider</th><th className={`${th} text-right`}>Amount</th><th className={th}>Status</th></tr></thead>
          <tbody className="divide-y divide-black/5">{payments.map(({ p, email }) => (
            <tr key={p.id}><td className={td}>{day(p.createdAt)}</td><td className={td}>{email}</td><td className={td}>{p.description}<span className="block text-xs text-black/45">{p.receiptNo ?? ""}{p.failureReason ? ` · ${p.failureReason}` : ""}</span></td>
              <td className={td}>{p.provider}{p.provider === "test" ? " (test)" : ""}</td><td className={`${td} text-right tabular-nums`}>{formatMoney(p.amountMinor, p.currency)}</td><td className={td}>{p.status}</td></tr>))}</tbody></table></div>
      </Panel>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Provider messages (webhooks)" pad={false} className="min-w-0">
          <ul className="divide-y divide-black/5 text-sm">{hooks.map((h) => <li key={h.id} className="px-4 py-2"><span className="font-mono text-xs">{h.provider} · {h.eventId}</span><span className="block text-xs text-black/55">{day(h.receivedAt)} · {h.result ?? "received"}</span></li>)}</ul>
          {!hooks.length && <p className="px-4 py-5 text-sm text-black/55">None yet.</p>}
        </Panel>
        <Panel title="Audit log" pad={false} className="min-w-0">
          <ul className="divide-y divide-black/5 text-sm">{log.map(({ a, email }) => <li key={a.id} className="px-4 py-2"><span className="font-semibold">{a.action}</span> <span className="text-black/55">{a.target}</span><span className="block text-xs text-black/50">{day(a.createdAt)} · {email ?? "system"}</span></li>)}</ul>
          {!log.length && <p className="px-4 py-5 text-sm text-black/55">Nothing yet.</p>}
        </Panel>
      </div>
    </main>
  );
}
