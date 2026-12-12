/** Fan Lounge rules that need no database. */
export type Tier = "plus" | "premium" | "vip";
export type Room = { kind: "gsn" } | { kind: "club" | "live"; id: string } | { kind: "tier"; id: Tier };

/** Paid rooms: open to fans whose plan includes the room's feature. Higher tiers include the lower rooms. */
export const TIER_ROOMS: Record<Tier, { title: string; sub: string; feature: string; plan: string; planName: string }> = {
  plus: { title: "Supporters Lounge", sub: "Fan Plus and above", feature: "fan.lounge_plus", plan: "fan_plus", planName: "Fan Plus" },
  premium: { title: "Premium Lounge", sub: "Fan Premium and VIP", feature: "fan.lounge_premium", plan: "fan_premium", planName: "Fan Premium" },
  vip: { title: "VIP Lounge", sub: "Fan VIP only", feature: "fan.lounge_vip", plan: "fan_vip", planName: "Fan VIP" },
};
export const isTier = (t: string): t is Tier => t in TIER_ROOMS;
/** Whether someone with these features may read and post in a room. Free rooms are open to all. */
export const mayEnter = (r: Room, features: Set<string>) => r.kind !== "tier" || features.has(TIER_ROOMS[r.id].feature);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** A room key as stored ("gsn", "club:<id>", "live:<id>"), or null when it is not one. */
export function parseRoom(key: string): Room | null {
  if (key === "gsn") return { kind: "gsn" };
  const [kind, id, extra] = key.split(":");
  if (extra !== undefined) return null;
  if (kind === "tier") return id && isTier(id) ? { kind, id } : null;
  if ((kind !== "club" && kind !== "live") || !id || !UUID.test(id)) return null;
  return { kind, id };
}
export const roomKey = (r: Room) => (r.kind === "gsn" ? "gsn" : `${r.kind}:${r.id}`);
/** Rooms travel in URLs as "gsn", "club-<id>" or "live-<id>". */
export const roomSlug = (key: string) => key.replace(":", "-");
export const slugToKey = (slug: string) => slug.replace(/^(club|live|tier)-/, "$1:");

/** Lounge names: 2 to 24 letters, digits, spaces, dots, dashes or underscores, and not an email. */
export function cleanDisplayName(raw: string): { name?: string; error?: string } {
  const name = raw.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 24) return { error: "Use 2 to 24 characters." };
  if (/@/.test(name)) return { error: "Do not use an email address as your name." };
  if (!/^[\p{L}\p{N} ._-]+$/u.test(name)) return { error: "Use letters, numbers, spaces, dots, dashes or underscores." };
  return { name };
}

export function cleanMessage(raw: string): { body?: string; error?: string } {
  const body = raw.trim();
  if (!body) return { error: "Write a message first." };
  if (body.length > 280) return { error: "Messages can be up to 280 characters." };
  return { body };
}
