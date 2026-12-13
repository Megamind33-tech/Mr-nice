/**
 * The first 14 days of a club on GSN. Pure rules. Tracks access to opportunities and what came of them, and never
 * promises a deal: "a sponsor can find you" and "a sponsor paid you" are different lines.
 */
export const ACTIVATION_DAYS = 14;

export type Facts = {
  players: number; competitions: number; payoutAccount: boolean; packages: number; needs: number; sellable: number;
  followers: number; media: number; fundraising: number;
  offersReceived: number; quotesReceived: number; campaignInvites: number; invitesWaiting?: number; paidByFans: number; dealsAccepted: number;
};

/** Steps in the order a club should do them; `day` is the day GSN suggests reaching it by. */
export const STEPS: { key: string; day: number; title: string; why: string; href: string; done: (f: Facts) => boolean; optional?: boolean }[] = [
  { key: "squad", day: 1, title: "Add your squad", why: "Players and fixtures are what sponsors and fans look at first.", href: "/dashboard/squad", done: (f) => f.players >= 1 },
  { key: "compete", day: 1, title: "Enter a competition", why: "Official results build your verified record.", href: "/events", done: (f) => f.competitions >= 1 },
  { key: "payout", day: 2, title: "Add where you get paid", why: "Mobile money or bank, so money from sponsors and fans can reach the club.", href: "/dashboard/payouts", done: (f) => f.payoutAccount },
  { key: "package", day: 3, title: "Publish a sponsorship package", why: "Brands searching GSN can find it and apply.", href: "/offers/packages", done: (f) => f.packages >= 1 },
  { key: "needs", day: 4, title: "Post what the club needs", why: "Suppliers see it on the demand board and send prices.", href: "/dashboard/needs", done: (f) => f.needs >= 1 },
  { key: "sell", day: 5, title: "Put a product or match ticket on sale", why: "Fans can pay the club online.", href: "/dashboard/site/shop", done: (f) => f.sellable >= 1 },
  { key: "fans", day: 6, title: "Get 5 supporters to follow the club", why: "Followers are the audience sponsors pay for.", href: "/clubs", done: (f) => f.followers >= 5 },
  { key: "media", day: 11, title: "Upload a match video or clip", why: "Video is how fans return and scouts find players.", href: "/dashboard/videos", done: (f) => f.media >= 1 },
  { key: "fund", day: 12, title: "Start a fundraising goal", why: "Fans can give to something specific, with progress shown.", href: "/dashboard/development", done: (f) => f.fundraising >= 1, optional: true },
];

export function dayOf(createdAt: Date, now = new Date()) {
  return Math.max(1, Math.floor((now.getTime() - createdAt.getTime()) / 864e5) + 1);
}

export function progress(f: Facts) {
  const required = STEPS.filter((s) => !s.optional);
  const done = required.filter((s) => s.done(f)).length;
  return { done, total: required.length, percent: Math.round((done / required.length) * 100) };
}

/** Next steps to show: undone, in order, at most three. */
export const nextSteps = (f: Facts) => STEPS.filter((s) => !s.done(f)).slice(0, 3);

/** What came in: access (offers, prices, invites) is reported apart from results (fan payments, accepted deals). */
export function pipeline(f: Facts) {
  return {
    access: f.offersReceived + f.quotesReceived + f.campaignInvites,
    results: f.paidByFans + f.dealsAccepted,
    /** The measure of a good first two weeks: the club can be paid, and something came in. */
    activated: f.payoutAccount && f.offersReceived + f.quotesReceived + f.campaignInvites + f.paidByFans > 0,
  };
}

/** Show the checklist during the first 30 days, or until every required step is done. */
export const showChecklist = (day: number, f: Facts) => day <= 30 && progress(f).done < progress(f).total;

export const OPPORTUNITY_KINDS = {
  sponsorship: "Sponsorship offers",
  campaign: "Ad campaign invitations",
  supplier: "Supplier prices",
  transfer: "Transfer offers",
  agent: "Agent requests",
} as const;
export type OpportunityKind = keyof typeof OPPORTUNITY_KINDS;
