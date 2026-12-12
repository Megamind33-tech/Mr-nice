/** Fan Lounge rules that need no database. */
export type Room = { kind: "gsn" } | { kind: "club" | "live"; id: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** A room key as stored ("gsn", "club:<id>", "live:<id>"), or null when it is not one. */
export function parseRoom(key: string): Room | null {
  if (key === "gsn") return { kind: "gsn" };
  const [kind, id, extra] = key.split(":");
  if (extra !== undefined || (kind !== "club" && kind !== "live") || !id || !UUID.test(id)) return null;
  return { kind, id };
}
export const roomKey = (r: Room) => (r.kind === "gsn" ? "gsn" : `${r.kind}:${r.id}`);
/** Rooms travel in URLs as "gsn", "club-<id>" or "live-<id>". */
export const roomSlug = (key: string) => key.replace(":", "-");
export const slugToKey = (slug: string) => slug.replace(/^(club|live)-/, "$1:");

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
