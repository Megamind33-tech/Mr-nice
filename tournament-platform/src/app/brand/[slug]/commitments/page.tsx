import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { createCommitment } from "@/app/actions/sponsorship-money";
import { WsArea, WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { btnLime, Empty, PageHead, Panel } from "@/components/workspace/ui";
import { brandFor, getShortlist } from "@/lib/brand-data";
import { commitmentsOf } from "@/lib/sponsorship-money-data";
import { feeRate } from "@/lib/sponsorship-data";
import { allocate, CONTRIBUTION_KINDS, type ContributionKind } from "@/lib/sponsorship-money";
import { formatMoney } from "@/lib/billing/rules";
import { percentLabel } from "@/lib/sponsor";
import { CURRENCIES } from "@/lib/locale";
import { visitorRegion } from "@/lib/region";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Commitments | ${BRAND.name}` };
const ANSWER: Record<string, string> = { sent: "Waiting for answer", accepted: "Accepted", declined: "Declined", withdrawn: "Withdrawn", completed: "Completed", cancelled: "Cancelled" };

export default async function Commitments({ params }: PageProps<"/brand/[slug]/commitments">) {
  await connection();
  const { slug } = await params;
  const ctx = await brandFor(slug);
  if (!ctx) notFound();
  const [list, short, bp, region] = await Promise.all([commitmentsOf(ctx.brand.id), getShortlist(ctx.brand.id), feeRate("sponsorship"), visitorRegion()]);
  const currency = ctx.brand.budgetCurrency ?? region.currency;
  const example = allocate([0, 1, 2, 3, 4].map((i) => ({ key: String(i), grossMinor: 400_000 })), bp);
  return (
    <>
      <PageHead title="Commitments" sub="Commit one budget across several clubs and players. Each gets its own offer to accept; you pay each one through GSN once accepted." />
      <Panel title="How the money divides" className="mb-6">
        <p className="text-sm text-black/70">GSN&apos;s programme allocation is {bp != null ? <b>{percentLabel(bp)}</b> : "not set"} of each payment, disclosed on every payment and fixed when it is paid. For example, {formatMoney(example.totalMinor, currency)} across five beneficiaries at {formatMoney(400_000, currency)} each: {formatMoney(example.gsnMinor, currency)} to GSN and {formatMoney(example.lines[0].netMinor, currency)} to each beneficiary, less the payment provider&apos;s own fee. Nothing counts as paid until the provider confirms it.</p>
      </Panel>

      <Panel title="Your commitments" pad={false} className="mb-6">
        {!list.length ? <div className="p-4"><Empty title="No commitments yet" body="Create one below from your shortlist." /></div> : (
          <ul className="divide-y divide-black/5">{list.map((c) => {
            const accepted = c.offers.filter((o) => o.status === "accepted" || o.status === "completed");
            const allocated = accepted.reduce((n, o) => n + o.amountCents, 0), paid = c.offers.reduce((n, o) => n + o.paid, 0);
            return (
              <li key={c.id} className="px-4 py-3 text-sm">
                <p className="font-semibold">{c.title} <span className="font-normal text-black/55">· {CONTRIBUTION_KINDS[c.contributionKind as ContributionKind]} · {c.startsOn} to {c.endsOn}</span></p>
                <p className="mt-0.5 text-xs text-black/60">Committed {formatMoney(c.totalMinor, c.currency)} · accepted by beneficiaries {formatMoney(allocated, c.currency)} · {c.contributionKind === "cash" ? `paid (confirmed) ${formatMoney(paid, c.currency)}` : `${c.offers.filter((o) => o.deliveryStatus === "confirmed").length} of ${c.offers.length} confirmed received`}</p>
                <ul className="mt-2 grid gap-1">{c.offers.map((o) => (
                  <li key={o.id} className="flex flex-wrap justify-between gap-2"><Link href={`/brand/${slug}/offers/${o.id}`} className="underline">{o.name}</Link>
                    <span className="text-black/60 tabular-nums">{formatMoney(o.amountCents, c.currency)} · {ANSWER[o.status] ?? o.status}{c.contributionKind === "cash" && o.paid ? ` · paid ${formatMoney(o.paid, c.currency)}` : ""}</span></li>))}</ul>
              </li>);
          })}</ul>)}
      </Panel>

      <Panel title="New commitment">
        {!short.length ? <Empty title="Shortlist clubs or players first" body="Commitments are made to the clubs and players on your shortlist." action={<Link href={`/brand/${slug}/clubs`} className={btnLime}>Find clubs</Link>} /> : (
          <WsForm action={createCommitment.bind(null, slug)} submit="Send offers to all" pendingText="Sending...">
            <div className="grid gap-4 sm:grid-cols-2">
              <WsField label="Title" name="title" required maxLength={120} placeholder="Grassroots season support" />
              <WsSelect label="What you contribute" name="kind" defaultValue="cash" options={Object.entries(CONTRIBUTION_KINDS)} />
              <WsSelect label="Currency" name="currency" defaultValue={currency} options={CURRENCIES.map((c) => [c, c])} />
              <WsSelect label="How to split" name="split" defaultValue="equal" options={[["equal", "Equally from a total"], ["each", "An amount for each"]]} />
              <WsField label="Total (for an equal split)" name="total" inputMode="decimal" placeholder="20000" />
              <div className="grid grid-cols-2 gap-3"><WsField label="Starts" name="startsOn" type="date" required /><WsField label="Ends" name="endsOn" type="date" required /></div>
            </div>
            <WsArea label="What it is for" name="brief" rows={3} required maxLength={4000} hint="Each beneficiary sees this in its offer." />
            <fieldset className="grid gap-2"><legend className="mb-1 text-[13px] font-semibold text-black/75">Beneficiaries (from your shortlist)</legend>
              {short.map((r) => { const key = r.playerId ? `player:${r.playerId}` : `club:${r.clubId}`; return (
                <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-md border border-black/10 p-2.5 text-sm">
                  <label className="flex flex-1 items-center gap-2"><input type="checkbox" name="b" value={key} className="accent-black" />{r.playerName ?? r.clubName}<span className="text-xs text-black/50">{r.playerId ? `Player · ${r.clubName}` : "Club"}</span></label>
                  <input name={`amount:${key}`} inputMode="decimal" placeholder="Amount (if each)" aria-label={`Amount for ${r.playerName ?? r.clubName}`} className="h-9 w-36 rounded-md border border-black/15 px-2" />
                </div>); })}
            </fieldset>
          </WsForm>)}
      </Panel>
    </>
  );
}
