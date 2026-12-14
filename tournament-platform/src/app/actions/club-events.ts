"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as S } from "@/db";
import { appUrl, sendEmail } from "@/lib/email";
import { requireClub } from "@/lib/guard";
import { clientIp, tooMany } from "@/lib/rate";
import { rawValues } from "@/lib/form";
import { EVENT_KINDS, cleanCode, placesLeft, rsvpCode } from "@/lib/club-events";
import type { FormState } from "./auth";

/** Club events: the club creates them (media area), anyone can RSVP, the club checks people in at the door. */
const UUID = /^[0-9a-f-]{36}$/i;
const key = z.string().trim().regex(/^([0-9a-f-]{36}\.(jpg|png|webp))?$/i, "Pick a photo again.");
const touch = (slug?: string, id?: string) => {
  revalidatePath("/dashboard/site/events");
  if (id) revalidatePath(`/dashboard/site/events/${id}`);
  if (slug) { revalidatePath(`/clubs/${slug}/events`); revalidatePath(`/clubs/${slug}`); if (id) revalidatePath(`/clubs/${slug}/events/${id}`); }
};

const eventSchema = z.object({
  title: z.string().trim().min(3, "Name the event.").max(120),
  kind: z.enum(EVENT_KINDS),
  startsAt: z.string().min(8, "Choose the date and time."),
  endsAt: z.string(),
  venue: z.string().trim().max(160),
  description: z.string().trim().max(4000),
  capacity: z.string().trim().regex(/^\d{0,6}$/, "Capacity must be a number."),
  imageKey: key,
  rsvpOpen: z.string().optional(),
});

export async function saveClubEvent(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  const club = await requireClub("media");
  const parsed = eventSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: rawValues(fd) };
  const d = parsed.data, start = new Date(d.startsAt), end = d.endsAt ? new Date(d.endsAt) : null;
  if (Number.isNaN(start.getTime())) return { error: "That date is not valid.", values: rawValues(fd) };
  if (end && (Number.isNaN(end.getTime()) || end <= start)) return { error: "The end must be after the start.", values: rawValues(fd) };
  const row = { title: d.title, kind: d.kind, startsAt: start, endsAt: end, venue: d.venue || null, description: d.description, capacity: d.capacity ? Number(d.capacity) : null, imageKey: d.imageKey || null, rsvpOpen: d.rsvpOpen === "on" };
  const db = await getDb();
  if (id) {
    const res = await db.update(S.clubEvents).set(row).where(and(eq(S.clubEvents.id, id), eq(S.clubEvents.clubId, club.id))).returning({ id: S.clubEvents.id });
    if (!res.length) return { error: "Event not found." };
    touch(club.slug, id);
    return { values: { saved: String(Date.now()) } };
  }
  const [made] = await db.insert(S.clubEvents).values({ clubId: club.id, ...row }).returning({ id: S.clubEvents.id });
  touch(club.slug);
  redirect(`/dashboard/site/events/${made.id}`);
}

export async function deleteClubEvent(id: string): Promise<void> {
  const club = await requireClub("media");
  if (!UUID.test(id)) return;
  await (await getDb()).delete(S.clubEvents).where(and(eq(S.clubEvents.id, id), eq(S.clubEvents.clubId, club.id)));
  touch(club.slug);
  redirect("/dashboard/site/events");
}

/** Check someone in by door code or by RSVP id. Returns what happened so the door screen can say it plainly. */
export async function checkIn(eventId: string, input: { code?: string; rsvpId?: string; undo?: boolean }): Promise<{ ok: boolean; message: string; name?: string; guests?: number }> {
  const club = await requireClub("media");
  if (!UUID.test(eventId)) return { ok: false, message: "Event not found." };
  const db = await getDb();
  const [ev] = await db.select({ id: S.clubEvents.id }).from(S.clubEvents).where(and(eq(S.clubEvents.id, eventId), eq(S.clubEvents.clubId, club.id)));
  if (!ev) return { ok: false, message: "Event not found." };
  const where = input.rsvpId && UUID.test(input.rsvpId) ? eq(S.clubEventRsvps.id, input.rsvpId) : input.code ? eq(S.clubEventRsvps.code, cleanCode(input.code)) : null;
  if (!where) return { ok: false, message: "Type the code from the guest's confirmation." };
  const [r] = await db.select().from(S.clubEventRsvps).where(and(eq(S.clubEventRsvps.eventId, eventId), where));
  if (!r) return { ok: false, message: "No RSVP with that code for this event." };
  if (input.undo) { await db.update(S.clubEventRsvps).set({ checkedInAt: null }).where(eq(S.clubEventRsvps.id, r.id)); touch(club.slug, eventId); return { ok: true, message: `${r.name} is no longer checked in.`, name: r.name, guests: r.guests }; }
  if (r.checkedInAt) return { ok: false, message: `${r.name} was already checked in at ${r.checkedInAt.toISOString().slice(11, 16)} UTC.`, name: r.name, guests: r.guests };
  // Flip exactly once even if two stewards scan at the same moment.
  const done = await db.update(S.clubEventRsvps).set({ checkedInAt: new Date() }).where(and(eq(S.clubEventRsvps.id, r.id), sql`${S.clubEventRsvps.checkedInAt} is null`)).returning({ id: S.clubEventRsvps.id });
  touch(club.slug, eventId);
  return done.length ? { ok: true, message: `Welcome ${r.name}${r.guests > 1 ? `, party of ${r.guests}` : ""}.`, name: r.name, guests: r.guests } : { ok: false, message: `${r.name} was already checked in.`, name: r.name, guests: r.guests };
}

