import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { appUrl, sendEmail } from "@/lib/email";
import { idHash, idKey, idLast4, idProblem, type IdType } from "@/lib/player-id";
import { ageOn } from "@/lib/slug";

export type IdInput = { type: IdType; country: string; number: string };

/** Reads the three ID fields. null when all are empty (the document is optional there); an error when half filled. */
export function idFromForm(fd: FormData): { id: IdInput | null } | { error: string } {
  const type = String(fd.get("idType") ?? "").trim(), country = String(fd.get("idCountry") ?? "").trim().toUpperCase(), number = String(fd.get("idNumber") ?? "").trim();
  if (!number) return { id: null };
  const problem = idProblem({ type, country, number });
  return problem ? { error: problem } : { id: { type: type as IdType, country, number } };
}

export const idColumns = (i: IdInput) => ({ idHash: idHash(i.country, i.number, idKey()), idLast4: idLast4(i.number), idCountry: i.country, idType: i.type });

/**
 * The player registered with this document, if any. What is shown depends on who may see it: a minor's details are
 * never shown, only that the document is already in use.
 */
export async function findByDocument(country: string, number: string) {
  const db = await getDb();
  const [r] = await db.select({ p: S.players, club: S.clubs.name, clubSlug: S.clubs.slug, agency: S.agencies.name })
    .from(S.players).leftJoin(S.clubs, eq(S.clubs.id, S.players.clubId)).leftJoin(S.agencies, eq(S.agencies.id, S.players.addedByAgencyId))
    .where(eq(S.players.idHash, idHash(country, number, idKey())));
  if (!r) return null;
  const minor = ageOn(r.p.dateOfBirth) < 18;
  const shown = !r.p.hidden && (!minor || r.p.guardianConsent);
  return { id: r.p.id, shown, name: shown ? r.p.name : null, position: shown ? r.p.position : null, club: shown ? r.club : null,
    clubSlug: shown ? r.clubSlug : null, freeAgent: !r.p.clubId, agency: shown ? r.agency : null, hasAccount: Boolean(r.p.userId), last4: r.p.idLast4 };
}

/** The sentence shown when someone tries to add a player who is already on GSN. */
export async function duplicateMessage(id: IdInput) {
  const found = await findByDocument(id.country, id.number);
  if (!found) return null;
  if (!found.shown) return "A player with this document is already registered on GSN. Contact GSN support if you think this is a mistake.";
  return `${found.name} is already on GSN with this document${found.club ? `, at ${found.club}` : found.freeAgent ? ", as a free agent" : ""}. One person has one profile: ${found.club ? "make a transfer offer or contact the club" : "contact them or their agent"} instead.`;
}

const sha = (t: string) => createHash("sha256").update(t).digest("hex");

/**
 * Sends the player their own invite: a one-time link (7 days) that only an account with this email can use.
 * Returns the link too, so the club or agent can pass it on by WhatsApp if the email does not arrive.
 */
export async function invitePlayer(playerId: string, email: string, from: string) {
  const token = randomBytes(24).toString("base64url");
  const db = await getDb();
  const [p] = await db.update(S.players).set({ claimTokenHash: sha(token), claimExpiresAt: new Date(Date.now() + 7 * 864e5), inviteEmail: email.toLowerCase(), invitedAt: new Date() })
    .where(and(eq(S.players.id, playerId), sql`${S.players.userId} is null`)).returning({ name: S.players.name });
  if (!p) return null;
  const url = `${appUrl()}/claim/${token}`;
  await sendEmail(email, `${from} invited you to GSN`, `Hello ${p.name},\n\n${from} added you to GSN, the network for clubs, players and sponsors. Set up your account to run your own player profile:\n\n${url}\n\nThe link works for 7 days and only with this email address. If you were not expecting this, ignore this email.`);
  return url;
}
