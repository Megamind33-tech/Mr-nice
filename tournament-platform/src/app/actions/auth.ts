"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { createHash, randomBytes } from "node:crypto";
import { clientIp, tooMany } from "@/lib/rate";
import { appUrl, sendEmail } from "@/lib/email";
import { getDb, schema } from "@/db";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { isReserved, slugify } from "@/lib/slug";

export type FormState = { error?: string; values?: Record<string, string> } | undefined;

const registerSchema = z.object({
  clubName: z.string().trim().min(2, "Enter your club name.").max(60, "Club name is too long."),
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters.").max(200),
  country: z.string().trim().max(60).optional(),
  city: z.string().trim().max(60).optional(),
});

export async function registerClub(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const values = { clubName: raw.clubName ?? "", email: raw.email ?? "", country: raw.country ?? "", city: raw.city ?? "" };
  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const { clubName, email, password, country, city } = parsed.data;
  if (await tooMany(`reg:${await clientIp()}`, 6, 36e5)) return { error: "Too many sign-ups from this connection. Please try again in an hour.", values };

  const db = await getDb();
  const [existing] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email));
  if (existing) return { error: "An account with this email already exists. Sign in instead.", values };

  const passwordHash = await hashPassword(password);
  const base = slugify(clubName);
  let userId: string | null = null;

  for (let attempt = 0; attempt < 6 && !userId; attempt++) {
    const slug = attempt === 0 ? base : `${base}-${Math.random().toString(36).slice(2, 6)}`;
    if (isReserved(slug)) continue;
    try {
      userId = await db.transaction(async (tx) => {
        const [u] = await tx.insert(schema.users).values({ email, passwordHash }).returning({ id: schema.users.id });
        await tx.insert(schema.clubs).values({ ownerId: u.id, name: clubName, slug, country: country || null, city: city || null });
        return u.id;
      });
    } catch {
      userId = null; // slug taken (unique violation): retry with a suffix
    }
  }
  if (!userId) return { error: "We could not create your club right now. Please try again.", values };

  await createSession(userId);
  redirect("/dashboard");
}

const loginSchema = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) });

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  const bad = { error: "Email or password is incorrect.", values: { email: String(formData.get("email") ?? "") } };
  if (!parsed.success) return bad;
  if ((await tooMany(`login:${parsed.data.email}`, 8, 9e5)) || (await tooMany(`loginip:${await clientIp()}`, 40, 9e5))) return { error: "Too many sign-in attempts. Wait 15 minutes and try again.", values: bad.values };
  const db = await getDb();
  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, parsed.data.email));
  // Verify against a dummy hash when the user is missing so timing does not reveal which emails exist.
  const ok = await verifyPassword(parsed.data.password, user?.passwordHash ?? "00:00");
  if (!user || !ok) return bad;
  await createSession(user.id);
  redirect(safeNext(formData.get("next")) ?? "/dashboard");
}

/** A same-site path to return to after signing in, or null. */
function safeNext(v: FormDataEntryValue | null) {
  const s = typeof v === "string" ? v : "";
  return /^\/(?![/\\])[\w\-./?=&%]*$/.test(s) ? s : null;
}

const signupSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters.").max(200),
});

/** A personal account for fans and players: follow, like and claim a player profile. No club is created. */
export async function signup(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { email: String(formData.get("email") ?? "") };
  const parsed = signupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  if (await tooMany(`signup:${await clientIp()}`, 10, 36e5)) return { error: "Too many sign-ups from this connection. Please try again in an hour.", values };
  const db = await getDb();
  const [existing] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, parsed.data.email));
  if (existing) return { error: "An account with this email already exists. Sign in instead.", values };
  const [u] = await db.insert(schema.users).values({ email: parsed.data.email, passwordHash: await hashPassword(parsed.data.password) }).returning({ id: schema.users.id });
  await createSession(u.id);
  redirect(safeNext(formData.get("next")) ?? "/feed");
}

export async function logout() {
  await destroySession();
  redirect("/");
}

const emailOnly = z.object({ email: z.string().trim().toLowerCase().email("Enter a valid email address.") });

/** Always answers the same way so the form cannot be used to discover which emails have accounts. */
export async function requestReset(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = emailOnly.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { email } = parsed.data;
  const sent: FormState = { values: { sent: "1" } };
  if (await tooMany(`reset:${email}`, 3, 36e5) || await tooMany(`resetip:${await clientIp()}`, 10, 36e5)) return sent;
  const db = await getDb();
  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, email));
  if (!user) return sent;
  const token = randomBytes(32).toString("hex");
  await db.insert(schema.passwordResets).values({ id: createHash("sha256").update(token).digest("hex"), userId: user.id, expiresAt: new Date(Date.now() + 36e5) });
  await sendEmail(email, "Reset your password", `Use this link within one hour to choose a new password:\n\n${appUrl()}/reset/${token}\n\nIf you did not ask for this, ignore this email.`);
  return sent;
}

export async function resetPassword(token: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const pw = String(formData.get("password") ?? "");
  if (pw.length < 8) return { error: "Use at least 8 characters." };
  const db = await getDb();
  const id = createHash("sha256").update(token).digest("hex");
  const [row] = await db.select().from(schema.passwordResets).where(eq(schema.passwordResets.id, id));
  if (!row || row.expiresAt < new Date()) return { error: "This reset link has expired. Request a new one." };
  const passwordHash = await hashPassword(pw);
  await db.update(schema.users).set({ passwordHash }).where(eq(schema.users.id, row.userId));
  await db.delete(schema.passwordResets).where(eq(schema.passwordResets.userId, row.userId));
  await db.delete(schema.sessions).where(eq(schema.sessions.userId, row.userId)); // sign out everywhere
  redirect("/login");
}
