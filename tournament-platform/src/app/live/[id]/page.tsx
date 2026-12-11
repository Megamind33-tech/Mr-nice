import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { AutoRefresh } from "@/components/auto-refresh";
import { Crest } from "@/components/club-site/blocks";
import { kickoff } from "@/components/club-site/types";
import { toEmbed } from "@/lib/live";
import { inkOn } from "@/lib/color";
import { getLive, getLiveEvents } from "@/lib/site-data";

export default function LivePage({ params }: PageProps<"/live/[id]">) {
  return (
    <div className="min-h-screen bg-[#0d0710] text-white">
      <SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16 text-white/60">Loading match...</p>}><Match params={params} /></Suspense>
    </div>
  );
}

async function Match({ params }: { params: Promise<{ id: string }> }) {
  const r = await getLive((await params).id);
  if (!r) notFound();
  const { m } = r;
  const events = await getLiveEvents(m.id);
  const yt = toEmbed(m.youtubeUrl), fb = toEmbed(m.facebookUrl);
  const live = m.status === "live";
  return (
    <main className="mx-auto max-w-6xl px-5 py-10" style={{ ["--accent" as string]: r.accent, ["--on-accent" as string]: inkOn(r.accent) }}>
      <title>{`${r.clubName} vs ${m.opponent} | Live`}</title>
      {live && <AutoRefresh seconds={10} />}
      <div className="border border-white/10 bg-[#17101c] p-6 md:p-8" style={{ borderTop: `4px solid ${r.accent}` }}>
        <div className="flex items-center justify-between text-xs font-bold uppercase tracking-widest">
          {live ? <span className="flex items-center gap-2 bg-[#ff2d78] px-3 py-1 text-white"><span className="size-2 animate-pulse rounded-full bg-white" />Live {m.minute}</span> : <span className="text-white/60">{m.status === "ended" ? "Full time" : `Kick-off ${kickoff(m.startsAt)}`}</span>}
          <span className="text-white/50">{m.title}{m.venue ? ` · ${m.venue}` : ""}</span>
        </div>
        <div className="mt-6 flex items-center justify-around gap-4 text-center">
          <Link href={`/clubs/${r.clubSlug}`} className="flex flex-1 flex-col items-center gap-2"><Crest club={{ name: r.clubName, logoKey: r.logoKey, accent: r.accent }} size={72} /><span className="display text-2xl">{r.clubName}</span></Link>
          <div className="display text-6xl md:text-8xl">{m.status === "scheduled" ? "vs" : `${m.scoreFor} - ${m.scoreAgainst}`}</div>
          <div className="flex flex-1 flex-col items-center gap-2"><span className="flex size-[72px] items-center justify-center rounded-full border-2 border-white/30 text-2xl font-extrabold">{m.opponent.split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span><span className="display text-2xl">{m.opponent}</span></div>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.6fr_1fr]">
        <section>
          {!yt && !fb ? <div className="flex aspect-video items-center justify-center border border-dashed border-white/20 p-6 text-center text-white/60">{m.status === "ended" ? "No stream recording was linked to this match." : "The club has not added a stream. Follow the score and updates here."}</div> : (
            <div className="space-y-6">{[yt, fb].filter(Boolean).map((e) => (
              <div key={e!.kind}><div className="aspect-video overflow-hidden bg-black"><iframe src={e!.src} title={`${e!.kind} stream`} className="size-full" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" /></div>
                <p className="mt-2 text-sm text-white/60">Not loading? <a className="font-semibold text-[#00ff85] underline" href={e!.link} target="_blank" rel="noopener noreferrer">Open on {e!.kind === "youtube" ? "YouTube" : "Facebook"}</a></p></div>))}</div>)}
        </section>
        <aside><h2 className="display text-3xl">Match timeline</h2>
          {events.length ? <ol className="mt-4 divide-y divide-white/10 border border-white/10 bg-[#17101c]">{events.map((e) => <li key={e.id} className="flex gap-4 p-4"><span className="display w-12 shrink-0 text-xl text-[#00ff85]">{e.minute ?? ""}</span><span className={e.kind === "goal" ? "font-bold" : ""}>{e.kind === "goal" ? "⚽ " : e.kind === "card" ? "🟨 " : ""}{e.text}</span></li>)}</ol> : <p className="mt-4 text-white/60">Updates will appear here during the match.</p>}
        </aside>
      </div>
    </main>
  );
}
