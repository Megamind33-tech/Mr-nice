import { type AnyPgColumn, bigint, boolean, date, integer, pgTable, primaryKey, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  /** Email me when a club I follow posts. Off via the link in each email or the notifications page. */
  notifyEmails: boolean("notify_emails").notNull().default(true),
  /** Secret in the one-click unsubscribe link of notification emails. */
  notifyToken: uuid("notify_token").notNull().defaultRandom(),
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
  /** Website skin: "stadium" | "broadcast" | "clean" | "pitch" */
  template: text("template").notNull().default("stadium"),
  customDomain: text("custom_domain").unique(), // premium only
  tagline: text("tagline"),
  logoKey: text("logo_key"),
  heroKey: text("hero_key"),
  /** Public contact details shown on the club site. */
  email: text("email"),
  phone: text("phone"),
  address: text("address"),
  /** JSON object of social links: facebook, instagram, x, youtube, tiktok, whatsapp. */
  social: text("social"),
  /** Shown to buyers after they place an order (for example mobile money number or bank details). */
  payInstructions: text("pay_instructions"),
  currency: text("currency").notNull().default("USD"),
  /** Set by platform admins after a confirmed report. A suspended club's site and listings disappear. */
  suspended: boolean("suspended").notNull().default(false),
  /** Premium custom domain: set by the club, activated only after DNS verification on a premium plan. */
  domainToken: text("domain_token"),
  domainVerified: boolean("domain_verified").notNull().default(false),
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
  /** The club is open to offers: clubs can contact them about this player. */
  openToOffers: boolean("open_to_offers").notNull().default(false),
  /** Which side of the club: "first" | "women" | "academy". */
  team: text("team").notNull().default("first"),
  photoKey: text("photo_key"),
  /** Hidden by a platform admin after a report. */
  hidden: boolean("hidden").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const matches = pgTable("matches", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** The club that posted the result. */
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  opponentName: text("opponent_name").notNull(),
  /** Set when the opponent is registered here, so they can confirm or dispute the result. */
  opponentClubId: uuid("opponent_club_id").references(() => clubs.id, { onDelete: "set null" }),
  playedOn: date("played_on").notNull(),
  venue: text("venue"),
  competition: text("competition"),
  goalsFor: integer("goals_for").notNull(),
  goalsAgainst: integer("goals_against").notNull(),
  /** Players under 18 appear in the footage. */
  involvesMinors: boolean("involves_minors").notNull().default(false),
  /** Club confirms guardians agreed to public video. Required to show minors' footage publicly. */
  guardianConsentVideo: boolean("guardian_consent_video").notNull().default(false),
  /** "unverified" | "confirmed" | "disputed" */
  status: text("status").notNull().default("unverified"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const matchVideos = pgTable("match_videos", {
  id: uuid("id").primaryKey().defaultRandom(),
  matchId: uuid("match_id").notNull().references(() => matches.id, { onDelete: "cascade" }),
  storageKey: text("storage_key").notNull().unique(),
  mime: text("mime").notNull(),
  sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
  /** Taken down by a platform admin: no longer served to anyone but the posting club. */
  hidden: boolean("hidden").notNull().default(false),
  /** Library fields: optional title/description, length, a poster frame (image storage key) and a view counter. */
  title: text("title"),
  description: text("description"),
  durationSec: integer("duration_sec"),
  thumbKey: text("thumb_key"),
  views: integer("views").notNull().default(0),
  /** Server-side processing: none (not attempted) | processing | done | failed | unavailable (no ffmpeg on the server). */
  processing: text("processing").notNull().default("none"),
  sourceHeight: integer("source_height"),
  /** Set when followers were told about this video, so it is announced once. */
  notifiedAt: timestamp("notified_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Extra web-playable versions of a video at lower resolutions (and a re-encoded copy when the upload is not browser friendly). */
export const videoRenditions = pgTable("video_renditions", {
  id: uuid("id").primaryKey().defaultRandom(),
  videoId: uuid("video_id").notNull().references(() => matchVideos.id, { onDelete: "cascade" }),
  storageKey: text("storage_key").notNull().unique(),
  height: integer("height").notNull(),
  sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
  mime: text("mime").notNull().default("video/mp4"),
});

/** Timestamps a club adds to a video ("Kick-off", "1-0", "Second half"). */
export const videoChapters = pgTable("video_chapters", {
  id: uuid("id").primaryKey().defaultRandom(),
  videoId: uuid("video_id").notNull().references(() => matchVideos.id, { onDelete: "cascade" }),
  atSec: integer("at_sec").notNull(),
  label: text("label").notNull(),
}, (t) => [unique().on(t.videoId, t.atSec)]);

export const videoComments = pgTable("video_comments", {
  id: uuid("id").primaryKey().defaultRandom(),
  videoId: uuid("video_id").notNull().references(() => matchVideos.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  /** Set for a reply. Replies attach to the top-level comment, so threads are one level deep. */
  parentId: uuid("parent_id").references((): AnyPgColumn => videoComments.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  hidden: boolean("hidden").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const commentLikes = pgTable("comment_likes", {
  id: uuid("id").primaryKey().defaultRandom(),
  commentId: uuid("comment_id").notNull().references(() => videoComments.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [unique().on(t.commentId, t.userId)]);

/** In-app notifications. kind: video | post | comment | reply. */
export const notifications = pgTable("notifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  body: text("body"),
  href: text("href").notNull(),
  readAt: timestamp("read_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const videoLikes = pgTable("video_likes", {
  id: uuid("id").primaryKey().defaultRandom(),
  videoId: uuid("video_id").notNull().references(() => matchVideos.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [unique().on(t.videoId, t.userId)]);

/** A signed-in account following a club's channel. */
export const clubSubscriptions = pgTable("club_subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [unique().on(t.clubId, t.userId)]);

export const matchPlayers = pgTable(
  "match_players",
  {
    matchId: uuid("match_id").notNull().references(() => matches.id, { onDelete: "cascade" }),
    playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
    goals: integer("goals").notNull().default(0),
    assists: integer("assists").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.matchId, t.playerId] })],
);

/** A club asking another club about one of its players. */
export const inquiries = pgTable("inquiries", {
  id: uuid("id").primaryKey().defaultRandom(),
  fromClubId: uuid("from_club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  toClubId: uuid("to_club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const posts = pgTable("posts", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  category: text("category").notNull().default("News"),
  body: text("body").notNull(),
  imageKey: text("image_key"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  priceCents: integer("price_cents").notNull(),
  imageKey: text("image_key"),
  /** Comma separated, for example "S,M,L,XL". Empty means one size. */
  sizes: text("sizes"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** A ticketed match or event. */
export const ticketEvents = pgTable("ticket_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  opponent: text("opponent"),
  startsAt: timestamp("starts_at").notNull(),
  venue: text("venue"),
  priceCents: integer("price_cents").notNull(),
  capacity: integer("capacity"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const campaigns = pgTable("campaigns", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  goalCents: integer("goal_cents"),
  imageKey: text("image_key"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const sponsors = pgTable("sponsors", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  url: text("url"),
  logoKey: text("logo_key"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/**
 * A request to buy a product or ticket or to give a donation. Online card payment is not wired yet:
 * the club sees the request, the buyer sees the club's payment instructions, and the club marks it paid.
 */
export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // "product" | "ticket" | "donation"
  itemId: uuid("item_id"),
  itemName: text("item_name").notNull(),
  size: text("size"),
  quantity: integer("quantity").notNull().default(1),
  amountCents: integer("amount_cents").notNull(),
  currency: text("currency").notNull(),
  buyerName: text("buyer_name").notNull(),
  buyerEmail: text("buyer_email").notNull(),
  buyerPhone: text("buyer_phone"),
  note: text("note"),
  status: text("status").notNull().default("requested"), // requested | paid | fulfilled | cancelled
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** A match shown live: scoreboard, timeline and embedded YouTube / Facebook streams. */
export const liveMatches = pgTable("live_matches", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  opponent: text("opponent").notNull(),
  venue: text("venue"),
  startsAt: timestamp("starts_at").notNull(),
  status: text("status").notNull().default("scheduled"), // scheduled | live | ended
  scoreFor: integer("score_for").notNull().default(0),
  scoreAgainst: integer("score_against").notNull().default(0),
  minute: text("minute"),
  youtubeUrl: text("youtube_url"),
  facebookUrl: text("facebook_url"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const liveEvents = pgTable("live_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  liveId: uuid("live_id").notNull().references(() => liveMatches.id, { onDelete: "cascade" }),
  minute: text("minute"),
  kind: text("kind").notNull(), // goal | card | sub | note
  text: text("text").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Reports from the public about a club or player. Reviewed by platform admins. */
export const reports = pgTable("reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  targetType: text("target_type").notNull(), // club | player | match | comment
  targetId: uuid("target_id").notNull(),
  reason: text("reason").notNull(),
  details: text("details"),
  reporterEmail: text("reporter_email"),
  status: text("status").notNull().default("open"), // open | actioned | dismissed
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Simple fixed-window counters for sign-in, registration and report spam protection. */
export const rateEvents = pgTable("rate_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const passwordResets = pgTable("password_resets", {
  id: text("id").primaryKey(), // SHA-256 of the emailed token
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
});

/** Every email the platform sends. Sent through the provider when configured, otherwise kept here unsent. */
export const emails = pgTable("emails", {
  id: uuid("id").primaryKey().defaultRandom(),
  toEmail: text("to_email").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  status: text("status").notNull().default("queued"), // queued | sent | failed
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const subscribers = pgTable("subscribers", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [unique().on(t.clubId, t.email)]);

/** Any registered club can organise a tournament. Format is a single-elimination knockout or a round-robin league. */
export const tournaments = pgTable("tournaments", {
  id: uuid("id").primaryKey().defaultRandom(),
  organiserId: uuid("organiser_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  format: text("format").notNull(), // knockout | league
  description: text("description"),
  startsOn: date("starts_on"),
  location: text("location"),
  entryFeeCents: integer("entry_fee_cents").notNull().default(0),
  currency: text("currency").notNull().default("USD"),
  maxTeams: integer("max_teams").notNull().default(16),
  payInstructions: text("pay_instructions"),
  status: text("status").notNull().default("open"), // open | running | done
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const tournamentEntries = pgTable("tournament_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  tournamentId: uuid("tournament_id").notNull().references(() => tournaments.id, { onDelete: "cascade" }),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  /** requested -> accepted (organiser) -> paid is tracked separately so free events skip it. */
  status: text("status").notNull().default("requested"), // requested | accepted | rejected
  paid: boolean("paid").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [unique().on(t.tournamentId, t.clubId)]);

export const tournamentMatches = pgTable("tournament_matches", {
  id: uuid("id").primaryKey().defaultRandom(),
  tournamentId: uuid("tournament_id").notNull().references(() => tournaments.id, { onDelete: "cascade" }),
  round: integer("round").notNull(),
  slot: integer("slot").notNull(),
  homeId: uuid("home_id").references(() => clubs.id, { onDelete: "set null" }),
  awayId: uuid("away_id").references(() => clubs.id, { onDelete: "set null" }),
  homeGoals: integer("home_goals"),
  awayGoals: integer("away_goals"),
  /** Knockout draw after extra time: the organiser records who won on penalties. */
  winnerId: uuid("winner_id").references(() => clubs.id, { onDelete: "set null" }),
  playOn: date("play_on"),
  done: boolean("done").notNull().default(false),
});
