"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, count, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { requireClub } from "@/lib/guard";
import { rawValues } from "@/lib/form";
import { money, toCents } from "@/lib/site-data";
import { designProblem, fieldValues, parseStudioDesign, publishProblem, type StudioDesign } from "@/lib/ticket-studio-design";
import { DEFAULT_TEMPLATE_ID, templateById, templateDoc } from "@/lib/ticket-studio-design/templates";
import { renderTicketDataUrl } from "@/lib/ticket-render";
import type { DesignDoc } from "@/vendor/lumio/design/types";
import type { FormState } from "./auth";

/**
 * The ticket studio: create a ticketed event, design its ticket in the studio (the platform's fork of the Lumio
 * editor), publish it. Published events appear on the club's website and on the public ticket marketplace
 * (/tickets); drafts are seen only inside the studio. Every action needs the tickets area (owner, admin or secretary).
 */

const UUID = /^[0-9a-f-]{36}$/i;
export type StudioResult = { ok: true; status?: "draft" | "published" } | { ok?: false; error: string };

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
  revalidatePath("/dashboard/tickets"); if (id) { revalidatePath(`/dashboard/tickets/${id}`); revalidatePath(`/dashboard/tickets/${id}/design`); }
  revalidatePath(`/clubs/${slug}`); revalidatePath(`/clubs/${slug}/tickets`); if (id) revalidatePath(`/clubs/${slug}/tickets/${id}`);
  revalidatePath("/tickets"); revalidatePath("/events");
}

/** What the client sent, as a stored studio design, or why it can't be stored. */
function readDesign(raw: unknown): { design: StudioDesign } | { error: string } {
  const problem = designProblem(raw);
  if (problem) return { error: problem };
  const design = parseStudioDesign(raw);
  return design ? { design } : { error: "That design could not be read. Reload the page and try again." };
}

/** New event as a draft with its ticket started from a template (built in or the club's own); then into the designer. */
export async function createTicketEvent(_p: FormState, fd: FormData): Promise<FormState> {
  const club = await requireClub("tickets");
  const parsed = details.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: rawValues(fd) };
  const d = parsed.data, at = when(d.startsAt);
  if (!at) return { error: "Choose the date and time.", values: rawValues(fd) };
  if (at.getTime() < Date.now() - 3 * 3600e3) return { error: "The date has passed. Choose a date ahead.", values: rawValues(fd) };
  const db = await getDb();
  const pick = String(fd.get("template") ?? DEFAULT_TEMPLATE_ID);
  const [own] = UUID.test(pick) ? await db.select({ design: S.ticketDesigns.design }).from(S.ticketDesigns).where(and(eq(S.ticketDesigns.id, pick), eq(S.ticketDesigns.clubId, club.id))) : [];
  const design: StudioDesign = (own && parseStudioDesign(own.design))
    ?? { engine: "lumio", doc: templateDoc(templateById(pick) ? pick : DEFAULT_TEMPLATE_ID, { accent: club.accent ?? "#c9f53b", club: club.name }) };
  const [row] = await db.insert(S.ticketEvents).values({
    clubId: club.id, title: d.title, opponent: d.opponent || null, startsAt: at, venue: d.venue || null, priceCents: toCents(d.price),
    capacity: d.capacity ? Number(d.capacity) : null, design, status: "draft",
  }).returning({ id: S.ticketEvents.id });
  touch(club.slug);
  redirect(`/dashboard/tickets/${row.id}/design`);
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
export async function saveTicketDesign(id: string, raw: unknown): Promise<StudioResult> {
  const club = await requireClub("tickets");
  if (!UUID.test(id)) return { error: "Event not found." };
  const read = readDesign(raw);
  if ("error" in read) return { error: read.error };
  const done = await (await getDb()).update(S.ticketEvents).set({ design: read.design }).where(and(eq(S.ticketEvents.id, id), eq(S.ticketEvents.clubId, club.id))).returning({ status: S.ticketEvents.status });
  if (!done.length) return { error: "Event not found." };
  touch(club.slug, id);
  return { ok: true, status: done[0].status as "draft" | "published" };
}

