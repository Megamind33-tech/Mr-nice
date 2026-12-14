/* eslint-disable @next/next/no-img-element */
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import QRCode from "qrcode";
import { D, Wrap } from "@/components/club-site/blocks";
import { RsvpForm } from "@/components/club-site/rsvp-form";
import { PageHero } from "@/components/club-site/shell";
import { STOCK, img, kickoff } from "@/components/club-site/types";
import { getDb, schema as S } from "@/db";
import { CODE_RE, placesLeft } from "@/lib/club-events";
import { loadSiteClub } from "@/lib/site-club";
import { getClubEvents } from "@/lib/site/data";

/** Read the clock outside render so the page stays a pure function of its data. */
const nowMs = () => Date.now();

export default async function EventPage({ params, searchParams }: PageProps<"/clubs/[slug]/events/[id]">) {
  await connection();
  const { slug, id } = await params;
  const club = await loadSiteClub(slug);
  if (!club || !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const ev = (await getClubEvents(club.id, { includePast: true })).find((e) => e.id === id);
  if (!ev) notFound();
  const code = String((await searchParams).code ?? "").toUpperCase();
  const mine = CODE_RE.test(code) ? (await (await getDb()).select().from(S.clubEventRsvps).where(and(eq(S.clubEventRsvps.eventId, id), eq(S.clubEventRsvps.code, code))))[0] : null;
  const qr = mine ? await QRCode.toString(mine.code, { type: "svg", margin: 1, errorCorrectionLevel: "M" }) : null;
  const left = placesLeft(ev.capacity, ev.going), over = (ev.endsAt ?? ev.startsAt).getTime() < nowMs();
  return <><title>{`${ev.title} | ${club.name}`}</title><PageHero skin={club.skinId} title={ev.title} kicker={ev.kind} image={img(ev.imageKey, STOCK.training)} />
    <Wrap className="grid gap-12 py-14 lg:grid-cols-[1.4fr_1fr]">
      <div>
        <p className="text-xl font-bold" style={{ color: "var(--hi)" }}>{kickoff(ev.startsAt)}{ev.venue ? ` · ${ev.venue}` : ""}</p>
        <div className="mt-5 max-w-2xl space-y-4 text-lg" style={{ color: "var(--muted)" }}>{ev.description.split(/\n\s*\n/).filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}</div>
        <p className="mt-6 text-sm font-semibold">{ev.going} going{left !== null ? ` · ${left} place${left === 1 ? "" : "s"} left` : ""}</p>
      </div>
      <aside className="self-start p-6" style={{ border: "1px solid var(--line)", borderRadius: "var(--r, 0px)" }}>
        {mine ? (
          <div className="grid gap-3 text-center" role="status">
            <h2 style={D(club.skinId)} className="text-3xl">You&apos;re going</h2>
            <p>{mine.name}{mine.guests > 1 ? ` · party of ${mine.guests}` : ""}</p>
            <div className="mx-auto w-44 bg-white p-2" dangerouslySetInnerHTML={{ __html: qr! }} aria-label={`Door code ${mine.code}`} />
            <p className="font-mono text-2xl font-bold tracking-widest">{mine.code}</p>
            <p className="text-sm" style={{ color: "var(--muted)" }}>Show this at the door. We also emailed it to you.</p>
          </div>
        ) : over ? <p>This event has finished.</p> : !ev.rsvpOpen ? <p>RSVPs are closed for this event.</p> : left === 0 ? <p className="font-semibold">Sorry, this event is full.</p> : (
          <div className="grid gap-4"><h2 style={D(club.skinId)} className="text-3xl">Are you coming?</h2><RsvpForm eventId={id} left={left} path={`/clubs/${club.slug}/events/${id}`} /></div>)}
      </aside>
    </Wrap></>;
}
