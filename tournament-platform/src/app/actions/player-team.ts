"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { and, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { getUser } from "@/lib/auth";
import { parseMajor } from "@/lib/billing/rules";
import { appUrl, sendEmail } from "@/lib/email";
import { notifyUser } from "@/lib/notify";
import { myPlayer } from "@/lib/player-studio";
import { canAnswer, canEnd, defaultAccess, memberProblem, professionalProblem, TEAM_ROLES, type TeamRole } from "@/lib/player-team";
import { tooMany } from "@/lib/rate";
import type { FormState } from "./auth";

const UUID = /^[0-9a-f-]{36}$/;
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const sha = (t: string) => createHash("sha256").update(t).digest("hex");
const saved = (): FormState => ({ values: { saved: String(Date.now()) } });
const paths = () => { revalidatePath("/player/team"); revalidatePath("/me/work"); };

async function asPlayer() {
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  return me && user ? { user, player: me.p } : null;
}

/** The player invites a relative or someone they already know. Only the person at that email can accept. */
export async function inviteTeamMember(_p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await asPlayer();
  if (!ctx) return { error: "Only players can build their own team." };
  const m = { name: str(fd, "name"), email: str(fd, "email").toLowerCase(), role: str(fd, "role"), relation: str(fd, "relation"), note: str(fd, "note") };
  const problem = memberProblem(m);
  if (problem) return { error: problem, values: m };
  if (m.email === ctx.user.email.toLowerCase()) return { error: "That is your own email.", values: m };
  if (await tooMany(`team-invite:${ctx.user.id}`, 20, 864e5)) return { error: "You have sent a lot of invites today. Try again tomorrow.", values: m };
  const db = await getDb();
  const [existing] = await db.select({ id: S.users.id }).from(S.users).where(eq(sql`lower(${S.users.email})`, m.email));
  const token = randomBytes(24).toString("base64url");
  try {
    await db.insert(S.playerTeamMembers).values({ playerId: ctx.player.id, userId: existing?.id ?? null, name: m.name, email: m.email, role: m.role, relation: m.relation,
      canChannel: fd.get("canChannel") === "on", canMoney: fd.get("canMoney") === "on", note: m.note || null, tokenHash: sha(token) });
  } catch { return { error: "They are already on your team, or already invited, for that role.", values: m }; }
  const role = TEAM_ROLES[m.role as TeamRole];
  await sendEmail(m.email, `${ctx.player.name} invited you to their team on GSN`, `Hello ${m.name},\n\n${ctx.player.name} asked you to be their ${role.toLowerCase()} on GSN. Accept or decline here:\n\n${appUrl()}/team/join/${token}\n\nOnly an account with this email address can accept.`);
  if (existing) await notifyUser(existing.id, { kind: "post", title: `${ctx.player.name} invited you to be their ${role.toLowerCase()}`, href: "/me/work" });
  paths();
  return saved();
}

/** The player asks a professional from the directory to work for them. The professional accepts or declines. */
export async function hireProfessional(professionalId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await asPlayer();
  if (!ctx) return { error: "Sign in with your player account to hire someone. Clubs hire staff from their studio." };
  if (!UUID.test(professionalId)) return { error: "Not found." };
  const db = await getDb();
  const [pro] = await db.select({ p: S.professionals, email: S.users.email }).from(S.professionals).innerJoin(S.users, eq(S.users.id, S.professionals.userId))
    .where(and(eq(S.professionals.id, professionalId), eq(S.professionals.hidden, false)));
  if (!pro || !pro.p.available) return { error: "This professional is not taking new clients." };
  if (pro.p.userId === ctx.user.id) return { error: "That is your own profile." };
  const note = str(fd, "note");
  if (note.length > 300) return { error: "Keep the note under 300 characters." };
  if (await tooMany(`team-invite:${ctx.user.id}`, 20, 864e5)) return { error: "You have sent a lot of requests today. Try again tomorrow." };
  const access = defaultAccess(pro.p.role);
  try {
    await db.insert(S.playerTeamMembers).values({ playerId: ctx.player.id, userId: pro.p.userId, professionalId: pro.p.id, name: pro.p.name, email: pro.email.toLowerCase(), role: pro.p.role, relation: "hired",
      canChannel: access.canChannel && fd.get("canChannel") === "on", canMoney: access.canMoney && fd.get("canMoney") === "on", note: note || null });
  } catch { return { error: "You have already asked them, or they already work for you." }; }
  await notifyUser(pro.p.userId, { kind: "market", title: `${ctx.player.name} wants to hire you as their ${TEAM_ROLES[pro.p.role as TeamRole].toLowerCase()}`, body: note || undefined, href: "/me/work" });
  paths();
  return saved();
}

