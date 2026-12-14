import Link from "next/link";
import { CalendarDays, ClipboardCheck, Clapperboard, ScanLine, Ticket, Trophy, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { PageHead, Panel, Stat } from "@/components/workspace/ui";
import { CLUB_AREAS, type ClubArea } from "@/lib/club-access";
import { studioCounts, type ClubSeat } from "@/lib/club-studio";
import { getClubOpenFixtures, getTicketEvents } from "@/lib/site-data";

/** Where each area starts in the studio. */
const START: Record<Exclude<ClubArea, "manage">, { href: string; label: string; icon: LucideIcon }> = {
  squad: { href: "/dashboard/squad", label: "Squad", icon: Users },
  matches: { href: "/dashboard/results", label: "Results and match day", icon: Trophy },
  competitions: { href: "/dashboard/competitions", label: "Leagues and cups", icon: CalendarDays },
  media: { href: "/dashboard/videos", label: "Videos and news", icon: Clapperboard },
  tickets: { href: "/dashboard/tickets", label: "Tickets and designs", icon: Ticket },
  gate: { href: "/gate", label: "Check tickets", icon: ScanLine },
};

/** The studio's front page for staff: their own work only, never the club's money or partners. */
export async function StaffOverview({ seat }: { seat: ClubSeat }) {
  const { club, areas } = seat;
  const has = (a: ClubArea) => areas.includes(a);
  const [c, fixtures, events] = await Promise.all([
    studioCounts(club.id),
    has("matches") || has("competitions") || has("squad") ? getClubOpenFixtures(club.id) : Promise.resolve([]),
    has("tickets") || has("gate") ? getTicketEvents(club.id) : Promise.resolve([]),
  ]);
  const when = (d: Date | string | null) => (d ? new Date(d).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "Date to be confirmed");
  return (
    <>
      <PageHead title={club.name} sub={`You work here as ${seat.label}. Your studio shows the parts of the club your role covers.`} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {has("squad") && <Stat label="Players" value={c.squad} icon={Users} hint={c.needConsent ? `${c.needConsent} waiting for guardian consent` : undefined} />}
        {(has("matches") || has("competitions")) && <Stat label="Fixtures to play" value={fixtures.length} icon={CalendarDays} />}
        {(has("tickets") || has("gate")) && <Stat label="Ticketed events ahead" value={events.length} icon={Ticket} />}
        {has("media") && <Stat label="Followers" value={c.followers} icon={ClipboardCheck} />}
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Panel title="Your areas" pad={false}>
          <ul className="divide-y divide-black/5">{areas.filter((a): a is Exclude<ClubArea, "manage"> => a !== "manage").map((a) => { const s = START[a]; const I = s.icon; return (
            <li key={a}><Link href={s.href} className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-black/[0.02]">
              <span className="flex size-8 items-center justify-center rounded-md bg-[#c9f53b]/40"><I className="size-4" /></span>
              <span className="min-w-0 flex-1"><span className="block font-semibold">{s.label}</span><span className="block text-xs text-black/55">{CLUB_AREAS[a]}</span></span>
            </Link></li>); })}</ul>
          <p className="border-t border-black/5 px-4 py-3 text-xs text-black/55">Money, sponsorship, transfers, website settings and staff stay with the club owner and admins.</p>
        </Panel>
        {(has("matches") || has("competitions") || has("squad")) && <Panel title="Coming up" pad={false}>
          {!fixtures.length ? <p className="px-4 py-6 text-sm text-black/55">No fixtures waiting. They appear when a league or cup your club entered draws them.</p> : (
            <ul className="divide-y divide-black/5">{fixtures.slice(0, 6).map((f) => (
              <li key={f.id} className="px-4 py-3 text-sm"><span className="font-semibold">{f.home} v {f.away}</span><span className="block text-xs text-black/55">{f.competition} · {when(f.kickoffAt)}</span></li>))}</ul>)}
        </Panel>}
        {(has("tickets") || has("gate")) && <Panel title="Ticketed events" pad={false}>
          {!events.length ? <p className="px-4 py-6 text-sm text-black/55">No events on sale.</p> : (
            <ul className="divide-y divide-black/5">{events.slice(0, 6).map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm"><span><span className="font-semibold">{e.title}</span><span className="block text-xs text-black/55">{when(e.startsAt)}</span></span>
                <span className="tabular-nums text-black/60">{e.sold}{e.capacity ? `/${e.capacity}` : ""} sold</span></li>))}</ul>)}
        </Panel>}
      </div>
    </>
  );
}
