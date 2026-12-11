import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { and, asc, eq, inArray } from "drizzle-orm";
import { SiteHeader } from "@/components/site-header";
import { Field } from "@/components/form-bits";
import { ActionForm } from "@/components/manager-bits";
import { ActionButtons, DeviceForm, Select } from "@/components/org-forms";
import { AI_NAME, StatusPill } from "@/components/org-bits";
import { addCamera, createDevice, createSession, createVenue, revokeDevice, saveThresholds, setSessionStatus } from "@/app/actions/production";
import { getDb, schema as S } from "@/db";
import { orgFor } from "@/lib/org-data";
import { AI_DEFAULT_THRESHOLDS, AI_KINDS, cameraState, nextSessionStatuses, STALE_AFTER_MS, type CameraState } from "@/lib/production";
import { getProduction } from "@/lib/production-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Match recording | ${BRAND.name}` };

const KIND: [string, string][] = [["rtsp", "IP camera (RTSP)"], ["srt", "Encoder over SRT"], ["hdmi", "HDMI capture card"]];
const CAM: Record<CameraState, string> = { offline: "Never connected", stale: "Not reporting", no_signal: "No signal", live: "Signal OK", recording: "Recording" };
const SESSION_VERB: Record<string, string> = { recording: "Start recording", ended: "End recording", cancelled: "Cancel" };

export default function ProductionPage({ params }: PageProps<"/org/[slug]/production">) {
  return (
    <div className="min-h-screen bg-white text-black"><SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16 text-black/60">Loading match recording...</p>}><Body params={params} /></Suspense>
    </div>
  );
}

/** Fixtures in this organisation's competitions from yesterday on, to attach a recording to. */
async function upcomingFixtures(orgId: string) {
  const db = await getDb();
  const rows = await db.select({ id: S.fixtures.id, kickoffAt: S.fixtures.kickoffAt, round: S.fixtures.round, stage: S.fixtures.stage, comp: S.competitions.name,
    home: S.fixtures.homeTeamId, away: S.fixtures.awayTeamId })
    .from(S.fixtures).innerJoin(S.competitionSeasons, eq(S.competitionSeasons.id, S.fixtures.competitionSeasonId))
    .innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId))
    .where(and(eq(S.competitions.organizationId, orgId), inArray(S.fixtures.status, ["scheduled", "live"])))
    .orderBy(asc(S.fixtures.kickoffAt), asc(S.fixtures.round)).limit(200);
  const ids = [...new Set(rows.flatMap((r) => [r.home, r.away]).filter((x): x is string => !!x))];
  const names = new Map(ids.length ? (await db.select({ id: S.teams.id, name: S.teams.name }).from(S.teams).where(inArray(S.teams.id, ids))).map((t) => [t.id, t.name]) : []);
  return rows.map((r) => [r.id, `${r.comp} · ${r.stage ?? `Round ${r.round}`}: ${names.get(r.home ?? "") ?? "TBD"} v ${names.get(r.away ?? "") ?? "TBD"}`] as [string, string]);
}

