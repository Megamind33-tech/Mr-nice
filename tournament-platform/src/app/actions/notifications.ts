"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, schema } from "@/db";
import { getUser } from "@/lib/auth";

export async function markAllRead() {
  const user = await getUser();
  if (!user) return;
  const db = await getDb();
  await db.update(schema.notifications).set({ readAt: new Date() }).where(and(eq(schema.notifications.userId, user.id), isNull(schema.notifications.readAt)));
  revalidatePath("/notifications");
}

export async function setEmailNotifications(on: boolean) {
  const user = await getUser();
  if (!user) return;
  const db = await getDb();
  await db.update(schema.users).set({ notifyEmails: on }).where(eq(schema.users.id, user.id));
  revalidatePath("/notifications");
}

/** One-click link from the emails: the secret token identifies the account, no sign-in needed. */
export async function unsubscribeNotifications(token: string) {
  if (!/^[0-9a-f-]{36}$/.test(token)) return;
  const db = await getDb();
  await db.update(schema.users).set({ notifyEmails: false }).where(eq(schema.users.notifyToken, token));
  revalidatePath("/notifications");
}

/** Marks one notification read and goes to what it is about. A POST, so link prefetching never marks anything read. */
export async function openNotification(id: string) {
  const user = await getUser();
  if (!user) redirect("/login");
  if (!/^[0-9a-f-]{36}$/.test(id)) redirect("/notifications");
  const db = await getDb();
  const [n] = await db.select().from(schema.notifications).where(and(eq(schema.notifications.id, id), eq(schema.notifications.userId, user.id)));
  if (!n) redirect("/notifications");
  if (!n.readAt) await db.update(schema.notifications).set({ readAt: new Date() }).where(eq(schema.notifications.id, id));
  redirect(n.href.startsWith("/") && !n.href.startsWith("//") ? n.href : "/notifications");
}