export async function removeRsvp(eventId: string, rsvpId: string): Promise<void> {
  const club = await requireClub("media");
  if (!UUID.test(eventId) || !UUID.test(rsvpId)) return;
  const db = await getDb();
  const [ev] = await db.select({ id: S.clubEvents.id }).from(S.clubEvents).where(and(eq(S.clubEvents.id, eventId), eq(S.clubEvents.clubId, club.id)));
  if (ev) await db.delete(S.clubEventRsvps).where(and(eq(S.clubEventRsvps.id, rsvpId), eq(S.clubEventRsvps.eventId, eventId)));
  touch(club.slug, eventId);
}

/** Anyone: say you are coming. Idempotent per email, and never goes over capacity. */
export async function rsvp(eventId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const parsed = z.object({
    name: z.string().trim().min(2, "Enter your name.").max(80), email: z.string().trim().toLowerCase().email("Enter a valid email address."),
    phone: z.string().trim().max(30), guests: z.coerce.number().int().min(1, "At least 1 person.").max(10, "You can bring up to 9 guests."),
  }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: rawValues(fd) };
  if (!UUID.test(eventId)) return { error: "Event not found." };
  if (await tooMany(`rsvp:${await clientIp()}`, 12, 36e5)) return { error: "Too many RSVPs from this connection. Try again later.", values: rawValues(fd) };
  const db = await getDb(), d = parsed.data;
  const [ev] = await db.select({ e: S.clubEvents, club: S.clubs.name, slug: S.clubs.slug, suspended: S.clubs.suspended }).from(S.clubEvents).innerJoin(S.clubs, eq(S.clubs.id, S.clubEvents.clubId)).where(eq(S.clubEvents.id, eventId));
  if (!ev || ev.suspended) return { error: "Event not found." };
  if (!ev.e.rsvpOpen) return { error: "RSVPs are closed for this event.", values: rawValues(fd) };
  if ((ev.e.endsAt ?? ev.e.startsAt).getTime() < Date.now()) return { error: "This event has already happened.", values: rawValues(fd) };
  const [mine] = await db.select().from(S.clubEventRsvps).where(and(eq(S.clubEventRsvps.eventId, eventId), sql`lower(${S.clubEventRsvps.email}) = ${d.email}`));
  if (mine) redirect(`/clubs/${ev.slug}/events/${eventId}?code=${mine.code}`);
  const [{ n }] = await db.select({ n: sql<number>`coalesce(sum(${S.clubEventRsvps.guests}),0)::int` }).from(S.clubEventRsvps).where(eq(S.clubEventRsvps.eventId, eventId));
  const left = placesLeft(ev.e.capacity, n);
  if (left !== null && left < d.guests) return { error: left === 0 ? "Sorry, this event is full." : `Only ${left} place${left === 1 ? "" : "s"} left. Lower the number of people.`, values: rawValues(fd) };
  let code = rsvpCode();
  for (let i = 0; i < 5; i++) {
    try {
      await db.insert(S.clubEventRsvps).values({ eventId, name: d.name, email: d.email, phone: d.phone || null, guests: d.guests, code });
      break;
    } catch (e) { if (i === 4) throw e; code = rsvpCode(); }
  }
  const when = ev.e.startsAt.toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";
  await sendEmail(d.email, `You're going: ${ev.e.title}`, `Hi ${d.name},\n\nYou're on the list for ${ev.e.title} with ${ev.club}.\n\nWhen: ${when}\n${ev.e.venue ? `Where: ${ev.e.venue}\n` : ""}People: ${d.guests}\n\nYour door code: ${code}\nShow this code when you arrive.\n\n${appUrl()}/clubs/${ev.slug}/events/${eventId}?code=${code}`);
  touch(ev.slug, eventId);
  // Straight to the page that shows the door code. The event page re-renders after this (places left changed), so the form cannot be relied on to navigate.
  redirect(`/clubs/${ev.slug}/events/${eventId}?code=${code}`);
}
