/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { BadgeCheck, Play } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { InquiryForm } from "@/components/inquiry-form";
import { ApproachForm } from "@/components/approach-form";
import { ActButton } from "@/components/workspace/forms";
import { withdrawApproach } from "@/app/actions/approaches";
import { APPROACH_KINDS, APPROACH_STATUS } from "@/lib/approaches";
import { clubForUser } from "@/lib/club-studio";
import { approachesFromClubTo } from "@/lib/approaches-data";
import { initials } from "@/components/player-tile";
import { ReportButton } from "@/components/report-button";
import { getUser } from "@/lib/auth";
import { getClubByOwner, getPlayerById, getPlayerClips } from "@/lib/data";
import { mayViewTraining } from "@/lib/club-studio";
import { connection } from "next/server";
import { FollowPlayerButton } from "@/components/follow-player";
import { getChannelExtras } from "@/lib/player-channel";
import { getPlayerFeedClips } from "@/lib/feed";
import { money } from "@/lib/site-data";
import { ageOn } from "@/lib/slug";
import { getPlayerAnalysis, isAnalysisPublic, isPlayerAccount } from "@/lib/analysis-data";
import { PlayerDataProfile } from "@/components/analysis/player-data-profile";
import { inkOn } from "@/lib/color";
import { BRAND } from "@/lib/brand";
import { SeasonTable } from "@/components/growth";
import { ExperienceOffers } from "@/components/experience-offers";
import { PlayerSupport } from "@/components/support-form";
import { playerAgency } from "@/lib/talent-data";
import { SOCIAL_SITES, type SocialSite } from "@/lib/player-rules";

type Props = { params: Promise<{ id: string }> };
export const metadata: Metadata = { title: `Player | ${BRAND.name}` };
const POS: Record<string, string> = { GK: "Goalkeeper", DEF: "Defender", MID: "Midfielder", FWD: "Forward" };

export default function PlayerPage({ params }: Props) {
  return (
    <div className="min-h-screen bg-white text-black">
      <SiteHeader />
      <Suspense fallback={<p className="mx-auto max-w-6xl px-5 py-16 text-black/60">Loading player...</p>}><Profile params={params} /></Suspense>
    </div>
  );
}

