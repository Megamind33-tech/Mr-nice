"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, count, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { requireClub } from "@/lib/guard";
import { rawValues } from "@/lib/form";
import { toCents } from "@/lib/site-data";
import { parseDesign, publishProblem, template, TEMPLATES, type TemplateKey } from "@/lib/ticket-design";
import type { FormState } from "./auth";

/**
 * The ticket studio: create a ticketed event, design its ticket, publish it. Published events appear on the club's
 * website and on the public ticket marketplace (/tickets); drafts are seen only inside the studio.
 * Every action needs the tickets area (owner, admin or secretary).
 */

const UUID = /^[0-9a-f-]{36}$/i;
export type DesignResult = { ok: true; at: number; status?: "draft" | "published" } | { ok?: false; error: string };

const details = z.object({
  title: z.string().trim().min(3, "Name the match or event.").max(120),
  opponent: z.string().trim().max(80),
  startsAt: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/, "Choose the date and time."),
  venue: z.string().trim().max(120),
  price: z.string().trim().regex(/^\d+(\.\d{1,2})?$/, "Enter a price such as 50 or 49.50.").refine((v) => Number(v) > 0 && Number(v) <= 100000, "Enter a price above 0."),
  capacity: z.string().trim().regex(/^\d{0,6}$/, "Capacity is a whole number, or leave it empty."),
});

/** The kick-off as typed in a datetime field. Stored as UTC wall time, the way the rest of the club site shows it. */
const when = (v: string) => { const d = new Date(`${v.slice(0, 16)}:00Z`); return Number.isNaN(d.getTime()) ? null : d; };

function touch(slug: string, id?: string) {
  revalidatePath("/dashboard/tickets"); if (id) revalidatePath(`/dashboard/tickets/${id}`);
  revalidatePath(`/clubs/${slug}`); revalidatePath(`/clubs/${slug}/tickets`); if (id) revalidatePath(`/clubs/${slug}/tickets/${id}`);
  revalidatePath("/tickets"); revalidatePath("/events");
}

/** New event as a draft with its ticket started from a template; then straight into the designer. */
export async function createTicketEvent(_p: FormState, fd: FormData): Promise<FormState> {
  const club = await requireClub("tickets");
  const parsed = details.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: rawValues(fd) };
  const d = parsed.data, at = when(d.startsAt);
  if (!at) return { error: "Choose the date and time.", values: rawValues(fd) };
  if (at.getTime() < Date.now() - 3 * 3600e3) return { error: "The date has passed. Choose a date ahead.", values: rawValues(fd) };
  const t = String(fd.get("template") ?? "classic");
  const key: TemplateKey = t in TEMPLATES ? (t as TemplateKey) : "classic";
  const [own] = UUID.test(t) ? await (await getDb()).select({ design: S.ticketDesigns.design }).from(S.ticketDesigns).where(and(eq(S.ticketDesigns.id, t), eq(S.ticketDesigns.clubId, club.id))) : [];
  const design = (own && parseDesign(own.design)) ?? template(key, club.accent);
  const [row] = await (await getDb()).insert(S.ticketEvents).values({
    clubId: club.id, title: d.title, opponent: d.opponent || null, startsAt: at, venue: d.venue || null, priceCents: toCents(d.price),
    capacity: d.capacity ? Number(d.capacity) : null, design, status: "draft",
  }).returning({ id: S.ticketEvents.id });
  touch(club.slug);
  redirect(`/dashboard/tickets/${row.id}`);
}

/** Change an event's details. Price and capacity changes apply to new orders only. */
export async function updateTicketEvent(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  const club = await requireClub("tickets");
  if (!UUID.test(id)) return { error: "Event not found." };
  const parsed = details.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: rawValues(fd) };
  const d = parsed.data, at = when(d.startsAt);
  if (!at) return { error: "Choose the date and time.", values: rawValues(fd) };
  const db = await getDb();
  // A capacity below the seats already requested is allowed: sales simply stop.
  const done = await db.update(S.ticketEvents).set({ title: d.title, opponent: d.opponent || null, startsAt: at, venue: d.venue || null, priceCents: toCents(d.price), capacity: d.capacity ? Number(d.capacity) : null })
    .where(and(eq(S.ticketEvents.id, id), eq(S.ticketEvents.clubId, club.id))).returning({ id: S.ticketEvents.id });
  if (!done.length) return { error: "Event not found." };
  touch(club.slug, id);
  return { values: { saved: String(Date.now()) } };
}

