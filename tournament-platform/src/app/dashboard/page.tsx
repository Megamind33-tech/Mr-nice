import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { AlertTriangle, ChevronRight, Radio, Ticket } from "lucide-react";
import { getUser } from "@/lib/auth";
import { clubForUser, studioCounts } from "@/lib/club-studio";
import { getClubMatches, getClubNames } from "@/lib/data";
import { getClubLiveList, getClubOpenFixtures, getOrders, money } from "@/lib/site-data";
import { compact } from "@/lib/sponsor";
import { btnGhost, btnLime, Empty, PageHead, Panel } from "@/components/workspace/ui";
import { Crest, FormGuide, ScoreStrip } from "@/components/scoreboard";
import { untilText, type Outcome } from "@/lib/form-guide";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Club studio | ${BRAND.name}` };

export default async function StudioOverview() {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login");
  const { club } = ctx;
  const [c, matches, orders, fixtures, lives] = await Promise.all([studioCounts(club.id), getClubMatches(club.id, 6), getOrders(club.id, 6), getClubOpenFixtures(club.id), getClubLiveList(club.id)]);
  const today = new Date();
  const next = fixtures[0];
  const onAir = lives.find((l) => l.status === "live");
  const nextLive = lives.filter((l) => l.status === "scheduled" && new Date(l.startsAt) >= today).sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt))[0];
  const names = await getClubNames([...new Set(matches.flatMap((m) => [m.clubId, m.opponentClubId]).filter(Boolean) as string[])]);
  const todo = [
    c.awaiting && { n: c.awaiting, text: `result${c.awaiting > 1 ? "s" : ""} posted by opponents to confirm`, href: "/dashboard/results" },
    c.disputed && { n: c.disputed, text: `disputed result${c.disputed > 1 ? "s" : ""} to settle`, href: "/dashboard/results" },
    c.orders && { n: c.orders, text: `order${c.orders > 1 ? "s" : ""} waiting for payment or delivery`, href: "/dashboard/site/orders" },
    c.offers && { n: c.offers, text: `sponsorship offer${c.offers > 1 ? "s" : ""} to answer`, href: "/offers" },
    c.enquiries && { n: c.enquiries, text: `transfer enquir${c.enquiries > 1 ? "ies" : "y"} this month`, href: "/dashboard/enquiries" },
    c.needConsent && { n: c.needConsent, text: `under-18 player${c.needConsent > 1 ? "s" : ""} hidden until a guardian consents`, href: "/dashboard/squad" },
  ].filter(Boolean) as { n: number; text: string; href: string }[];
  return (
    <>
      <PageHead title={club.name} sub={<>Club studio · your website is at <Link href={`/clubs/${club.slug}`} className="underline">/clubs/{club.slug}</Link></>}
        actions={<><Link href="/dashboard/squad" className={btnGhost}>Add a player</Link><Link href="/dashboard/results#post" className={btnLime}>Post a result</Link></>} />
      <MatchdayDesk club={club} next={next} onAir={onAir} nextLive={nextLive} form={matches.slice().reverse().map((m) => { const mine = m.clubId === club.id; const [a, b] = mine ? [m.goalsFor, m.goalsAgainst] : [m.goalsAgainst, m.goalsFor]; return (a > b ? "W" : a < b ? "L" : "D") as Outcome; }).slice(-5)} today={today} />
      <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 border-y border-black/10 py-3 text-sm">
        {[["Followers", compact(c.followers)], ["Match video views", compact(c.videoViews)], ["Clip views", compact(c.clipViews)], ["Squad", String(c.squad)], ["Ticketed events ahead", String(c.upcomingTickets)]].map(([k, v]) => (
          <div key={k} className="flex items-baseline gap-2"><dd className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums">{v}</dd><dt className="text-black/55">{k}</dt></div>))}
      </dl>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.3fr_1fr]">
        <div className="grid min-w-0 content-start gap-6">
          <Panel title="Needs you" pad={false}>
            {todo.length ? <ul className="divide-y divide-black/5">{todo.map((t) => (
              <li key={t.text}><Link href={t.href} className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-black/[0.02]">
                <span className="flex size-7 items-center justify-center rounded-full bg-amber-100 text-xs font-bold tabular-nums text-amber-900">{t.n}</span>
                <span className="flex-1">{t.text}</span><ChevronRight className="size-4 text-black/30" /></Link></li>))}</ul>
              : <p className="px-4 py-6 text-center text-sm text-black/55">All caught up.</p>}
          </Panel>
          <Panel title="Latest results" pad={false} action={<Link href="/dashboard/results" className="text-sm text-black/60 hover:text-black hover:underline">All results</Link>}>
            {matches.length ? <ul className="divide-y divide-black/[0.07]">{matches.map((m) => {
              const mine = m.clubId === club.id;
              const opp = { name: (mine ? (m.opponentClubId ? names.get(m.opponentClubId)?.name : null) ?? m.opponentName : names.get(m.clubId)?.name) ?? "Opponent" };
              const us = { name: club.name, accent: club.accent, logoKey: club.logoKey };
              const [h, a] = mine ? [us, opp] : [opp, us];
              return (
                <li key={m.id}><ScoreStrip home={h} away={a} homeScore={m.goalsFor} awayScore={m.goalsAgainst}
                  below={<div className="flex items-center justify-between gap-3 text-xs text-black/55"><span>{new Date(m.playedOn).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}{m.status !== "confirmed" && <span className={`ml-2 rounded-full px-2 py-0.5 font-semibold ${m.status === "disputed" ? "bg-red-100 text-red-800" : "bg-black/5 text-black/60"}`}>{m.status === "disputed" ? "Disputed" : "Unverified"}</span>}</span><Link href={`/matches/${m.id}`} className="font-medium text-black/75 underline hover:text-black">Match page</Link></div>} /></li>);
            })}</ul> : <div className="p-4"><Empty title="No results yet" body="Post your first match. Results with video earn a verified badge and build player rankings." action={<Link href="/dashboard/results#post" className={btnLime}>Post a result</Link>} /></div>}
          </Panel>
        </div>
        <div className="grid min-w-0 content-start gap-6">
          <Panel title="Recent orders" pad={false} action={<Link href="/dashboard/site/orders" className="text-sm text-black/60 hover:text-black hover:underline">All orders</Link>}>
            {orders.length ? <ul className="divide-y divide-black/5">{orders.map((o) => (
              <li key={o.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{o.itemName}{o.quantity > 1 ? ` × ${o.quantity}` : ""}</span><span className="block truncate text-xs text-black/55">{o.buyerName} · {o.kind}</span></span>
                <span className="tabular-nums">{money(o.amountCents, o.currency)}</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${o.status === "requested" ? "bg-amber-100 text-amber-900" : o.status === "cancelled" ? "bg-black/5 text-black/55" : "bg-emerald-100 text-emerald-900"}`}>{o.status === "requested" ? "New" : o.status[0].toUpperCase() + o.status.slice(1)}</span>
              </li>))}</ul> : <p className="px-4 py-6 text-center text-sm text-black/55">No orders yet. Add products or tickets to start selling.</p>}
          </Panel>
          <Panel title="Grow the club">
            <ul className="grid gap-2 text-sm">
              {[["/dashboard/videos", "Upload match video and cut clips for the feed"], ["/dashboard/site/shop", "Sell shirts and merchandise"], ["/dashboard/site/tickets", "Sell tickets for your next match"], ["/dashboard/squad", "Invite players to run their own channels"], ["/dashboard/staff", "Add staff to help run the club"]].map(([h, t]) => (
                <li key={h}><Link href={h} className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 hover:bg-black/[0.03]">{t}<ChevronRight className="size-4 text-black/30" /></Link></li>))}
            </ul>
            {c.needConsent > 0 && <p className="mt-3 flex gap-2 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900"><AlertTriangle className="size-4 shrink-0" />Under-18 players stay hidden from the public until a guardian consents.</p>}
          </Panel>
        </div>
      </div>
    </>
  );
}

type Live = Awaited<ReturnType<typeof getClubLiveList>>[number];
type Fx = Awaited<ReturnType<typeof getClubOpenFixtures>>[number];

/** The control panel opens on the club's next match, not on counters: what is coming, how the club is playing, what to do about it. */
function MatchdayDesk({ club, next, onAir, nextLive, form, today }: { club: { name: string; accent: string; logoKey: string | null }; next?: Fx; onAir?: Live; nextLive?: Live; form: Outcome[]; today: Date }) {
  const kickoff = next?.kickoffAt ? new Date(next.kickoffAt) : null;
  return (
    <section aria-labelledby="desk-h" className="overflow-hidden rounded-lg bg-white ring-1 ring-black/10">
      <div className="h-1.5" style={{ background: `linear-gradient(90deg, ${next?.homeAccent ?? club.accent} 50%, ${next?.awayAccent ?? club.accent} 50%)` }} aria-hidden />
      <div className="grid gap-6 p-5 md:grid-cols-[minmax(0,1fr)_auto] md:p-6">
        <div className="min-w-0">
          <h2 id="desk-h" className="text-sm font-medium text-black/60">
            {onAir ? "On air now" : next ? <>Next match: {next.competition}, {next.stage ?? `round ${next.round}`}</> : nextLive ? "Next broadcast" : "Next match"}
          </h2>
          {onAir ? (
            <div className="mt-3 flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#14160f] px-3 py-1 text-sm font-semibold text-[#c9f53b]"><span className="size-2 animate-pulse rounded-full bg-[#c9f53b] motion-reduce:animate-none" />Live</span>
              <p className="font-[family-name:var(--font-display)] text-3xl font-bold">{onAir.title}</p>
            </div>
          ) : next ? (
            <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4">
              <div className="flex min-w-0 flex-col items-center gap-2 text-center"><Crest side={{ name: next.home, accent: next.homeAccent, logoKey: next.homeLogo }} size={56} /><span className="line-clamp-2 font-[family-name:var(--font-display)] text-xl font-bold leading-tight md:text-2xl">{next.home}</span></div>
              <div className="flex flex-col items-center px-1 text-center leading-none">
                <span className="font-[family-name:var(--font-display)] text-3xl font-bold tabular-nums md:text-5xl">{kickoff ? kickoff.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) : "vs"}</span>
                <span className="mt-1.5 text-xs font-medium text-black/55">{kickoff ? untilText(kickoff, today) : "Date to be set"}</span>
              </div>
              <div className="flex min-w-0 flex-col items-center gap-2 text-center"><Crest side={{ name: next.away, accent: next.awayAccent, logoKey: next.awayLogo }} size={56} /><span className="line-clamp-2 font-[family-name:var(--font-display)] text-xl font-bold leading-tight md:text-2xl">{next.away}</span></div>
            </div>
          ) : nextLive ? (
            <p className="mt-3 font-[family-name:var(--font-display)] text-3xl font-bold">{nextLive.title}<span className="ml-3 font-sans text-sm font-medium text-black/55">{untilText(new Date(nextLive.startsAt), today)}</span></p>
          ) : (
            <p className="mt-3 max-w-prose text-black/65">No fixture on the calendar. Enter a competition, or schedule a broadcast so fans know when to tune in.</p>
          )}
          {next && <p className="mt-4 text-sm text-black/55">{[kickoff?.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }), next.venue].filter(Boolean).join(", ") || "The organiser has not set a date or venue yet."}</p>}
        </div>
        <div className="flex flex-col justify-between gap-5 md:min-w-[15rem] md:border-l md:border-black/10 md:pl-6">
          <div><p className="mb-2 text-sm font-medium text-black/60">Form</p><FormGuide form={form} size="lg" /></div>
          <div className="flex flex-wrap gap-2">
            {onAir ? <Link href={`/live/${onAir.id}`} className={btnLime}><Radio className="size-4" />Open the broadcast</Link>
              : <Link href="/dashboard/site/live" className={btnLime}><Radio className="size-4" />{next ? "Stream this match" : "Schedule a broadcast"}</Link>}
            {next ? <Link href={`/competitions/${next.edition}`} className={btnGhost}>Competition</Link> : <Link href="/events" className={btnGhost}>Find a competition</Link>}
            <Link href="/dashboard/site/tickets" className={btnGhost}><Ticket className="size-4" />Sell tickets</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
