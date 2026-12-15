"use server";
import { and, eq, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { audit } from "@/lib/billing/server";
import { CODE, connectionProblem } from "@/lib/connections";
import { notifyUser } from "@/lib/notify";
import { ageFrom } from "@/lib/player-onboarding-options";
import { myPlayer } from "@/lib/player-studio";
import { tooMany } from "@/lib/rate";

const back = (kind: "e" | "ok", msg: string): never => redirect(`/player/connections?${kind}=${encodeURIComponent(msg)}`);
const view = (p: { id: string; dateOfBirth: string; clubId: string | null; hidden: boolean }) => ({ id: p.id, age: ageFrom(p.dateOfBirth), clubId: p.clubId, hidden: p.hidden });

export async function requestConnection(fd: FormData) {
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!user || !me) redirect("/join/player");
  const code = String(fd.get("code") ?? "").trim().toUpperCase();
  if (!CODE.test(code)) back("e", "Enter a player ID like GSN-ABC123.");
  if (await tooMany(`conn:${user.id}`, 20, 24 * 3600_000)) back("e", "That is enough requests for today.");
  const db = await getDb();
  const [o] = await db.select().from(S.players).where(eq(S.players.publicCode, code));
  if (!o) back("e", "We could not find that player.");
  const problem = connectionProblem(view(me.p), view(o!));
  if (problem) back("e", problem);
  const [dup] = await db.select({ id: S.playerConnections.id }).from(S.playerConnections).where(or(and(eq(S.playerConnections.fromPlayerId, me.p.id), eq(S.playerConnections.toPlayerId, o!.id)), and(eq(S.playerConnections.fromPlayerId, o!.id), eq(S.playerConnections.toPlayerId, me.p.id))));
  if (dup) back("e", "You already have a connection or a pending request with this player.");
  await db.insert(S.playerConnections).values({ fromPlayerId: me.p.id, toPlayerId: o!.id });
  await audit(user.id, "connection.request", o!.id);
  if (o!.userId) await notifyUser(o!.userId, { kind: "career", title: `${me.p.name} wants to connect`, href: "/player/connections" });
  back("ok", "Request sent.");
}

export async function answerConnection(id: string, accept: boolean, _fd?: FormData) {
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!user || !me || !/^[0-9a-f-]{36}$/.test(id)) redirect("/join/player");
  const db = await getDb();
  const [c] = await db.select().from(S.playerConnections).where(and(eq(S.playerConnections.id, id), eq(S.playerConnections.toPlayerId, me.p.id), eq(S.playerConnections.status, "requested")));
  if (!c) back("e", "That request is no longer open.");
  await db.update(S.playerConnections).set({ status: accept ? "accepted" : "declined", answeredAt: new Date() }).where(eq(S.playerConnections.id, id));
  await audit(user.id, accept ? "connection.accept" : "connection.decline", id);
  revalidatePath("/player/connections");
  back("ok", accept ? "Connected." : "Declined.");
}
