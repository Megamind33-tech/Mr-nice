"use server";

import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { getUser } from "@/lib/auth";
import { getClubByOwner } from "@/lib/data";
import { ageOn } from "@/lib/slug";
import type { FormState } from "./auth";

async function requireClub() {
  const user = await getUser();
  if (!user) redirect("/login");
  const club = await getClubByOwner(user.id);
  if (!club) redirect("/register");
  return club;
}

const clubSchema = z.object({
  about: z.string().trim().max(1000, "About text must be 1000 characters or fewer.").optional(),
  city: z.string().trim().max(60).optional(),
  country: z.string().trim().max(60).optional(),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Pick a valid colour."),
});

export async function updateClub(_prev: FormState, formData: FormData): Promise<FormState> {
  const club = await requireClub();
  const parsed = clubSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { about, city, country, accent } = parsed.data;
  const db = await getDb();
  await db.update(schema.clubs).set({ about: about || null, city: city || null, country: country || null, accent }).where(eq(schema.clubs.id, club.id));
  revalidatePath(`/clubs/${club.slug}`);
  revalidatePath("/dashboard");
  return { error: undefined, values: { saved: "1" } };
}

const POSITIONS = ["GK", "DEF", "MID", "FWD"] as const;
const playerSchema = z.object({
  name: z.string().trim().min(2, "Enter the player's name.").max(60),
  position: z.enum(POSITIONS, { message: "Choose a position." }),
  shirtNumber: z.string().optional(),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter the date of birth."),
});

export async function addPlayer(_prev: FormState, formData: FormData): Promise<FormState> {
  const club = await requireClub();
  const parsed = playerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, position, shirtNumber, dateOfBirth } = parsed.data;

  const age = ageOn(dateOfBirth);
  if (Number.isNaN(age) || age < 5 || age > 60) return { error: "Check the date of birth. Players must be between 5 and 60." };
  let shirt: number | null = null;
  if (shirtNumber) {
    shirt = Number(shirtNumber);
    if (!Number.isInteger(shirt) || shirt < 0 || shirt > 99) return { error: "Shirt number must be between 0 and 99." };
  }
  const guardianConsent = formData.get("guardianConsent") === "on";
  // Players under 18 without consent are saved for the club but hidden from every public page.

  const db = await getDb();
  await db.insert(schema.players).values({ clubId: club.id, name, position, shirtNumber: shirt, dateOfBirth, guardianConsent });
  revalidatePath("/dashboard");
  revalidatePath(`/clubs/${club.slug}`);
  return { error: undefined, values: { added: name } };
}

export async function removePlayer(playerId: string) {
  const club = await requireClub();
  const db = await getDb();
  await db.delete(schema.players).where(and(eq(schema.players.id, playerId), eq(schema.players.clubId, club.id)));
  revalidatePath("/dashboard");
  revalidatePath(`/clubs/${club.slug}`);
}
