/** Billing rules with no database access: tested in tests/billing.test.ts. */

export const FEATURES = {
  "player.analytics": { audience: "player", name: "Fan and clip analytics", body: "Weekly follower growth, and views, likes and watch-through for every clip." },
  "player.profile_plus": { audience: "player", name: "Pinned clip and social links", body: "Pin your best clip to the top of your channel and link your Instagram, TikTok, X, YouTube and Facebook." },
  "player.featured": { audience: "player", name: "Featured for sponsors", body: "A Featured badge, and you are listed first when brands search for players." },
  "club.custom_domain": { audience: "club", name: "Your own web address", body: "Run your club website on your own domain, such as www.yourclub.com." },
  "fan.badge_plus": { audience: "fan", name: "Plus supporter badge", body: "Shown next to your name in the Fan Lounge." },
  "fan.badge_premium": { audience: "fan", name: "Premium supporter badge", body: "Shown next to your name in the Fan Lounge." },
  "fan.badge_vip": { audience: "fan", name: "VIP supporter badge", body: "Shown next to your name in the Fan Lounge." },
  "fan.lounge_plus": { audience: "fan", name: "Supporters Lounge", body: "A members-only room in the Fan Lounge." },
  "fan.lounge_premium": { audience: "fan", name: "Premium Lounge", body: "A smaller members-only room for Premium and VIP fans." },
  "fan.lounge_vip": { audience: "fan", name: "VIP Lounge", body: "The VIP-only room." },
  "club.featured": { audience: "club", name: "Featured for sponsors", body: "A Featured badge, and your club is listed first when brands search for clubs." },
} as const;
export type Feature = keyof typeof FEATURES;
export type Audience = "player" | "club" | "brand" | "fan" | "organisation";

/** Supporter badge from a fan's features: the highest tier wins. */
export const FAN_TIERS = [["fan.badge_vip", "VIP"], ["fan.badge_premium", "Premium"], ["fan.badge_plus", "Plus"]] as const;
export function fanTier(features: Iterable<string>): "VIP" | "Premium" | "Plus" | null {
  const set = new Set(features);
  return FAN_TIERS.find(([f]) => set.has(f))?.[1] ?? null;
}

/** One live plan per subject and audience: a different plan of the same kind waits until the current one ends. */
export function planClash(live: { planId: string; audience: string; end: Date | null }[], plan: { id: string; audience: string }, now = new Date()) {
  return live.find((l) => l.audience === plan.audience && l.planId !== plan.id && l.end && l.end > now) ?? null;
}
export type Interval = "month" | "quarter" | "year";
export const INTERVALS: Record<Interval, { label: string; months: number; per: string }> = {
  month: { label: "Monthly", months: 1, per: "month" }, quarter: { label: "Every 3 months", months: 3, per: "3 months" }, year: { label: "Yearly", months: 12, per: "year" },
};
export const isFeature = (f: string): f is Feature => f in FEATURES;

/** Currencies and the number of minor units in one major unit. */
const MINOR: Record<string, number> = { ZMW: 100, USD: 100, EUR: 100, GBP: 100, ZAR: 100, KES: 100, NGN: 100, GHS: 100, TZS: 100, UGX: 1, MWK: 100, BWP: 100 };
export const minorPerMajor = (currency: string) => MINOR[currency] ?? 100;

export function formatMoney(minor: number, currency: string) {
  const digits = minorPerMajor(currency) === 1 ? 0 : 2;
  return new Intl.NumberFormat("en", { style: "currency", currency, minimumFractionDigits: digits, maximumFractionDigits: digits }).format(minor / minorPerMajor(currency));
}

/** "45" or "45.50" in a currency to minor units, or null when it is not a valid positive amount. */
export function parseMajor(input: string, currency: string): number | null {
  const s = input.trim();
  const dp = minorPerMajor(currency) === 1 ? 0 : 2;
  if (!(dp === 0 ? /^\d{1,9}$/ : /^\d{1,9}(\.\d{1,2})?$/).test(s)) return null;
  const [w, f = ""] = s.split(".");
  const v = Number(w) * minorPerMajor(currency) + Number((f + "00").slice(0, dp) || 0);
  return v > 0 ? v : null;
}

type Price = { id: string; interval: string; currency: string; country: string | null; amountMinor: number; active: boolean };

