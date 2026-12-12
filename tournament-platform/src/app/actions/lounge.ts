"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { tooMany } from "@/lib/rate";
import { canEnter, roomInfo } from "@/lib/lounge-data";
import { cleanDisplayName, cleanMessage, roomSlug } from "@/lib/lounge-rules";
import type { FormState } from "./auth";

export async function setDisplayName(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Sign in first." };
  const { name, error } = cleanDisplayName(String(fd.get("displayName") ?? ""));
  if (error) return { error, values: { displayName: String(fd.get("displayName") ?? "") } };
  await (await getDb()).update(S.users).set({ displayName: name }).where(eq(S.users.id, user.id));
  revalidatePath("/lounge", "layout");
  return { values: { saved: "1" } };
}

export async function postLounge(room: string, _p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Sign in to join the lounge." };
  const db = await getDb();
  const [me] = await db.select({ name: S.users.displayName }).from(S.users).where(eq(S.users.id, user.id));
  if (!me?.name) return { error: "Choose your lounge name first." };
  const info = await roomInfo(room);
  if (!info) return { error: "This lounge is closed." };
  if (!(await canEnter(room, user.id))) return { error: "This lounge is for members of a fan plan. See Plans to join." };
  const { body, error } = cleanMessage(String(fd.get("body") ?? ""));
  if (error) return { error };
  if (await tooMany(`lounge:${user.id}`, 20, 6e5)) return { error: "You are posting very quickly. Wait a few minutes.", values: { body: body! } };
  await db.insert(S.loungeMessages).values({ room, userId: user.id, body: body! });
  revalidatePath(`/lounge/${roomSlug(room)}`);
  return { values: { posted: String(Date.now()) } };
}

/** Authors can take back their own message. */
export async function deleteLounge(id: string) {
  const user = await getUser();
  if (!user || !/^[0-9a-f-]{36}$/.test(id)) return;
  const db = await getDb();
  const [m] = await db.select({ userId: S.loungeMessages.userId, room: S.loungeMessages.room }).from(S.loungeMessages).where(eq(S.loungeMessages.id, id));
  if (!m || m.userId !== user.id) return;
  await db.update(S.loungeMessages).set({ hidden: true }).where(eq(S.loungeMessages.id, id));
  revalidatePath(`/lounge/${roomSlug(m.room)}`);
}
