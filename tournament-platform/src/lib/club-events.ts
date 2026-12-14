/** Pure helpers for club events (no server imports): RSVP door codes and the capacity rule. */

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // no 0/O/1/I so a code read out loud at the door is unambiguous
export function rsvpCode(random: (n: number) => number = (n) => Math.floor(Math.random() * n)): string {
  const part = () => Array.from({ length: 4 }, () => ALPHABET[random(ALPHABET.length)]).join("");
  return `EV-${part()}-${part()}`;
}
export const CODE_RE = /^EV-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/;
/** What someone types at the door: spaces, case and missing dashes are forgiven. */
export function cleanCode(input: string): string {
  const raw = input.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/^EV/, "");
  return raw.length === 8 ? `EV-${raw.slice(0, 4)}-${raw.slice(4)}` : input.trim().toUpperCase();
}
/** How many more people an event can take: null when it has no limit. */
export const placesLeft = (capacity: number | null, going: number) => (capacity == null ? null : Math.max(0, capacity - going));
export const EVENT_KINDS = ["Training", "Trial", "Fan day", "Social", "Community", "Match viewing", "Other"] as const;
