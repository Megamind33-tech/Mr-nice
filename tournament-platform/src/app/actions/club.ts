"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireClub } from "@/lib/guard";
import { SKIN_IDS } from "@/components/club-site/theme";
import { ageOn } from "@/lib/slug";
import { rawValues } from "@/lib/form";
import { duplicateMessage, idColumns, idFromForm, invitePlayer } from "@/lib/player-identity";
import type { FormState } from "./auth";

const clubSchema = z.object({
  about: z.string().trim().max(1000, "About text must be 1000 characters or fewer.").optional(),
  city: z.string().trim().max(60).optional(),
  country: z.string().trim().max(60).optional(),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a valid colour."),
  template: z.enum(SKIN_IDS as [string, ...string[]], { message: "Choose a website design." }),
});

export async function updateClub(_prev: FormState, formData: FormData): Promise<FormState> {
  const club = await requireClub();
  const fail = (error: string): FormState => ({ error, values: rawValues(formData) });
  const parsed = clubSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { about, city, country, accent, template } = parsed.data;
  const db = await getDb();
  await db.update(schema.clubs).set({ about: about || null, city: city || null, country: country || null, accent, template }).where(eq(schema.clubs.id, club.id));
  revalidatePath(`/clubs/${club.slug}`);
  revalidatePath("/dashboard");
  return { values: { saved: "1" } };
}

const POSITIONS = ["GK", "DEF", "MID", "FWD"] as const;
const playerSchema = z.object({
  name: z.string().trim().min(2, "Enter the player's name.").max(60),
  position: z.enum(POSITIONS, { message: "Choose a position." }),
  shirtNumber: z.string().optional(),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the date of birth."),
});

export async function addPlayer(_prev: FormState, formData: FormData): Promise<FormState> {
  const club = await requireClub("squad");
  const fail = (error: string): FormState => ({ error, values: rawValues(formData) });
  const parsed = playerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const { name, position, shirtNumber, dateOfBirth } = parsed.data;

  const age = ageOn(dateOfBirth);
  if (Number.isNaN(age) || age < 5 || age > 60) return fail("Check the date of birth. Players must be between 5 and 60.");
  let shirt: number | null = null;
  if (shirtNumber) {
    shirt = Number(shirtNumber);
    if (!Number.isInteger(shirt) || shirt < 0 || shirt > 99) return fail("Shirt number must be between 0 and 99.");
  }
  const guardianConsent = formData.get("guardianConsent") === "on";
  // Players under 18 without consent are saved for the club but hidden from every public page.

  const doc = idFromForm(formData);
  if ("error" in doc) return fail(doc.error);
  const inviteEmail = String(formData.get("inviteEmail") ?? "").trim().toLowerCase();
  if (inviteEmail && !z.email().safeParse(inviteEmail).success) return fail("Check the player's email address.");
  if (doc.id) { const dup = await duplicateMessage(doc.id); if (dup) return fail(dup); }

  const db = await getDb();
  let row;
  try {
    [row] = await db.insert(schema.players).values({ clubId: club.id, name, position, shirtNumber: shirt, dateOfBirth, guardianConsent, ...(doc.id ? idColumns(doc.id) : {}) }).returning({ id: schema.players.id });
  } catch { return fail("A player with this document is already registered on GSN."); } // a race on the unique index
  const inviteUrl = inviteEmail ? await invitePlayer(row.id, inviteEmail, club.name) : null;
  revalidatePath("/dashboard");
  revalidatePath(`/clubs/${club.slug}`);
  return { values: { added: name, ...(inviteUrl ? { invited: inviteEmail, inviteUrl } : {}) } };
}

export async function removePlayer(playerId: string) {
  const club = await requireClub();
  const db = await getDb();
  await db.delete(schema.players).where(and(eq(schema.players.id, playerId), eq(schema.players.clubId, club.id)));
  revalidatePath("/dashboard");
  revalidatePath(`/clubs/${club.slug}`);
}
