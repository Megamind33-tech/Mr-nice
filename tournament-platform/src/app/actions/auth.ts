"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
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
  const db = await getDb();
  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, parsed.data.email));
  // Verify against a dummy hash when the user is missing so timing does not reveal which emails exist.
  const ok = await verifyPassword(parsed.data.password, user?.passwordHash ?? "00:00");
  if (!user || !ok) return bad;
  await createSession(user.id);
  redirect("/dashboard");
}

export async function logout() {
  await destroySession();
  redirect("/");
}
