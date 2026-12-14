import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { BedDouble, Bus, ChevronRight, GraduationCap, Handshake, HeartHandshake, Radio, Shirt, Ticket, ClipboardList, Trophy, UserSearch } from "lucide-react";
import { getUser } from "@/lib/auth";
import { clubEarnings, clubSeat, studioCounts } from "@/lib/club-studio";
import { StaffOverview } from "@/components/workspace/staff-overview";
import { clubCompetitions, officialRecord, opportunityCounts } from "@/lib/club-desk";
import { IdentityHero, HeroLink } from "@/components/gsn/identity-hero";
import { MoneyLedger } from "@/components/gsn/money-ledger";
import { OpportunityGrid } from "@/components/gsn/opportunity-grid";
import { ActivationPanel } from "@/components/gsn/activation-panel";
import { showChecklist, dayOf } from "@/lib/activation";
import { activationFacts } from "@/lib/opportunities-data";
import { getClubMatches, getClubNames } from "@/lib/data";
import { getClubLiveList, getClubOpenFixtures, getOrders, money } from "@/lib/site-data";
import { compact } from "@/lib/sponsor";
import { btnGhost, btnLime, Empty, Panel } from "@/components/workspace/ui";
import { Crest, FormGuide, ScoreStrip } from "@/components/scoreboard";
import { untilText, type Outcome } from "@/lib/form-guide";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Club studio | ${BRAND.name}` };

export default async function StudioOverview() {
  await connection();
  const user = await getUser();
  const seat = user && await clubSeat(user.id);
  if (!seat) redirect("/login");
  if (!seat.full) return <StaffOverview seat={seat} />; // staff see their own work, not the club's money and partners
  const { club } = seat;
  const [c, matches, orders, fixtures, lives, comps, record, earn, opp] = await Promise.all([studioCounts(club.id), getClubMatches(club.id, 5), getOrders(club.id, 5),
    getClubOpenFixtures(club.id), getClubLiveList(club.id), clubCompetitions(club.id), officialRecord(club.id), clubEarnings(club.id), opportunityCounts(club.id)]);
  const facts = await activationFacts(club.id);
  const today = new Date();
  const next = fixtures[0];
  const onAir = lives.find((l) => l.status === "live");
  const nextLive = lives.filter((l) => l.status === "scheduled" && new Date(l.startsAt) >= today).sort((a, b) => +new Date(a.startsAt) - +new Date(b.startsAt))[0];
  const names = await getClubNames([...new Set(matches.flatMap((m) => [m.clubId, m.opponentClubId]).filter(Boolean) as string[])]);
  const todo = [
    facts.invitesWaiting && { n: facts.invitesWaiting, text: `ad campaign invitation${facts.invitesWaiting > 1 ? "s" : ""} to answer`, href: "/dashboard/opportunities?kind=campaign" },
    c.orders && { n: c.orders, text: `order${c.orders > 1 ? "s" : ""} waiting for payment or delivery`, href: "/dashboard/site/orders" },
    c.offers && { n: c.offers, text: `sponsorship offer${c.offers > 1 ? "s" : ""} to answer`, href: "/offers" },
    c.transfers && { n: c.transfers, text: `transfer offer${c.transfers > 1 ? "s" : ""} waiting for you`, href: "/dashboard/transfers" },
    c.enquiries && { n: c.enquiries, text: `transfer enquir${c.enquiries > 1 ? "ies" : "y"} this month`, href: "/dashboard/enquiries" },
    c.agentRequests && { n: c.agentRequests, text: `agent request${c.agentRequests > 1 ? "s" : ""} for your players`, href: "/dashboard/agents" },
    c.quotes && { n: c.quotes, text: `supplier price${c.quotes > 1 ? "s" : ""} to review`, href: "/dashboard/needs" },
    c.kitReady && { n: c.kitReady, text: `jersey order${c.kitReady > 1 ? "s" : ""} with news from the printer`, href: "/dashboard/kit" },
    c.needConsent && { n: c.needConsent, text: `under-18 player${c.needConsent > 1 ? "s" : ""} hidden until a guardian consents`, href: "/dashboard/squad" },
  ].filter(Boolean) as { n: number; text: string; href: string }[];
  const KIND: Record<string, string> = { ticket: "Tickets", product: "Shop and merchandise", donation: "Donations" };
  const lines = [...earn.byKind.map((k) => ({ label: KIND[k.kind] ?? k.kind, cents: k.cents, currency: k.currency, n: k.n })),
    ...earn.sponsor.map((s) => ({ label: "Sponsorship", cents: s.cents, currency: s.currency, n: s.n, note: "Accepted and completed deals" }))];
  const months = lastSixMonths(today).map((m) => ({ month: m, cents: earn.byMonth.filter((r) => r.month === m && r.currency === club.currency).reduce((t, r) => t + r.cents, 0) }));
  const form = matches.slice().reverse().map((m) => { const mine = m.clubId === club.id; const [a, b] = mine ? [m.goalsFor, m.goalsAgainst] : [m.goalsAgainst, m.goalsFor]; return (a > b ? "W" : a < b ? "L" : "D") as Outcome; }).slice(-5);
  const place = [club.city, club.country].filter(Boolean).join(", ");

  return (
    <div className="grid gap-6">
      <IdentityHero name={club.name} accent={club.accent} logoKey={club.logoKey} coverKey={club.heroKey}
        lines={[place || null, comps.length ? comps.map((x) => x.name).join(", ") : "Not in a competition yet", <Link key="site" href={`/clubs/${club.slug}`} className="underline underline-offset-2">Public site</Link>]}
        actions={<><HeroLink href="/dashboard/squad">Add a player</HeroLink><HeroLink href="/dashboard/site/live" solid>Stream a match</HeroLink></>} />

      {showChecklist(dayOf(club.createdAt, today), facts) && <ActivationPanel facts={facts} createdAt={club.createdAt} now={today} />}

      <MatchdayDesk club={club} next={next} onAir={onAir} nextLive={nextLive} form={form} today={today} />

      <dl className="-mt-2 grid grid-cols-2 gap-x-6 gap-y-3 border-y border-black/10 py-4 text-sm sm:grid-cols-4 xl:grid-cols-7">
        {([["Followers", compact(c.followers)], ["Squad", String(c.squad)], ["Official games", String(record.played)], ["Won, drawn, lost", `${record.won}-${record.drawn}-${record.lost}`],
          ["Scored, conceded", `${record.scored}-${record.conceded}`], ["Match video views", compact(c.videoViews)], ["Clip views", compact(c.clipViews)]] as [string, string][]).map(([k, v]) => (
          <div key={k}><dt className="text-black/55">{k}</dt><dd className="font-[family-name:var(--font-display)] text-2xl font-bold tabular-nums">{v}</dd></div>))}
      </dl>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 grid-cols-1 content-start gap-6">
          <Panel title="Needs you" pad={false} action={<Link href="/dashboard/opportunities" className="text-sm text-black/60 hover:text-black hover:underline">All opportunities</Link>}>
            {todo.length ? <ul className="divide-y divide-black/5">{todo.map((t) => (
              <li key={t.text}><Link href={t.href} className="flex min-h-12 items-center gap-3 px-4 py-3 text-sm hover:bg-black/[0.02]">
                <span className="flex size-7 items-center justify-center rounded-full bg-amber-100 text-xs font-bold tabular-nums text-amber-900">{t.n}</span>
                <span className="flex-1">{t.text}</span><ChevronRight className="size-4 text-black/30" /></Link></li>))}</ul>
              : <p className="px-4 py-6 text-center text-sm text-black/55">All caught up. Nothing is waiting for you.</p>}
          </Panel>
          <Panel title="Latest results" pad={false} action={<Link href="/dashboard/results" className="text-sm text-black/60 hover:text-black hover:underline">All results</Link>}>
            {matches.length ? <ul className="divide-y divide-black/[0.07]">{matches.map((m) => {
              const mine = m.clubId === club.id;
              const opp = { name: (mine ? (m.opponentClubId ? names.get(m.opponentClubId)?.name : null) ?? m.opponentName : names.get(m.clubId)?.name) ?? "Opponent" };
              const us = { name: club.name, accent: club.accent, logoKey: club.logoKey };
              const [h, a] = mine ? [us, opp] : [opp, us];
              return (
                <li key={m.id}><ScoreStrip home={h} away={a} homeScore={m.goalsFor} awayScore={m.goalsAgainst}
                  below={<div className="flex items-center justify-between gap-3 text-xs text-black/55"><span>{new Date(m.playedOn).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}{m.competition ? `, ${m.competition}` : ""}</span><Link href={`/matches/${m.id}`} className="font-medium text-black/75 underline hover:text-black">Match page</Link></div>} /></li>);
            })}</ul> : <div className="p-4"><Empty title="No results yet" body="Results appear here when the league or tournament running your match records them." action={<Link href="/events" className={btnLime}>Find a competition</Link>} /></div>}
          </Panel>
        </div>
        <div className="grid min-w-0 grid-cols-1 content-start gap-6">
          <Panel title="Money in" action={<Link href="/dashboard/earnings" className="text-sm text-black/60 hover:text-black hover:underline">Earnings</Link>}>
            <MoneyLedger lines={lines} months={months.some((m) => m.cents) ? months : []} currency={club.currency}
              empty="Nothing received yet. Tickets, shop sales, donations and sponsorship appear here once paid." />
          </Panel>
          <Panel title="Recent orders" pad={false} action={<Link href="/dashboard/site/orders" className="text-sm text-black/60 hover:text-black hover:underline">All orders</Link>}>
            {orders.length ? <ul className="divide-y divide-black/5">{orders.map((o) => (
              <li key={o.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{o.itemName}{o.quantity > 1 ? ` × ${o.quantity}` : ""}</span><span className="block truncate text-xs text-black/55">{o.buyerName}, {KIND[o.kind]?.toLowerCase() ?? o.kind}</span></span>
                <span className="tabular-nums">{money(o.amountCents, o.currency)}</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${o.status === "requested" ? "bg-amber-100 text-amber-900" : o.status === "cancelled" ? "bg-black/5 text-black/55" : "bg-emerald-100 text-emerald-900"}`}>{o.status === "requested" ? "New" : o.status[0].toUpperCase() + o.status.slice(1)}</span>
              </li>))}</ul> : <p className="px-4 py-6 text-center text-sm text-black/55">No orders yet. Add products or tickets to start selling.</p>}
          </Panel>
        </div>
      </div>

      <section aria-labelledby="opp-h">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <h2 id="opp-h" className="font-[family-name:var(--font-display)] text-3xl font-bold">Opportunities for {club.name}</h2>
          <p className="text-sm text-black/55">Counts are live listings on GSN right now.</p>
        </div>
        <OpportunityGrid items={[
          { title: "Sponsorship", icon: Handshake, href: "/offers", count: opp.offers, unit: "to answer", hot: opp.offers > 0, body: `${opp.brands} brand${opp.brands === 1 ? "" : "s"} on GSN can find you and send offers.` },
          { title: "Kit and equipment", icon: Shirt, href: "/dashboard/kit", count: opp.printers + opp.kit, unit: "suppliers", body: `${opp.printers} kit printer${opp.printers === 1 ? "" : "s"} and ${opp.kit} gear or printing listing${opp.kit === 1 ? "" : "s"}.` },
          { title: "Player recruitment", icon: UserSearch, href: "/transfers", count: opp.players, unit: "open to offers", body: "Players at other clubs who are open to a move." },
          { title: "Coaches and staff", icon: GraduationCap, href: "/market?tab=services", count: opp.coaches, unit: "listings", body: "Coaching, fitness, physio and analysis services." },
          { title: "Tournaments", icon: Trophy, href: "/events", count: opp.tournaments, unit: "open", body: "Tournaments and league registrations accepting clubs." },
          { title: "Transport", icon: Bus, href: "/market?tab=services&category=travel", count: opp.travel, unit: "listings", body: "Team travel services listed in the marketplace." },
          { title: "Your needs", icon: ClipboardList, href: "/dashboard/needs", count: opp.needs, unit: "open", hot: c.quotes > 0, body: c.quotes ? `${c.quotes} supplier price${c.quotes === 1 ? "" : "s"} waiting for you.` : "Post what the club needs and ask suppliers for prices." },
          { title: "Funding and donations", icon: HeartHandshake, href: "/dashboard/site/giving", body: "Collect donations from fans on your club site." },
          { title: "Accommodation, catering and venues", icon: BedDouble, href: "/market?tab=services", count: opp.hosting, unit: "listings", body: "Team accommodation, catering, pitch hire and medical cover." },
        ]} />
      </section>
    </div>
  );
}

function lastSixMonths(now: Date) {
  return Array.from({ length: 6 }, (_, i) => { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5 + i, 1)); return d.toISOString().slice(0, 7); });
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
