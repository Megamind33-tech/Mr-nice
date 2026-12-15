"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { audit } from "@/lib/billing/server";
import { clubForArea } from "@/lib/club-studio";
import { recordEvent } from "@/lib/acquisition";
import { notifyUser } from "@/lib/notify";
import { AVAILABILITY, VISIBILITY, ageFrom } from "@/lib/player-onboarding-options";
import { myPlayer } from "@/lib/player-studio";
import { tooMany } from "@/lib/rate";
import { isBlocked } from "@/lib/recruitment-data";
import { OPP_KINDS, STATUS_LABEL, canMove, eligibility, opportunityProblem, paymentRequest, registrationCheck, type AppStatus } from "@/lib/recruitment";

const UUID = /^[0-9a-f-]{36}$/;
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const num = (fd: FormData, k: string) => { const v = s(fd, k); return /^\d{1,3}$/.test(v) ? Number(v) : null; };
const day = (fd: FormData, k: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s(fd, k)) ? s(fd, k) : null);
const back = (to: string, kind: "e" | "ok", msg: string): never => redirect(`${to}${to.includes("?") ? "&" : "?"}${kind}=${encodeURIComponent(msg)}`);

async function me() {
  const user = await getUser();
  if (!user) redirect("/login");
  const mine = await myPlayer(user.id);
  if (!mine) redirect("/join/player");
  return { user, mine };
}
const isMinor = (dob: string) => ageFrom(dob) < 18;

/** Availability and who may see it. Private by default; a minor's is never public and shows to no one until the guardian confirms. */
export async function setAvailability(fd: FormData) {
  const { user, mine } = await me();
  const to = "/player/movement";
  const availability = s(fd, "availability"), visibility = s(fd, "visibility");
  if (!(availability in AVAILABILITY)) back(to, "e", "Choose one of the availability options.");
  if (!(visibility in VISIBILITY)) back(to, "e", "Choose who can see this.");
  const minor = isMinor(mine.p.dateOfBirth);
  if (minor && visibility === "public") back(to, "e", "Players under 18 cannot be publicly listed as available. Choose verified teams only, or private.");
  if (minor && !mine.p.guardianConsent && availability !== "unavailable") back(to, "e", "Your parent or guardian has to confirm your profile first. Check the email we sent them.");
  const db = await getDb();
  await db.update(S.players).set({ availability, availabilityVisibility: visibility, openToOffers: availability !== "unavailable" && visibility !== "private" }).where(eq(S.players.id, mine.p.id));
  await audit(user.id, "player.availability", mine.p.id, { availability, visibility });
  revalidatePath("/player/movement");
  back(to, "ok", "Saved. Nobody is told anything automatically: teams only see this where you allowed it.");
}

/** A team publishes a vacancy, trial, academy intake, talent ID day or development programme. */
export async function publishOpportunity(fd: FormData) {
  const user = await getUser();
  const club = user && await clubForArea(user.id, "squad");
  if (!user || !club) redirect("/login?next=/dashboard/recruitment");
  const to = "/dashboard/recruitment";
  if (await tooMany(`opp:${user.id}`, 10, 24 * 3600_000)) back(to, "e", "You have published a lot today. Try again tomorrow.");
  const kind = s(fd, "kind");
  if (!(kind in OPP_KINDS)) back(to, "e", "Choose what kind of opportunity this is.");
  const title = s(fd, "title").slice(0, 120), description = s(fd, "description").slice(0, 3000), requirements = s(fd, "requirements").slice(0, 1500);
  if (title.length < 4 || description.length < 20) back(to, "e", "Add a clear title and a description of at least a couple of sentences.");
  const gender = ["men", "women", "mixed"].includes(s(fd, "gender")) ? s(fd, "gender") : "mixed";
  const level = ["community", "amateur", "academy", "semi_pro", "professional"].includes(s(fd, "level")) ? s(fd, "level") : "amateur";
  const input = { kind, title, description, requirements, ageMin: num(fd, "ageMin"), ageMax: num(fd, "ageMax"), deadline: day(fd, "deadline"), eventDate: day(fd, "eventDate") };
  const problem = opportunityProblem(input, { verified: !!club.verifiedAt });
  if (problem) back(to, "e", problem);
  const positions = fd.getAll("positions").map(String).filter((x) => /^[\w ]{2,30}$/.test(x)).join(",");
  const db = await getDb();
  const [o] = await db.insert(S.opportunities).values({ clubId: club.id, createdBy: user.id, kind, title, description, requirements, positions, gender, level, ageMin: input.ageMin, ageMax: input.ageMax,
    city: s(fd, "city").slice(0, 80) || club.city, country: s(fd, "country").slice(0, 80) || club.country, eventDate: input.eventDate, deadline: input.deadline }).returning({ id: S.opportunities.id });
  await audit(user.id, "opportunity.publish", o.id, { club: club.id, kind });
  revalidatePath(to);
  back(to, "ok", "Published. Players can find it now.");
}

