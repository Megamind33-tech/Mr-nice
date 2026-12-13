"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb, schema as S } from "@/db";
import { audit } from "@/lib/billing/server";
import { duplicateMessage, idColumns, idFromForm, invitePlayer } from "@/lib/player-identity";
import { tooMany } from "@/lib/rate";
import { ageOn } from "@/lib/slug";
import { canRepresent } from "@/lib/talent";
import { agencyFor } from "@/lib/talent-data";
import type { FormState } from "./auth";

const POSITIONS = ["GK", "DEF", "MID", "FWD"];

/**
 * A verified agent adds an adult player who has no club on GSN. Only the player gets the invite; accepting it creates
 * their account and confirms the agency as their agent. The document is required, so nobody is registered twice.
 */
export async function addFreeAgent(slug: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await agencyFor(slug);
  const v = { name: String(fd.get("name") ?? "").trim(), position: String(fd.get("position") ?? ""), dateOfBirth: String(fd.get("dateOfBirth") ?? ""), email: String(fd.get("email") ?? "").trim().toLowerCase(), idCountry: String(fd.get("idCountry") ?? ""), idType: String(fd.get("idType") ?? "") };
  const fail = (error: string): FormState => ({ error, values: v });
  if (!ctx) return fail("Only members of this agency can add players.");
  if (!canRepresent(ctx.agency.kind)) return fail("Only player agents can add players. Scouting agencies can search and report.");
  if (!ctx.agency.verifiedAt) return fail("Your agency's licence must be verified by GSN before you add players.");
  if (v.name.length < 3) return fail("Enter the player's full name.");
  if (!POSITIONS.includes(v.position)) return fail("Choose a position.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.dateOfBirth)) return fail("Enter the date of birth.");
  const age = ageOn(v.dateOfBirth);
  if (Number.isNaN(age) || age > 60) return fail("Check the date of birth.");
  if (age < 18) return fail("Players under 18 are added by their club, with a parent or guardian's consent. Ask the club to add them.");
  if (!z.email().safeParse(v.email).success) return fail("Enter the player's own email. Only they receive the invite.");
  const doc = idFromForm(fd);
  if ("error" in doc) return fail(doc.error);
  if (!doc.id) return fail("Enter the player's identity document. It stops the same player being registered twice.");
  const dup = await duplicateMessage(doc.id); if (dup) return fail(dup);
  if (await tooMany(`agent-add:${ctx.agency.id}`, 30, 864e5)) return fail("You have added a lot of players today. Try again tomorrow.");
  const db = await getDb();
  let playerId: string;
  try {
    playerId = await db.transaction(async (tx) => {
      const [p] = await tx.insert(S.players).values({ clubId: null, addedByAgencyId: ctx.agency.id, name: v.name, position: v.position, dateOfBirth: v.dateOfBirth, guardianConsent: false, ...idColumns(doc.id!) }).returning({ id: S.players.id });
      await tx.insert(S.representations).values({ agencyId: ctx.agency.id, playerId: p.id, requestedBy: ctx.user.id, message: "Added to GSN by this agency." });
      return p.id;
    });
  } catch { return fail("A player with this document is already registered on GSN."); }
  const url = await invitePlayer(playerId, v.email, ctx.agency.name);
  await audit(ctx.user.id, "agency.player_added", `player:${playerId}`, { agency: ctx.agency.id });
  revalidatePath(`/agency/${slug}/clients`);
  return { values: { saved: String(Date.now()), invited: v.email, inviteUrl: url ?? "" } };
}
