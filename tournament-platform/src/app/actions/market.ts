"use server";

import { and, eq, gt } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb, schema } from "@/db";
import { requireClub } from "@/lib/guard";
import { getPlayerById } from "@/lib/data";
import { rawValues } from "@/lib/form";
import type { FormState } from "./auth";

export async function toggleOpenToOffers(playerId: string, open: boolean) {
  const club = await requireClub();
  const db = await getDb();
  await db.update(schema.players).set({ openToOffers: open }).where(and(eq(schema.players.id, playerId), eq(schema.players.clubId, club.id)));
  revalidatePath("/dashboard");
  revalidatePath("/players");
  revalidatePath(`/players/${playerId}`);
}

const msg = z.object({ message: z.string().trim().min(20, "Write at least a couple of sentences so the club knows what you are asking.").max(1000, "Keep your message under 1000 characters.") });

export async function sendInquiry(playerId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const club = await requireClub();
  const fail = (error: string): FormState => ({ error, values: rawValues(formData) });
  const parsed = msg.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error.issues[0].message);

  const player = await getPlayerById(playerId); // only public-eligible players can be contacted
  if (!player || !player.openToOffers) return fail("This player is not open to offers.");
  if (player.clubId === club.id) return fail("This is your own player.");
  if (!player.clubId) return fail("This player is a free agent. Approach them directly from their profile.");

  const db = await getDb();
  const weekAgo = new Date(Date.now() - 7 * 864e5);
  const [recent] = await db.select({ id: schema.inquiries.id }).from(schema.inquiries)
    .where(and(eq(schema.inquiries.fromClubId, club.id), eq(schema.inquiries.playerId, playerId), gt(schema.inquiries.createdAt, weekAgo)));
  if (recent) return fail("You already contacted this club about this player this week. Give them time to reply.");

  await db.insert(schema.inquiries).values({ fromClubId: club.id, toClubId: player.clubId, playerId, message: parsed.data.message });
  return { values: { sent: "1" } };
}
