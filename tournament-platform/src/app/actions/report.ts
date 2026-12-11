"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { clientIp, tooMany } from "@/lib/rate";
import { rawValues } from "@/lib/form";
import type { FormState } from "./auth";

const body = z.object({ reason: z.enum(["wrong-age", "fake-results", "abuse", "scam", "privacy", "other"], { message: "Choose a reason." }), details: z.string().trim().max(1000), email: z.string().trim().max(120) });

export async function reportTarget(type: "club" | "player", id: string, _p: FormState, fd: FormData): Promise<FormState> {
  const parsed = body.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: rawValues(fd) };
  if (await tooMany(`report:${await clientIp()}`, 5, 36e5)) return { error: "You have sent several reports already. Please try again later.", values: rawValues(fd) };
  if (!/^[0-9a-f-]{36}$/.test(id)) return { error: "Unknown target." };
  await (await getDb()).insert(schema.reports).values({ targetType: type, targetId: id, reason: parsed.data.reason, details: parsed.data.details || null, reporterEmail: parsed.data.email || null });
  return { values: { sent: "1" } };
}

export async function resolveReport(id: string, outcome: "dismissed" | "actioned", action?: "hide-player" | "suspend-club" | "restore") {
  if (!(await requireAdmin())) return;
  const db = await getDb();
  const [r] = await db.select().from(schema.reports).where(eq(schema.reports.id, id));
  if (!r) return;
  if (action === "hide-player" && r.targetType === "player") await db.update(schema.players).set({ hidden: true, openToOffers: false }).where(eq(schema.players.id, r.targetId));
  if (action === "suspend-club" && r.targetType === "club") await db.update(schema.clubs).set({ suspended: true }).where(eq(schema.clubs.id, r.targetId));
  if (action === "restore") {
    if (r.targetType === "player") await db.update(schema.players).set({ hidden: false }).where(eq(schema.players.id, r.targetId));
    else await db.update(schema.clubs).set({ suspended: false }).where(eq(schema.clubs.id, r.targetId));
  }
  await db.update(schema.reports).set({ status: outcome }).where(eq(schema.reports.id, id));
  revalidatePath("/admin");
}
