import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { movePlacement } from "@/app/actions/ads";
import { ActButton, WsArea, WsField, WsForm } from "@/components/workspace/forms";
import { btnLime, Empty, PageHead } from "@/components/workspace/ui";
import { AD_CHANNELS, PLACEMENT_STATUS, type AdChannel, type PlacementStatus } from "@/lib/ads";
import { placementsForClub } from "@/lib/ads-data";
import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Ad campaigns | ${BRAND.name}` };

export default async function ClubAds() {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login?next=/dashboard/ads");
  const rows = await placementsForClub(ctx.club.id);
  return (
    <>
      <PageHead title="Ad campaigns" sub="Businesses ask you to publish their campaigns on your channels. You decide. Once you publish, send proof; the business checks it. Use your tracked link so clicks are counted." />
      {!rows.length ? <Empty title="No campaigns yet" body="When a business invites you to run a campaign, it appears here." /> : (
        <ul className="grid gap-4">{rows.map(({ p, c, brand, verified }) => {
          const st = p.status as PlacementStatus;
          return (
            <li key={p.id} className="rounded-lg border border-black/10 bg-white p-4 text-sm">
              <div className="flex flex-wrap items-baseline justify-between gap-2"><p><b>{c.title}</b> <span className="text-black/55">· {brand}{verified ? " · Verified by GSN" : ""}</span></p><span className="text-black/60">{PLACEMENT_STATUS[st]}</span></div>
              <p className="mt-1 text-black/60">{c.startsOn} to {c.endsOn} · {c.channels.map((x) => AD_CHANNELS[x as AdChannel] ?? x).join(", ")}</p>
              <p className="mt-2 whitespace-pre-line border-l-2 border-black/15 pl-3">{c.message}</p>
              {c.linkUrl && st !== "invited" && st !== "declined" && st !== "withdrawn" && <p className="mt-2">Your tracked link: <span className="font-mono break-all">{`/go/${p.id}`}</span> <span className="text-black/55">({p.clicks} click{p.clicks === 1 ? "" : "s"} so far)</span></p>}
              {p.reviewNote && st === "proof_rejected" && <p className="mt-2 rounded bg-amber-50 p-2">The business asks: {p.reviewNote}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                {st === "invited" && <><ActButton act={movePlacement.bind(null, p.id, "approved")} className={btnLime}>Approve campaign</ActButton>
                  <ActButton act={movePlacement.bind(null, p.id, "declined")} confirm="Decline this campaign? The business is told.">Decline</ActButton></>}
              </div>
              {(st === "approved" || st === "proof_rejected") && <div className="mt-3 border-t border-black/5 pt-3"><WsForm action={movePlacement.bind(null, p.id, "published")} submit="Send proof" pendingText="Sending...">
                <WsField label="Link to the post" name="proofUrl" type="url" placeholder="https://" />
                <WsArea label="Or describe where and when it ran" name="proofNote" rows={2} maxLength={1000} />
              </WsForm></div>}
              {(p.proofUrl || p.proofNote) && st !== "proof_rejected" && <p className="mt-2 text-black/60">Proof sent{p.proofUrl ? `: ${p.proofUrl}` : ""}{p.proofNote ? ` ${p.proofNote}` : ""}</p>}
            </li>);
        })}</ul>)}
    </>
  );
}
