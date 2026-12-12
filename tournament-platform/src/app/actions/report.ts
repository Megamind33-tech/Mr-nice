"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { clientIp, tooMany } from "@/lib/rate";
import { rawValues } from "@/lib/form";
import type { FormState } from "./auth";

const body = z.object({ reason: z.enum(["wrong-age", "fake-results", "abuse", "scam", "privacy", "other"], { message: "Choose a reason." }), details: z.string().trim().max(1000), email: z.string().trim().max(120) });

export async function reportTarget(type: "club" | "player" | "match" | "comment" | "listing" | "lounge", id: string, _p: FormState, fd: FormData): Promise<FormState> {
  const parsed = body.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: rawValues(fd) };
  if (await tooMany(`report:${await clientIp()}`, 5, 36e5)) return { error: "You have sent several reports already. Please try again later.", values: rawValues(fd) };
  if (!/^[0-9a-f-]{36}$/.test(id)) return { error: "Unknown target." };
  const db = await getDb();
  await db.insert(schema.reports).values({ targetType: type, targetId: id, reason: parsed.data.reason, details: parsed.data.details || null, reporterEmail: parsed.data.email || null });
  if (type === "match") {
    // Footage that several people report is hidden at once, pending admin review.
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.reports).where(and(eq(schema.reports.targetType, "match"), eq(schema.reports.targetId, id), eq(schema.reports.status, "open")));
    if (n >= 3) await db.update(schema.matchVideos).set({ hidden: true }).where(eq(schema.matchVideos.matchId, id));
  }
  if (type === "comment") {
    // A comment several people report is hidden at once, pending admin review.
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.reports).where(and(eq(schema.reports.targetType, "comment"), eq(schema.reports.targetId, id), eq(schema.reports.status, "open")));
    if (n >= 3) await db.update(schema.videoComments).set({ hidden: true }).where(eq(schema.videoComments.id, id));
  }
  if (type === "listing") {
    // A listing several people report (scams, stolen gear) is hidden at once, pending admin review.
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.reports).where(and(eq(schema.reports.targetType, "listing"), eq(schema.reports.targetId, id), eq(schema.reports.status, "open")));
    if (n >= 3) await db.update(schema.marketListings).set({ hidden: true }).where(eq(schema.marketListings.id, id));
  }
  if (type === "lounge") {
    // A lounge message several people report is hidden at once, pending admin review.
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.reports).where(and(eq(schema.reports.targetType, "lounge"), eq(schema.reports.targetId, id), eq(schema.reports.status, "open")));
    if (n >= 3) await db.update(schema.loungeMessages).set({ hidden: true }).where(eq(schema.loungeMessages.id, id));
  }
  return { values: { sent: "1" } };
}

export async function resolveReport(id: string, outcome: "dismissed" | "actioned", action?: "hide-player" | "suspend-club" | "hide-video" | "hide-comment" | "hide-listing" | "hide-lounge" | "restore") {
  if (!(await requireAdmin())) return;
  const db = await getDb();
  const [r] = await db.select().from(schema.reports).where(eq(schema.reports.id, id));
  if (!r) return;
  if (action === "hide-player" && r.targetType === "player") await db.update(schema.players).set({ hidden: true, openToOffers: false }).where(eq(schema.players.id, r.targetId));
  if (action === "suspend-club" && r.targetType === "club") await db.update(schema.clubs).set({ suspended: true }).where(eq(schema.clubs.id, r.targetId));
  if (action === "hide-video" && r.targetType === "match") await db.update(schema.matchVideos).set({ hidden: true }).where(eq(schema.matchVideos.matchId, r.targetId));
  if (action === "hide-comment" && r.targetType === "comment") await db.update(schema.videoComments).set({ hidden: true }).where(eq(schema.videoComments.id, r.targetId));
  if (action === "hide-lounge" && r.targetType === "lounge") await db.update(schema.loungeMessages).set({ hidden: true }).where(eq(schema.loungeMessages.id, r.targetId));
  if (action === "hide-listing" && r.targetType === "listing") await db.update(schema.marketListings).set({ hidden: true }).where(eq(schema.marketListings.id, r.targetId));
  if (action === "restore") {
    if (r.targetType === "listing") await db.update(schema.marketListings).set({ hidden: false }).where(eq(schema.marketListings.id, r.targetId));
    else if (r.targetType === "lounge") await db.update(schema.loungeMessages).set({ hidden: false }).where(eq(schema.loungeMessages.id, r.targetId));
    else if (r.targetType === "comment") await db.update(schema.videoComments).set({ hidden: false }).where(eq(schema.videoComments.id, r.targetId));
    else
    if (r.targetType === "match") await db.update(schema.matchVideos).set({ hidden: false }).where(eq(schema.matchVideos.matchId, r.targetId));
    else if (r.targetType === "player") await db.update(schema.players).set({ hidden: false }).where(eq(schema.players.id, r.targetId));
    else await db.update(schema.clubs).set({ suspended: false }).where(eq(schema.clubs.id, r.targetId));
  }
  await db.update(schema.reports).set({ status: outcome }).where(eq(schema.reports.id, id));
  revalidatePath("/admin", "layout");
}
