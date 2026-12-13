import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { desc, eq, inArray } from "drizzle-orm";
import { decidePartnership, decideVerification, saveTemplate, saveTier, setTierActive } from "@/app/actions/commerce";
import { ActButton, WsArea, WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { Empty, Panel } from "@/components/workspace/ui";
import { getDb, schema as S } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { AGREEMENT_KINDS, BUSINESS_CATEGORIES, LICENSED, type BusinessCategory } from "@/lib/commerce";
import { formatMoney } from "@/lib/billing/rules";

export const metadata: Metadata = { title: "Businesses | Admin", robots: { index: false } };

export default function AdminCommerce() {
  return <Suspense fallback={<p className="py-16 text-black/60">Loading...</p>}><Body /></Suspense>;
}

async function Body() {
  await connection();
  if (!(await requireAdmin())) return null;
  const db = await getDb();
  const [queue, apps, tiers, templates] = await Promise.all([
    db.select().from(S.brands).where(inArray(S.brands.verifyStatus, ["pending"])).orderBy(S.brands.verifyRequestedAt),
    db.select({ a: S.partnershipApplications, tier: S.partnershipTiers, brand: S.brands.name }).from(S.partnershipApplications)
      .innerJoin(S.partnershipTiers, eq(S.partnershipTiers.id, S.partnershipApplications.tierId)).innerJoin(S.brands, eq(S.brands.id, S.partnershipApplications.brandId))
      .where(eq(S.partnershipApplications.status, "pending")).orderBy(S.partnershipApplications.createdAt),
    db.select().from(S.partnershipTiers).orderBy(S.partnershipTiers.category, S.partnershipTiers.name),
    db.select().from(S.agreementTemplates).where(eq(S.agreementTemplates.active, true)).orderBy(desc(S.agreementTemplates.createdAt)),
  ]);
  const cat = (c: string | null) => (c ? BUSINESS_CATEGORIES[c as BusinessCategory] ?? c : "-");
  return (
    <div className="grid gap-6">
      <div><h1 className="mk-h text-5xl">Businesses</h1><p className="mt-2 text-black/60">Verify businesses, set partner statuses per category, and keep the agreement texts. Every decision is written to the audit log.</p></div>

      <Panel title={`Waiting for verification (${queue.length})`}>
        {!queue.length ? <Empty title="Nobody is waiting" /> : <ul className="grid gap-4">{queue.map((b) => (
          <li key={b.id} className="rounded-lg border border-black/10 p-4 text-sm">
            <p><b>{b.name}</b> · {cat(b.category)} · registration <b>{b.registrationNo}</b> · {b.country ?? "no country"} · {b.contactEmail}{b.website ? ` · ${b.website}` : ""}</p>
            {LICENSED.includes(b.category as BusinessCategory) && <p className="mt-1 text-xs text-amber-800">Licensed category: check the licence with the regulator.</p>}
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <WsForm action={decideVerification.bind(null, b.id, true)} submit="Verify" saved="Verified."><WsField label="Note (optional)" name="note" maxLength={300} /></WsForm>
              <WsForm action={decideVerification.bind(null, b.id, false)} submit="Decline" saved="Declined."><WsField label="Reason the business will see" name="note" required maxLength={300} /></WsForm>
            </div>
          </li>))}</ul>}
      </Panel>

      <Panel title={`Partner applications (${apps.length})`}>
        {!apps.length ? <Empty title="No applications waiting" /> : <ul className="grid gap-4">{apps.map(({ a, tier, brand }) => (
          <li key={a.id} className="rounded-lg border border-black/10 p-4 text-sm">
            <p><b>{brand}</b> applies for <b>{tier.name}</b> ({cat(tier.category)})</p>
            <p className="mt-1 text-black/70">Commits: cash {formatMoney(a.cashMinor, a.currency)} · products {formatMoney(a.productMinor, a.currency)} · discount {a.discountPct}%</p>
            {a.note && <p className="mt-1 whitespace-pre-line text-black/70">&ldquo;{a.note}&rdquo;</p>}
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <WsForm action={decidePartnership.bind(null, a.id, true)} submit="Approve and send agreement" saved="Agreement sent."><WsField label="Note (optional)" name="note" maxLength={300} /></WsForm>
              <WsForm action={decidePartnership.bind(null, a.id, false)} submit="Decline" saved="Declined."><WsField label="Reason the business will see" name="note" required maxLength={300} /></WsForm>
            </div>
          </li>))}</ul>}
      </Panel>

      <Panel title="Partner statuses by category">
        {tiers.length > 0 && <ul className="mb-5 divide-y divide-black/10 text-sm">{tiers.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
            <span><b>{t.name}</b> · {cat(t.category)} · {t.rule === "all" ? "all of" : "any of"}: {[t.minCashMinor !== null && `cash ${formatMoney(t.minCashMinor, t.currency)}`, t.minProductMinor !== null && `products ${formatMoney(t.minProductMinor, t.currency)}`, t.minDiscountPct !== null && `discount ${t.minDiscountPct}%`].filter(Boolean).join(", ") || "nothing"} · {t.termMonths} months{t.active ? "" : " · off"}</span>
            <ActButton act={setTierActive.bind(null, t.id, !t.active)}>{t.active ? "Turn off" : "Turn on"}</ActButton>
          </li>))}</ul>}
        <details><summary className="cursor-pointer text-sm font-semibold">Add a partner status</summary>
          <div className="mt-3"><WsForm action={saveTier} submit="Add status" saved="Status added." className="grid gap-3 sm:grid-cols-3">
            <WsSelect label="Category" name="category" required options={Object.entries(BUSINESS_CATEGORIES)} />
            <WsField label="Name" name="name" required placeholder="GSN Official Kit Partner" maxLength={60} />
            <WsField label="Currency" name="currency" defaultValue="USD" maxLength={3} />
            <WsField label="Minimum cash" name="minCash" inputMode="decimal" hint="Empty: not a requirement" />
            <WsField label="Minimum product value" name="minProduct" inputMode="decimal" hint="Empty: not a requirement" />
            <WsField label="Minimum discount %" name="minDiscountPct" inputMode="numeric" hint="Empty: not a requirement" />
            <WsSelect label="Rule" name="rule" options={[["any", "Any one requirement"], ["all", "All requirements"]]} />
            <WsField label="Lasts (months)" name="termMonths" inputMode="numeric" defaultValue="12" />
            <div className="sm:col-span-3"><WsArea label="Description" name="description" rows={2} maxLength={500} /></div>
          </WsForm></div></details>
      </Panel>

      <Panel title="Agreement templates">
        <p className="text-sm text-black/60">Saving creates a new version. Agreements already sent keep their own frozen copy. Use placeholders such as {"{{business}}"}, {"{{tier}}"}, {"{{starts_on}}"}, {"{{ends_on}}"}, {"{{cash}}"}, {"{{products}}"}, {"{{discount}}"}, {"{{note}}"}.</p>
        <ul className="mt-3 grid gap-4">{templates.map((t) => (
          <li key={t.id}><details><summary className="cursor-pointer text-sm"><b>{t.title}</b> · {AGREEMENT_KINDS[t.kind as keyof typeof AGREEMENT_KINDS] ?? t.kind} · version {t.version}</summary>
            <div className="mt-3"><WsForm action={saveTemplate} submit="Save new version" saved="New version saved.">
              <input type="hidden" name="kind" value={t.kind} />
              <WsField label="Title" name="title" defaultValue={t.title} required />
              <WsArea label="Text" name="body" defaultValue={t.body} rows={16} required />
            </WsForm></div></details></li>))}</ul>
        <details className="mt-4"><summary className="cursor-pointer text-sm font-semibold">Add a template for another kind</summary>
          <div className="mt-3"><WsForm action={saveTemplate} submit="Save template" saved="Template saved.">
            <WsSelect label="Kind" name="kind" options={Object.entries(AGREEMENT_KINDS)} />
            <WsField label="Title" name="title" required />
            <WsArea label="Text" name="body" rows={10} required />
          </WsForm></div></details>
        <p className="mt-3 text-xs text-black/50">See every decision in the <Link href="/admin/billing" className="underline">billing audit log</Link>.</p>
      </Panel>
    </div>
  );
}