async function Profile({ params }: Props) {
  await connection(); // follows and live data: render per request
  const { id } = await params;
  const p = await getPlayerById(id);
  if (!p) notFound();
  const user = await getUser();
  const [clips, me, x, shorts] = await Promise.all([getPlayerClips(p.id), user ? getClubByOwner(user.id) : null, getChannelExtras(p.id, p.clubId, user?.id ?? null), getPlayerFeedClips(p.id, user?.id ?? null, 24)]);
  const agency = await playerAgency(p.id);
  // Training is for the club's own people: the owner and club-wide staff see every player, a one-team coach only their team's players.
  const own = !!user && (await isPlayerAccount(p.id, user.id)); // the player's own account always sees their own training
  const inClub = own || (user && p.clubId ? await mayViewTraining(user.id, p.clubId, p.id) : false);
  // A player (or guardian) can switch the video numbers off for the public; the player and their club still see them.
  const measured = !(await isAnalysisPublic(p.id)) && !own && !inClub ? null : await getPlayerAnalysis(p.id, own ? { all: true } : inClub && p.clubId ? { clubId: p.clubId } : "none");
  const myClub = p.freeAgent && user ? await clubForUser(user.id) : null;
  const sent = myClub ? await approachesFromClubTo(myClub.club.id, p.id) : [];
  const pin = shorts.findIndex((c) => c.id === x.pinnedClipId);
  if (pin > 0) shorts.unshift(...shorts.splice(pin, 1));
  shorts.splice(12);
  const links = (Object.keys(SOCIAL_SITES) as SocialSite[]).filter((k) => x.social[k]);

  return (
    <main>
      <section className="relative overflow-hidden" style={{ background: `linear-gradient(120deg, ${p.accent}, #0d0710 75%)`, color: inkOn(p.accent) === "#ffffff" ? "#fff" : "#fff" }}>
        <span className="mk-h pointer-events-none absolute -right-4 top-0 text-[18rem] leading-none opacity-10">{p.shirtNumber ?? ""}</span>
        <div className="relative mx-auto flex max-w-6xl flex-wrap items-center gap-8 px-5 py-14">
          {p.photoKey ? <img src={`/media/${p.photoKey}`} alt={p.name} className="size-32 rounded-full border-4 border-black/30 object-cover" /> : <span className="mk-h flex size-32 items-center justify-center rounded-full bg-black/40 text-6xl backdrop-blur">{initials(p.name)}</span>}
          <div className="min-w-0 flex-1">
            {p.openToOffers && <span className="mk-h bg-[#c9f53b] px-3 py-1 text-lg text-black">Open to offers</span>}
            <h1 className="mk-h mt-3 text-6xl md:text-8xl">{p.name}</h1>
            {x.headline && <p className="mt-1 text-xl font-semibold text-white">{x.headline}</p>}
            <p className="mt-2 text-lg text-black/85">{POS[p.position]} · Age {ageOn(p.dateOfBirth)} · {p.freeAgent ? <span className="font-semibold">Free agent</span> : <Link href={`/clubs/${p.clubSlug}`} className="underline hover:text-black">{p.clubName}</Link>}</p>
            {x.bio && <p className="mt-3 max-w-xl text-white/85">{x.bio}</p>}
            <div className="mt-4 flex flex-wrap items-center gap-3"><FollowPlayerButton playerId={p.id} following={x.following} count={x.followers} signedIn={Boolean(user)} />
              {links.map((k) => <a key={k} href={x.social[k]} target="_blank" rel="noopener noreferrer nofollow" className="rounded-full border border-white/30 px-3 py-1 text-sm text-white hover:bg-white hover:text-black">{SOCIAL_SITES[k][0]}</a>)}
              {agency && <span className="rounded-full border border-white/30 px-3 py-1 text-sm text-white/85">Represented by {agency.name}{agency.verified ? " (licence verified)" : ""}</span>}
              {x.claimed && <span className="flex items-center gap-1 text-sm text-white/80"><BadgeCheck className="size-4" />Run by {p.name.split(" ")[0]}</span>}</div>
          </div>
          <div className="grid grid-cols-4 gap-6 text-center">
            {[[p.points % 1 ? p.points.toFixed(1) : p.points, "Points"], [p.goals, "Goals"], [p.assists, "Assists"], [p.clips, "Clips"]].map(([v, l]) => (
              <div key={l as string}><div className="mk-h text-5xl">{v}</div><div className="text-xs font-bold uppercase tracking-widest opacity-70">{l}</div></div>
            ))}
          </div>
        </div>
      </section>

      {(shorts.length > 0 || x.nextFixture || x.tickets.length > 0 || x.products.length > 0) && (
        <div className="mx-auto grid max-w-6xl gap-10 px-5 pt-12">
          {shorts.length > 0 && (
            <section aria-label="Clips">
              <div className="flex items-end justify-between gap-3"><h2 className="mk-h text-4xl">Clips</h2><Link href={`/feed?c=${shorts[0].id}`} className="font-semibold underline">Watch in the feed</Link></div>
              <ul className="mt-4 flex gap-3 overflow-x-auto pb-2">{shorts.map((c) => (
                <li key={c.id} className="w-40 shrink-0"><Link href={`/feed?c=${c.id}`} className="block overflow-hidden rounded-xl bg-black text-white hover:opacity-90">
                  <div className="flex aspect-[9/16] items-end bg-cover bg-center p-3" style={c.poster ? { backgroundImage: `linear-gradient(to top, rgba(0,0,0,.8), transparent 60%), url(/media/${c.poster})` } : undefined}>
                    <span className="line-clamp-3 text-sm font-semibold">{c.id === x.pinnedClipId && <span className="mb-1 block w-fit rounded-full bg-[#c9f53b] px-2 py-0.5 text-[11px] text-black">Pinned</span>}{c.caption}</span></div></Link>
                  <p className="mt-1 text-xs text-black/55">{Intl.NumberFormat("en", { notation: "compact" }).format(c.views)} views · {c.likes} likes</p></li>))}</ul>
            </section>)}
          {(x.nextFixture || x.tickets.length > 0) && (
            <section aria-label="Next match" className="grid gap-4 md:grid-cols-2">
              {x.nextFixture && (
                <div className="border border-black/10 bg-[#f4f5ef] p-6">
                  <p className="mk-h text-lg">Next match · {x.nextFixture.competition}</p>
                  <p className="mk-h mt-2 text-3xl">{x.nextFixture.homeClub} v {x.nextFixture.awayClub}</p>
                  <p className="mt-1 text-sm text-black/60">{x.nextFixture.f.stage ?? `Round ${x.nextFixture.f.round}`}{x.nextFixture.f.kickoffAt ? ` · ${x.nextFixture.f.kickoffAt.toISOString().slice(0, 16).replace("T", " ")}` : " · date to be confirmed"}{x.nextFixture.f.venue ? ` · ${x.nextFixture.f.venue}` : ""}</p>
                  <Link href={`/competitions/${x.nextFixture.f.competitionSeasonId}`} className="mt-3 inline-block text-sm font-semibold underline">Table and fixtures</Link>
                </div>)}
              {x.tickets.map((t) => (
                <Link key={t.id} href={`/clubs/${p.clubSlug}/tickets/${t.id}`} className="block border border-black/10 bg-[#f4f5ef] p-6 transition hover:border-black">
                  <p className="mk-h text-lg">Tickets</p><p className="mk-h mt-2 text-3xl">{t.title}</p>
                  <p className="mt-1 text-sm text-black/60">{t.startsAt.toISOString().slice(0, 16).replace("T", " ")}{t.venue ? ` · ${t.venue}` : ""} · {money(t.priceCents, x.currency)}</p>
                  <span className="mk-h mt-3 inline-block bg-[#c9f53b] px-4 py-1.5 text-lg">Get tickets</span>
                </Link>))}
            </section>)}
          {x.products.length > 0 && (
            <section aria-label="Shop">
              <h2 className="mk-h text-4xl">Shop {p.name.split(" ")[0]}&apos;s gear</h2>
              <ul className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">{x.products.map((pr) => (
                <li key={pr.id}><Link href={`/clubs/${p.clubSlug}/shop/${pr.id}`} className="block border border-black/10 bg-[#f4f5ef] transition hover:border-black">
                  {pr.imageKey ? <img src={`/media/${pr.imageKey}`} alt="" className="aspect-square w-full object-cover" /> : <div className="aspect-square bg-black/5" />}
                  <div className="p-3"><p className="font-semibold">{pr.name}</p><p className="text-sm text-black/60">{money(pr.priceCents, x.currency)}</p></div></Link></li>))}</ul>
            </section>)}
        </div>)}

      <ExperienceOffers playerId={p.id} firstName={p.name.split(" ")[0]} />
      <PlayerSupport playerId={p.id} />
      {measured && <PlayerDataProfile lines={measured.lines} squadMPerMin={measured.squadMPerMin} firstName={p.name.split(" ")[0]} clubView={inClub} own={own} />}
      <section aria-label="Season stats" className="mx-auto max-w-6xl px-5 pt-12"><h2 className="mk-h mb-4 text-4xl">Season by season</h2><SeasonTable playerId={p.id} /></section>

      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 lg:grid-cols-[1.4fr_1fr]">
        <section>
          <h2 className="mk-h flex items-center gap-2 text-4xl"><BadgeCheck className="size-7 text-black" />Verified clips</h2>
          {clips.length === 0 ? (
            <p className="mt-4 text-black/60">No video evidence yet. Points are earned from matches with video.</p>
          ) : (
            <ul className="mt-5 grid gap-5 sm:grid-cols-2">
              {clips.map((c) => (
                <li key={c.match.id}>
                  <Link href={`/matches/${c.match.id}`} className="group block border border-black/10 bg-[#f4f5ef] hover:border-black">
                    <div className="relative aspect-video bg-black">
                      <video muted preload="metadata" src={`/media/${c.videoKey}#t=0.5`} className="size-full object-cover" />
                      <span className="absolute inset-0 m-auto flex size-14 items-center justify-center rounded-full bg-[#c9f53b] text-black transition group-hover:scale-110"><Play className="size-6 translate-x-0.5 fill-current" /></span>
                    </div>
                    <div className="p-4">
                      <div className="font-bold">{c.match.goalsFor}-{c.match.goalsAgainst} vs {c.match.opponentName}</div>
                      <div className="text-sm text-black/60">{c.match.playedOn} · {c.goals} {c.goals === 1 ? "goal" : "goals"}, {c.assists} {c.assists === 1 ? "assist" : "assists"}{c.match.status === "confirmed" ? " · Confirmed" : ""}</div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="h-fit border border-black/10 bg-[#f4f5ef] p-6">
          <h2 className="mk-h text-3xl">Interested in {p.name.split(" ")[0]}?</h2>
          <div className="mt-4" id="approach">
            {p.freeAgent ? (
              !user ? <p className="text-black/70">{p.name.split(" ")[0]} is a free agent: no club, no transfer fee. <Link href={`/login?next=/players/${p.id}`} className="font-semibold text-black underline">Sign in</Link> with your club account to approach them{agency ? ` or their agent at ${agency.name}` : ""}.</p>
              : !myClub ? <p className="text-black/60">Only a club&apos;s owner or admin can approach a player. {agency ? `${p.name.split(" ")[0]} is represented by ${agency.name}.` : ""}</p>
              : <>
                  {sent.length > 0 && <ul className="mb-4 grid gap-2 text-sm">{sent.map((a) => (
                    <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 border border-black/10 bg-white px-3 py-2">
                      <span>{APPROACH_KINDS[a.kind as keyof typeof APPROACH_KINDS]} · {a.createdAt.toISOString().slice(0, 10)} · <b>{APPROACH_STATUS[a.status as keyof typeof APPROACH_STATUS]}</b></span>
                      {a.status === "open" && <ActButton act={withdrawApproach.bind(null, a.id)} confirm="Withdraw this approach?">Withdraw</ActButton>}
                    </li>))}</ul>}
                  {!sent.some((a) => a.status === "open") && <ApproachForm playerId={p.id} firstName={p.name.split(" ")[0]} currency={myClub.club.currency} />}
                </>
            ) : !p.openToOffers ? <p className="text-black/60">{p.clubName} has not opened this player to offers.</p>
              : !user ? <p className="text-black/70"><Link href="/login" className="font-semibold text-black underline">Sign in</Link> with your club account to contact {p.clubName}. <Link href="/register" className="underline">Register free</Link> if you do not have one.</p>
              : me?.id === p.clubId ? <p className="text-black/60">This is your player.</p>
              : <><InquiryForm playerId={p.id} clubName={p.clubName} /><Link href={`/transfers/offers/new?player=${p.id}`} className="mk-h mt-4 inline-block bg-[#c9f53b] px-4 py-1.5 text-lg text-black">Make a transfer offer</Link></>}
          </div>
          <ReportButton type="player" id={p.id} className="mt-6 text-black/55" />
        </aside>
      </div>
    </main>
  );
}
