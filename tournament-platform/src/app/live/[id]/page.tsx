import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { AutoRefresh } from "@/components/auto-refresh";
import { Crest } from "@/components/club-site/blocks";
import { kickoff } from "@/components/club-site/types";
import { toEmbed } from "@/lib/live";
import { inkOn } from "@/lib/color";
import { getLive, getLiveEvents } from "@/lib/site-data";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { LivePreviewGate } from "@/components/live-preview-gate";
import { eq } from "drizzle-orm";

export default function LivePage({ params }: PageProps<"/live/[id]">) {
  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16 text-black/60">Loading match...</p>}><Match params={params} /></Suspense>
    </div>
  );
}

async function Match({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const r = await getLive((await params).id);
  if (!r) notFound();
  const { m } = r;
  const events = await getLiveEvents(m.id);
  // A competition game's score is the match official's, read from the fixture and turned to this club's side.
  const [fx] = m.fixtureId ? await (await getDb()).select({ status: S.fixtures.status, h: S.fixtures.homeScore, a: S.fixtures.awayScore, minute: S.fixtures.minute, confirmedAt: S.fixtures.confirmedAt, homeClub: S.teams.clubId })
    .from(S.fixtures).innerJoin(S.teams, eq(S.teams.id, S.fixtures.homeTeamId)).where(eq(S.fixtures.id, m.fixtureId)) : [];
  const official = fx && (fx.status === "live" || fx.confirmedAt) && fx.h != null && fx.a != null ? (fx.homeClub === m.clubId ? [fx.h, fx.a] : [fx.a, fx.h]) : null;
  const yt = toEmbed(m.youtubeUrl), fb = toEmbed(m.facebookUrl);
  const signedIn = Boolean(await getUser());
  const live = m.status === "live";
  return (
    <main className="mx-auto max-w-6xl px-5 py-10" style={{ ["--accent" as string]: r.accent, ["--on-accent" as string]: inkOn(r.accent) }}>
      <title>{`${r.clubName} vs ${m.opponent} | Live`}</title>
      {live && <AutoRefresh seconds={10} />}
      <div className="border border-black/10 bg-[#f4f5ef] p-6 md:p-8" style={{ borderTop: `4px solid ${r.accent}` }}>
        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-widest">
          {live ? <span className="flex items-center gap-2 bg-black text-white px-3 py-1 text-black"><span className="size-2 animate-pulse rounded-full bg-white" />Live {m.minute}</span> : <span className="text-black/60">{m.status === "ended" ? "Full time" : `Kick-off ${kickoff(m.startsAt)}`}</span>}
          <span className="text-black/50">{m.title}{m.venue ? ` · ${m.venue}` : ""}</span>
        </div>
        <div className="mt-6 flex items-center justify-around gap-4 text-center">
          <Link href={`/clubs/${r.clubSlug}`} className="flex flex-1 flex-col items-center gap-2"><Crest club={{ name: r.clubName, logoKey: r.logoKey, accent: r.accent }} size={72} /><span className="mk-h text-2xl">{r.clubName}</span></Link>
          <div className="mk-h text-6xl md:text-8xl">{official ? `${official[0]} - ${official[1]}` : m.status === "scheduled" || m.fixtureId ? "vs" : `${m.scoreFor} - ${m.scoreAgainst}`}</div>
          <div className="flex flex-1 flex-col items-center gap-2"><span className="flex size-[72px] items-center justify-center rounded-full border-2 border-black/30 text-2xl font-extrabold">{m.opponent.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span><span className="mk-h text-2xl">{m.opponent}</span></div>
        </div>
        {m.fixtureId && <p className="mt-4 text-center text-xs text-black/55">{official ? `Score from the match official${fx?.confirmedAt ? ", official result" : fx?.minute ? `, ${fx.minute}` : ""}.` : "The score appears when the match official starts the game."}</p>}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <section>
          {!yt && !fb ? <div className="flex aspect-video items-center justify-center border border-dashed border-black/20 p-6 text-center text-black/60">{m.status === "ended" ? "No stream recording was linked to this match." : "The club has not added a stream. Follow the score and updates here."}</div> : (
            <LivePreviewGate matchId={m.id} signedIn={signedIn} next={`/live/${m.id}`}><div className="space-y-6">{[yt, fb].filter(Boolean).map((e) => (
              <div key={e!.kind}><div className="aspect-video overflow-hidden bg-black"><iframe src={e!.src} title={`${e!.kind} stream`} className="size-full" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" /></div>
                {signedIn && <p className="mt-2 text-sm text-black/60">To watch on a TV, use the cast button in the player. Not loading? <a className="font-semibold text-black underline" href={e!.link} target="_blank" rel="noopener noreferrer">Open on {e!.kind === "youtube" ? "YouTube" : "Facebook"}</a></p>}</div>))}</div></LivePreviewGate>)}
        </section>
        <aside>
          <Link href={`/lounge/live-${m.id}`} className="mb-6 flex items-center justify-between gap-3 bg-[#14160f] p-4 text-white hover:bg-black"><span><span className="mk-h block text-2xl">Match lounge</span><span className="text-sm text-white/65">Talk about the game with other fans</span></span><span className="bg-[#c9f53b] px-3 py-1.5 text-sm font-semibold text-black">Join</span></Link>
          <h2 className="mk-h text-3xl">Match timeline</h2>
          {events.length ? <ol className="mt-4 divide-y divide-black/10 border border-black/10 bg-[#f4f5ef]">{events.map((e) => <li key={e.id} className="flex gap-4 p-4"><span className="mk-h w-12 shrink-0 text-xl text-black">{e.minute ?? ""}</span><span className={e.kind === "goal" ? "font-bold" : ""}>{e.kind === "goal" ? "⚽ " : e.kind === "card" ? "🟨 " : ""}{e.text}</span></li>)}</ol> : <p className="mt-4 text-black/60">Updates will appear here during the match.</p>}
        </aside>
      </div>
    </main>
  );
}
