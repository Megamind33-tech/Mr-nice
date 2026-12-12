/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { askVerification, editCampaign, addMilestone, deliverMilestone, postCampaignUpdate, removeCampaignUpdate, removeMilestone, setCampaignOpen } from "@/app/actions/campaigns";
import { ActButton, WsArea, WsField, WsForm } from "@/components/workspace/forms";
import { ImagePicker } from "@/components/manager-bits";
import { btnGhost, Empty, PageHead, Panel } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { CAMPAIGN_CATEGORIES, canAskAgain, milestoneStates, VERIFY_STATUS, type CampaignCategory, type VerifyStatus } from "@/lib/campaign";
import { clubAssociations, verificationsFor } from "@/lib/campaign-verify-data";
import { WsSelect } from "@/components/workspace/forms";
import { getCampaigns, money } from "@/lib/site-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Campaign | ${BRAND.name}` };
const STATE: Record<string, [string, string]> = { delivered: ["Done", "bg-emerald-100 text-emerald-900"], funded: ["Money raised", "bg-sky-100 text-sky-900"], next: ["Raising now", "bg-amber-100 text-amber-900"], later: ["Later", "bg-black/5 text-black/60"] };
const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export default async function Campaign({ params }: PageProps<"/dashboard/campaigns/[id]">) {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login?next=/dashboard/site/giving");
  const { id } = await params;
  const c = (await getCampaigns(ctx.club.id, true)).find((x) => x.id === id);
  if (!c) notFound();
  const cur = ctx.club.currency;
  const steps = milestoneStates(c.milestones, c.raisedCents);
  const left = c.raisedCents - c.spentCents;
  const [assocs, checks] = await Promise.all([clubAssociations(ctx.club.id), verificationsFor([c.id])]);
  const askable = assocs.filter((a) => canAskAgain((checks.find((v) => v.orgId === a.id)?.status as VerifyStatus) ?? null));
  return (
    <>
      <PageHead title={c.title} crumbs={[["Donations", "/dashboard/site/giving"], [c.title]]} sub={`${CAMPAIGN_CATEGORIES[c.category as CampaignCategory] ?? "General support"} · ${c.active ? "open for donations" : "closed"}`}
        actions={<div className="flex flex-wrap gap-2"><Link href={`/clubs/${ctx.club.slug}/support`} className={btnGhost}>See public page</Link>
          {c.active ? <ActButton act={setCampaignOpen.bind(null, c.id, false)} confirm="Close this campaign? Donors can no longer give to it. Its steps, news and spending stay public.">Close campaign</ActButton>
            : <ActButton act={setCampaignOpen.bind(null, c.id, true)}>Reopen</ActButton>}</div>} />

      <dl className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">{([["Raised", money(c.raisedCents, cur)], ["Goal", c.goalCents ? money(c.goalCents, cur) : "No goal"], ["Spent", money(c.spentCents, cur)], ["Not yet spent", money(left, cur)]] as const).map(([k, v]) => (
        <div key={k} className="rounded-lg border border-black/10 bg-white p-4"><dt className="text-xs text-black/55">{k}</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{v}</dd></div>))}</dl>
      <p className="-mt-3 mb-6 text-xs text-black/55">Raised counts donations you marked paid in Orders.</p>

      <details className="mb-6 rounded-lg border border-black/10 bg-white">
        <summary className="flex min-h-11 cursor-pointer items-center px-5 text-sm font-semibold">Edit campaign</summary>
        <div className="border-t border-black/10 p-5">
          {checks.some((v) => v.status === "verified") && <p className="mb-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">Changing the name, description, goal or kind sends this campaign back to the association to check again. The &ldquo;Verified by&rdquo; mark comes off until it does.</p>}
          <WsForm action={editCampaign.bind(null, c.id)} submit="Save changes" saved="Saved.">
            <WsField label="Name" name="title" required defaultValue={c.title} maxLength={100} />
            <WsSelect label="What the money is for" name="category" required defaultValue={c.category} options={Object.entries(CAMPAIGN_CATEGORIES) as [string, string][]} />
            <WsField label={`Goal (${cur}, optional)`} name="goal" inputMode="decimal" defaultValue={c.goalCents ? String(c.goalCents / 100) : ""} />
            <WsArea label="Description" name="description" required rows={5} defaultValue={c.description} maxLength={3000} />
          </WsForm>
        </div>
      </details>

      <Panel title="Association verification" className="mb-6">
        <p className="mb-3 text-sm text-black/65">An association your club belongs to can check this campaign and vouch for it. Donors see a &ldquo;Verified by&rdquo; mark on your support page.</p>
        {checks.length > 0 && <ul className="mb-4 grid gap-2 text-sm">{checks.map((v) => (
          <li key={v.id}><b>{v.org}</b>: {VERIFY_STATUS[v.status as VerifyStatus]}{v.note ? `. ${v.note}` : ""}</li>))}</ul>}
        {askable.length ? <WsForm action={askVerification.bind(null, c.id)} submit="Ask for verification" pendingText="Sending..." saved="Sent. The association decides in its approvals.">
            <WsSelect label="Association" name="org" required options={askable.map((a) => [a.id, a.name])} />
          </WsForm>
          : !assocs.length ? <p className="text-sm text-black/55">Your club isn&apos;t an approved member of an association on GSN yet. Once an association approves your club, you can ask it here.</p> : null}
      </Panel>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Steps" className="min-w-0 self-start">
          {steps.length ? <ol className="mb-5 grid gap-3">{steps.map((s) => (
            <li key={s.id} className="rounded-md border border-black/10 p-3">
              <div className="flex flex-wrap items-center gap-2"><b className="min-w-0 flex-1 font-semibold">{s.title}</b><span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATE[s.state][1]}`}>{STATE[s.state][0]}</span></div>
              <p className="mt-1 text-xs text-black/55">Needs {money(s.targetCents, cur)} raised · {s.pct}%</p>
              {s.deliveredAt ? <p className="mt-2 text-sm text-black/70">{day(s.deliveredAt)}: {s.deliveredNote}</p> : <div className="mt-2 flex flex-wrap items-start gap-3">
                <details className="text-sm"><summary className="inline-flex min-h-9 cursor-pointer items-center underline">Mark done</summary>
                  <div className="mt-2 w-full max-w-sm"><WsForm action={deliverMilestone.bind(null, c.id, s.id)} submit="Tell donors it is done"><WsArea label="What was done?" name="note" rows={3} required /></WsForm></div></details>
                <ActButton act={removeMilestone.bind(null, c.id, s.id)} confirm="Remove this step?">Remove</ActButton></div>}
            </li>))}</ol> : <p className="mb-5 text-sm text-black/60">Break the goal into steps donors can watch, such as &ldquo;Goalposts&rdquo; at {cur} 5,000 and &ldquo;Fencing&rdquo; at {cur} 12,000.</p>}
          <WsForm action={addMilestone.bind(null, c.id)} submit="Add step" saved="Step added.">
            <WsField label="Step" name="title" placeholder="New goalposts" required /><WsField label={`Raised by then (${cur})`} name="target" inputMode="decimal" required hint="The running total of donations at which this step is paid for." />
          </WsForm>
        </Panel>

        <div className="grid min-w-0 gap-6 self-start">
          <Panel title="Report spending">
            <WsForm action={postCampaignUpdate.bind(null, c.id, "spend")} submit="Record spending" saved="Recorded and shared with donors.">
              <WsField label={`Amount (${cur})`} name="amount" inputMode="decimal" required hint={`Up to ${money(left, cur)}: spending cannot be more than what came in.`} />
              <WsArea label="What it paid for" name="body" rows={2} required /><ImagePicker name="receiptKey" label="Receipt or invoice photo (optional)" />
            </WsForm>
            <p className="mt-3 text-xs text-black/55">Spending records cannot be deleted. If one is wrong, post news explaining the correction.</p>
          </Panel>
          <Panel title="Post news to donors">
            <WsForm action={postCampaignUpdate.bind(null, c.id, "update")} submit="Post news" saved="Posted."><WsArea label="News" name="body" rows={3} required /><ImagePicker name="receiptKey" label="Photo (optional)" /></WsForm>
          </Panel>
        </div>
      </div>

      <Panel title="History" pad={false} className="mt-6">
        {c.updates.length ? <ul className="divide-y divide-black/5">{c.updates.map((u) => (
          <li key={u.id} className="flex flex-wrap items-start gap-3 px-4 py-3 text-sm">
            {u.receiptKey && <img src={`/media/${u.receiptKey}`} alt="" className="size-14 shrink-0 rounded object-cover" />}
            <div className="min-w-0 flex-1"><p className="text-xs text-black/55">{day(u.createdAt)} · {u.kind === "spend" ? `Spent ${money(u.amountCents ?? 0, cur)}` : "News"}</p><p className="whitespace-pre-line">{u.body}</p></div>
            {u.kind === "update" && <ActButton act={removeCampaignUpdate.bind(null, c.id, u.id)} confirm="Take this news down?">Remove</ActButton>}
          </li>))}</ul> : <div className="p-4"><Empty title="Nothing posted yet" body="Donors give more when they see progress. Post news or record what the money paid for." /></div>}
      </Panel>
    </>
  );
}
