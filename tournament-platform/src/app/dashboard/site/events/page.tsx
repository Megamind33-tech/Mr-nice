import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { PageHead } from "@/components/workspace/ui";
import { EventForm } from "@/components/club-events-forms";
import { requireSeat } from "@/lib/guard";
import { getClubEvents } from "@/lib/site/data";
import { kickoff } from "@/components/club-site/types";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Events | ${BRAND.name}` };

/** Read the clock outside render so the page stays a pure function of its data. */
const nowMs = () => Date.now();

export default async function EventsPage() {
  await connection();
  const { club } = await requireSeat("media");
  const events = await getClubEvents(club.id, { includePast: true });
  const now = nowMs();
  return (
    <>
      <PageHead title="Events" sub="Training days, trials, fan days and socials. People RSVP on your website, and you check them in at the door." actions={<Link href={`/clubs/${club.slug}/events`} target="_blank" className="inline-flex h-9 items-center rounded-md border border-black/15 bg-white px-3.5 text-sm font-semibold hover:border-black/40">View on website</Link>} />
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="self-start rounded-lg border border-black/10 bg-white"><h2 className="border-b border-black/10 px-4 py-3 text-sm font-semibold">New event</h2><div className="p-4"><EventForm /></div></section>
        <section className="self-start rounded-lg border border-black/10 bg-white"><h2 className="border-b border-black/10 px-4 py-3 text-sm font-semibold">Your events</h2>
          {events.length ? <ul className="divide-y divide-black/5">{[...events].sort((a, b) => b.startsAt.getTime() - a.startsAt.getTime()).map((e) => (
            <li key={e.id}><Link href={`/dashboard/site/events/${e.id}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-black/[.03]"><span className="min-w-0"><b className="block truncate">{e.title}</b><span className="text-black/55">{kickoff(e.startsAt)} · {e.kind}</span></span>
              <span className="shrink-0 text-right text-xs"><b className="block text-base">{e.going}</b>going{(e.endsAt ?? e.startsAt).getTime() < now ? " · past" : ""}</span></Link></li>))}</ul>
            : <p className="p-6 text-sm text-black/55">No events yet. Create your first one.</p>}</section>
      </div>
    </>
  );
}
