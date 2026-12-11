import "server-only";
import { and, eq, gt, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { getDb, schema } from "@/db";

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim();
}

/** Records one hit for `key` and returns true when that key has exceeded `max` hits in the window. */
export async function tooMany(key: string, max: number, windowMs: number) {
  const db = await getDb();
  const since = new Date(Date.now() - windowMs);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.rateEvents).where(and(eq(schema.rateEvents.key, key), gt(schema.rateEvents.createdAt, since)));
  if (n >= max) return true;
  await db.insert(schema.rateEvents).values({ key });
  return false;
}