/** The prices a buyer in `country` sees: that country's own prices if there are any, else the default (country-less) ones. */
export function pricesFor<P extends Price>(prices: P[], country: string | null): P[] {
  const live = prices.filter((p) => p.active);
  const local = country ? live.filter((p) => p.country === country) : [];
  const list = local.length ? local : live.filter((p) => p.country === null);
  const order: Record<string, number> = { month: 0, quarter: 1, year: 2 };
  return [...list].sort((a, b) => (order[a.interval] ?? 9) - (order[b.interval] ?? 9));
}

/** Saving of a longer interval against paying monthly, as a whole percent, or 0. */
export function savingVsMonthly(prices: Price[], p: Price) {
  const m = prices.find((x) => x.interval === "month" && x.currency === p.currency);
  if (!m || p.interval === "month") return 0;
  const full = m.amountMinor * INTERVALS[p.interval as Interval].months;
  return full > p.amountMinor ? Math.round((1 - p.amountMinor / full) * 100) : 0;
}

type Voucher = { percentOff: number | null; amountOffMinor: number | null; currency: string | null; planId: string | null; maxUses: number | null; used: number; expiresAt: Date | null; active: boolean };

/** Why a voucher cannot be used for this purchase, or null when it can. */
export function voucherProblem(v: Voucher | undefined, planId: string, currency: string, now = new Date()): string | null {
  if (!v || !v.active) return "That code is not valid.";
  if (v.expiresAt && v.expiresAt <= now) return "That code has expired.";
  if (v.maxUses !== null && v.used >= v.maxUses) return "That code has been used up.";
  if (v.planId && v.planId !== planId) return "That code is for a different plan.";
  if (v.amountOffMinor !== null && v.currency !== currency) return `That code only works for payments in ${v.currency}.`;
  return null;
}

/** The discount in minor units. Never more than the price. */
export function discountFor(v: Pick<Voucher, "percentOff" | "amountOffMinor">, amountMinor: number) {
  const d = v.percentOff !== null ? Math.floor((amountMinor * Math.min(100, Math.max(0, v.percentOff))) / 100) : (v.amountOffMinor ?? 0);
  return Math.min(amountMinor, Math.max(0, d));
}

/** End of a billing period: same day of month, clamped to the month's last day (31 Jan + 1 month = 28/29 Feb). */
export function addInterval(start: Date, interval: Interval) {
  const months = INTERVALS[interval].months;
  const d = new Date(start);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

type Sub = { status: string; currentPeriodEnd: Date | null };
/** Access comes only from an active (or canceled but not yet ended) subscription inside its paid period. */
export const entitled = (s: Sub, now = new Date()) => (s.status === "active" || s.status === "canceled") && s.currentPeriodEnd !== null && s.currentPeriodEnd > now;

/**
 * The next period when a payment succeeds. A renewal paid before the current period ends extends it from
 * its end, so no paid days are lost; otherwise it starts now.
 */
export function nextPeriod(sub: Sub & { currentPeriodStart: Date | null }, interval: Interval, now = new Date(), trialDays = 0) {
  const from = entitled(sub, now) && sub.currentPeriodEnd ? sub.currentPeriodEnd : now;
  let end = addInterval(from, interval);
  if (!entitled(sub, now) && trialDays > 0) end = new Date(end.getTime() + trialDays * 86400000);
  return { start: entitled(sub, now) && sub.currentPeriodStart ? sub.currentPeriodStart : now, end };
}

/** Balanced ledger lines for a payment or refund. Each set sums to zero. */
export function ledgerLines(kind: "payment" | "refund", amountMinor: number) {
  return kind === "payment"
    ? [{ account: "provider_clearing", amountMinor }, { account: "revenue", amountMinor: -amountMinor }]
    : [{ account: "refunds", amountMinor }, { account: "provider_clearing", amountMinor: -amountMinor }];
}

/** Receipt number from a sequence value: R-2026-000042. */
export const receiptNo = (seq: number, year: number) => `R-${year}-${String(seq).padStart(6, "0")}`;

/** People under 18 may not pay; a guardian must buy for them. */
export function ageOnDate(dob: string, now = new Date()) {
  const [y, m, d] = dob.split("-").map(Number);
  const Y = now.getUTCFullYear(), M = now.getUTCMonth() + 1, D = now.getUTCDate();
  return Y - y - (M < m || (M === m && D < d) ? 1 : 0);
}
