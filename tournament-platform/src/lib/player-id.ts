import { createHmac } from "node:crypto";

/**
 * Identity documents for players, used only to stop the same person being registered twice. GSN keeps a keyed hash
 * (HMAC-SHA256) and the last 4 characters, never the number: ID numbers are short and guessable, so a plain hash could
 * be reversed by trying them all; the key (PLAYER_ID_KEY) lives only on the server.
 */
export const ID_TYPES = { national_id: "National ID", passport: "Passport" } as const;
export type IdType = keyof typeof ID_TYPES;

/** Letters and digits only, upper case: "123456/78/1" and "123456 78 1" are the same document. */
export const cleanIdNumber = (n: string) => n.toUpperCase().replace(/[^A-Z0-9]/g, "");

export function idProblem(i: { type: string; country: string; number: string }) {
  if (!(i.type in ID_TYPES)) return "Choose the kind of document.";
  if (!/^[A-Z]{2}$/.test(i.country.toUpperCase())) return "Enter the country that issued it as 2 letters, for example ZM.";
  const n = cleanIdNumber(i.number);
  if (n.length < 5 || n.length > 20) return "Enter the document number as it is printed on it.";
  return null;
}

export function idKey(env: Record<string, string | undefined> = process.env) {
  const k = env.PLAYER_ID_KEY || env.PAYMENTS_ENCRYPTION_KEY;
  if (!k || k.length < 32) throw new Error("PLAYER_ID_KEY is not set (at least 32 characters).");
  return k;
}

/** The same document gives the same hash whichever type was chosen: a passport and an ID card are different numbers anyway. */
export function idHash(country: string, number: string, key: string) {
  return createHmac("sha256", key).update(`${country.toUpperCase()}:${cleanIdNumber(number)}`).digest("hex");
}

export const idLast4 = (number: string) => cleanIdNumber(number).slice(-4);

/** "j•••@example.com": shows a player which address their invite went to without showing it whole. */
export function maskEmail(e: string) {
  const [u, d] = e.split("@");
  return d ? `${u.slice(0, 1)}•••@${d}` : "•••";
}
