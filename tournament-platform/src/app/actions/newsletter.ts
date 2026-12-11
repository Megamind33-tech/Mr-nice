"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { appUrl, sendEmail } from "@/lib/email";
import { requireClub } from "@/lib/guard";
import { clientIp, tooMany } from "@/lib/rate";
import { rawValues } from "@/lib/form";
import type { FormState } from "./auth";

const S = schema;

export async function subscribe(clubId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const parsed = z.object({ email: z.string().trim().toLowerCase().email("Enter a valid email address.") }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: rawValues(fd) };
  if (await tooMany(`sub:${await clientIp()}`, 10, 36e5)) return { error: "Too many sign-ups from this connection. Try again later." };
  const db = await getDb();
  const [club] = await db.select({ id: S.clubs.id, name: S.clubs.name, suspended: S.clubs.suspended }).from(S.clubs).where(eq(S.clubs.id, clubId));
  if (!club || club.suspended) return { error: "Club not found." };
  await db.insert(S.subscribers).values({ clubId, email: parsed.data.email }).onConflictDoNothing();
  return { values: { subscribed: "1" } };
}

export async function unsubscribe(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return;
  await (await getDb()).delete(S.subscribers).where(eq(S.subscribers.id, id));
}

export async function sendNewsletter(_p: FormState, fd: FormData): Promise<FormState> {
  const club = await requireClub();
  const parsed = z.object({ subject: z.string().trim().min(3, "Write a subject.").max(120), message: z.string().trim().min(20, "Write at least a couple of sentences.").max(5000) }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: rawValues(fd) };
  if (await tooMany(`newsletter:${club.id}`, 3, 864e5)) return { error: "You can send up to 3 newsletters per day.", values: rawValues(fd) };
  const db = await getDb();
  const subs = await db.select().from(S.subscribers).where(eq(S.subscribers.clubId, club.id)).limit(2000);
  if (!subs.length) return { error: "You have no subscribers yet.", values: rawValues(fd) };
  for (const s of subs) await sendEmail(s.email, `${club.name}: ${parsed.data.subject}`, `${parsed.data.message}\n\n--\nYou receive this because you subscribed to ${club.name}.\nUnsubscribe: ${appUrl()}/unsubscribe/${s.id}`);
  revalidatePath("/dashboard/site");
  return { values: { saved: String(Date.now()), count: String(subs.length) } };
}
