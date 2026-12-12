import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Provider credentials at rest: AES-256-GCM with a key from PAYMENTS_ENCRYPTION_KEY (any long random string; it is
 * hashed to 32 bytes). Without the key nothing can be stored, and stored credentials cannot be read.
 */
function key() {
  const k = process.env.PAYMENTS_ENCRYPTION_KEY;
  if (!k || k.length < 32) return null;
  return createHash("sha256").update(k).digest();
}
export const canEncrypt = () => key() !== null;

export function seal(values: Record<string, string>) {
  const k = key();
  if (!k) throw new Error("PAYMENTS_ENCRYPTION_KEY is not set (at least 32 characters).");
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", k, iv);
  const body = Buffer.concat([c.update(JSON.stringify(values), "utf8"), c.final()]);
  return `v1.${iv.toString("base64")}.${c.getAuthTag().toString("base64")}.${body.toString("base64")}`;
}

export function open(sealed: string | null): Record<string, string> | null {
  const k = key();
  if (!sealed || !k) return null;
  const [v, iv, tag, body] = sealed.split(".");
  if (v !== "v1") return null;
  try {
    const d = createDecipheriv("aes-256-gcm", k, Buffer.from(iv, "base64"));
    d.setAuthTag(Buffer.from(tag, "base64"));
    return JSON.parse(Buffer.concat([d.update(Buffer.from(body, "base64")), d.final()]).toString("utf8"));
  } catch { return null; }
}

/** What may be shown of a secret: its last four characters. */
export const hint = (values: Record<string, string>) => Object.entries(values).map(([k, v]) => `${k} …${v.slice(-4)}`).join(", ");
