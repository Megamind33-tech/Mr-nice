"use server";
import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, schema as S } from "@/db";
import { notifyUser } from "@/lib/notify";
import { audit } from "@/lib/billing/server";

/** The guardian of a player who registered alone confirms or refuses, from the link emailed to them. The link works once. */
export async function answerGuardian(token: string, fd: FormData): Promise<void> {
  const db = await getDb();
  const hash = createHash("sha256").update(token).digest("hex");
  const [p] = await db.select().from(S.players).where(eq(S.players.guardianTokenHash, hash));
  if (!p) redirect(`/guardian/${token}`);
  const yes = fd.get("answer") === "confirm";
  await db.update(S.players).set(yes ? { guardianConsent: true, guardianConfirmedAt: new Date(), guardianTokenHash: null } : { guardianConsent: false, guardianTokenHash: null, availability: "unavailable", availabilityVisibility: "private" })
    .where(and(eq(S.players.id, p.id), eq(S.players.guardianTokenHash, hash)));
  await audit(null, yes ? "guardian.confirmed" : "guardian.refused", `player:${p.id}`, { guardian: p.guardianName });
  if (p.userId) await notifyUser(p.userId, { kind: "career", title: yes ? "Your guardian confirmed your profile" : "Your guardian did not confirm your profile", body: yes ? "Teams can now see what you chose to share." : "Your profile stays private and nobody can contact you.", href: "/player" });
  revalidatePath(`/players/${p.id}`); revalidatePath("/player");
  redirect(`/guardian/${token}?done=${yes ? "yes" : "no"}`);
}