/** Publish the saved design: the ticket goes on sale on the club's website and the public ticket marketplace. */
export async function publishTicketEvent(id: string): Promise<StudioResult> {
  const club = await requireClub("tickets");
  if (!UUID.test(id)) return { error: "Event not found." };
  const db = await getDb();
  const [e] = await db.select({ startsAt: S.ticketEvents.startsAt, design: S.ticketEvents.design }).from(S.ticketEvents).where(and(eq(S.ticketEvents.id, id), eq(S.ticketEvents.clubId, club.id)));
  if (!e) return { error: "Event not found." };
  const design = parseStudioDesign(e.design);
  if (!design) return { error: "Design the ticket in the studio before publishing." };
  const problem = publishProblem(design);
  if (problem) return { error: problem };
  if (e.startsAt.getTime() < Date.now() - 3 * 3600e3) return { error: "This event is over. Change the date before publishing." };
  if (club.isExample) return { error: "Example clubs cannot sell tickets." };
  await db.update(S.ticketEvents).set({ status: "published", active: true, publishedAt: new Date() }).where(and(eq(S.ticketEvents.id, id), eq(S.ticketEvents.clubId, club.id)));
  touch(club.slug, id);
  return { ok: true, status: "published" };
}

/** Take a ticket off sale. Tickets already issued stay valid at the gate. */
export async function unpublishTicketEvent(id: string): Promise<StudioResult> {
  const club = await requireClub("tickets");
  if (!UUID.test(id)) return { error: "Event not found." };
  const done = await (await getDb()).update(S.ticketEvents).set({ status: "draft" }).where(and(eq(S.ticketEvents.id, id), eq(S.ticketEvents.clubId, club.id))).returning({ id: S.ticketEvents.id });
  if (!done.length) return { error: "Event not found." };
  touch(club.slug, id);
  return { ok: true, status: "draft" };
}

/**
 * The design as a fan will receive it: rendered on the server with this event's details and a sample holder.
 * The QR stays the sample: only an issued ticket carries a code that opens the gate.
 */
export async function previewTicketDesign(id: string, raw: unknown): Promise<{ ok: true; src: string } | { ok?: false; error: string }> {
  const club = await requireClub("tickets");
  if (!UUID.test(id)) return { error: "Event not found." };
  const read = readDesign(raw);
  if ("error" in read) return { error: read.error };
  const [e] = await (await getDb()).select().from(S.ticketEvents).where(and(eq(S.ticketEvents.id, id), eq(S.ticketEvents.clubId, club.id)));
  if (!e) return { error: "Event not found." };
  const values = fieldValues({ club: club.name, title: e.title, opponent: e.opponent, startsAt: e.startsAt, venue: e.venue, price: money(e.priceCents, club.currency), holder: "Ticket holder", seat: "Ticket 1 of 2", code: "TKT-SAMPLE-0001" });
  try {
    return { ok: true, src: await renderTicketDataUrl({ doc: read.design.doc, values, logoKey: club.logoKey, width: Math.min(1600, read.design.doc.width) }) };
  } catch (err) {
    console.error("ticket preview failed", err);
    return { error: "The preview could not be drawn. Try again in a moment." };
  }
}

/** One of the club's own templates, to start a ticket from in the studio. */
export async function loadClubDesign(id: string): Promise<{ ok: true; doc: DesignDoc; name: string } | { ok?: false; error: string }> {
  const club = await requireClub("tickets");
  if (!UUID.test(id)) return { error: "Template not found." };
  const [row] = await (await getDb()).select({ name: S.ticketDesigns.name, design: S.ticketDesigns.design }).from(S.ticketDesigns).where(and(eq(S.ticketDesigns.id, id), eq(S.ticketDesigns.clubId, club.id)));
  const design = row && parseStudioDesign(row.design);
  return design ? { ok: true, doc: design.doc, name: row.name } : { error: "Template not found." };
}

/** Keep a design as one of the club's own templates, to start future tickets from. */
export async function saveClubDesign(name: string, raw: unknown): Promise<StudioResult> {
  const club = await requireClub("tickets");
  const user = await getUser();
  const read = readDesign(raw);
  if ("error" in read) return { error: read.error };
  const label = String(name ?? "").trim().slice(0, 60);
  if (label.length < 2) return { error: "Name the template." };
  const db = await getDb();
  const [{ n }] = await db.select({ n: count() }).from(S.ticketDesigns).where(eq(S.ticketDesigns.clubId, club.id));
  if (n >= 40) return { error: "You have 40 templates. Delete one first." };
  await db.insert(S.ticketDesigns).values({ clubId: club.id, name: label, design: read.design, createdBy: user?.id ?? null });
  revalidatePath("/dashboard/tickets");
  return { ok: true };
}

export async function deleteClubDesign(id: string) {
  const club = await requireClub("tickets");
  if (!UUID.test(id)) return;
  await (await getDb()).delete(S.ticketDesigns).where(and(eq(S.ticketDesigns.id, id), eq(S.ticketDesigns.clubId, club.id)));
  revalidatePath("/dashboard/tickets");
}