/** Save the ticket artwork. A published ticket updates on the website at once. */
export async function saveTicketDesign(id: string, raw: unknown): Promise<DesignResult> {
  const club = await requireClub("tickets");
  const design = UUID.test(id) ? parseDesign(raw) : null;
  if (!design) return { error: "That design could not be read. Reload the page and try again." };
  const done = await (await getDb()).update(S.ticketEvents).set({ design }).where(and(eq(S.ticketEvents.id, id), eq(S.ticketEvents.clubId, club.id))).returning({ status: S.ticketEvents.status });
  if (!done.length) return { error: "Event not found." };
  touch(club.slug, id);
  return { ok: true, at: Date.now(), status: done[0].status as "draft" | "published" };
}

/** Save and publish: the ticket goes on sale on the club's website and the public ticket marketplace. */
export async function publishTicketEvent(id: string, raw: unknown): Promise<DesignResult> {
  const club = await requireClub("tickets");
  const design = UUID.test(id) ? parseDesign(raw) : null;
  if (!design) return { error: "That design could not be read. Reload the page and try again." };
  const problem = publishProblem(design);
  if (problem) return { error: problem };
  const db = await getDb();
  const [e] = await db.select({ startsAt: S.ticketEvents.startsAt }).from(S.ticketEvents).where(and(eq(S.ticketEvents.id, id), eq(S.ticketEvents.clubId, club.id)));
  if (!e) return { error: "Event not found." };
  if (e.startsAt.getTime() < Date.now() - 3 * 3600e3) return { error: "This event is over. Change the date before publishing." };
  if (club.isExample) return { error: "Example clubs cannot sell tickets." };
  await db.update(S.ticketEvents).set({ design, status: "published", active: true, publishedAt: new Date() }).where(and(eq(S.ticketEvents.id, id), eq(S.ticketEvents.clubId, club.id)));
  touch(club.slug, id);
  return { ok: true, at: Date.now(), status: "published" };
}

/** Take a ticket off sale. Tickets already issued stay valid at the gate. */
export async function unpublishTicketEvent(id: string): Promise<DesignResult> {
  const club = await requireClub("tickets");
  if (!UUID.test(id)) return { error: "Event not found." };
  const done = await (await getDb()).update(S.ticketEvents).set({ status: "draft" }).where(and(eq(S.ticketEvents.id, id), eq(S.ticketEvents.clubId, club.id))).returning({ id: S.ticketEvents.id });
  if (!done.length) return { error: "Event not found." };
  touch(club.slug, id);
  return { ok: true, at: Date.now(), status: "draft" };
}

/** Keep a design as one of the club's own templates, to start future tickets from. */
export async function saveClubDesign(name: string, raw: unknown): Promise<DesignResult> {
  const club = await requireClub("tickets");
  const user = await getUser();
  const design = parseDesign(raw);
  const label = String(name ?? "").trim().slice(0, 60);
  if (!design) return { error: "That design could not be read." };
  if (label.length < 2) return { error: "Name the template." };
  const db = await getDb();
  const [{ n }] = await db.select({ n: count() }).from(S.ticketDesigns).where(eq(S.ticketDesigns.clubId, club.id));
  if (n >= 40) return { error: "You have 40 templates. Delete one first." };
  await db.insert(S.ticketDesigns).values({ clubId: club.id, name: label, design, createdBy: user?.id ?? null });
  revalidatePath("/dashboard/tickets");
  return { ok: true, at: Date.now() };
}

export async function deleteClubDesign(id: string) {
  const club = await requireClub("tickets");
  if (!UUID.test(id)) return;
  await (await getDb()).delete(S.ticketDesigns).where(and(eq(S.ticketDesigns.id, id), eq(S.ticketDesigns.clubId, club.id)));
  revalidatePath("/dashboard/tickets");
}
