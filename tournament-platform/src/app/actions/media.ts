"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { tooMany } from "@/lib/rate";
import { getVideo, videoTitle } from "@/lib/library";
import { ageOnDate } from "@/lib/billing/rules";
import { buyerCountry, createPayment } from "@/lib/billing/server";
import { providersFor } from "@/lib/billing/providers";
import { toCents } from "@/lib/site-data";
import { ADULT_AGE, supportProblem } from "@/lib/media-earnings";
import type { FormState } from "./auth";

const vals = (fd: FormData) => Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)]));
async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}
const schema = z.object({ amount: z.string(), provider: z.string().min(1, "Choose a way to pay."), country: z.string().optional(), adult: z.literal("on", { error: "Confirm you are 18 or over." }) });

/**
 * A fan supports a club's match video or an adult player's channel. Counted only when the provider confirms it.
 * The creator gets the payment less GSN's media fee (10% by default) and the provider's fee.
 */
export async function supportCreator(kind: "video" | "player", id: string, _p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser(); if (!user) return { error: "Sign in first." };
  const d = schema.safeParse(vals(fd)); if (!d.success) return { error: d.error.issues[0].message };
  const amount = toCents(d.data.amount);
  const problem = supportProblem(amount); if (problem) return { error: problem };
  if (await tooMany(`checkout:${user.id}`, 20, 36e5)) return { error: "Too many attempts. Please wait a few minutes." };
  const db = await getDb();
  let target: { beneficiary: { type: "club" | "player"; id: string }; owner: string; currency: string; description: string; source: { type: string; id: string } };
  if (kind === "video") {
    const v = await getVideo(id); if (!v) return { error: "This video is not available." };
    const [c] = await db.select({ currency: S.clubs.currency, owner: S.clubs.ownerId }).from(S.clubs).where(eq(S.clubs.id, v.clubId));
    target = { beneficiary: { type: "club", id: v.clubId }, owner: c.owner, currency: c.currency, description: `Support for ${v.clubName}: ${videoTitle(v)}`, source: { type: "match_video", id: v.id } };
  } else {
    const [p] = await db.select({ id: S.players.id, name: S.players.name, dob: S.players.dateOfBirth, userId: S.players.userId, currency: S.clubs.currency, suspended: S.clubs.suspended })
      .from(S.players).innerJoin(S.clubs, eq(S.clubs.id, S.players.clubId)).where(eq(S.players.id, id));
    // Players under 18 cannot receive money from fans here, as with experiences.
    if (!p || p.suspended || !p.userId || ageOnDate(p.dob) < ADULT_AGE) return { error: "This player cannot receive support." };
    target = { beneficiary: { type: "player", id: p.id }, owner: p.userId, currency: p.currency, description: `Support for ${p.name}`, source: { type: "player_channel", id: p.id } };
  }
  if (target.owner === user.id) return { error: "You cannot support your own channel." };
  const country = await buyerCountry(d.data.country || undefined);
  const provider = (await providersFor(country || null, target.currency, { includeSandbox: isAdminEmail(user.email) })).find((p) => p.id === d.data.provider);
  if (!provider) return { error: "Choose a way to pay that works in your country." };
  const res = await createPayment({ purpose: "media", userId: user.id, email: user.email, owner: { type: "user", id: user.id }, beneficiary: target.beneficiary,
    source: target.source, amountMinor: amount, currency: target.currency, description: target.description, provider, baseUrl: await origin() });
  if ("error" in res) return { error: res.error };
  redirect(res.redirect);
}
