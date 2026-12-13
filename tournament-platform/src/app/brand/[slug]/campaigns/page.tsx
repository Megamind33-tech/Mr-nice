import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { createCampaign, movePlacement } from "@/app/actions/ads";
import { ActButton, WsArea, WsField, WsForm } from "@/components/workspace/forms";
import { btnLime, Empty, PageHead, Panel } from "@/components/workspace/ui";
import { AD_CHANNELS, campaignFigures, PLACEMENT_STATUS, type AdChannel, type PlacementStatus } from "@/lib/ads";
import { campaignsOf } from "@/lib/ads-data";
import { brandFor, getShortlist } from "@/lib/brand-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Ad campaigns | ${BRAND.name}` };

export default async function Campaigns({ params }: PageProps<"/brand/[slug]/campaigns">) {
  await connection();
  const { slug } = await params;
  const ctx = await brandFor(slug);
  if (!ctx) notFound();
  const [list, short] = await Promise.all([campaignsOf(ctx.brand.id), getShortlist(ctx.brand.id)]);
  const clubs = short.filter((s) => s.clubId && !s.playerId);
  const now = new Date(), today = now.toISOString().slice(0, 10), month = new Date(now.getTime() + 30 * 864e5).toISOString().slice(0, 10);
  return (
    <>
      <PageHead title="Ad campaigns" sub="Offer a campaign to clubs on your shortlist. Each club decides, publishes it on its own channels and sends proof for you to check. Figures are labelled by how GSN knows them." />
      <Panel title="How the figures are counted" className="mb-6">
        <ul className="grid gap-1 text-sm text-black/70">
          <li><b>Estimated reach:</b> each approving club&apos;s GSN subscriber count when it approved. An estimate, not people who saw the ad.</li>
          <li><b>Measured clicks:</b> visits through the club&apos;s GSN tracked link, counted by GSN. Link previews by bots are not counted.</li>
          <li><b>Verified:</b> publications whose proof you accepted.</li>
          <li><b>Transacted:</b> paying clubs for placements goes through a sponsorship offer, so it shows on that offer&apos;s money panel, not here.</li>
        </ul>
      </Panel>

      <Panel title="Your campaigns" pad={false} className="mb-6">
        {!list.length ? <div className="p-4"><Empty title="No campaigns yet" body="Create one below." /></div> : (
          <ul className="divide-y divide-black/5">{list.map(({ c, placements }) => {
            const f = campaignFigures(placements.map((x) => x.p));
            return (
              <li key={c.id} className="px-4 py-4 text-sm">
                <p className="font-semibold">{c.title} <span className="font-normal text-black/55">· {c.startsOn} to {c.endsOn} · {c.channels.map((x) => AD_CHANNELS[x as AdChannel] ?? x).join(", ")}</span></p>
                <p className="mt-1 text-xs text-black/60">{f.invited} invited · {f.approved} approved · {f.published} published · {f.verified} verified · estimated reach {f.estimatedReach.toLocaleString("en")} · measured clicks {f.measuredClicks.toLocaleString("en")}</p>
                <ul className="mt-3 grid gap-2">{placements.map(({ p, club }) => (
                  <li key={p.id} className="rounded-md border border-black/10 p-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2"><b>{club}</b><span className="text-black/60">{PLACEMENT_STATUS[p.status as PlacementStatus]} · est. {p.reachEstimated ?? "-"} · {p.clicks} click{p.clicks === 1 ? "" : "s"}</span></div>
                    {(p.proofUrl || p.proofNote) && <p className="mt-1">Proof: {p.proofUrl && <a href={p.proofUrl} target="_blank" rel="noopener noreferrer nofollow" className="underline">{p.proofUrl}</a>}{p.proofNote ? ` ${p.proofNote}` : ""}</p>}
                    {p.reviewNote && <p className="mt-1 text-black/60">Your note: {p.reviewNote}</p>}
                    {p.status === "published" && <div className="mt-2 grid gap-2 sm:grid-cols-[auto_1fr]">
                      <ActButton act={movePlacement.bind(null, p.id, "verified")} className={btnLime}>Accept proof</ActButton>
                      <WsForm action={movePlacement.bind(null, p.id, "proof_rejected")} submit="Ask for better proof" pendingText="Sending..." className="flex flex-wrap items-end gap-2">
                        <WsField label="What is missing" name="reviewNote" required maxLength={1000} className="min-w-48 flex-1" /></WsForm></div>}
                    {(p.status === "invited" || p.status === "approved") && <div className="mt-2"><ActButton act={movePlacement.bind(null, p.id, "withdrawn")} confirm={`Withdraw the campaign from ${club}?`}>Withdraw</ActButton></div>}
                  </li>))}</ul>
              </li>);
          })}</ul>)}
      </Panel>

      <Panel title="New campaign">
        {!clubs.length ? <Empty title="Shortlist clubs first" body="Campaigns are offered to clubs on your shortlist." action={<Link href={`/brand/${slug}/clubs`} className={btnLime}>Find clubs</Link>} /> : (
          <WsForm action={createCampaign.bind(null, slug)} submit="Send to clubs" pendingText="Sending..." saved="Campaign sent to the clubs.">
            <WsField label="Title" name="title" required maxLength={120} placeholder="Summer match-day offer" />
            <WsArea label="Message for clubs to publish" name="message" rows={3} required maxLength={2000} hint="Clubs publish this in their own words or as written." />
            <WsField label="Link (optional)" name="linkUrl" type="url" placeholder="https://" hint="Each club gets its own GSN tracked link to this address, so clicks can be measured." />
            <div className="grid grid-cols-2 gap-3"><WsField label="Starts" name="startsOn" type="date" required defaultValue={today} /><WsField label="Ends" name="endsOn" type="date" required defaultValue={month} /></div>
            <fieldset className="grid gap-1.5"><legend className="mb-1 text-[13px] font-semibold text-black/75">Channels</legend>
              {Object.entries(AD_CHANNELS).map(([k, v]) => <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" name="channel" value={k} defaultChecked={k === "social_post"} className="accent-black" />{v}</label>)}</fieldset>
            <fieldset className="grid gap-1.5"><legend className="mb-1 text-[13px] font-semibold text-black/75">Clubs (from your shortlist)</legend>
              {clubs.map((s) => <label key={s.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="club" value={s.clubId!} className="accent-black" />{s.clubName}<span className="text-xs text-black/50">{s.followers} subscriber{s.followers === 1 ? "" : "s"}</span></label>)}</fieldset>
          </WsForm>)}
      </Panel>
    </>
  );
}
