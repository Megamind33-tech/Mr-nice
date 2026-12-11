import { boolean, date, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Session id is the SHA-256 of the cookie token, so a leaked database cannot be used to sign in. */
export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
});

export const clubs = pgTable("clubs", {
  id: uuid("id").primaryKey().defaultRandom(),
  ownerId: uuid("owner_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  country: text("country"),
  city: text("city"),
  about: text("about"),
  accent: text("accent").notNull().default("#00ff85"),
  plan: text("plan").notNull().default("free"), // "free" | "premium"
  customDomain: text("custom_domain").unique(), // premium only
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const players = pgTable("players", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  position: text("position").notNull(),
  shirtNumber: integer("shirt_number"),
  dateOfBirth: date("date_of_birth").notNull(),
  /** Players under 18 are never shown publicly until a guardian has consented. */
  guardianConsent: boolean("guardian_consent").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