const minutes = (ms: number) => { const s = Math.round(ms / 1000); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`; };
const when = (d: Date | null) => d ? d.toISOString().slice(0, 16).replace("T", " ") + " UTC" : "never";

async function Body({ params }: { params: Promise<{ slug: string }> }) {
  await connection(); // private, live data: always render per request
  const { slug } = await params;
  const ctx = await orgFor(slug, "view");
  if (!ctx) notFound();
  const can = ctx.can("run_production");
  const { venues, cameras, devices, sessions, uploaded } = await getProduction(ctx.org.id);
  const fixtures = can ? await upcomingFixtures(ctx.org.id) : [];
  const venueOptions = venues.map((v) => [v.id, v.city ? `${v.name}, ${v.city}` : v.name] as [string, string]);
  const venueName = new Map(venues.map((v) => [v.id, v.name]));
  const now = new Date();

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <Link href={`/org/${slug}`} className="text-sm text-black/60 hover:text-black hover:underline">{ctx.org.name}</Link>
      <h1 className="mk-h text-5xl md:text-6xl">Match recording</h1>
      <p className="mt-3 max-w-2xl text-black/70">Venues, their cameras and the recording box at each ground. The box records on site and keeps recording if the internet drops. Recording never changes a score: results are still entered and confirmed on the competition.</p>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1.3fr_1fr]">
        <div className="grid min-w-0 content-start gap-8">
          <section className="border border-black/10 bg-[#f4f5ef] p-6">
            <h2 className="mk-h text-3xl">Recordings</h2>
            {sessions.length === 0 ? <p className="mt-3 border border-dashed border-black/20 p-5 text-black/60">No recordings planned. Add a venue with a camera and a box, then plan one.</p> : (
              <ul className="mt-3 divide-y divide-black/10">{sessions.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div><Link href={`/org/${slug}/production/${s.id}`} className="font-bold underline-offset-2 hover:underline">{s.title}</Link> <StatusPill status={s.status} />
                    <p className="text-sm text-black/60">{venueName.get(s.venueId)} · kick-off {when(s.startsAt)}{s.startedAt ? ` · started ${when(s.startedAt)}` : ""}{s.endedAt ? ` · ended ${when(s.endedAt)}` : ""}</p>
                    {uploaded.get(s.id) && <p className="text-sm text-black/60">Uploaded: {minutes(uploaded.get(s.id)!.ms)} of video in {uploaded.get(s.id)!.n} pieces · {(uploaded.get(s.id)!.bytes / 1e6).toFixed(0)} MB</p>}</div>
                  {can && <ActionButtons items={nextSessionStatuses(s.status).map((to) => ({ label: SESSION_VERB[to] ?? to, quiet: to === "cancelled", act: setSessionStatus.bind(null, slug, s.id, to) }))} />}
                </li>))}</ul>)}
          </section>

          {venues.length === 0 ? <section className="border border-dashed border-black/20 p-6 text-black/60">No venues yet.{can ? " Add the ground you will record at first." : ""}</section> : venues.map((v) => {
            const cams = cameras.filter((c) => c.c.venueId === v.id), boxes = devices.filter((d) => d.venueId === v.id);
            return (
              <section key={v.id} className="border border-black/10 bg-[#f4f5ef] p-6">
                <h2 className="mk-h text-3xl">{v.name}</h2>{v.city && <p className="text-sm text-black/60">{v.city}</p>}
                <h3 className="mk-h mt-5 text-2xl">Cameras</h3>
                {cams.length === 0 ? <p className="mt-2 text-sm text-black/60">No cameras yet.</p> : (
                  <ul className="mt-2 divide-y divide-black/10">{cams.map(({ c, h }) => {
                    const st = cameraState(h, now);
                    return (
                      <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div><b>{c.name}</b> <span className="text-sm text-black/60">· {KIND.find(([k]) => k === c.kind)?.[1]} · stream <code>{c.streamPath}</code>{c.position ? ` · ${c.position}` : ""}</span>
                          {h && <p className="text-sm text-black/60">{h.width && h.height ? `${h.width}×${h.height} · ` : ""}{h.fps ? `${h.fps.toFixed(0)} fps · ` : ""}{h.bitrateKbps ? `${(h.bitrateKbps / 1000).toFixed(1)} Mbps · ` : ""}{h.pendingUploads ? `${h.pendingUploads} segments waiting to upload · ` : ""}{h.freeDiskMb != null ? `${(h.freeDiskMb / 1024).toFixed(0)} GB free · ` : ""}reported {when(h.reportedAt)}</p>}</div>
                        <span className={`mk-h px-2 py-0.5 text-sm uppercase ${st === "recording" ? "bg-[#c9f53b]" : st === "live" ? "bg-black/10" : "bg-red-100 text-red-800"}`}>{CAM[st]}</span>
                      </li>);
                  })}</ul>)}
                <h3 className="mk-h mt-5 text-2xl">Recording boxes</h3>
                {boxes.length === 0 ? <p className="mt-2 text-sm text-black/60">No box registered.</p> : (
                  <ul className="mt-2 divide-y divide-black/10">{boxes.map((d) => {
                    const online = !d.revokedAt && d.lastSeenAt && now.getTime() - d.lastSeenAt.getTime() < STALE_AFTER_MS;
                    return (
                      <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div><b>{d.name}</b> <StatusPill status={d.revokedAt ? "revoked" : online ? "online" : "offline"} />
                          <p className="text-sm text-black/60">Last seen {when(d.lastSeenAt)}{d.clockOffsetMs != null ? ` · clock ${d.clockOffsetMs >= 0 ? "+" : ""}${d.clockOffsetMs} ms` : ""}{d.agentVersion ? ` · agent ${d.agentVersion}` : ""}</p></div>
                        {can && !d.revokedAt && <ActionButtons items={[{ label: "Revoke", quiet: true, act: revokeDevice.bind(null, slug, d.id) }]} />}
                      </li>);
                  })}</ul>)}
                {can && (
                  <details className="mt-5">
                    <summary className="mk-h cursor-pointer text-2xl">AI suggestion thresholds</summary>
                    <p className="mt-2 text-sm text-black/60">How sure the detector must be before it suggests an event to the operator. Higher means fewer, surer suggestions. Every suggestion still needs a person to accept it.</p>
                    <ActionForm action={saveThresholds.bind(null, slug, v.id)} submit="Save thresholds" className="mt-4 grid gap-4 sm:grid-cols-2">
                      {AI_KINDS.map((k) => <Field key={k} label={`${AI_NAME[k]} (%)`} name={k} type="number" min="0" max="100" step="1" required defaultValue={String(Math.round(100 * (v.detectorThresholds?.[k] ?? AI_DEFAULT_THRESHOLDS[k])))} />)}
                    </ActionForm>
                  </details>)}
              </section>);
          })}
        </div>

        {can && (
          <div className="grid content-start gap-8">
            {venues.length > 0 && (
              <section className="border border-black/10 bg-[#f4f5ef] p-6">
                <h2 className="mk-h text-3xl">Plan a recording</h2>
                <ActionForm action={createSession.bind(null, slug)} submit="Plan recording" className="mt-5 grid gap-4">
                  <Select label="Venue" name="venueId" required options={venueOptions} />
                  <Select label="Fixture" name="fixtureId" options={[["", "Not a fixture here (friendly, other)"], ...fixtures]} />
                  <Field label="Title" name="title" placeholder="Leave empty to use the fixture" hint="Needed when no fixture is chosen." />
                  <Field label="Kick-off" name="startsAt" type="datetime-local" required />
                </ActionForm>
              </section>)}
            <section className="border border-black/10 bg-[#f4f5ef] p-6">
              <h2 className="mk-h text-3xl">Add a venue</h2>
              <ActionForm action={createVenue.bind(null, slug)} submit="Add venue" className="mt-5 grid gap-4">
                <Field label="Name" name="name" required placeholder="Heroes Stadium" />
                <Field label="Town or city" name="city" />
              </ActionForm>
            </section>
            {venues.length > 0 && <>
              <section className="border border-black/10 bg-[#f4f5ef] p-6">
                <h2 className="mk-h text-3xl">Add a camera</h2>
                <ActionForm action={addCamera.bind(null, slug)} submit="Add camera" className="mt-5 grid gap-4">
                  <Select label="Venue" name="venueId" required options={venueOptions} />
                  <Field label="Name" name="name" required placeholder="Main camera" />
                  <Select label="Connection" name="kind" required options={KIND} />
                  <Field label="Stream name" name="streamPath" required placeholder="main" hint="The name the box publishes this camera under. The camera's address and password stay on the box." />
                  <Field label="Position" name="position" placeholder="Main stand, halfway line" />
                </ActionForm>
              </section>
              <section className="border border-black/10 bg-[#f4f5ef] p-6">
                <h2 className="mk-h text-3xl">Register a recording box</h2>
                <DeviceForm action={createDevice.bind(null, slug)} venues={venueOptions} />
              </section></>}
          </div>)}
      </div>
    </main>
  );
}
