import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";

export const appUrl = () => (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

/**
 * Every email is recorded in the `emails` table. It is delivered through Resend when RESEND_API_KEY and EMAIL_FROM
 * are set; otherwise it stays "queued" so nothing is silently lost and no fake "sent" status is shown.
 * Never throws: a mail problem must not break checkout or sign-in.
 */
export async function sendEmail(to: string, subject: string, body: string) {
  try {
    const db = await getDb();
    const [row] = await db.insert(schema.emails).values({ toEmail: to, subject, body }).returning({ id: schema.emails.id });
    const key = process.env.RESEND_API_KEY, from = process.env.EMAIL_FROM;
    if (!key || !from) return;
    const res = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ from, to, subject, text: body }) });
    await db.update(schema.emails).set({ status: res.ok ? "sent" : "failed" }).where(eq(schema.emails.id, row.id));
  } catch { /* swallow: see above */ }
}

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
