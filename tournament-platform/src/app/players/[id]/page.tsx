/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { BadgeCheck, Play } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { InquiryForm } from "@/components/inquiry-form";
import { initials } from "@/components/player-tile";
import { ReportButton } from "@/components/report-button";
import { getUser } from "@/lib/auth";
import { getClubByOwner, getPlayerById, getPlayerClips } from "@/lib/data";
import { ageOn } from "@/lib/slug";
import { inkOn } from "@/lib/color";
import { BRAND } from "@/lib/brand";

type Props = { params: Promise<{ id: string }> };
export const metadata: Metadata = { title: `Player | ${BRAND.name}` };
const POS: Record<string, string> = { GK: "Goalkeeper", DEF: "Defender", MID: "Midfielder", FWD: "Forward" };

export default function PlayerPage({ params }: Props) {
  return (
    <div className="min-h-screen bg-[#0d0710] text-white">
      <SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16 text-white/60">Loading player...</p>}><Profile params={params} /></Suspense>
    </div>
  );
}

async function Profile({ params }: Props) {
  const { id } = await params;
  const p = await getPlayerById(id);
  if (!p) notFound();
  const clips = await getPlayerClips(p.id);
  const user = await getUser();
  const me = user ? await getClubByOwner(user.id) : null;

  return (
    <main>
      <section className="relative overflow-hidden" style={{ background: `linear-gradient(120deg, ${p.accent}, #0d0710 75%)`, color: inkOn(p.accent) === "#ffffff" ? "#fff" : "#fff" }}>
        <span className="display pointer-events-none absolute -right-4 top-0 text-[18rem] leading-none opacity-10">{p.shirtNumber ?? ""}</span>
        <div className="relative mx-auto flex max-w-6xl flex-wrap items-center gap-8 px-5 py-14">
          {p.photoKey ? <img src={`/media/${p.photoKey}`} alt={p.name} className="size-32 rounded-full border-4 border-white/30 object-cover" /> : <span className="display flex size-32 items-center justify-center rounded-full bg-black/40 text-6xl backdrop-blur">{initials(p.name)}</span>}
          <div className="min-w-0 flex-1">
            {p.openToOffers && <span className="display bg-[#00ff85] px-3 py-1 text-lg text-[#2a0a33]">Open to offers</span>}
            <h1 className="display mt-3 text-6xl md:text-8xl">{p.name}</h1>
            <p className="mt-2 text-lg text-white/85">{POS[p.position]} · Age {ageOn(p.dateOfBirth)} · <Link href={`/clubs/${p.clubSlug}`} className="underline hover:text-[#00ff85]">{p.clubName}</Link></p>
          </div>
          <div className="grid grid-cols-4 gap-6 text-center">
            {[[p.points % 1 ? p.points.toFixed(1) : p.points, "Points"], [p.goals, "Goals"], [p.assists, "Assists"], [p.clips, "Clips"]].map(([v, l]) => (
              <div key={l as string}><div className="display text-5xl">{v}</div><div className="text-xs font-bold uppercase tracking-widest text-white/70">{l}</div></div>
            ))}
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 lg:grid-cols-[1.4fr_1fr]">
        <section>
          <h2 className="display flex items-center gap-2 text-4xl"><BadgeCheck className="size-7 text-[#00ff85]" />Verified clips</h2>
          {clips.length === 0 ? (
            <p className="mt-4 text-white/60">No video evidence yet. Points are earned from matches with video.</p>
          ) : (
            <ul className="mt-5 grid gap-5 sm:grid-cols-2">
              {clips.map((c) => (
                <li key={c.match.id}>
                  <Link href={`/matches/${c.match.id}`} className="group block border border-white/10 bg-[#17101c] hover:border-[#00ff85]">
                    <div className="relative aspect-video bg-black">
                      <video muted preload="metadata" src={`/media/${c.videoKey}#t=0.5`} className="size-full object-cover" />
                      <span className="absolute inset-0 m-auto flex size-14 items-center justify-center rounded-full bg-[#00ff85] text-[#2a0a33] transition group-hover:scale-110"><Play className="size-6 translate-x-0.5 fill-current" /></span>
                    </div>
                    <div className="p-4">
                      <div className="font-bold">{c.match.goalsFor}-{c.match.goalsAgainst} vs {c.match.opponentName}</div>
                      <div className="text-sm text-white/60">{c.match.playedOn} · {c.goals} {c.goals === 1 ? "goal" : "goals"}, {c.assists} {c.assists === 1 ? "assist" : "assists"}{c.match.status === "confirmed" ? " · Confirmed" : ""}</div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="h-fit border border-white/10 bg-[#17101c] p-6">
          <h2 className="display text-3xl">Interested in {p.name.split(" ")[0]}?</h2>
          <div className="mt-4">
            {!p.openToOffers ? <p className="text-white/60">{p.clubName} has not opened this player to offers.</p>
              : !user ? <p className="text-white/70"><Link href="/login" className="font-semibold text-[#00ff85] underline">Sign in</Link> with your club account to contact {p.clubName}. <Link href="/register" className="underline">Register free</Link> if you do not have one.</p>
              : me?.id === p.clubId ? <p className="text-white/60">This is your player.</p>
              : <InquiryForm playerId={p.id} clubName={p.clubName} />}
          </div>
          <ReportButton type="player" id={p.id} className="mt-6 text-white/55" />
        </aside>
      </div>
    </main>
  );
}
