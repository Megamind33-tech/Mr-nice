/**
 * Advertising distribution: a business's campaign is offered to clubs; each club approves it, publishes it on its own
 * channels and submits proof; the business verifies the proof. Figures are always labelled by how they are known:
 * estimated (audience size at approval), measured (clicks through GSN's tracked link, verified publications) and
 * transacted (confirmed payments). Pure rules only.
 */

export const AD_CHANNELS = {
  social_post: "Social media post", club_website: "Club website (GSN page)", matchday_screen: "Match-day screen or PA",
  match_video: "Match video mention", newsletter: "Club newsletter", kit_or_board: "Pitch-side board",
} as const;
export type AdChannel = keyof typeof AD_CHANNELS;
export const isChannel = (c: string): c is AdChannel => c in AD_CHANNELS;

export const PLACEMENT_STATUS = {
  invited: "Waiting for the club", approved: "Approved: to publish", declined: "Declined by the club", published: "Published: proof to check",
  verified: "Verified", proof_rejected: "Proof not accepted: club to resubmit", withdrawn: "Withdrawn",
} as const;
export type PlacementStatus = keyof typeof PLACEMENT_STATUS;
export type AdSide = "club" | "brand";

const MOVES: Record<AdSide, [PlacementStatus, PlacementStatus][]> = {
  club: [["invited", "approved"], ["invited", "declined"], ["approved", "published"], ["proof_rejected", "published"], ["approved", "declined"]],
  brand: [["published", "verified"], ["published", "proof_rejected"], ["invited", "withdrawn"], ["approved", "withdrawn"]],
};
export const canMovePlacement = (from: string, to: string, side: AdSide) => MOVES[side].some(([a, b]) => a === from && b === to);

const URL_RE = /^https:\/\/[^\s/$.?#][^\s]*$/i;
export const isHttpsUrl = (s: string) => URL_RE.test(s.trim()) && s.length <= 500;

export function campaignProblem(d: { title: string; message: string; linkUrl: string; startsOn: string; endsOn: string; channels: string[]; clubs: string[] }, today: string) {
  if (d.title.trim().length < 3) return "Give the campaign a title.";
  if (d.message.trim().length < 10) return "Write the message clubs will publish.";
  if (d.linkUrl && !isHttpsUrl(d.linkUrl)) return "The link must start with https://.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.startsOn) || !/^\d{4}-\d{2}-\d{2}$/.test(d.endsOn)) return "Enter a start and end date.";
  if (d.endsOn < d.startsOn) return "The end date is before the start date.";
  if (d.endsOn < today) return "The campaign would already have ended.";
  if (!d.channels.length || !d.channels.every(isChannel)) return "Choose at least one channel.";
  if (!d.clubs.length) return "Choose at least one club from your shortlist.";
  if (d.clubs.length > 50) return "Invite at most 50 clubs per campaign.";
  return null;
}

export function proofProblem(url: string, note: string) {
  if (!isHttpsUrl(url) && note.trim().length < 10) return "Add a https:// link to the post, or describe where and when it ran (at least 10 characters).";
  return null;
}

type P = { status: string; reachEstimated: number | null; clicks: number };
/** Campaign totals, each kept to its kind: estimated reach only from approved-or-later clubs; clicks measured by GSN. */
export function campaignFigures(ps: P[]) {
  const live = ps.filter((p) => ["approved", "published", "verified", "proof_rejected"].includes(p.status));
  return {
    invited: ps.length,
    approved: live.length,
    published: ps.filter((p) => p.status === "published" || p.status === "verified").length,
    verified: ps.filter((p) => p.status === "verified").length,
    estimatedReach: live.reduce((n, p) => n + (p.reachEstimated ?? 0), 0),
    measuredClicks: ps.reduce((n, p) => n + p.clicks, 0),
  };
}
