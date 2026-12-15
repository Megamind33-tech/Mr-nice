"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, schema as S } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { getUser } from "@/lib/auth";
import { audit } from "@/lib/billing/server";
import { clubForUser } from "@/lib/club-studio";
import { notifyUser } from "@/lib/notify";
import { myPlayer } from "@/lib/player-studio";
import { tooMany } from "@/lib/rate";
import { clubForArea } from "@/lib/club-studio";

const UUID = /^[0-9a-f-]{36}$/;
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const back = (to: string, kind: "e" | "ok", msg: string): never => redirect(`${to}${to.includes("?") ? "&" : "?"}${kind}=${encodeURIComponent(msg)}`);

/** A team's owner or admin asks GSN to verify it, with how GSN can check it is real. */
export async function requestVerification(fd: FormData) {
  const user = await getUser();
  const club = user && await clubForUser(user.id);
  if (!user || !club) redirect("/login?next=/dashboard/recruitment");
  const to = "/dashboard/recruitment";
  if (club.club.verifiedAt) back(to, "ok", "Your team is already verified.");
  const note = s(fd, "note").slice(0, 1500);
  if (note.length < 20) back(to, "e", "Tell us how we can check your team: a website, a social page, a league or federation name, and who to contact.");
  if (await tooMany(`verify:${club.club.id}`, 3, 7 * 24 * 3600_000)) back(to, "e", "You have already asked a few times this week.");
  const db = await getDb();
  try { await db.insert(S.teamVerificationRequests).values({ clubId: club.club.id, requestedBy: user.id, note }); }
  catch { back(to, "ok", "You already have a request waiting. We will be in touch."); }
  await audit(user.id, "team.verification_request", club.club.id);
  back(to, "ok", "Sent. GSN will check and tell you here.");
}

/** GSN decides. Approving verifies the team, which lets it recruit under-18s and shows the verified label. */
export async function decideVerification(id: string, approve: boolean, fd: FormData) {
  const admin = await requireAdmin();
  if (!admin || !UUID.test(id)) redirect("/admin");
  const db = await getDb();
  const [r] = await db.select().from(S.teamVerificationRequests).where(and(eq(S.teamVerificationRequests.id, id), eq(S.teamVerificationRequests.status, "pending")));
  if (!r) redirect("/admin/teams");
  const note = s(fd, "note").slice(0, 500) || null;
  await db.update(S.teamVerificationRequests).set({ status: approve ? "approved" : "declined", decidedBy: admin.id, decidedAt: new Date(), decisionNote: note }).where(eq(S.teamVerificationRequests.id, id));
  if (approve) await db.update(S.clubs).set({ verifiedAt: new Date(), verifiedBy: admin.id }).where(eq(S.clubs.id, r.clubId));
  await audit(admin.id, approve ? "team.verified" : "team.verification_declined", r.clubId, { request: id, note });
  const [c] = await db.select({ owner: S.clubs.ownerId, name: S.clubs.name }).from(S.clubs).where(eq(S.clubs.id, r.clubId));
  if (c) await notifyUser(c.owner, { kind: "career", title: approve ? `${c.name} is now verified` : `${c.name}: verification not approved`, body: note ?? undefined, href: "/dashboard/recruitment" });
  revalidatePath("/admin/teams");
  redirect("/admin/teams");
}

/** An admin can also withdraw verification from a team. */
export async function removeVerification(clubId: string) {
  const admin = await requireAdmin();
  if (!admin || !UUID.test(clubId)) redirect("/admin");
  await (await getDb()).update(S.clubs).set({ verifiedAt: null, verifiedBy: null }).where(eq(S.clubs.id, clubId));
  await audit(admin.id, "team.verification_removed", clubId);
  revalidatePath("/admin/teams");
  redirect("/admin/teams");
}

/** A player blocks a team: its opportunities disappear for them, and nothing can be sent either way. Open applications are withdrawn. */
export async function blockTeam(clubId: string, back_: string, _fd?: FormData) {
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!user || !me || !UUID.test(clubId)) redirect("/join/player");
  const db = await getDb();
  await db.insert(S.recruitmentBlocks).values({ playerId: me.p.id, clubId, bySide: "player" }).onConflictDoNothing();
  const mine = await db.select({ id: S.opportunityApplications.id, opp: S.opportunities.id }).from(S.opportunityApplications).innerJoin(S.opportunities, eq(S.opportunities.id, S.opportunityApplications.opportunityId))
    .where(and(eq(S.opportunityApplications.playerId, me.p.id), eq(S.opportunities.clubId, clubId)));
  for (const a of mine) await db.update(S.opportunityApplications).set({ status: "withdrawn", updatedAt: new Date() }).where(and(eq(S.opportunityApplications.id, a.id), eq(S.opportunityApplications.status, "submitted")));
  await audit(user.id, "block.team", clubId, { player: me.p.id });
  redirect(back_.startsWith("/player/") ? `${back_}${back_.includes("?") ? "&" : "?"}ok=${encodeURIComponent("Blocked. That team can no longer see or contact you here.")}` : "/player/find-team");
}

export async function unblockTeam(clubId: string, _fd?: FormData) {
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!user || !me || !UUID.test(clubId)) redirect("/join/player");
  await (await getDb()).delete(S.recruitmentBlocks).where(and(eq(S.recruitmentBlocks.playerId, me.p.id), eq(S.recruitmentBlocks.clubId, clubId), eq(S.recruitmentBlocks.bySide, "player")));
  await audit(user.id, "unblock.team", clubId);
  redirect("/player/find-team");
}

/** A team blocks a player: they cannot apply to it or message it. */
export async function blockApplicant(playerId: string, opportunityId: string, _fd?: FormData) {
  const user = await getUser();
  const club = user && await clubForArea(user.id, "squad");
  if (!user || !club || !UUID.test(playerId)) redirect("/login");
  const db = await getDb();
  await db.insert(S.recruitmentBlocks).values({ playerId, clubId: club.id, bySide: "club" }).onConflictDoNothing();
  await audit(user.id, "block.player", playerId, { club: club.id });
  redirect(`/dashboard/recruitment/${opportunityId}?ok=${encodeURIComponent("Blocked. They cannot apply to your team or message it.")}`);
}
