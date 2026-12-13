import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { BadgeCheck } from "lucide-react";
import { applyPartnership, requestVerification, withdrawPartnership } from "@/app/actions/commerce";
import { ActButton, WsArea, WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { brandFor } from "@/lib/brand-data";
import { applicationsOf, tiersFor } from "@/lib/commerce-data";
import { BUSINESS_CATEGORIES, LICENSED, VERIFY, type BusinessCategory, type VerifyStatus } from "@/lib/commerce";
import { formatMoney } from "@/lib/billing/rules";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Verification and partnership | ${BRAND.name}` };

const APP_STATUS: Record<string, string> = { pending: "Waiting for GSN", approved: "Approved: accept the agreement", active: "Active", rejected: "Declined", withdrawn: "Withdrawn" };

export default async function Partnership({ params }: PageProps<"/brand/[slug]/partnership">) {
  await connection();
  const { slug } = await params;
  const ctx = await brandFor(slug);
  if (!ctx) notFound();
  const { brand: b, role } = ctx;
  const admin = role === "admin";
  const status = b.verifyStatus as VerifyStatus;
  const [tiers, apps] = await Promise.all([tiersFor(b.category), applicationsOf(b.id)]);
  const cat = b.category as BusinessCategory | null;
  return (
    <>
      <PageHead title="Verification and partnership" sub="Clubs, players and associations trust verified businesses first. Verified businesses can apply for GSN partner status in their category." />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Panel title="Verification">
          <p className="flex items-center gap-2 text-sm font-semibold">{status === "verified" && <BadgeCheck className="size-4 text-[#5f7f00]" aria-hidden />}{VERIFY[status]}</p>
          {b.verifyNote && <p className="mt-2 rounded-md bg-[#f4f5ef] px-3 py-2 text-sm">GSN: {b.verifyNote}</p>}
          {status === "verified" ? <p className="mt-2 text-sm text-black/65">{cat ? BUSINESS_CATEGORIES[cat] : ""} · registration {b.registrationNo}</p>
            : status === "pending" ? <p className="mt-2 text-sm text-black/65">GSN checks your registration with the issuing authority. You&apos;ll get a notification.</p>
            : admin ? <div className="mt-4"><WsForm action={requestVerification.bind(null, slug)} submit="Ask GSN to verify" saved="Sent to GSN.">
                <WsSelect label="Business category" name="category" required defaultValue={b.category ?? "other"} options={Object.entries(BUSINESS_CATEGORIES)} />
                <WsField label="Company registration number" name="registrationNo" required defaultValue={b.registrationNo ?? ""} maxLength={60} hint={`Medical, finance and insurance businesses: give your licence number (${LICENSED.length} categories need one).`} />
              </WsForm></div>
            : <p className="mt-2 text-sm text-black/60">An admin of this business can ask for verification.</p>}
        </Panel>

        <Panel title="GSN partner statuses">
          {status !== "verified" ? <Empty title="Verify your business first" body="Partner statuses open once GSN has verified your registration." />
            : !tiers.length ? <Empty title="No partner statuses in your category yet" body="GSN sets these per category. There is no charge to sell on GSN without one." />
            : <ul className="grid gap-5">{tiers.map((t) => {
                const parts = [t.minCashMinor !== null && `${formatMoney(t.minCashMinor, t.currency)} cash to the sponsorship programme`, t.minProductMinor !== null && `${formatMoney(t.minProductMinor, t.currency)} of products for clubs and players`, t.minDiscountPct !== null && `${t.minDiscountPct}% discount for GSN clubs and players`].filter(Boolean) as string[];
                return (
                  <li key={t.id} className="rounded-lg border border-black/10 p-4">
                    <h3 className="font-semibold">{t.name}</h3>
                    {t.description && <p className="mt-1 text-sm text-black/65">{t.description}</p>}
                    <p className="mt-2 text-sm">{parts.length ? <>{t.rule === "all" ? "All of: " : "Any one of: "}{parts.join("; ")}.</> : "No contribution needed."} Lasts {t.termMonths} months.</p>
                    {admin && <details className="mt-3"><summary className="cursor-pointer text-sm font-semibold">Apply for {t.name}</summary>
                      <div className="mt-3"><WsForm action={applyPartnership.bind(null, slug, t.id)} submit="Send application" saved="Application sent to GSN." className="grid gap-3 sm:grid-cols-3">
                        <WsField label={`Cash (${t.currency})`} name="cash" inputMode="decimal" placeholder="0" />
                        <WsField label={`Products (${t.currency} value)`} name="products" inputMode="decimal" placeholder="0" />
                        <WsField label="Discount %" name="discount" inputMode="numeric" placeholder="0" />
                        <div className="sm:col-span-3"><WsArea label="Note for GSN" name="note" rows={3} maxLength={1000} hint="What you'll supply, to whom, and how." /></div>
                      </WsForm></div></details>}
                  </li>);
              })}</ul>}
          <p className="mt-4 text-xs text-black/55">Commitments are recorded in a signed agreement. Cash counts as paid only when the payment provider confirms it.</p>
        </Panel>
      </div>

      <div className="mt-6"><Panel title="Your applications" pad={false}>
        {!apps.length ? <div className="p-4"><Empty title="No applications yet" /></div> : (
          <ul className="divide-y divide-black/5">{apps.map(({ a, tier }) => (
            <li key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
              <span className="min-w-0 flex-1"><b>{tier}</b><span className="block text-xs text-black/55">Cash {formatMoney(a.cashMinor, a.currency)} · products {formatMoney(a.productMinor, a.currency)} · discount {a.discountPct}%{a.decisionNote ? ` · GSN: ${a.decisionNote}` : ""}</span></span>
              <span className="rounded-full bg-[#f4f5ef] px-2 py-0.5 text-xs font-semibold">{APP_STATUS[a.status]}</span>
              {a.agreementId && <Link href={`/agreements/${a.agreementId}`} className="text-xs font-semibold underline">{a.status === "approved" ? "Read and accept agreement" : "Agreement"}</Link>}
              {admin && ["pending", "approved"].includes(a.status) && <ActButton act={withdrawPartnership.bind(null, slug, a.id)} confirm={`Withdraw your ${tier} application?`}>Withdraw</ActButton>}
            </li>))}</ul>)}
      </Panel></div>
    </>
  );
}
