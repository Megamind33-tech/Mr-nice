import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { PageHead } from "@/components/workspace/ui";
import { DoorDesk, EventForm } from "@/components/club-events-forms";
import { deleteClubEvent } from "@/app/actions/club-events";
import { getDb, schema as S } from "@/db";
import { requireSeat } from "@/lib/guard";
import { getClubEvents } from "@/lib/site/data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Event | ${BRAND.name}` };
const local = (d: Date | null) => (d ? d.toISOString().slice(0, 16) : "");

export default async function EventAdmin({ params }: PageProps<"/dashboard/site/events/[id]">) {
  await connection();
  const { club } = await requireSeat("media");
  const { id } = await params;
  const ev = /^[0-9a-f-]{36}$/i.test(id) ? (await getClubEvents(club.id, { includePast: true })).find((e) => e.id === id) : null;
  if (!ev) notFound();
  const rsvps = await (await getDb()).select().from(S.clubEventRsvps).where(eq(S.clubEventRsvps.eventId, id)).orderBy(asc(S.clubEventRsvps.createdAt));
  return (
    <>
      <PageHead title={ev.title} crumbs={[["Events", "/dashboard/site/events"], [ev.title]]} sub={`${ev.going} going${ev.capacity ? ` of ${ev.capacity} places` : ""}`}
        actions={<><a href={`/dashboard/site/events/${id}/export`} className="inline-flex h-9 items-center rounded-md border border-black/15 bg-white px-3.5 text-sm font-semibold hover:border-black/40">Download list (CSV)</a><Link href={`/clubs/${club.slug}/events/${id}`} target="_blank" className="inline-flex h-9 items-center rounded-md border border-black/15 bg-white px-3.5 text-sm font-semibold hover:border-black/40">View page</Link></>} />
      <div className="grid gap-6 xl:grid-cols-[1fr_1.2fr]">
        <section className="self-start rounded-lg border border-black/10 bg-white"><h2 className="border-b border-black/10 px-4 py-3 text-sm font-semibold">Details</h2>
          <div className="p-4"><EventForm v={{ id, title: ev.title, kind: ev.kind, startsAt: local(ev.startsAt), endsAt: local(ev.endsAt), venue: ev.venue ?? "", description: ev.description, capacity: ev.capacity ? String(ev.capacity) : "", imageKey: ev.imageKey ?? "", rsvpOpen: ev.rsvpOpen }} />
            <form action={deleteClubEvent.bind(null, id)} className="mt-4 border-t border-black/10 pt-4"><button className="text-xs text-black/50 underline hover:text-red-700">Delete this event and its RSVPs</button></form></div></section>
        <section className="self-start"><h2 className="mb-3 text-sm font-semibold">At the door</h2>
          <DoorDesk eventId={id} guests={rsvps.map((r) => ({ id: r.id, name: r.name, email: r.email, phone: r.phone, guests: r.guests, code: r.code, checkedIn: r.checkedInAt ? r.checkedInAt.toISOString() : null }))} /></section>
      </div>
    </>
  );
}