/** Only the invited person answers: their account, or the email the invite went to. */
export async function answerTeamInvite(memberId: string, accept: boolean): Promise<FormState> {
  const user = await getUser();
  if (!user || !UUID.test(memberId)) return { error: "Sign in first." };
  const db = await getDb();
  const [m] = await db.select({ m: S.playerTeamMembers, playerUser: S.players.userId }).from(S.playerTeamMembers).innerJoin(S.players, eq(S.players.id, S.playerTeamMembers.playerId)).where(eq(S.playerTeamMembers.id, memberId));
  if (!m || !canAnswer(m.m.status)) return { error: "This invite was already answered or withdrawn." };
  if (m.m.userId ? m.m.userId !== user.id : m.m.email !== user.email.toLowerCase()) return { error: "This invite is for someone else." };
  await db.update(S.playerTeamMembers).set({ status: accept ? "active" : "declined", userId: user.id, answeredAt: new Date() })
    .where(and(eq(S.playerTeamMembers.id, memberId), eq(S.playerTeamMembers.status, "invited")));
  if (m.playerUser) await notifyUser(m.playerUser, { kind: "post", title: `${m.m.name} ${accept ? "joined" : "declined to join"} your team`, href: "/player/team" });
  paths(); revalidatePath("/team/join", "layout");
}

/** The player changes what a member may do. Money access never includes changing where money is paid. */
export async function setTeamAccess(memberId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const ctx = await asPlayer();
  if (!ctx || !UUID.test(memberId)) return { error: "Only the player can change this." };
  await (await getDb()).update(S.playerTeamMembers).set({ canChannel: fd.get("canChannel") === "on", canMoney: fd.get("canMoney") === "on" })
    .where(and(eq(S.playerTeamMembers.id, memberId), eq(S.playerTeamMembers.playerId, ctx.player.id), inArray(S.playerTeamMembers.status, ["invited", "active"])));
  paths();
  return saved();
}

/** Either side ends it: the player removes a member, or the member stops working for the player. */
export async function endTeamMember(memberId: string): Promise<FormState> {
  const user = await getUser();
  if (!user || !UUID.test(memberId)) return { error: "Sign in first." };
  const db = await getDb();
  const [m] = await db.select({ m: S.playerTeamMembers, playerUser: S.players.userId, player: S.players.name }).from(S.playerTeamMembers).innerJoin(S.players, eq(S.players.id, S.playerTeamMembers.playerId)).where(eq(S.playerTeamMembers.id, memberId));
  if (!m || !canEnd(m.m.status)) return { error: "This is already closed." };
  const isPlayer = m.playerUser === user.id, isMember = m.m.userId === user.id;
  if (!isPlayer && !isMember) return { error: "You can't change this." };
  await db.update(S.playerTeamMembers).set({ status: "ended", endedAt: new Date(), canChannel: false, canMoney: false, tokenHash: null }).where(eq(S.playerTeamMembers.id, memberId));
  const tell = isPlayer ? m.m.userId : m.playerUser;
  if (tell) await notifyUser(tell, { kind: "post", title: isPlayer ? `${m.player} ended your work on their team` : `${m.m.name} left your team`, href: isPlayer ? "/me/work" : "/player/team" });
  paths();
}

/** Anyone can offer their services to players. The listing sits in the transfer market's professional directory, not the fans' marketplace. */
export async function saveProfessional(_p: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) return { error: "Sign in first." };
  const currency = str(fd, "currency").toUpperCase();
  const rateUnit = str(fd, "rateUnit");
  const v = { name: str(fd, "name"), role: str(fd, "role"), headline: str(fd, "headline"), about: str(fd, "about"), qualifications: str(fd, "qualifications"), rateUnit, currency,
    rateMinor: rateUnit === "ask" ? null : /^[A-Z]{3}$/.test(currency) ? parseMajor(str(fd, "rate"), currency) : null };
  const problem = professionalProblem(v);
  if (problem) return { error: problem };
  const row = { name: v.name, role: v.role, headline: v.headline, about: v.about || null, qualifications: v.qualifications || null, country: str(fd, "country").toUpperCase().slice(0, 2) || null, city: str(fd, "city").slice(0, 60) || null,
    rateMinor: v.rateMinor, currency: rateUnit === "ask" ? null : currency, rateUnit, available: fd.get("available") === "on" };
  await (await getDb()).insert(S.professionals).values({ userId: user.id, ...row })
    .onConflictDoUpdate({ target: S.professionals.userId, set: row });
  revalidatePath("/transfers/professionals"); paths();
  return saved();
}


/** GSN admins check a professional's documents before the "Verified by GSN" badge shows, and can hide a listing. */
export async function moderateProfessional(id: string, change: "verify" | "unverify" | "hide" | "show"): Promise<FormState> {
  if (!(await requireAdmin()) || !UUID.test(id)) return { error: "Only platform admins can do this." };
  const set = change === "verify" ? { verified: true } : change === "unverify" ? { verified: false } : { hidden: change === "hide" };
  const [p] = await (await getDb()).update(S.professionals).set(set).where(eq(S.professionals.id, id)).returning({ userId: S.professionals.userId });
  if (p && change === "verify") await notifyUser(p.userId, { kind: "market", title: "GSN verified your professional listing", href: "/me/work" });
  revalidatePath("/admin/professionals"); revalidatePath("/transfers/professionals");
}