export async function closeOpportunity(id: string, status: "closed" | "filled", _fd?: FormData) {
  const user = await getUser();
  const club = user && await clubForArea(user.id, "squad");
  if (!user || !club || !UUID.test(id)) redirect("/login");
  const db = await getDb();
  await db.update(S.opportunities).set({ status, updatedAt: new Date() }).where(and(eq(S.opportunities.id, id), eq(S.opportunities.clubId, club.id)));
  await audit(user.id, `opportunity.${status}`, id);
  revalidatePath("/dashboard/recruitment");
  redirect("/dashboard/recruitment");
}

/** A player applies, or only shows interest. Eligibility is advice shown on the page; the server still refuses closed opportunities, minors without guardian consent and unverified teams for minors. */
export async function applyToOpportunity(opportunityId: string, mode: "interest" | "submitted", fd: FormData) {
  const { user, mine } = await me();
  const to = `/player/find-team/${opportunityId}`;
  if (!UUID.test(opportunityId)) redirect("/player/find-team");
  if (await tooMany(`apply:${user.id}`, 30, 24 * 3600_000)) back(to, "e", "That is a lot of applications today. Wait until tomorrow.");
  const db = await getDb();
  const [o] = await db.select({ o: S.opportunities, club: S.clubs.name, verified: S.clubs.verifiedAt, suspended: S.clubs.suspended }).from(S.opportunities).innerJoin(S.clubs, eq(S.clubs.id, S.opportunities.clubId)).where(eq(S.opportunities.id, opportunityId));
  if (!o || o.suspended || o.o.status !== "open") back(to, "e", "This opportunity is not open.");
  const age = ageFrom(mine.p.dateOfBirth);
  const minor = age < 18;
  if (minor && !mine.p.guardianConsent) back(to, "e", "Your parent or guardian has to confirm your profile before you can apply.");
  if (minor && !o!.verified) back(to, "e", "This team has not been verified by GSN yet, so players under 18 cannot apply. Ask a parent or guardian to look at it with you.");
  if (mine.p.clubId === o!.o.clubId) back(to, "e", "You already play for this team.");
  if (await isBlocked(mine.p.id, o!.o.clubId)) back(to, "e", "You cannot apply to this team.");
  const el = eligibility(o!.o, { age, gender: mine.p.gender, position: mine.p.position, altPositions: mine.p.altPositions });
  if (!el.ok) back(to, "e", el.reasons[0]);
  const message = s(fd, "message").slice(0, 1500);
  if (paymentRequest(message)) back(to, "e", "Do not send or ask for payments here. GSN is free for players.");
  const [dup] = await db.select({ id: S.opportunityApplications.id }).from(S.opportunityApplications).where(and(eq(S.opportunityApplications.opportunityId, opportunityId), eq(S.opportunityApplications.playerId, mine.p.id)));
  if (dup) back("/player/applications", "ok", "You have already applied. Your application is below.");
  const [a] = await db.insert(S.opportunityApplications).values({ opportunityId, playerId: mine.p.id, status: mode, message: message || null }).returning({ id: S.opportunityApplications.id });
  if (message) await db.insert(S.applicationMessages).values({ applicationId: a.id, senderUserId: user.id, side: "player", body: message });
  await audit(user.id, "application.create", a.id, { opportunityId, mode });
  const [c] = await db.select({ owner: S.clubs.ownerId }).from(S.clubs).where(eq(S.clubs.id, o!.o.clubId));
  if (c) await notifyUser(c.owner, { kind: "career", title: mode === "interest" ? `${mine.p.name} is interested: ${o!.o.title}` : `New application: ${mine.p.name}`, body: o!.o.title, href: `/dashboard/recruitment/${opportunityId}` });
  if (mode === "submitted") await recordEvent("team_application", { userId: user.id, email: user.email, minor });
  revalidatePath("/player/applications");
  back("/player/applications", "ok", mode === "interest" ? "Interest sent. This is not an application or an offer, only a way to say hello." : "Application sent. You will be told here when the team responds.");
}

async function loadApp(id: string) {
  const db = await getDb();
  const [r] = await db.select({ a: S.opportunityApplications, o: S.opportunities, p: S.players, owner: S.clubs.ownerId, clubName: S.clubs.name, playerUser: S.players.userId })
    .from(S.opportunityApplications).innerJoin(S.opportunities, eq(S.opportunities.id, S.opportunityApplications.opportunityId))
    .innerJoin(S.players, eq(S.players.id, S.opportunityApplications.playerId)).innerJoin(S.clubs, eq(S.clubs.id, S.opportunities.clubId)).where(eq(S.opportunityApplications.id, id));
  return r ?? null;
}

