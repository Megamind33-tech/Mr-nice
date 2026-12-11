import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { SiteHeader } from "@/components/site-header";
import { ActionButtons } from "@/components/org-forms";
import { AI_NAME, StatusPill } from "@/components/org-bits";
import { decideSuggestion, deleteReplay } from "@/app/actions/production";
import { getDb, schema as S } from "@/db";
import { orgFor } from "@/lib/org-data";
import { REPLAY_KINDS } from "@/lib/production";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Replays | ${BRAND.name}` };
const UUID = /^[0-9a-f-]{36}$/i;
const KIND_LABEL: Record<string, string> = { goal: "Goal", chance: "Chance", save: "Save", foul: "Foul", card: "Card", corner: "Corner", other: "Other" };

export default function ReplaysPage({ params, searchParams }: PageProps<"/org/[slug]/production/[sessionId]">) {
  return (
    <div className="min-h-screen bg-white text-black"><SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16 text-black/60">Loading replays...</p>}><Body params={params} searchParams={searchParams} /></Suspense>
    </div>
  );
}

const clock = (d: Date) => d.toISOString().slice(11, 19);
/** Match time from the start of recording, as the operator would say it ("23:41"). */
const matchTime = (at: Date, start: Date | null) => {
  if (!start) return clock(at);
  const s = Math.max(0, Math.round((at.getTime() - start.getTime()) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

async function Body({ params, searchParams }: { params: Promise<{ slug: string; sessionId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection(); // private, live data: always render per request
  const { slug, sessionId } = await params;
  const kind = String((await searchParams).kind ?? "");
  const ctx = await orgFor(slug, "view");
  if (!ctx || !UUID.test(sessionId)) notFound();
  const db = await getDb();
  const [s] = await db.select({ s: S.productionSessions, venue: S.venues.name }).from(S.productionSessions).innerJoin(S.venues, eq(S.venues.id, S.productionSessions.venueId))
    .where(and(eq(S.productionSessions.id, sessionId), eq(S.venues.organizationId, ctx.org.id)));
  if (!s) notFound();
  const filter = (REPLAY_KINDS as readonly string[]).includes(kind) ? kind : null;
  const rows = await db.select({ r: S.replays, camera: S.cameras.name }).from(S.replays).innerJoin(S.cameras, eq(S.cameras.id, S.replays.cameraId))
    .where(and(eq(S.replays.sessionId, sessionId), filter ? eq(S.replays.kind, filter) : sql`true`)).orderBy(asc(S.replays.eventAt), asc(S.cameras.name));
  const can = ctx.can("run_production");
  const ai = await db.select().from(S.aiEvents).where(eq(S.aiEvents.sessionId, sessionId)).orderBy(desc(S.aiEvents.eventAt)).limit(200);
  const pending = ai.filter((e) => e.status === "pending");
  const tally = new Map<string, { accepted: number; rejected: number; pending: number }>();
  for (const e of ai) {
    const t = tally.get(e.kind) ?? { accepted: 0, rejected: 0, pending: 0 };
    t[e.status as "accepted" | "rejected" | "pending"]++;
    tally.set(e.kind, t);
  }

  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <Link href={`/org/${slug}/production`} className="text-sm text-black/60 hover:text-black hover:underline">Match recording</Link>
      <h1 className="mk-h text-5xl md:text-6xl">{s.s.title}</h1>
      <p className="mt-3 max-w-2xl text-black/70">{s.venue} · <StatusPill status={s.s.status} /> · Replays are cut at the ground around the moments the operator marks, then uploaded here. Times are from the start of the recording.</p>

      <section className="mt-10 border border-black/10 bg-[#f4f5ef] p-6">
        <h2 className="mk-h text-3xl">AI suggestions</h2>
        <p className="mt-2 max-w-2xl text-sm text-black/60">Events the detector at the ground suggested. Each needs a person: accepting marks the moment and the box cuts its replay. Suggestions never change a score and are never published.</p>
        {ai.length === 0 ? <p className="mt-4 border border-dashed border-black/20 p-5 text-black/60">No suggestions for this recording. They appear while the detector runs at the ground.</p> : <>
          <table className="mt-4 w-full max-w-xl text-left text-sm">
            <caption className="sr-only">Suggestions reviewed, by kind</caption>
            <thead><tr className="border-b border-black/10"><th className="py-2 font-semibold">Kind</th><th className="font-semibold">Accepted</th><th className="font-semibold">Rejected</th><th className="font-semibold">Waiting</th><th className="font-semibold">Accepted share</th></tr></thead>
            <tbody>{[...tally].map(([k, t]) => (
              <tr key={k} className="border-b border-black/5"><td className="py-2">{AI_NAME[k] ?? k}</td><td>{t.accepted}</td><td>{t.rejected}</td><td>{t.pending}</td>
                <td>{t.accepted + t.rejected ? `${Math.round((100 * t.accepted) / (t.accepted + t.rejected))}%` : "-"}</td></tr>))}</tbody>
          </table>
          {pending.length > 0 && <>
            <h3 className="mk-h mt-6 text-2xl">Waiting for review</h3>
            <ul className="mt-2 divide-y divide-black/10">{pending.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div><b>{AI_NAME[e.kind] ?? e.kind}</b> <span className="text-sm text-black/60">· {matchTime(e.eventAt, s.s.startedAt)} · {Math.round(e.confidence * 100)}% sure</span>
                  <p className="text-sm text-black/60">{e.why}</p></div>
                {can && <ActionButtons items={[{ label: "Accept", act: decideSuggestion.bind(null, slug, e.id, true) }, { label: "Reject", quiet: true, act: decideSuggestion.bind(null, slug, e.id, false) }]} />}
              </li>))}</ul></>}
        </>}
      </section>

      <h2 className="mk-h mt-10 text-3xl">Replays</h2>
      <nav aria-label="Filter replays" className="mt-4 flex flex-wrap gap-3 text-sm">
        <Link href={`/org/${slug}/production/${sessionId}`} className={!filter ? "font-semibold underline" : "text-black/55 hover:text-black"}>All</Link>
        {REPLAY_KINDS.map((k) => <Link key={k} href={`/org/${slug}/production/${sessionId}?kind=${k}`} className={filter === k ? "font-semibold underline" : "text-black/55 hover:text-black"}>{KIND_LABEL[k]}</Link>)}
      </nav>

      {rows.length === 0 ? <p className="mt-6 border border-dashed border-black/20 p-6 text-black/60">{filter ? `No ${KIND_LABEL[filter].toLowerCase()} replays in this recording.` : "No replays yet. The operator marks moments on the box's Replays page at the ground; each one appears here once it is uploaded."}</p> : (
        <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{rows.map(({ r, camera }) => (
          <li key={r.id} className="min-w-0 border border-black/10 bg-[#f4f5ef]">
            <video src={`/api/production/replays/${r.id}`} controls preload="metadata" playsInline className="aspect-video w-full bg-black" />
            <div className="grid gap-1 p-4">
              <div className="flex flex-wrap items-center gap-2"><b className="mk-h text-xl">{KIND_LABEL[r.kind] ?? r.kind}</b><span className="text-sm text-black/60">{matchTime(r.eventAt, s.s.startedAt)}</span>{r.partial && <StatusPill status="partial" />}</div>
              {r.note && <p className="text-sm">{r.note}</p>}
              <p className="text-sm text-black/60">{camera} · {(r.durationMs / 1000).toFixed(1)} s · marked {clock(r.eventAt)} UTC</p>
              <div className="mt-2 flex flex-wrap items-center gap-4 text-sm">
                <a href={`/api/production/replays/${r.id}`} download={`${r.kind}-${matchTime(r.eventAt, s.s.startedAt).replace(":", "m")}s.mp4`} className="font-semibold underline">Download</a>
                {can && <ActionButtons items={[{ label: "Delete", quiet: true, act: deleteReplay.bind(null, slug, r.id) }]} />}
              </div>
            </div>
          </li>))}</ul>)}
    </main>
  );
}
