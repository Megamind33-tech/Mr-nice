import "server-only";
import { and, asc, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
type Db = Awaited<ReturnType<typeof getDb>>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

export const DEFAULT_STAND = { open: true, feeMinor: null as number | null, founderLimit: 100, perks: null as string | null };

export async function standSettings(clubId: string) {
  const [s] = await (await getDb()).select().from(S.clubStandSettings).where(eq(S.clubStandSettings.clubId, clubId));
  return s ?? { clubId, ...DEFAULT_STAND, updatedAt: null };
}

export async function myMembership(clubId: string, userId: string) {
  const [m] = await (await getDb()).select().from(S.clubMembers).where(and(eq(S.clubMembers.clubId, clubId), eq(S.clubMembers.userId, userId)));
  return m ?? null;
}

/**
 * Make a membership active. The member number is given the first time only, as the next number in the club,
 * under a per-club lock so two fans joining at once never get the same number.
 */
export async function activateMember(tx: Tx, memberId: string, o: { paidUntil: Date | null; paymentId?: string | null; now?: Date }) {
  const [m] = await tx.select().from(S.clubMembers).where(eq(S.clubMembers.id, memberId)).for("update");
  if (!m) return null;
  let no = m.memberNo;
  if (no === null) {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"stand:" + m.clubId}))`);
    const [r] = await tx.select({ n: sql<number>`coalesce(max(${S.clubMembers.memberNo}),0)::int` }).from(S.clubMembers).where(eq(S.clubMembers.clubId, m.clubId));
    no = r.n + 1;
  }
  const [done] = await tx.update(S.clubMembers).set({ status: "active", memberNo: no, paidUntil: o.paidUntil, joinedAt: m.joinedAt ?? o.now ?? new Date(), ...(o.paymentId ? { lastPaymentId: o.paymentId } : {}) })
    .where(eq(S.clubMembers.id, memberId)).returning();
  return done;
}

/** Everyone who chose to be listed, in member-number order: the founders' wall and the members' wall. */
export async function standWall(clubId: string, limit = 500) {
  const db = await getDb();
  const [count] = await db.select({ n: sql<number>`count(*)::int` }).from(S.clubMembers)
    .where(and(eq(S.clubMembers.clubId, clubId), eq(S.clubMembers.status, "active"), isNotNull(S.clubMembers.memberNo)));
  const rows = await db.select({ no: S.clubMembers.memberNo, name: S.users.displayName, since: S.clubMembers.joinedAt }).from(S.clubMembers)
    .innerJoin(S.users, eq(S.users.id, S.clubMembers.userId))
    .where(and(eq(S.clubMembers.clubId, clubId), eq(S.clubMembers.onWall, true), isNotNull(S.clubMembers.memberNo), eq(S.clubMembers.status, "active")))
    .orderBy(asc(S.clubMembers.memberNo)).limit(limit);
  return { total: count.n, rows: rows.map((r) => ({ no: r.no!, name: r.name?.trim() || "A member", since: r.since })) };
}

export async function myMemberships(userId: string) {
  return (await getDb()).select({ m: S.clubMembers, club: { id: S.clubs.id, name: S.clubs.name, slug: S.clubs.slug }, founderLimit: sql<number>`coalesce(${S.clubStandSettings.founderLimit},100)::int` })
    .from(S.clubMembers).innerJoin(S.clubs, eq(S.clubs.id, S.clubMembers.clubId)).leftJoin(S.clubStandSettings, eq(S.clubStandSettings.clubId, S.clubMembers.clubId))
    .where(and(eq(S.clubMembers.userId, userId), isNotNull(S.clubMembers.memberNo))).orderBy(asc(S.clubMembers.joinedAt));
}

/** Polls with options, counts and (for a signed-in fan) the choice they made. Open polls whose time has passed count as closed. */
export async function clubPolls(clubId: string, userId: string | null, limit = 20) {
  const db = await getDb();
  const polls = await db.select().from(S.clubPolls).where(eq(S.clubPolls.clubId, clubId)).orderBy(desc(S.clubPolls.createdAt)).limit(limit);
  if (!polls.length) return [];
  const ids = polls.map((p) => p.id);
  const [opts, counts, mine] = await Promise.all([
    db.select().from(S.clubPollOptions).where(inArray(S.clubPollOptions.pollId, ids)).orderBy(asc(S.clubPollOptions.position)),
    db.select({ optionId: S.clubPollVotes.optionId, n: sql<number>`count(*)::int` }).from(S.clubPollVotes).where(inArray(S.clubPollVotes.pollId, ids)).groupBy(S.clubPollVotes.optionId),
    userId ? db.select().from(S.clubPollVotes).where(and(inArray(S.clubPollVotes.pollId, ids), eq(S.clubPollVotes.userId, userId))) : Promise.resolve([]),
  ]);
  const now = new Date();
  return polls.map((p) => ({ ...p, closed: p.status === "closed" || p.closesAt <= now,
    options: opts.filter((o) => o.pollId === p.id).map((o) => ({ id: o.id, label: o.label })),
    counts: Object.fromEntries(counts.filter((c) => opts.some((o) => o.id === c.optionId && o.pollId === p.id)).map((c) => [c.optionId, c.n])),
    myChoice: mine.find((v) => v.pollId === p.id)?.optionId ?? null }));
}
