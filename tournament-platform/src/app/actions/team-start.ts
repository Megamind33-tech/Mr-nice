"use server";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { audit } from "@/lib/billing/server";
import { clubSeat } from "@/lib/club-studio";
import { tooMany } from "@/lib/rate";
import { isReserved, slugify } from "@/lib/slug";
import { TEAM_KINDS } from "@/lib/recruitment";
import type { FormState } from "./auth";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** An independent team (community, amateur, university, academy) registers under the signed-in person's account. Starts unverified. */
export async function registerIndependentTeam(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) redirect("/signup?next=/join/team");
  if (await clubSeat(user.id)) redirect("/dashboard/recruitment");
  const values = Object.fromEntries([...fd.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
  const name = s(fd, "name"), kind = s(fd, "kind"), city = s(fd, "city"), country = s(fd, "country"), parent = s(fd, "parent");
  if (name.length < 3 || name.length > 80) return { error: "Enter your team's name (3 to 80 characters).", values };
  if (!(kind in TEAM_KINDS)) return { error: "Choose what kind of team this is.", values };
  if (!city || !country) return { error: "Enter the town and country where you play.", values };
  if (s(fd, "agree") !== "on") return { error: "Please confirm you are authorised to represent this team.", values };
  if (await tooMany(`team:${user.id}`, 3, 24 * 3600_000)) return { error: "Too many teams created today.", values };
  const db = await getDb();
  let parentId: string | null = null;
  if (parent) {
    const [pc] = await db.select({ id: S.clubs.id }).from(S.clubs).where(eq(S.clubs.slug, slugify(parent)));
    if (!pc) return { error: "We could not find a parent club with that website name. Leave it empty if there is none.", values };
    parentId = pc.id;
  }
  const base = slugify(name);
  for (let i = 0; i < 6; i++) {
    const slug = i === 0 ? base : `${base}-${Math.random().toString(36).slice(2, 6)}`;
    if (isReserved(slug)) continue;
    try {
      const [c] = await db.insert(S.clubs).values({ ownerId: user.id, name, slug, city, country, kind, parentClubId: parentId }).returning({ id: S.clubs.id });
      await audit(user.id, "team.register_independent", c.id, { kind, parent: parentId });
      redirect("/dashboard/recruitment?ok=" + encodeURIComponent("Your team is registered. GSN has not verified it yet, so you can recruit adults only until it does."));
    } catch (e) { if (e && typeof e === "object" && "digest" in e) throw e; }
  }
  return { error: "We could not create the team right now. Try again.", values };
}