/** A team moves a record along. Only a seat with squad access at that team; the ladder in lib/recruitment decides what is possible. */
export async function teamMove(appId: string, to: AppStatus, _fd?: FormData) {
  const user = await getUser();
  const club = user && await clubForArea(user.id, "squad");
  if (!user || !club || !UUID.test(appId)) redirect("/login");
  const r = await loadApp(appId);
  const dest = r ? `/dashboard/recruitment/${r.o.id}` : "/dashboard/recruitment";
  if (!r || r.o.clubId !== club.id) redirect("/dashboard/recruitment");
  if (!canMove("team", r.a.status, to)) back(dest, "e", `A record that is "${STATUS_LABEL[r.a.status as AppStatus]}" cannot go straight to "${STATUS_LABEL[to]}".`);
  const db = await getDb();
  await db.update(S.opportunityApplications).set({ status: to, updatedAt: new Date() }).where(eq(S.opportunityApplications.id, appId));
  await db.insert(S.applicationMessages).values({ applicationId: appId, senderUserId: user.id, side: "team", body: STATUS_LABEL[to], statusChange: to });
  await audit(user.id, "application.team_move", appId, { from: r.a.status, to });
  if (r.playerUser) await notifyUser(r.playerUser, { kind: "career", title: `${club.name}: ${STATUS_LABEL[to]}`, body: r.o.title, href: `/player/applications/${appId}` });
  revalidatePath(dest);
  redirect(dest);
}

/** The player answers: confirm a trial, decline, withdraw, or complete registration after an agreement. */
export async function playerMove(appId: string, to: AppStatus, _fd?: FormData) {
  const { user, mine } = await me();
  const r = UUID.test(appId) ? await loadApp(appId) : null;
  const dest = `/player/applications/${appId}`;
  if (!r || r.a.playerId !== mine.p.id) redirect("/player/applications");
  if (!canMove("player", r.a.status, to)) back(dest, "e", "That step is not available right now.");
  const db = await getDb();
  if (to === "registered") {
    const chk = registrationCheck({ clubId: mine.p.clubId }, r.o.clubId);
    if (!chk.ok) back(dest, "e", chk.reason!);
    await db.update(S.players).set({ clubId: r.o.clubId }).where(eq(S.players.id, mine.p.id));
  }
  await db.update(S.opportunityApplications).set({ status: to, updatedAt: new Date() }).where(eq(S.opportunityApplications.id, appId));
  await db.insert(S.applicationMessages).values({ applicationId: appId, senderUserId: user.id, side: "player", body: STATUS_LABEL[to], statusChange: to });
  await audit(user.id, "application.player_move", appId, { from: r.a.status, to });
  await notifyUser(r.owner, { kind: "career", title: `${mine.p.name}: ${STATUS_LABEL[to]}`, body: r.o.title, href: `/dashboard/recruitment/${r.o.id}` });
  revalidatePath(dest);
  redirect(dest);
}

/** One message in the thread, from either side. Payment requests are refused on both sides. */
export async function postApplicationMessage(appId: string, side: "player" | "team", fd: FormData) {
  const user = await getUser();
  if (!user || !UUID.test(appId)) redirect("/login");
  const r = await loadApp(appId);
  if (!r) redirect("/");
  const body = s(fd, "body").slice(0, 1500);
  let dest = "";
  if (side === "player") {
    if (r.playerUser !== user.id) redirect("/player/applications");
    dest = `/player/applications/${appId}`;
  } else {
    const club = await clubForArea(user.id, "squad");
    if (!club || club.id !== r.o.clubId) redirect("/dashboard/recruitment");
    dest = `/dashboard/recruitment/${r.o.id}?app=${appId}`;
  }
  if (body.length < 2) back(dest, "e", "Write a message first.");
  if (await isBlocked(r.a.playerId, r.o.clubId)) back(dest, "e", "Messages are switched off between you and this team.");
  if (paymentRequest(body)) back(dest, "e", "Do not ask for or send payments. Nobody should pay to be seen, tried out or signed.");
  if (await tooMany(`appmsg:${user.id}`, 60, 3600_000)) back(dest, "e", "Slow down a little. Try again in a few minutes.");
  const db = await getDb();
  await db.insert(S.applicationMessages).values({ applicationId: appId, senderUserId: user.id, side, body });
  await db.update(S.opportunityApplications).set({ updatedAt: new Date() }).where(eq(S.opportunityApplications.id, appId));
  const target = side === "player" ? r.owner : r.playerUser;
  if (target) await notifyUser(target, { kind: "career", title: `New message about ${r.o.title}`, body, href: side === "player" ? `/dashboard/recruitment/${r.o.id}?app=${appId}` : `/player/applications/${appId}` });
  revalidatePath(dest);
  redirect(dest);
}
