import "server-only";
import { and, desc, eq, inArray, isNull, lte, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { getDb, schema as S } from "@/db";
import { audit } from "@/lib/billing/server";
import { formatMoney } from "@/lib/billing/rules";
import { providerById } from "@/lib/billing/providers";
import { clubForTreasurer, clubForUser } from "@/lib/club-studio";
import { notifyUser } from "@/lib/notify";
import { autoDue, balances, needsApproval, owedFrom, payableAt, payoutReference, type PartyType } from "@/lib/payouts";

const P = S.billingPayments;
const SP = S.paymentSplits;
/** Ids in a balance: a payment's own id, or "s:" and a split id for one receiver's share of a shared payment. */
const SPLIT = "s:";
const splitIds = (ids: string[]) => ids.filter((i) => i.startsWith(SPLIT)).map((i) => i.slice(SPLIT.length));
const paymentIds = (ids: string[]) => ids.filter((i) => !i.startsWith(SPLIT));
export type Party = { type: PartyType; id: string };
const PAYABLE_STATUS = ["succeeded", "partially_refunded"];

/** The parties this user may receive money for: their club, their player profile, themselves as a seller, organisations they administer. */
export async function partiesFor(userId: string) {
  const db = await getDb();
  const out: (Party & { name: string; href: string })[] = [];
  const club = await clubForTreasurer(userId);
  if (club) out.push({ type: "club", id: club.club.id, name: club.club.name, href: club.role === "finance" ? "/treasury" : "/dashboard/payouts" });
  const [pl] = await db.select({ id: S.players.id, name: S.players.name }).from(S.players).where(eq(S.players.userId, userId));
  if (pl) out.push({ type: "player", id: pl.id, name: pl.name, href: "/me/payouts?party=player" });
  // A finance manager on a player's own team sees that player's payouts and can pay out to the player's saved account.
  const managed = await db.selectDistinct({ id: S.players.id, name: S.players.name }).from(S.playerTeamMembers).innerJoin(S.players, eq(S.players.id, S.playerTeamMembers.playerId))
    .where(and(eq(S.playerTeamMembers.userId, userId), eq(S.playerTeamMembers.status, "active"), eq(S.playerTeamMembers.canMoney, true)));
  for (const m of managed) if (m.id !== pl?.id) out.push({ type: "player", id: m.id, name: m.name, href: `/me/payouts?party=player&id=${m.id}` });
  out.push({ type: "seller", id: userId, name: "Your sales", href: "/me/payouts" });
  const orgs = await db.select({ id: S.organizations.id, name: S.organizations.name }).from(S.organizationMembers)
    .innerJoin(S.organizations, eq(S.organizations.id, S.organizationMembers.organizationId))
    .where(and(eq(S.organizationMembers.userId, userId), eq(S.organizationMembers.role, "admin")));
  for (const o of orgs) out.push({ type: "organization", id: o.id, name: o.name, href: `/me/payouts?party=organization&id=${o.id}` });
  return out;
}

export async function canActFor(userId: string, party: Party) {
  return (await partiesFor(userId)).some((p) => p.type === party.type && p.id === party.id);
}

/** Where money is paid can be changed only by the club's owner or an admin, or the player themself: never by a treasurer or manager who requests payouts. */
export async function canChangeAccounts(userId: string, party: Party) {
  if (party.type === "player") { // the player alone, never a manager on their team
    const [p] = await (await getDb()).select({ u: S.players.userId }).from(S.players).where(eq(S.players.id, party.id));
    return p?.u === userId;
  }
  if (party.type !== "club") return canActFor(userId, party);
  return (await clubForUser(userId))?.club.id === party.id;
}

/** People to tell about a party's payouts. */
async function partyPeople(party: Party) {
  const db = await getDb();
  if (party.type === "seller") return [party.id];
  if (party.type === "player") { const [p] = await db.select({ u: S.players.userId }).from(S.players).where(eq(S.players.id, party.id)); return p?.u ? [p.u] : []; }
  if (party.type === "organization") return (await db.select({ u: S.organizationMembers.userId }).from(S.organizationMembers).where(and(eq(S.organizationMembers.organizationId, party.id), eq(S.organizationMembers.role, "admin")))).map((r) => r.u);
  const [c] = await db.select({ o: S.clubs.ownerId }).from(S.clubs).where(eq(S.clubs.id, party.id));
  const staff = await db.select({ u: S.clubStaff.userId }).from(S.clubStaff).where(and(eq(S.clubStaff.clubId, party.id), inArray(S.clubStaff.role, ["admin", "finance"])));
  return [...new Set([c?.o, ...staff.map((s) => s.u)].filter(Boolean) as string[])];
}
const hrefFor = (party: Party) => party.type === "club" ? "/dashboard/payouts" : `/me/payouts?party=${party.type}${party.type === "organization" ? `&id=${party.id}` : ""}`;
async function tell(party: Party, title: string, body?: string) { for (const u of await partyPeople(party)) await notifyUser(u, { kind: "billing", title, body, href: hrefFor(party) }); }

/** Confirmed payments for this party that no payout carries yet, with what is owed from each and when it can go. */
export async function payables(party: Party, tx?: Parameters<Parameters<Awaited<ReturnType<typeof getDb>>["transaction"]>[0]>[0]) {
  const db = tx ?? await getDb();
  const refunded = sql<number>`coalesce((select sum(r.amount_minor) from billing_refunds r where r.payment_id = ${P.id} and r.status = 'completed'),0)::int`;
  const rows = await db.select({ p: P, refunded }).from(P).where(and(eq(P.beneficiaryType, party.type), eq(P.beneficiaryId, party.id),
    inArray(P.status, PAYABLE_STATUS), eq(P.payoutStatus, "held_by_provider"), isNull(P.payoutId)));
  const own = rows.filter((r) => r.p.confirmedAt).map(({ p, refunded }) => ({
    id: p.id, paymentId: p.id, provider: p.fundingProvider ?? p.provider, providerMode: p.fundingProvider ? p.fundingMode : p.providerMode, currency: p.currency, description: p.description,
    owed: owedFrom({ amountMinor: p.amountMinor, beneficiaryMinor: p.beneficiaryMinor, refundedMinor: Number(refunded) }), payableAt: payableAt(p.confirmedAt!, process.env),
  }));
  // This party's shares of payments made for several receivers at once (a squad's bonuses in one checkout).
  const shared = await db.select({ s: SP, p: P, refunded }).from(SP).innerJoin(P, eq(P.id, SP.paymentId)).where(and(eq(SP.partyType, party.type), eq(SP.partyId, party.id),
    eq(SP.status, "held_by_provider"), isNull(SP.payoutId), inArray(P.status, PAYABLE_STATUS)));
  return [...own, ...shared.filter((r) => r.p.confirmedAt).map(({ s, p, refunded }) => ({
    id: SPLIT + s.id, paymentId: p.id, provider: p.fundingProvider ?? p.provider, providerMode: p.fundingProvider ? p.fundingMode : p.providerMode, currency: p.currency, description: p.description,
    owed: owedFrom({ amountMinor: p.amountMinor, beneficiaryMinor: s.amountMinor, refundedMinor: Number(refunded) }), payableAt: payableAt(p.confirmedAt!, process.env),
  }))];
}

export async function balanceOf(party: Party) { return balances(await payables(party)); }

export async function accountsOf(party: Party) {
  return (await getDb()).select().from(S.payoutAccounts).where(and(eq(S.payoutAccounts.partyType, party.type), eq(S.payoutAccounts.partyId, party.id), eq(S.payoutAccounts.active, true))).orderBy(S.payoutAccounts.currency);
}
export async function payoutsOf(party: Party) {
  return (await getDb()).select().from(S.payouts).where(and(eq(S.payouts.partyType, party.type), eq(S.payouts.partyId, party.id))).orderBy(desc(S.payouts.createdAt)).limit(50);
}

/**
 * Bundle what is available in one provider/mode/currency balance into a payout. The payments are claimed with a
 * conditional update, so two runs can never pay the same payment twice. Returns the payout id, or an error message.
 */
export async function requestPayout(o: { party: Party; currency: string; provider: string; mode: string; auto: boolean; userId: string | null }): Promise<{ id: string } | { error: string }> {
  const db = await getDb();
  const [acct] = await db.select().from(S.payoutAccounts).where(and(eq(S.payoutAccounts.partyType, o.party.type), eq(S.payoutAccounts.partyId, o.party.id), eq(S.payoutAccounts.currency, o.currency), eq(S.payoutAccounts.active, true)));
  if (!acct) return { error: `Add a payout account for ${o.currency} first.` };
  if (acct.usableFrom > new Date()) return { error: `This payout account was added or changed recently. It can receive money from ${acct.usableFrom.toISOString().slice(0, 16).replace("T", " ")} UTC.` };
  const prov = await providerById(o.provider);
  if (!prov?.payout) return { error: `${prov?.name ?? o.provider} cannot send payouts yet. GSN will pay this balance another way; contact support.` };
  const [prev] = await db.select({ n: sql<number>`count(*)::int`, max: sql<number>`coalesce(max(${S.payouts.amountMinor}),0)::bigint` }).from(S.payouts)
    .where(and(eq(S.payouts.accountId, acct.id), eq(S.payouts.status, "succeeded")));
  const id = randomUUID();
  const res = await db.transaction(async (tx) => {
    const bucket = balances(await payables(o.party, tx)).find((b) => b.provider === o.provider && b.mode === o.mode && b.currency === o.currency);
    if (!bucket || bucket.available <= 0) return { error: "Nothing is ready to pay out in this balance yet." };
    const rows = new Map((await payables(o.party, tx)).map((x) => [x.id, x]));
    const pIds = paymentIds(bucket.ids), sIds = splitIds(bucket.ids);
    const claimed = pIds.length ? await tx.update(P).set({ payoutId: id }).where(and(inArray(P.id, pIds), isNull(P.payoutId))).returning({ id: P.id }) : [];
    const claimedS = sIds.length ? await tx.update(SP).set({ payoutId: id }).where(and(inArray(SP.id, sIds), isNull(SP.payoutId))).returning({ id: SP.id }) : [];
    if (claimed.length !== pIds.length || claimedS.length !== sIds.length) throw new Error("race");
    const reason = needsApproval({ amount: bucket.available, accountPaidBefore: Number(prev?.n ?? 0) > 0, largestEarlier: Number(prev?.max ?? 0), providerConfirmed: prov.payoutsConfirmed === true });
    await tx.insert(S.payouts).values({ id, partyType: o.party.type, partyId: o.party.id, accountId: acct.id, method: acct.method, network: acct.network, accountNumber: acct.accountNumber,
      accountName: acct.accountName, bankCode: acct.bankCode, provider: o.provider, providerMode: o.mode, currency: o.currency, amountMinor: bucket.available,
      status: reason ? "awaiting_approval" : "queued", approvalReason: reason, reference: payoutReference(id), auto: o.auto, requestedBy: o.userId });
    await tx.insert(S.payoutItems).values(bucket.ids.map((k) => ({ payoutId: id, paymentId: rows.get(k)!.paymentId, amountMinor: rows.get(k)?.owed ?? 0,
      splitId: k.startsWith(SPLIT) ? k.slice(SPLIT.length) : null })));
    return { id, queued: !reason };
  }).catch((e: Error) => e.message === "race" ? { error: "Another payout took part of this balance just now. Refresh." } : Promise.reject(e));
  if ("error" in res) return { error: res.error! };
  await audit(o.userId, "payout.requested", `payout:${id}`, { auto: o.auto, queued: res.queued });
  if (res.queued) await sendPayout(id);
  return { id };
}

/** Release the payments a payout carried, so they are owed again. */
async function release(payoutId: string, status: "failed" | "cancelled", reason: string) {
  const db = await getDb();
  const done = await db.update(S.payouts).set({ status, failureReason: reason, completedAt: new Date() })
    .where(and(eq(S.payouts.id, payoutId), inArray(S.payouts.status, ["awaiting_approval", "queued", "processing"]))).returning();
  if (!done.length) return;
  await db.update(P).set({ payoutId: null }).where(eq(P.payoutId, payoutId));
  await db.update(SP).set({ payoutId: null }).where(eq(SP.payoutId, payoutId));
  const p = done[0];
  await tell({ type: p.partyType as PartyType, id: p.partyId }, status === "failed" ? `Payout of ${formatMoney(p.amountMinor, p.currency)} failed` : `Payout of ${formatMoney(p.amountMinor, p.currency)} cancelled`, `${reason} The money is back in your balance.`);
}

/** Hand a queued payout to its provider. Nothing is marked paid here: only checkPayout, from the provider's answer, does that. */
export async function sendPayout(payoutId: string) {
  const db = await getDb();
  const [p] = await db.select().from(S.payouts).where(eq(S.payouts.id, payoutId));
  if (!p || p.status !== "queued") return;
  const prov = await providerById(p.provider);
  if (!prov?.payout) return release(p.id, "failed", "The payment provider cannot send payouts.");
  // Claim before calling out, so a second runner cannot send the same payout.
  const claimed = await db.update(S.payouts).set({ status: "processing", sentAt: new Date() }).where(and(eq(S.payouts.id, p.id), eq(S.payouts.status, "queued"))).returning({ id: S.payouts.id });
  if (!claimed.length) return;
  try {
    const r = await prov.payout({ reference: p.reference, amountMinor: p.amountMinor, currency: p.currency, narration: `GSN payout ${p.reference}`, method: p.method as "mobile_money" | "bank",
      network: p.network, accountNumber: p.accountNumber, accountName: p.accountName, bankCode: p.bankCode, country: null });
    await db.update(S.payouts).set({ providerRef: r.providerRef }).where(eq(S.payouts.id, p.id));
    await audit(null, "payout.sent", `payout:${p.id}`, { provider: p.provider });
    await checkPayout(p.id);
  } catch (e) {
    await audit(null, "payout.send_failed", `payout:${p.id}`, { message: (e as Error).message });
    await release(p.id, "failed", (e as Error).message.slice(0, 300));
  }
}

/** Ask the provider about a payout that is with it. Paid only on the provider's word. */
export async function checkPayout(payoutId: string) {
  const db = await getDb();
  const [p] = await db.select().from(S.payouts).where(eq(S.payouts.id, payoutId));
  if (!p || p.status !== "processing" || !p.providerRef) return p?.status ?? null;
  const prov = await providerById(p.provider);
  if (!prov?.payoutStatus) return p.status;
  let r: Awaited<ReturnType<NonNullable<typeof prov.payoutStatus>>>;
  try { r = await prov.payoutStatus(p.providerRef); } catch { await db.update(S.payouts).set({ checks: p.checks + 1 }).where(eq(S.payouts.id, p.id)); return p.status; }
  if (r.status === "failed") { await release(p.id, "failed", r.failureReason ?? "The provider could not complete the transfer."); return "failed"; }
  if (r.status !== "succeeded") { await db.update(S.payouts).set({ checks: p.checks + 1 }).where(eq(S.payouts.id, p.id)); return p.status; }
  const entryId = randomUUID();
  const ok = await db.transaction(async (tx) => {
    const done = await tx.update(S.payouts).set({ status: "succeeded", completedAt: new Date(), feeMinor: r.feeMinor ?? null }).where(and(eq(S.payouts.id, p.id), eq(S.payouts.status, "processing"))).returning({ id: S.payouts.id });
    if (!done.length) return false;
    await tx.update(P).set({ payoutStatus: "settled" }).where(eq(P.payoutId, p.id));
    const settled = await tx.update(SP).set({ status: "settled" }).where(eq(SP.payoutId, p.id)).returning({ paymentId: SP.paymentId });
    // A shared payment is settled once every receiver's share has been paid out.
    for (const pid of new Set(settled.map((x) => x.paymentId))) {
      const [open] = await tx.select({ n: sql<number>`count(*)::int` }).from(SP).where(and(eq(SP.paymentId, pid), eq(SP.status, "held_by_provider")));
      if (!Number(open?.n)) await tx.update(P).set({ payoutStatus: "settled" }).where(eq(P.id, pid));
    }
    // Money left the provider balance for the party: balanced pair, like every other ledger entry.
    await tx.insert(S.billingLedger).values([
      { entryId, account: "payouts", amountMinor: p.amountMinor, currency: p.currency, memo: `Payout ${p.reference}` },
      { entryId, account: "provider_clearing", amountMinor: -p.amountMinor, currency: p.currency, memo: `Payout ${p.reference}` },
    ]);
    return true;
  });
  if (ok) {
    await audit(null, "payout.succeeded", `payout:${p.id}`, {});
    await tell({ type: p.partyType as PartyType, id: p.partyId }, `${formatMoney(p.amountMinor, p.currency)} paid out`, `Sent to ${p.accountName}. Reference ${p.reference}.`);
  }
  return "succeeded";
}

export async function approvePayout(adminId: string, payoutId: string) {
  const db = await getDb();
  const done = await db.update(S.payouts).set({ status: "queued", approvedBy: adminId }).where(and(eq(S.payouts.id, payoutId), eq(S.payouts.status, "awaiting_approval"))).returning({ id: S.payouts.id });
  if (!done.length) return "This payout is no longer waiting for approval.";
  await audit(adminId, "payout.approved", `payout:${payoutId}`, {});
  await sendPayout(payoutId);
  return null;
}

export async function cancelPayout(actorId: string, payoutId: string, reason: string) {
  await release(payoutId, "cancelled", reason);
  await audit(actorId, "payout.cancelled", `payout:${payoutId}`, { reason });
}

/** Before a refund: a payout that has not left yet gives its payments back, so the refund cannot be paid out too. */
export async function releaseUnsentFor(paymentId: string, actorId: string) {
  const db = await getDb();
  const [p] = await db.select({ payoutId: P.payoutId }).from(P).where(eq(P.id, paymentId));
  const shares = await db.select({ payoutId: SP.payoutId }).from(SP).where(eq(SP.paymentId, paymentId));
  const ids = [...new Set([p?.payoutId, ...shares.map((x) => x.payoutId)].filter(Boolean) as string[])];
  if (!ids.length) return "none" as const;
  let out: "none" | "released" | "paid_out" = "none";
  for (const po of await db.select().from(S.payouts).where(inArray(S.payouts.id, ids))) {
    if (po.status === "awaiting_approval" || po.status === "queued") { await cancelPayout(actorId, po.id, "A payment in it is being refunded."); if (out === "none") out = "released"; }
    else if (po.status === "processing" || po.status === "succeeded") out = "paid_out";
  }
  return out;
}

/** The scheduled run: automatic payouts for accounts that asked for them, then status checks on payouts with a provider. */
export async function runPayouts() {
  const db = await getDb();
  let started = 0, checked = 0;
  const accts = await db.select().from(S.payoutAccounts).where(and(eq(S.payoutAccounts.active, true), eq(S.payoutAccounts.autoPayout, true), lte(S.payoutAccounts.usableFrom, new Date())));
  for (const a of accts) {
    const party = { type: a.partyType as PartyType, id: a.partyId };
    for (const b of (await balanceOf(party)).filter((x) => x.currency === a.currency && autoDue(x.available, a.autoMinimumMinor))) {
      const r = await requestPayout({ party, currency: b.currency, provider: b.provider, mode: b.mode, auto: true, userId: null });
      if ("id" in r) started++;
    }
  }
  for (const p of await db.select({ id: S.payouts.id }).from(S.payouts).where(eq(S.payouts.status, "processing")).limit(200)) { await checkPayout(p.id); checked++; }
  for (const p of await db.select({ id: S.payouts.id }).from(S.payouts).where(eq(S.payouts.status, "queued")).limit(200)) await sendPayout(p.id);
  return { started, checked };
}

export async function payoutQueue() {
  const db = await getDb();
  return db.select().from(S.payouts).where(inArray(S.payouts.status, ["awaiting_approval", "queued", "processing"])).orderBy(S.payouts.createdAt).limit(200);
}
export async function recentPayouts() {
  return (await getDb()).select().from(S.payouts).where(inArray(S.payouts.status, ["succeeded", "failed", "cancelled"])).orderBy(desc(S.payouts.createdAt)).limit(50);
}
