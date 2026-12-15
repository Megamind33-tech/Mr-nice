import { type AnyPgColumn, bigint, boolean, check, date, index, integer, jsonb, pgTable, primaryKey, real, text, timestamp, unique, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  /** Email me when a club I follow posts. Off via the link in each email or the notifications page. */
  notifyEmails: boolean("notify_emails").notNull().default(true),
  /** Secret in the one-click unsubscribe link of notification emails. */
  notifyToken: uuid("notify_token").notNull().defaultRandom(),
  /** The name a fan shows in the Fan Lounge. Never the email. Chosen before their first message. */
  displayName: text("display_name"),
});

/** Session id is the SHA-256 of the cookie token, so a leaked database cannot be used to sign in. */
export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
});

export const clubs = pgTable("clubs", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Season pass for the club's pay-per-view videos: price in minor units (null = no pass on sale) and how many days it lasts. */
  videoPassPriceMinor: integer("video_pass_price_minor"),
  videoPassDays: integer("video_pass_days"),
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
  /** An example club made by GSN to show what a club looks like. Labelled everywhere it appears and left out of live counts. */
  isExample: boolean("is_example").notNull().default(false),
  /** club | academy | community | amateur | university | independent. A team can exist alone; parentClubId links it to a club later. */
  kind: text("kind").notNull().default("club"),
  parentClubId: uuid("parent_club_id").references((): AnyPgColumn => clubs.id, { onDelete: "set null" }),
  /** Set by a GSN moderator after checking the team is real. Unverified teams cannot recruit under-18s. */
  verifiedAt: timestamp("verified_at"),
  verifiedBy: uuid("verified_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const players = pgTable("players", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").references(() => clubs.id, { onDelete: "cascade" }),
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
  /** The player's own account once they claim the profile. Their channel, bio and follows hang off this. */
  userId: uuid("user_id").unique().references((): AnyPgColumn => users.id, { onDelete: "set null" }),
  bio: text("bio"),
  /** One line under the name on the channel, e.g. "Left-footed winger. U20 national team." Set by the player. */
  headline: text("headline"),
  /** JSON object of the player's own social links: instagram, tiktok, x, youtube, facebook. */
  social: text("social"),
  /** A clip the player chose to show first on their channel. */
  pinnedClipId: uuid("pinned_clip_id"),
  /** SHA-256 of the one-time link a club sends so the player can claim this profile. */
  claimTokenHash: text("claim_token_hash"),
  claimExpiresAt: timestamp("claim_expires_at"),
  /** Hidden by a platform admin after a report. */
  hidden: boolean("hidden").notNull().default(false),
  /** The player (or guardian) can turn off the public video-numbers block on their profile. Default on; the club still sees the numbers. */
  analysisPublic: boolean("analysis_public").notNull().default(true),
  /** When the player or guardian accepted the written data-use statement at claim time. */
  dataTermsAt: timestamp("data_terms_at"),
  /** Short public player ID ("GSN-7K3Q9M") for the share link and the football CV. Unique. */
  publicCode: text("public_code").unique(),
  /** The player whose invite link this person joined through. */
  referredBy: uuid("referred_by"),
  /** Created by the player themselves, with no club invite. */
  selfRegistered: boolean("self_registered").notNull().default(false),
  /** men | women | other: only where it matters for competition eligibility. */
  gender: text("gender"),
  nationality: text("nationality"),
  locationCity: text("location_city"),
  locationCountry: text("location_country"),
  /** Comma-separated alternative positions. */
  altPositions: text("alt_positions"),
  preferredFoot: text("preferred_foot"), // left | right | both
  heightCm: integer("height_cm"),
  /** unattached | community | academy | amateur | semi_pro | professional: what the player is today. */
  playingStatus: text("playing_status"),
  /** community | amateur | semi_pro | professional | academy: the level they play or want to play at. */
  playingLevel: text("playing_level"),
  /** A team the player says they play for. Self-declared, shown as unverified. */
  currentTeamName: text("current_team_name"),
  /** [{ name, from, to }]: self-declared career history. */
  previousTeams: jsonb("previous_teams"),
  experienceYears: integer("experience_years"),
  achievements: text("achievements"),
  aspirations: text("aspirations"),
  /** { inApp, email }: how recruiters may contact the player. Never includes a phone or address. */
  contactPrefs: jsonb("contact_prefs"),
  /** looking | trials | transfer | higher_level | free_agent | academy | unavailable */
  availability: text("availability").notNull().default("unavailable"),
  /** public | verified | private: who can see the availability. */
  availabilityVisibility: text("availability_visibility").notNull().default("private"),
  /** Under-18s registered without a club: the guardian, who must confirm by link before anything is public. */
  guardianName: text("guardian_name"),
  guardianEmail: text("guardian_email"),
  guardianTokenHash: text("guardian_token_hash"),
  guardianConfirmedAt: timestamp("guardian_confirmed_at"),
  /**
   * Identity document (0054). Only a keyed hash (HMAC-SHA256 of country + the number, letters and digits only) and the
   * last 4 characters are kept, never the number itself. One player per document: the unique index stops duplicates.
   */
  idHash: text("id_hash"),
  idLast4: text("id_last4"),
  idCountry: text("id_country"),
  idType: text("id_type"), // national_id | passport
  /** The agency that added this player to GSN when they have no club (a free agent). */
  addedByAgencyId: uuid("added_by_agency_id").references((): AnyPgColumn => agencies.id, { onDelete: "set null" }),
  /** Where the invite to claim the profile was sent. The token itself is claimTokenHash. */
  inviteEmail: text("invite_email"),
  invitedAt: timestamp("invited_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("players_id_hash_idx").on(t.idHash).where(sql`${t.idHash} is not null`),
  check("players_id_type_chk", sql`${t.idType} is null or ${t.idType} in ('national_id','passport')`),
]);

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
  /** Pay-per-view price in the club's currency (minor units). Null: free to watch. The poster and clips stay free. */
  priceMinor: integer("price_minor"),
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
    /** Minutes on the pitch, when the club recorded them. */
    minutes: integer("minutes"),
    /** Coach's match rating in tenths (10 = 1.0 ... 100 = 10.0), when the club recorded one. */
    rating: integer("rating"),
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
  /** Rich story: a list of blocks (heading, paragraph, photo, quote, video, list). body keeps a plain-text copy for cards and notifications. */
  blocks: jsonb("blocks"),
  excerpt: text("excerpt"),
  /** draft | published. A published post with a future publishAt is scheduled and not shown until then. */
  status: text("status").notNull().default("published"),
  publishAt: timestamp("publish_at"),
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
  /** A player's shirt or merchandise: shown on that player's channel. */
  playerId: uuid("player_id").references(() => players.id, { onDelete: "set null" }),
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
  /** The ticket's artwork from the ticket designer (see src/lib/ticket-design.ts). Null: the default design. */
  design: jsonb("design"),
  /** draft: only the club sees it. published: on the club's website and the public ticket marketplace. */
  status: text("status").notNull().default("published"),
  publishedAt: timestamp("published_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  check("ticket_events_status_chk", sql`${t.status} in ('draft','published')`),
  index("ticket_events_public_idx").on(t.status, t.startsAt),
]);

/** A club's own reusable ticket designs ("club templates"), made in the ticket designer. */
export const ticketDesigns = pgTable("ticket_designs", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  design: jsonb("design").notNull(),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("ticket_designs_club_idx").on(t.clubId)]);

/** The club's website document (see lib/site/spec.ts): what the builder edits (draft) and what fans see (published). */
export const clubSites = pgTable("club_sites", {
  clubId: uuid("club_id").primaryKey().references(() => clubs.id, { onDelete: "cascade" }),
  draft: jsonb("draft").notNull(),
  published: jsonb("published"),
  publishedAt: timestamp("published_at"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

/** A club event people can come to: training, trials, fan days, socials. Free to RSVP; tickets for matches stay in ticketEvents. */
export const clubEvents = pgTable("club_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  kind: text("kind").notNull().default("event"),
  description: text("description").notNull().default(""),
  startsAt: timestamp("starts_at").notNull(),
  endsAt: timestamp("ends_at"),
  venue: text("venue"),
  imageKey: text("image_key"),
  capacity: integer("capacity"),
  rsvpOpen: boolean("rsvp_open").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("club_events_club_idx").on(t.clubId, t.startsAt)]);

/** Someone coming to a club event. code is shown to them and typed or scanned at the door; checkedInAt is set once. */
export const clubEventRsvps = pgTable("club_event_rsvps", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id").notNull().references(() => clubEvents.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  email: text("email").notNull(),
  phone: text("phone"),
  guests: integer("guests").notNull().default(1),
  code: text("code").notNull(),
  checkedInAt: timestamp("checked_in_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("club_event_rsvps_code").on(t.code), uniqueIndex("club_event_rsvps_email").on(t.eventId, sql`lower(${t.email})`)]);

/** A club's graphic from the graphics studio: the spec the server composites into a picture (see lib/graphics/spec.ts). */
export const graphics = pgTable("graphics", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  spec: jsonb("spec").notNull(),
  /** The news post this graphic was published to, if any. */
  postId: uuid("post_id").references(() => posts.id, { onDelete: "set null" }),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [index("graphics_club_idx").on(t.clubId, t.updatedAt)]);

/**
 * One admission. Issued when the club marks a ticket order paid (one per seat), voided if the order is cancelled.
 * code is the secret printed in the QR; status: valid | used | void. Checking in flips valid to used exactly once.
 */
export const tickets = pgTable("tickets", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** A club ticket order. Null for an association event's ticket, which has orgOrderId instead. */
  orderId: uuid("order_id").references(() => orders.id, { onDelete: "cascade" }),
  eventId: uuid("event_id").references(() => ticketEvents.id, { onDelete: "set null" }),
  clubId: uuid("club_id").references(() => clubs.id, { onDelete: "cascade" }),
  /** Association and tournament events: the order, the event and the organization whose gate checks it. */
  orgOrderId: uuid("org_order_id").references((): AnyPgColumn => orgTicketOrders.id, { onDelete: "cascade" }),
  orgEventId: uuid("org_event_id").references((): AnyPgColumn => orgTicketEvents.id, { onDelete: "set null" }),
  organizationId: uuid("organization_id").references((): AnyPgColumn => organizations.id, { onDelete: "cascade" }),
  seq: integer("seq").notNull(),
  code: text("code").notNull().unique(),
  status: text("status").notNull().default("valid"),
  usedAt: timestamp("used_at"),
  usedBy: uuid("used_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  check("tickets_status_chk", sql`${t.status} in ('valid','used','void')`),
  unique("tickets_order_seq_uq").on(t.orderId, t.seq),
  unique("tickets_org_order_seq_uq").on(t.orgOrderId, t.seq),
  check("tickets_owner_chk", sql`(${t.orderId} is not null and ${t.clubId} is not null) or (${t.orgOrderId} is not null and ${t.organizationId} is not null)`),
  index("tickets_event_idx").on(t.eventId),
]);

export const campaigns = pgTable("campaigns", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  goalCents: integer("goal_cents"),
  imageKey: text("image_key"),
  active: boolean("active").notNull().default(true),
  /** What the money is for: general | infrastructure | equipment | travel | development | medical. */
  category: text("category").notNull().default("general"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [check("campaigns_category_chk", sql`${t.category} in ('general','infrastructure','equipment','travel','development','medical')`)]);

/** A step a campaign promises: reached when paid donations pass targetCents; delivered when the club says it is done. */
export const campaignMilestones = pgTable("campaign_milestones", {
  id: uuid("id").primaryKey().defaultRandom(),
  campaignId: uuid("campaign_id").notNull().references(() => campaigns.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  targetCents: integer("target_cents").notNull(),
  deliveredAt: timestamp("delivered_at"),
  deliveredNote: text("delivered_note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [check("campaign_milestones_target_chk", sql`${t.targetCents} > 0`), index("campaign_milestones_campaign_idx").on(t.campaignId)]);

/**
 * What the club tells donors. kind: update (news) | spend (money used, with amount and optional receipt photo).
 * Spend entries can never add up to more than the paid donations.
 */
export const campaignUpdates = pgTable("campaign_updates", {
  id: uuid("id").primaryKey().defaultRandom(),
  campaignId: uuid("campaign_id").notNull().references(() => campaigns.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  body: text("body").notNull(),
  amountCents: integer("amount_cents"),
  receiptKey: text("receipt_key"),
  authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  check("campaign_updates_kind_chk", sql`${t.kind} in ('update','spend')`),
  check("campaign_updates_amount_chk", sql`(${t.kind} = 'spend') = (${t.amountCents} is not null and ${t.amountCents} > 0)`),
  index("campaign_updates_campaign_idx").on(t.campaignId),
]);

export const sponsors = pgTable("sponsors", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  url: text("url"),
  logoKey: text("logo_key"),
  /** Set when the sponsor came from an accepted sponsorship offer; the logo then follows the deal. */
  brandId: uuid("brand_id").references((): AnyPgColumn => brands.id, { onDelete: "set null" }),
  offerId: uuid("offer_id").references((): AnyPgColumn => sponsorshipOffers.id, { onDelete: "set null" }).unique(),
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
  /** The signed-in account that placed the order, so it shows in that fan's home. Null for guests. */
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  buyerPhone: text("buyer_phone"),
  note: text("note"),
  status: text("status").notNull().default("requested"), // requested | paid | fulfilled | cancelled
  createdAt: timestamp("created_at").notNull().defaultNow(),
  /** Set when paid through GSN (provider-confirmed). Null when the club marked it paid by hand. */
  paymentId: uuid("payment_id"),
  /** amountCents is what is due after this discount; the subtotal is amountCents + discountCents. */
  discountCents: integer("discount_cents").notNull().default(0),
  promoCodeId: uuid("promo_code_id"),
  referralLinkId: uuid("referral_link_id"),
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
  /** The association fixture this live match covers, when the club picked one. */
  fixtureId: uuid("fixture_id").references((): AnyPgColumn => fixtures.id, { onDelete: "set null" }),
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

/* ------------------------------------------------------------------------------------------------
 * Governance model: sports, associations, competitions, seasons, teams and registrations.
 *
 *   sport ─┐
 *          ├─ organization (federation → association → region/league operator, any depth)
 *          │     ├─ organization_members (user roles)
 *          │     ├─ seasons ── competition_seasons (an edition of a competition in a season)
 *          │     │                 ├─ competition_entries (teams taking part)
 *          │     │                 └─ fixtures (optionally linked to a posted match)
 *          │     ├─ competitions (the recurring league or cup)
 *          │     └─ club_affiliations (club belongs to the organization for a season)
 *          └─ teams (a club's side for one sport, gender and age group)
 *   club_staff (user roles inside a club) · player_registrations (player registered for a club,
 *   with an organization, for a season: the base the transfer workflow builds on)
 *
 * Statuses and roles are text checked by constraints; the allowed values and their transitions
 * live in src/lib/governance.ts.
 * ---------------------------------------------------------------------------------------------- */

/** A sport and its rules profile: periods, positions, points and squad limits. See SportProfile. */
export const sports = pgTable("sports", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  /** SportProfile JSON. */
  profile: jsonb("profile").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** A governing body. parentId builds the hierarchy (federation → association → region). */
export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  parentId: uuid("parent_id").references((): AnyPgColumn => organizations.id, { onDelete: "restrict" }),
  /** Null for a multi-sport body. */
  sportId: uuid("sport_id").references(() => sports.id, { onDelete: "restrict" }),
  kind: text("kind").notNull(), // federation | association | region | league_operator
  name: text("name").notNull(),
  shortName: text("short_name"),
  slug: text("slug").notNull().unique(),
  country: text("country"),
  logoKey: text("logo_key"),
  website: text("website"),
  email: text("email"),
  suspended: boolean("suspended").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("organizations_parent_idx").on(t.parentId),
  check("organizations_kind_chk", sql`${t.kind} in ('federation','association','region','league_operator')`),
  check("organizations_not_own_parent_chk", sql`${t.parentId} is null or ${t.parentId} <> ${t.id}`),
]);

export const organizationMembers = pgTable("organization_members", {
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // admin | secretary | registrar | competitions | referee_coordinator | match_official | viewer
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  primaryKey({ columns: [t.organizationId, t.userId, t.role] }),
  index("organization_members_user_idx").on(t.userId),
  check("organization_members_role_chk", sql`${t.role} in ('admin','secretary','registrar','competitions','referee_coordinator','match_official','viewer')`),
]);

/** People who run a club besides the owner. The owner stays clubs.owner_id. */
export const clubStaff = pgTable("club_staff", {
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // admin | secretary | coach | team_manager | media | finance
  /** Coach or team manager of one team only; null means the whole club. */
  teamId: uuid("team_id").references((): AnyPgColumn => teams.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("club_staff_unique_idx").on(t.clubId, t.userId, t.role, sql`coalesce(${t.teamId}, '00000000-0000-0000-0000-000000000000'::uuid)`),
  index("club_staff_user_idx").on(t.userId),
  check("club_staff_role_chk", sql`${t.role} in ('admin','secretary','coach','team_manager','media','finance','gate')`),
]);

/** A club's side in one sport, gender and age group: "Lusaka FC Women U17". */
export const teams = pgTable("teams", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  sportId: uuid("sport_id").notNull().references(() => sports.id, { onDelete: "restrict" }),
  name: text("name").notNull(),
  gender: text("gender").notNull(), // men | women | mixed
  /** "open" or "U<n>" (under n on the season's age cutoff date), e.g. U13, U17, U20. */
  ageGroup: text("age_group").notNull().default("open"),
  archived: boolean("archived").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  unique("teams_club_name_uq").on(t.clubId, t.name),
  check("teams_gender_chk", sql`${t.gender} in ('men','women','mixed')`),
  check("teams_age_group_chk", sql`${t.ageGroup} = 'open' or ${t.ageGroup} ~ '^U[0-9]{1,2}$'`),
]);

/** A season of an organization, e.g. "2026/27". */
export const seasons = pgTable("seasons", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  startsOn: date("starts_on").notNull(),
  endsOn: date("ends_on").notNull(),
  /** Age groups are measured on this date (often 1 January of the starting year). */
  ageCutoffOn: date("age_cutoff_on").notNull(),
  status: text("status").notNull().default("planning"), // planning | registration | active | completed | archived
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  unique("seasons_org_name_uq").on(t.organizationId, t.name),
  check("seasons_dates_chk", sql`${t.endsOn} > ${t.startsOn}`),
  check("seasons_status_chk", sql`${t.status} in ('planning','registration','active','completed','archived')`),
]);

/** A club's membership of an organization for a season. */
export const clubAffiliations = pgTable("club_affiliations", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  seasonId: uuid("season_id").notNull().references(() => seasons.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("pending"), // pending | approved | rejected | suspended
  decidedBy: uuid("decided_by").references(() => users.id, { onDelete: "set null" }),
  decidedAt: timestamp("decided_at"),
  note: text("note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  unique("club_affiliations_uq").on(t.organizationId, t.clubId, t.seasonId),
  index("club_affiliations_club_idx").on(t.clubId),
  check("club_affiliations_status_chk", sql`${t.status} in ('pending','approved','rejected','suspended')`),
]);

/** A recurring league or cup run by an organization ("Super League", "Women's Cup"). */
export const competitions = pgTable("competitions", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  sportId: uuid("sport_id").notNull().references(() => sports.id, { onDelete: "restrict" }),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  format: text("format").notNull(), // league | knockout | groups_knockout
  gender: text("gender").notNull(), // men | women | mixed
  ageGroup: text("age_group").notNull().default("open"),
  /** 1 = top division. Null for cups. Used for promotion and relegation between competitions. */
  tier: integer("tier"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  unique("competitions_org_slug_uq").on(t.organizationId, t.slug),
  check("competitions_format_chk", sql`${t.format} in ('league','knockout','groups_knockout')`),
  check("competitions_gender_chk", sql`${t.gender} in ('men','women','mixed')`),
  check("competitions_age_group_chk", sql`${t.ageGroup} = 'open' or ${t.ageGroup} ~ '^U[0-9]{1,2}$'`),
]);

/** One edition of a competition in a season, with its rules. */
export const competitionSeasons = pgTable("competition_seasons", {
  id: uuid("id").primaryKey().defaultRandom(),
  competitionId: uuid("competition_id").notNull().references(() => competitions.id, { onDelete: "cascade" }),
  seasonId: uuid("season_id").notNull().references(() => seasons.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("draft"), // draft | registration | scheduled | in_progress | completed | cancelled
  /** CompetitionRules JSON: points, tiebreakers, squad size, legs, promotion/relegation places. */
  rules: jsonb("rules").notNull(),
  registrationOpensAt: timestamp("registration_opens_at"),
  registrationClosesAt: timestamp("registration_closes_at"),
  maxTeams: integer("max_teams"),
  entryFeeCents: integer("entry_fee_cents").notNull().default(0),
  currency: text("currency").notNull().default("USD"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  unique("competition_seasons_uq").on(t.competitionId, t.seasonId),
  index("competition_seasons_season_idx").on(t.seasonId),
  check("competition_seasons_status_chk", sql`${t.status} in ('draft','registration','scheduled','in_progress','completed','cancelled')`),
]);

export const competitionEntries = pgTable("competition_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  competitionSeasonId: uuid("competition_season_id").notNull().references(() => competitionSeasons.id, { onDelete: "cascade" }),
  teamId: uuid("team_id").notNull().references(() => teams.id, { onDelete: "restrict" }),
  status: text("status").notNull().default("pending"), // pending | accepted | rejected | withdrawn
  /** Group label in a groups_knockout format ("A", "B"). */
  groupLabel: text("group_label"),
  seed: integer("seed"),
  /** Points deducted by the organization (sanctions). */
  pointsDeducted: integer("points_deducted").notNull().default(0),
  paid: boolean("paid").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  unique("competition_entries_uq").on(t.competitionSeasonId, t.teamId),
  check("competition_entries_status_chk", sql`${t.status} in ('pending','accepted','rejected','withdrawn')`),
  check("competition_entries_deduction_chk", sql`${t.pointsDeducted} >= 0`),
]);

/** A scheduled game in a competition edition. Linked to a posted match (and its video) once played. */
export const fixtures = pgTable("fixtures", {
  id: uuid("id").primaryKey().defaultRandom(),
  competitionSeasonId: uuid("competition_season_id").notNull().references(() => competitionSeasons.id, { onDelete: "cascade" }),
  round: integer("round").notNull(),
  /** Position in the round. In a knockout, the winner of slot n plays in slot n/2 of the next round. */
  slot: integer("slot").notNull().default(0),
  /** "Matchday 3", "Quarter-final", "Group A". */
  stage: text("stage"),
  homeTeamId: uuid("home_team_id").references(() => teams.id, { onDelete: "restrict" }),
  awayTeamId: uuid("away_team_id").references(() => teams.id, { onDelete: "restrict" }),
  kickoffAt: timestamp("kickoff_at", { withTimezone: true }),
  venue: text("venue"),
  status: text("status").notNull().default("scheduled"), // scheduled | live | played | postponed | abandoned | cancelled | forfeit
  homeScore: integer("home_score"),
  awayScore: integer("away_score"),
  /** Knockout draws: winner on penalties or by forfeit. */
  winnerTeamId: uuid("winner_team_id").references(() => teams.id, { onDelete: "set null" }),
  /** Set when the result is official. Only official results count in standings. */
  confirmedAt: timestamp("confirmed_at"),
  matchId: uuid("match_id").references(() => matches.id, { onDelete: "set null" }),
  /** The match official appointed to run this game's live score and record its result. */
  officialUserId: uuid("official_user_id").references(() => users.id, { onDelete: "set null" }),
  /** Live clock shown to the public while status is "live", e.g. "34'" or "HT". */
  minute: text("minute"),
  kickedOffAt: timestamp("kicked_off_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("fixtures_official_idx").on(t.officialUserId),
  index("fixtures_edition_round_idx").on(t.competitionSeasonId, t.round),
  index("fixtures_home_idx").on(t.homeTeamId),
  index("fixtures_away_idx").on(t.awayTeamId),
  uniqueIndex("fixtures_match_uq").on(t.matchId).where(sql`${t.matchId} is not null`),
  check("fixtures_status_chk", sql`${t.status} in ('scheduled','live','played','postponed','abandoned','cancelled','forfeit')`),
  check("fixtures_distinct_teams_chk", sql`${t.homeTeamId} is null or ${t.awayTeamId} is null or ${t.homeTeamId} <> ${t.awayTeamId}`),
  check("fixtures_scores_chk", sql`(${t.homeScore} is null) = (${t.awayScore} is null) and coalesce(${t.homeScore}, 0) >= 0 and coalesce(${t.awayScore}, 0) >= 0`),
]);

/** What happened in an officiated game, entered by its match official: the source of the live score and the scorers. */
export const fixtureEvents = pgTable("fixture_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  fixtureId: uuid("fixture_id").notNull().references(() => fixtures.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(), // kickoff | goal | own_goal | yellow | red | half_time | second_half | full_time | note
  side: text("side"), // home | away: the team the event counts for
  playerId: uuid("player_id").references(() => players.id, { onDelete: "set null" }),
  assistPlayerId: uuid("assist_player_id").references(() => players.id, { onDelete: "set null" }),
  minute: text("minute"),
  text: text("text"),
  byUserId: uuid("by_user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("fixture_events_fixture_idx").on(t.fixtureId, t.createdAt),
  check("fixture_events_kind_chk", sql`${t.kind} in ('kickoff','goal','own_goal','yellow','red','half_time','second_half','full_time','note')`),
  check("fixture_events_side_chk", sql`${t.side} is null or ${t.side} in ('home','away')`),
]);

/**
 * A player's registration with an organization for a season, for one team.
 * At most one approved registration per player, organization and season: the transfer workflow ends one and approves another.
 */
export const playerRegistrations = pgTable("player_registrations", {
  id: uuid("id").primaryKey().defaultRandom(),
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  teamId: uuid("team_id").notNull().references(() => teams.id, { onDelete: "restrict" }),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  seasonId: uuid("season_id").notNull().references(() => seasons.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("pending"), // pending | approved | rejected | ended
  /** Federation/association registration number. */
  registrationNumber: text("registration_number"),
  approvedBy: uuid("approved_by").references(() => users.id, { onDelete: "set null" }),
  approvedAt: timestamp("approved_at"),
  endedAt: timestamp("ended_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("player_registrations_one_approved_idx").on(t.playerId, t.organizationId, t.seasonId).where(sql`${t.status} = 'approved'`),
  index("player_registrations_team_idx").on(t.teamId, t.seasonId),
  check("player_registrations_status_chk", sql`${t.status} in ('pending','approved','rejected','ended')`),
]);

/** An emailed invitation to join an organisation with a role. Only the SHA-256 of the token is stored. */
export const organizationInvites = pgTable("organization_invites", {
  id: text("id").primaryKey(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  role: text("role").notNull(),
  invitedBy: uuid("invited_by").references(() => users.id, { onDelete: "set null" }),
  expiresAt: timestamp("expires_at").notNull(),
  acceptedAt: timestamp("accepted_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("organization_invites_org_idx").on(t.organizationId),
  check("organization_invites_role_chk", sql`${t.role} in ('admin','secretary','registrar','competitions','referee_coordinator','match_official','viewer')`),
]);

/* ------------------------------------------------------------------------------------------------
 * Short clips for the vertical feed. A clip is a stretch of an existing match video (no re-encode):
 * the player loops start_sec..end_sec. It is public only while its video is public and every tagged
 * player may be shown (see src/lib/feed.ts).
 * ---------------------------------------------------------------------------------------------- */
export const clips = pgTable("clips", {
  id: uuid("id").primaryKey().defaultRandom(),
  videoId: uuid("video_id").notNull().references(() => matchVideos.id, { onDelete: "cascade" }),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  startSec: integer("start_sec").notNull(),
  endSec: integer("end_sec").notNull(),
  caption: text("caption").notNull(),
  hidden: boolean("hidden").notNull().default(false),
  views: integer("views").notNull().default(0),
  /** Plays watched to the end, and total watch time, for ranking. */
  completions: integer("completions").notNull().default(0),
  watchMs: bigint("watch_ms", { mode: "number" }).notNull().default(0),
  likes: integer("likes").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("clips_created_idx").on(t.createdAt),
  index("clips_club_idx").on(t.clubId),
  check("clips_length_chk", sql`${t.endSec} - ${t.startSec} between 3 and 90 and ${t.startSec} >= 0`),
]);

export const clipPlayers = pgTable("clip_players", {
  clipId: uuid("clip_id").notNull().references(() => clips.id, { onDelete: "cascade" }),
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.clipId, t.playerId] }), index("clip_players_player_idx").on(t.playerId)]);

export const clipLikes = pgTable("clip_likes", {
  clipId: uuid("clip_id").notNull().references(() => clips.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.clipId, t.userId] })]);

export const playerFollows = pgTable("player_follows", {
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.playerId, t.userId] }), index("player_follows_user_idx").on(t.userId)]);

/* ----------------------------------------------------------------------------- Football production (venue recording) */

/** A ground where an organisation records matches. */
export const venues = pgTable("venues", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  city: text("city"),
  /** Organiser's confidence thresholds for AI suggestions at this venue, by kind (0-1). Sent to the box. */
  detectorThresholds: jsonb("detector_thresholds").$type<Record<string, number>>(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("venues_org_idx").on(t.organizationId)]);

/**
 * A recording box at a venue. It signs API calls with a secret shown once; only its SHA-256 is kept.
 * Revoked devices are refused.
 */
export const productionDevices = pgTable("production_devices", {
  id: uuid("id").primaryKey().defaultRandom(),
  venueId: uuid("venue_id").notNull().references(() => venues.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  secretHash: text("secret_hash").notNull().unique(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  /** Device clock minus server clock at the last heartbeat, in milliseconds. */
  clockOffsetMs: integer("clock_offset_ms"),
  agentVersion: text("agent_version"),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("production_devices_venue_idx").on(t.venueId)]);

/**
 * A camera at a venue. Its address and login stay on the venue box; the platform keeps only the stream name
 * the box publishes it under (a MediaMTX path).
 */
export const cameras = pgTable("cameras", {
  id: uuid("id").primaryKey().defaultRandom(),
  venueId: uuid("venue_id").notNull().references(() => venues.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  /** rtsp | srt | hdmi */
  kind: text("kind").notNull(),
  streamPath: text("stream_path").notNull(),
  /** "Main stand, halfway line". */
  position: text("position"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("cameras_venue_path_idx").on(t.venueId, t.streamPath),
  check("cameras_kind_chk", sql`${t.kind} in ('rtsp','srt','hdmi')`),
  check("cameras_path_chk", sql`${t.streamPath} ~ '^[a-z0-9][a-z0-9_-]{0,39}$'`),
]);

/** Latest health a venue box reported for a camera (one row per camera, overwritten by each heartbeat). */
export const cameraHealth = pgTable("camera_health", {
  cameraId: uuid("camera_id").primaryKey().references(() => cameras.id, { onDelete: "cascade" }),
  deviceId: uuid("device_id").notNull().references(() => productionDevices.id, { onDelete: "cascade" }),
  online: boolean("online").notNull(),
  recording: boolean("recording").notNull().default(false),
  fps: real("fps"),
  bitrateKbps: integer("bitrate_kbps"),
  width: integer("width"),
  height: integer("height"),
  /** Wall-clock time of the newest recorded segment on the box. */
  lastSegmentAt: timestamp("last_segment_at", { withTimezone: true }),
  /** Segments recorded but not yet uploaded (grows during an internet outage). */
  pendingUploads: integer("pending_uploads").notNull().default(0),
  freeDiskMb: integer("free_disk_mb"),
  reportedAt: timestamp("reported_at", { withTimezone: true }).notNull(),
});

/**
 * Recording a match at a venue. Tied to a governed fixture or to a club's match. The production engine
 * never writes official scores: results stay with the fixture/match workflow.
 */
export const productionSessions = pgTable("production_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  venueId: uuid("venue_id").notNull().references(() => venues.id, { onDelete: "cascade" }),
  fixtureId: uuid("fixture_id").references(() => fixtures.id, { onDelete: "set null" }),
  matchId: uuid("match_id").references(() => matches.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  /** planned | recording | ended | cancelled */
  status: text("status").notNull().default("planned"),
  startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }),
  endedAt: timestamp("ended_at", { withTimezone: true }),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("production_sessions_venue_idx").on(t.venueId, t.startsAt),
  uniqueIndex("production_sessions_one_live_idx").on(t.venueId).where(sql`${t.status} = 'recording'`),
  check("production_sessions_status_chk", sql`${t.status} in ('planned','recording','ended','cancelled')`),
]);

/**
 * A piece of recorded video (about 2 seconds) uploaded by a venue box. startedAt is the box's wall-clock time
 * of the piece's first frame. Uploads are idempotent: the same camera and start time is stored once, so a box
 * can safely retry after an outage.
 */
export const recordingSegments = pgTable("recording_segments", {
  id: uuid("id").primaryKey().defaultRandom(),
  sessionId: uuid("session_id").notNull().references(() => productionSessions.id, { onDelete: "cascade" }),
  cameraId: uuid("camera_id").notNull().references(() => cameras.id, { onDelete: "cascade" }),
  deviceId: uuid("device_id").references(() => productionDevices.id, { onDelete: "set null" }),
  startedAt: timestamp("started_at", { withTimezone: true, precision: 3 }).notNull(),
  durationMs: integer("duration_ms").notNull(),
  storageKey: text("storage_key").notNull().unique(),
  sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
  sha256: text("sha256").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("recording_segments_cam_start_idx").on(t.sessionId, t.cameraId, t.startedAt),
  check("recording_segments_duration_chk", sql`${t.durationMs} > 0 and ${t.durationMs} <= 60000`),
]);

/**
 * A replay cut by a venue box around a moment an operator marked (one per camera). Made by people, not AI.
 * The id is the box's bookmark id together with the camera, so re-sending or re-trimming replaces it.
 */
export const replays = pgTable("replays", {
  id: uuid("id").primaryKey().defaultRandom(),
  bookmarkId: uuid("bookmark_id").notNull(),
  sessionId: uuid("session_id").notNull().references(() => productionSessions.id, { onDelete: "cascade" }),
  cameraId: uuid("camera_id").notNull().references(() => cameras.id, { onDelete: "cascade" }),
  /** goal | chance | save | foul | card | corner | other */
  kind: text("kind").notNull(),
  note: text("note"),
  /** The moment the operator marked (box clock). */
  eventAt: timestamp("event_at", { withTimezone: true, precision: 3 }).notNull(),
  /** First frame of the replay (box clock) and its length. */
  startedAt: timestamp("started_at", { withTimezone: true, precision: 3 }).notNull(),
  durationMs: integer("duration_ms").notNull(),
  /** Some footage inside the window was missing (camera dropped). */
  partial: boolean("partial").notNull().default(false),
  storageKey: text("storage_key").notNull().unique(),
  sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
  sha256: text("sha256").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("replays_bookmark_camera_idx").on(t.bookmarkId, t.cameraId),
  index("replays_session_idx").on(t.sessionId, t.eventAt),
  check("replays_kind_chk", sql`${t.kind} in ('goal','chance','save','foul','card','corner','other')`),
  check("replays_duration_chk", sql`${t.durationMs} > 0 and ${t.durationMs} <= 300000`),
]);

/**
 * An event the venue box's detector suggested. Only a suggestion: a person accepts or rejects it (at the ground or
 * here). Accepting marks the moment so the box cuts a replay. Nothing here touches scores or publishes anything.
 */
export const aiEvents = pgTable("ai_events", {
  /** Chosen by the box, so re-sending is idempotent. */
  id: uuid("id").primaryKey(),
  sessionId: uuid("session_id").notNull().references(() => productionSessions.id, { onDelete: "cascade" }),
  cameraId: uuid("camera_id").references(() => cameras.id, { onDelete: "set null" }),
  /** dangerous_attack | shot | goal | save | near_miss | corner | foul */
  kind: text("kind").notNull(),
  confidence: real("confidence").notNull(),
  eventAt: timestamp("event_at", { withTimezone: true, precision: 3 }).notNull(),
  why: text("why").notNull(),
  model: text("model").notNull(),
  /** pending | accepted | rejected */
  status: text("status").notNull().default("pending"),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  /** venue | platform */
  decidedVia: text("decided_via"),
  decidedBy: uuid("decided_by").references(() => users.id, { onDelete: "set null" }),
  /** A decision made on the platform has been passed to the box (which then cuts the replay). */
  sentToBox: boolean("sent_to_box").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("ai_events_session_idx").on(t.sessionId, t.eventAt),
  check("ai_events_kind_chk", sql`${t.kind} in ('dangerous_attack','shot','goal','save','near_miss','corner','foul')`),
  check("ai_events_status_chk", sql`${t.status} in ('pending','accepted','rejected')`),
  check("ai_events_confidence_chk", sql`${t.confidence} >= 0 and ${t.confidence} <= 1`),
]);

/* ----------------------------------------------------------------------------- Brands (sponsor accounts) */

/**
 * A company that sponsors clubs and players. Not the same as `sponsors`, which are the logos a club shows on its site.
 * Brands find clubs and adult players, shortlist them and send sponsorship offers; the club or player accepts or declines.
 */
export const brands = pgTable("brands", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  industry: text("industry").notNull(),
  website: text("website"),
  country: text("country"),
  about: text("about"),
  logoKey: text("logo_key"),
  /** Contact email shown to clubs and players who receive an offer. */
  contactEmail: text("contact_email").notNull(),
  suspended: boolean("suspended").notNull().default(false),
  /** What the brand looks for, so clubs and players can find a fit. Budget is per deal, in minor units. */
  budgetMinMinor: bigint("budget_min_minor", { mode: "number" }),
  budgetMaxMinor: bigint("budget_max_minor", { mode: "number" }),
  budgetCurrency: text("budget_currency"),
  targetCountries: text("target_countries").array().notNull().default(sql`'{}'::text[]`),
  wantedPlacements: text("wanted_placements").array().notNull().default(sql`'{}'::text[]`),
  objectives: text("objectives").array().notNull().default(sql`'{}'::text[]`),
  openToApplications: boolean("open_to_applications").notNull().default(true),
  /** Commercial Exchange category (see BUSINESS_CATEGORIES). Filled from industry for older brands. */
  category: text("category"),
  /** Company registration or, for medical, finance and insurance, licence number. Checked by GSN before verifying. */
  registrationNo: text("registration_no"),
  /** unverified | pending | verified | rejected */
  verifyStatus: text("verify_status").notNull().default("unverified"),
  verifyNote: text("verify_note"),
  verifyRequestedAt: timestamp("verify_requested_at"),
  verifiedAt: timestamp("verified_at"),
  verifiedBy: uuid("verified_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  check("brands_verify_status_chk", sql`${t.verifyStatus} in ('unverified','pending','verified','rejected')`),
]);

export const brandMembers = pgTable("brand_members", {
  brandId: uuid("brand_id").notNull().references(() => brands.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // admin | manager
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  primaryKey({ columns: [t.brandId, t.userId] }),
  index("brand_members_user_idx").on(t.userId),
  check("brand_members_role_chk", sql`${t.role} in ('admin','manager')`),
]);

/** A club or player a brand is keeping an eye on. Exactly one of clubId / playerId is set. */
export const brandShortlist = pgTable("brand_shortlist", {
  id: uuid("id").primaryKey().defaultRandom(),
  brandId: uuid("brand_id").notNull().references(() => brands.id, { onDelete: "cascade" }),
  clubId: uuid("club_id").references(() => clubs.id, { onDelete: "cascade" }),
  playerId: uuid("player_id").references(() => players.id, { onDelete: "cascade" }),
  note: text("note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("brand_shortlist_unique_idx").on(t.brandId, sql`coalesce(${t.clubId}, ${t.playerId})`),
  check("brand_shortlist_target_chk", sql`(${t.clubId} is null) <> (${t.playerId} is null)`),
]);

/**
 * A sponsorship offer from a brand to a club or a player. Money is agreed here but paid outside the platform for now.
 * Status: sent → accepted | declined | withdrawn; accepted → completed | cancelled.
 */
export const sponsorshipOffers = pgTable("sponsorship_offers", {
  id: uuid("id").primaryKey().defaultRandom(),
  brandId: uuid("brand_id").notNull().references(() => brands.id, { onDelete: "cascade" }),
  clubId: uuid("club_id").references(() => clubs.id, { onDelete: "cascade" }),
  playerId: uuid("player_id").references(() => players.id, { onDelete: "cascade" }),
  /** An offer to a club-run tournament, or to one edition (season) of an association's competition. */
  tournamentId: uuid("tournament_id").references((): AnyPgColumn => tournaments.id, { onDelete: "cascade" }),
  competitionSeasonId: uuid("competition_season_id").references((): AnyPgColumn => competitionSeasons.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  /** What the brand wants: shirt_front | sleeve | training_kit | stadium_board | social_posts | video_ads | appearance | ambassador | other. */
  placements: text("placements").array().notNull(),
  brief: text("brief").notNull(),
  amountCents: integer("amount_cents").notNull(),
  currency: text("currency").notNull().default("USD"),
  startsOn: date("starts_on").notNull(),
  endsOn: date("ends_on").notNull(),
  status: text("status").notNull().default("sent"),
  /** brand: the brand made the offer. recipient: the club or player applied to the brand. */
  origin: text("origin").notNull().default("brand"),
  packageId: uuid("package_id").references((): AnyPgColumn => sponsorshipPackages.id, { onDelete: "set null" }),
  sentBy: uuid("sent_by").references(() => users.id, { onDelete: "set null" }),
  decidedBy: uuid("decided_by").references(() => users.id, { onDelete: "set null" }),
  decidedAt: timestamp("decided_at"),
  /** What the sponsorship is: cash (paid through GSN) or a material contribution (see CONTRIBUTION_KINDS). */
  contributionKind: text("contribution_kind").notNull().default("cash"),
  /** For non-cash contributions: pending | delivered | confirmed. Null for cash. */
  deliveryStatus: text("delivery_status"),
  deliveredAt: timestamp("delivered_at"),
  confirmedAt: timestamp("confirmed_at"),
  /** Part of a multi-beneficiary commitment, when made from one. */
  commitmentId: uuid("commitment_id"),
  /** The deal this one renews. */
  renewsOfferId: uuid("renews_offer_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("sponsorship_offers_brand_idx").on(t.brandId),
  index("sponsorship_offers_commitment_idx").on(t.commitmentId),
  index("sponsorship_offers_club_idx").on(t.clubId),
  index("sponsorship_offers_player_idx").on(t.playerId),
  index("sponsorship_offers_tournament_idx").on(t.tournamentId),
  index("sponsorship_offers_cs_idx").on(t.competitionSeasonId),
  check("sponsorship_offers_target_one_chk", sql`num_nonnulls(${t.clubId}, ${t.playerId}, ${t.tournamentId}, ${t.competitionSeasonId}) = 1`),
  check("sponsorship_offers_status_chk", sql`${t.status} in ('sent','accepted','declined','withdrawn','completed','cancelled')`),
  check("sponsorship_offers_amount_chk", sql`${t.amountCents} > 0`),
  check("sponsorship_offers_dates_chk", sql`${t.endsOn} >= ${t.startsOn}`),
  check("sponsorship_offers_origin_chk", sql`${t.origin} in ('brand','recipient')`),
]);

/** What a club or player sells to sponsors: placements, a price (or price on request) and how many slots. */
export const sponsorshipPackages = pgTable("sponsorship_packages", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").references(() => clubs.id, { onDelete: "cascade" }),
  playerId: uuid("player_id").references(() => players.id, { onDelete: "cascade" }),
  tournamentId: uuid("tournament_id").references((): AnyPgColumn => tournaments.id, { onDelete: "cascade" }),
  competitionSeasonId: uuid("competition_season_id").references((): AnyPgColumn => competitionSeasons.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  placements: text("placements").array().notNull(),
  description: text("description").notNull(),
  priceMinor: bigint("price_minor", { mode: "number" }),
  currency: text("currency").notNull(),
  period: text("period").notNull(), // season | year | month | match | one_off
  slots: integer("slots").notNull().default(1),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("sponsorship_packages_club_idx").on(t.clubId), index("sponsorship_packages_player_idx").on(t.playerId),
  index("sponsorship_packages_tournament_idx").on(t.tournamentId), index("sponsorship_packages_cs_idx").on(t.competitionSeasonId),
  check("sponsorship_packages_owner_one_chk", sql`num_nonnulls(${t.clubId}, ${t.playerId}, ${t.tournamentId}, ${t.competitionSeasonId}) = 1`),
  check("sponsorship_packages_price_chk", sql`${t.priceMinor} is null or ${t.priceMinor} > 0`),
  check("sponsorship_packages_period_chk", sql`${t.period} in ('season','year','month','match','one_off')`),
  check("sponsorship_packages_slots_chk", sql`${t.slots} between 1 and 50`),
]);

/** What an accepted deal must deliver, and the proof. The recipient marks it delivered; the brand confirms. */
export const offerDeliverables = pgTable("offer_deliverables", {
  id: uuid("id").primaryKey().defaultRandom(),
  offerId: uuid("offer_id").notNull().references(() => sponsorshipOffers.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  dueOn: date("due_on"),
  status: text("status").notNull().default("due"), // due | delivered | confirmed
  proofUrl: text("proof_url"),
  proofNote: text("proof_note"),
  deliveredAt: timestamp("delivered_at"),
  confirmedAt: timestamp("confirmed_at"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("offer_deliverables_offer_idx").on(t.offerId),
  check("offer_deliverables_status_chk", sql`${t.status} in ('due','delivered','confirmed')`),
]);

/**
 * GSN's commission per kind of transaction, in basis points (1000 = 10%). Shown to both sides before they agree.
 * Charged only on a payment the provider has confirmed; never on deals paid outside GSN. The newest row in force wins.
 */
export const feeRules = pgTable("fee_rules", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: text("kind").notNull(), // sponsorship | equipment | services | tickets | advertising | experiences
  basisPoints: integer("basis_points").notNull(),
  activeFrom: timestamp("active_from").notNull().defaultNow(),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("fee_rules_kind_idx").on(t.kind, t.activeFrom),
  check("fee_rules_kind_chk", sql`${t.kind} in ('sponsorship','equipment','services','tickets','advertising','experiences','media','bonuses')`),
  check("fee_rules_bp_chk", sql`${t.basisPoints} between 0 and 3000`),
]);

/** Messages on an offer between the brand and the club or player. */
export const offerMessages = pgTable("offer_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  offerId: uuid("offer_id").notNull().references(() => sponsorshipOffers.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  side: text("side").notNull(), // brand | recipient
  body: text("body").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("offer_messages_offer_idx").on(t.offerId), check("offer_messages_side_chk", sql`${t.side} in ('brand','recipient')`)]);

/* ============================================================================ Billing
 * Plans, prices and entitlements are data, so prices change without a release. Money is always an integer
 * in minor units (ngwee, cents) with an ISO currency code. Subscription status, payment status and
 * entitlement are separate: access comes only from an active, paid-for period, never from the browser.
 */

/** A plan someone can be on. audience: who buys it. The free plan has no prices. */
export const billingPlans = pgTable("billing_plans", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  audience: text("audience").notNull(), // player | club | brand | fan | organisation
  name: text("name").notNull(),
  description: text("description"),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [check("billing_plans_audience_chk", sql`${t.audience} in ('player','club','brand','fan','organisation')`)]);

/** Which features a plan unlocks. Feature codes are listed in src/lib/billing/features.ts. */
export const billingPlanFeatures = pgTable("billing_plan_features", {
  planId: uuid("plan_id").notNull().references(() => billingPlans.id, { onDelete: "cascade" }),
  feature: text("feature").notNull(),
}, (t) => [primaryKey({ columns: [t.planId, t.feature] })]);

/** A price for a plan, per billing interval, currency and (optionally) country. country null is the default. */
export const billingPrices = pgTable("billing_prices", {
  id: uuid("id").primaryKey().defaultRandom(),
  planId: uuid("plan_id").notNull().references(() => billingPlans.id, { onDelete: "cascade" }),
  interval: text("interval").notNull(), // month | quarter | year
  currency: text("currency").notNull(),
  country: text("country"),
  amountMinor: integer("amount_minor").notNull(),
  trialDays: integer("trial_days").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  check("billing_prices_interval_chk", sql`${t.interval} in ('month','quarter','year')`),
  check("billing_prices_amount_chk", sql`${t.amountMinor} > 0`),
  index("billing_prices_plan_idx").on(t.planId),
]);

/** Discount codes. Exactly one of percentOff or amountOffMinor. */
export const billingVouchers = pgTable("billing_vouchers", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull().unique(),
  percentOff: integer("percent_off"),
  amountOffMinor: integer("amount_off_minor"),
  currency: text("currency"),
  planId: uuid("plan_id").references(() => billingPlans.id, { onDelete: "cascade" }),
  maxUses: integer("max_uses"),
  used: integer("used").notNull().default(0),
  expiresAt: timestamp("expires_at"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [check("billing_vouchers_kind_chk", sql`(${t.percentOff} is null) <> (${t.amountOffMinor} is null)`)]);

/**
 * A subscription of a subject (a user's player channel, a club or a brand) to a plan.
 * status: pending (waiting for first payment) | active | canceled (runs to period end) | expired | failed.
 * Entitlement = status in (active, canceled) and now < currentPeriodEnd.
 */
export const billingSubscriptions = pgTable("billing_subscriptions", {
  id: uuid("id").primaryKey().defaultRandom(),
  subjectType: text("subject_type").notNull(), // user | club | brand | organisation
  subjectId: uuid("subject_id").notNull(),
  /** The account that pays and manages it. */
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  planId: uuid("plan_id").notNull().references(() => billingPlans.id, { onDelete: "restrict" }),
  priceId: uuid("price_id").references(() => billingPrices.id, { onDelete: "set null" }),
  status: text("status").notNull().default("pending"),
  currentPeriodStart: timestamp("current_period_start"),
  currentPeriodEnd: timestamp("current_period_end"),
  /** Granted by an administrator without payment. */
  complimentary: boolean("complimentary").notNull().default(false),
  canceledAt: timestamp("canceled_at"),
  /** When the "your plan ends soon" reminder was sent for the current period. */
  renewalRemindedAt: timestamp("renewal_reminded_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  check("billing_subs_status_chk", sql`${t.status} in ('pending','active','canceled','expired','failed')`),
  check("billing_subs_subject_chk", sql`${t.subjectType} in ('user','club','brand','organisation')`),
  index("billing_subs_subject_idx").on(t.subjectType, t.subjectId),
  index("billing_subs_user_idx").on(t.userId),
]);

/**
 * One attempt to pay. status: initiated | succeeded | failed | refunded | partially_refunded.
 * (provider, providerRef) is unique so a repeated webhook cannot be applied twice.
 */
export const billingPayments = pgTable("billing_payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
  subscriptionId: uuid("subscription_id").references(() => billingSubscriptions.id, { onDelete: "set null" }),
  priceId: uuid("price_id").references(() => billingPrices.id, { onDelete: "set null" }),
  voucherId: uuid("voucher_id").references(() => billingVouchers.id, { onDelete: "set null" }),
  description: text("description").notNull(),
  provider: text("provider").notNull(),
  providerRef: text("provider_ref"),
  amountMinor: integer("amount_minor").notNull(),
  discountMinor: integer("discount_minor").notNull().default(0),
  currency: text("currency").notNull(),
  status: text("status").notNull().default("initiated"),
  failureReason: text("failure_reason"),
  /** Sequential, human-readable receipt number, set when the payment succeeds. */
  receiptNo: text("receipt_no").unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  confirmedAt: timestamp("confirmed_at"),
  /* --- central payment service (0031). Every transaction, whatever its purpose, is one row here. --- */
  /** GSN's own reference, sent to the provider as its transaction reference: GSN-XXXXXXXXXXXX. */
  reference: text("reference").unique(),
  /** subscription | team_registration | tournament_registration | ticket | merchandise | equipment | sponsorship | donation | platform_service | marketplace */
  purpose: text("purpose").notNull().default("subscription"),
  /** Who pays (the account the payer acts for): user | club | brand | organization. */
  ownerType: text("owner_type"),
  ownerId: uuid("owner_id"),
  /** Who the money is for: gsn | club | player | organization | seller. */
  beneficiaryType: text("beneficiary_type").notNull().default("gsn"),
  beneficiaryId: uuid("beneficiary_id"),
  /** The business record being paid for, e.g. subscription, order, tournament_entry, sponsorship_offer. */
  sourceType: text("source_type"),
  sourceId: uuid("source_id"),
  /** Split of the gross (amountMinor), filled when the provider confirms: provider fee, GSN commission, beneficiary share. */
  providerFeeMinor: integer("provider_fee_minor"),
  commissionMinor: integer("commission_minor").notNull().default(0),
  commissionBp: integer("commission_bp"),
  beneficiaryMinor: integer("beneficiary_minor"),
  /** not_applicable (GSN's own revenue) | pending (not confirmed) | held_by_provider | settled. Never shown as withdrawable. */
  payoutStatus: text("payout_status").notNull().default("not_applicable"),
  method: text("method"),
  providerMode: text("provider_mode"), // sandbox | live | test
  lastCheckedAt: timestamp("last_checked_at"),
  checks: integer("checks").notNull().default(0),
  /** The payout that carries this payment's beneficiary share (0053). Null while unpaid, or again after a failed payout. */
  payoutId: uuid("payout_id"),
  /** Paid with Grands (provider gsn_wallet): the real provider and mode whose balance holds the money behind them. */
  fundingProvider: text("funding_provider"),
  fundingMode: text("funding_mode"),
  /** The pay-with-Grands discount GSN gave on this payment, out of its own commission. */
  walletDiscountMinor: bigint("wallet_discount_minor", { mode: "number" }),
}, (t) => [
  check("billing_payments_status_chk", sql`${t.status} in ('initiated','succeeded','failed','refunded','partially_refunded','abandoned')`),
  check("billing_payments_purpose_chk", sql`${t.purpose} in ('subscription','team_registration','tournament_registration','ticket','merchandise','equipment','sponsorship','donation','platform_service','marketplace','experience','access_fund','media','commission','player_bonus','wallet_topup','membership')`),
  check("billing_payments_payout_chk", sql`${t.payoutStatus} in ('not_applicable','pending','held_by_provider','settled')`),
  check("billing_payments_split_chk", sql`${t.commissionMinor} >= 0 and (${t.providerFeeMinor} is null or ${t.providerFeeMinor} >= 0)`),
  index("billing_payments_status_idx").on(t.status, t.createdAt),
  index("billing_payments_source_idx").on(t.sourceType, t.sourceId),
  check("billing_payments_amount_chk", sql`${t.amountMinor} >= 0 and ${t.discountMinor} >= 0`),
  unique("billing_payments_provider_ref").on(t.provider, t.providerRef),
  index("billing_payments_user_idx").on(t.userId),
]);

/** Double-entry ledger: every succeeded payment and refund writes balanced lines (sum per entry = 0). */
export const billingLedger = pgTable("billing_ledger", {
  id: uuid("id").primaryKey().defaultRandom(),
  entryId: uuid("entry_id").notNull(),
  paymentId: uuid("payment_id").references(() => billingPayments.id, { onDelete: "restrict" }),
  account: text("account").notNull(), // provider_clearing | revenue | refunds
  amountMinor: integer("amount_minor").notNull(),
  currency: text("currency").notNull(),
  memo: text("memo"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("billing_ledger_entry_idx").on(t.entryId), index("billing_ledger_payment_idx").on(t.paymentId)]);

export const billingRefunds = pgTable("billing_refunds", {
  id: uuid("id").primaryKey().defaultRandom(),
  paymentId: uuid("payment_id").notNull().references(() => billingPayments.id, { onDelete: "restrict" }),
  amountMinor: integer("amount_minor").notNull(),
  reason: text("reason").notNull(),
  /** requested (by the customer) | approved | rejected | completed */
  status: text("status").notNull().default("requested"),
  requestedBy: uuid("requested_by").references(() => users.id, { onDelete: "set null" }),
  decidedBy: uuid("decided_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  decidedAt: timestamp("decided_at"),
}, (t) => [check("billing_refunds_amount_chk", sql`${t.amountMinor} > 0`)]);

/** Every webhook received, kept for reconciliation. (provider, eventId) unique makes processing idempotent. */
export const billingWebhookEvents = pgTable("billing_webhook_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  provider: text("provider").notNull(),
  eventId: text("event_id").notNull(),
  payload: text("payload").notNull(),
  result: text("result"),
  receivedAt: timestamp("received_at").notNull().defaultNow(),
}, (t) => [unique("billing_webhook_unique").on(t.provider, t.eventId)]);

/**
 * Payment providers an administrator has set up. The adapter code decides what a provider *can* do; this row decides
 * whether it is switched on, in which mode, for which currencies, countries and methods. Credentials are encrypted
 * (AES-256-GCM, key in PAYMENTS_ENCRYPTION_KEY) and never sent to the browser; only a hint of the last characters is.
 */
export const paymentProviders = pgTable("payment_providers", {
  id: text("id").primaryKey(), // matches the adapter id, e.g. "flutterwave"
  enabled: boolean("enabled").notNull().default(false),
  mode: text("mode").notNull().default("sandbox"), // sandbox | live
  currencies: text("currencies").array().notNull().default(sql`'{}'::text[]`),
  countries: text("countries").array().notNull().default(sql`'{}'::text[]`),
  methods: text("methods").array().notNull().default(sql`'{}'::text[]`),
  credentialsEnc: text("credentials_enc"),
  credentialsHint: text("credentials_hint"),
  /** unverified | verified | failed: the last connection check against the provider's own API. */
  checkStatus: text("check_status").notNull().default("unverified"),
  checkMessage: text("check_message"),
  checkedAt: timestamp("checked_at"),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [
  check("payment_providers_mode_chk", sql`${t.mode} in ('sandbox','live')`),
  check("payment_providers_check_chk", sql`${t.checkStatus} in ('unverified','verified','failed')`),
]);

/** Administrative and financial actions, append-only. */
export const auditLog = pgTable("audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
  action: text("action").notNull(),
  target: text("target"),
  data: text("data"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("audit_log_created_idx").on(t.createdAt)]);

/**
 * The built-in test payment provider's own records, standing in for a provider's servers. Used only when test
 * mode is on; no money moves. Real providers keep this state on their side and are asked through their API.
 */
export const billingTestTransactions = pgTable("billing_test_transactions", {
  ref: text("ref").primaryKey(),
  paymentId: uuid("payment_id").notNull(),
  status: text("status").notNull(), // pending | succeeded | failed | refunded
  amountMinor: integer("amount_minor").notNull(),
  refundedMinor: integer("refunded_minor").notNull().default(0),
  currency: text("currency").notNull(),
  method: text("method"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/* ----------------------------------------------------------------------------------- jersey designer */

/** A club's jersey design. Colours are #rrggbb. The look is drawn from these fields by lib/kit/render.ts. */
export const kitDesigns = pgTable("kit_designs", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  pattern: text("pattern").notNull().default("plain"),
  primary: text("primary_color").notNull(),
  secondary: text("secondary_color").notNull(),
  trim: text("trim_color").notNull(),
  textColor: text("text_color").notNull(),
  collar: text("collar").notNull().default("crew"),
  sponsorText: text("sponsor_text"),
  showCrest: boolean("show_crest").notNull().default(true),
  /** "classic" designs are drawn from the fields above; "studio" designs are a free-form design sheet (Fabric.js JSON). */
  engine: text("engine").notNull().default("classic"),
  studio: jsonb("studio"),
  garment: text("garment"),
  previewKey: text("preview_key"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [index("kit_designs_club_idx").on(t.clubId)]);

/** A print shop the platform works with. It reaches its orders through a private link (token), with no account. */
export const kitPrinters = pgTable("kit_printers", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  city: text("city"),
  country: text("country").notNull().default("ZM"),
  email: text("email"),
  phone: text("phone"),
  token: text("token").notNull().unique(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** A print order. The design is frozen into designSnapshot when the club sends it, so later edits do not change it. */
export const kitOrders = pgTable("kit_orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  designId: uuid("design_id").references(() => kitDesigns.id, { onDelete: "set null" }),
  printerId: uuid("printer_id").notNull().references(() => kitPrinters.id, { onDelete: "restrict" }),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  status: text("status").notNull().default("draft"),
  designSnapshot: jsonb("design_snapshot"),
  neededBy: date("needed_by"),
  note: text("note"),
  quoteMinor: integer("quote_minor"),
  currency: text("currency").notNull().default("ZMW"),
  printerNote: text("printer_note"),
  submittedAt: timestamp("submitted_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [
  check("kit_orders_status_chk", sql`${t.status} in ('draft','submitted','quoted','accepted','printing','ready','collected','cancelled','declined')`),
  check("kit_orders_quote_chk", sql`${t.quoteMinor} is null or ${t.quoteMinor} > 0`),
  index("kit_orders_club_idx").on(t.clubId), index("kit_orders_printer_idx").on(t.printerId),
]);

/** One shirt (or several identical ones) on an order. */
export const kitOrderLines = pgTable("kit_order_lines", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => kitOrders.id, { onDelete: "cascade" }),
  name: text("name"),
  number: integer("number"),
  size: text("size").notNull(),
  quantity: integer("quantity").notNull().default(1),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  check("kit_lines_qty_chk", sql`${t.quantity} between 1 and 500`),
  check("kit_lines_number_chk", sql`${t.number} is null or ${t.number} between 0 and 99`),
  index("kit_lines_order_idx").on(t.orderId),
]);

/** What happened to an order, and who did it (club or printer). */
export const kitOrderEvents = pgTable("kit_order_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id").notNull().references(() => kitOrders.id, { onDelete: "cascade" }),
  status: text("status").notNull(),
  by: text("by").notNull(), // club | printer
  note: text("note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("kit_events_order_idx").on(t.orderId)]);

/* ============================================================================ Agents, scouts, transfers, marketplace, growth
 * Money is an integer in minor units with an ISO currency, and is never paid on the platform here: transfer fees and
 * marketplace prices are agreed on the platform and settled between the parties. Minors: tests and coach reports are
 * never public, and a transfer of a player under 18 cannot complete without recorded guardian consent.
 */

/** An agency of licensed player agents (intermediaries), a scouting outfit, or both. */
export const agencies = pgTable("agencies", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  kind: text("kind").notNull(), // agent | scout | both
  /** Intermediary / agent licence number and the body that issued it (FIFA, national association). */
  licenceNumber: text("licence_number"),
  licenceAuthority: text("licence_authority"),
  /** Set by a platform admin after checking the licence. Only verified agencies can represent players. */
  verifiedAt: timestamp("verified_at"),
  country: text("country"),
  about: text("about"),
  contactEmail: text("contact_email").notNull(),
  suspended: boolean("suspended").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [check("agencies_kind_chk", sql`${t.kind} in ('agent','scout','both')`)]);

export const agencyMembers = pgTable("agency_members", {
  agencyId: uuid("agency_id").notNull().references(() => agencies.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role: text("role").notNull(), // admin | member
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.agencyId, t.userId] }), index("agency_members_user_idx").on(t.userId), check("agency_members_role_chk", sql`${t.role} in ('admin','member')`)]);

/**
 * An agency representing a player. requested → active (the player agreed; for a minor the club also recorded a
 * guardian's consent) | declined; active → ended. At most one active representation per player.
 */
export const representations = pgTable("representations", {
  id: uuid("id").primaryKey().defaultRandom(),
  agencyId: uuid("agency_id").notNull().references(() => agencies.id, { onDelete: "cascade" }),
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("requested"),
  message: text("message"),
  endsOn: date("ends_on"),
  requestedBy: uuid("requested_by").references(() => users.id, { onDelete: "set null" }),
  playerConsentAt: timestamp("player_consent_at"),
  guardianName: text("guardian_name"),
  guardianConsentAt: timestamp("guardian_consent_at"),
  guardianRecordedBy: uuid("guardian_recorded_by").references(() => users.id, { onDelete: "set null" }),
  endedAt: timestamp("ended_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("representations_one_active_idx").on(t.playerId).where(sql`${t.status} = 'active'`),
  index("representations_agency_idx").on(t.agencyId),
  check("representations_status_chk", sql`${t.status} in ('requested','active','declined','ended')`),
]);

/** A scout's report on a player. Private to the agency unless shared with the player's club. */
export const scoutReports = pgTable("scout_reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  agencyId: uuid("agency_id").notNull().references(() => agencies.id, { onDelete: "cascade" }),
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
  watchedOn: date("watched_on").notNull(),
  context: text("context").notNull(), // e.g. "League match v Eagles FC (home)"
  technical: integer("technical").notNull(),
  tactical: integer("tactical").notNull(),
  physical: integer("physical").notNull(),
  mental: integer("mental").notNull(),
  potential: text("potential").notNull(), // local | national | continental | international
  recommendation: text("recommendation").notNull(), // pass | monitor | trial | sign
  strengths: text("strengths").notNull(),
  weaknesses: text("weaknesses").notNull(),
  summary: text("summary").notNull(),
  sharedWithClub: boolean("shared_with_club").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("scout_reports_player_idx").on(t.playerId),
  index("scout_reports_agency_idx").on(t.agencyId),
  check("scout_reports_scores_chk", sql`${t.technical} between 1 and 10 and ${t.tactical} between 1 and 10 and ${t.physical} between 1 and 10 and ${t.mental} between 1 and 10`),
  check("scout_reports_potential_chk", sql`${t.potential} in ('local','national','continental','international')`),
  check("scout_reports_rec_chk", sql`${t.recommendation} in ('pass','monitor','trial','sign')`),
]);

/** Players an agency is following, with a stage in its own pipeline. */
export const agencyShortlist = pgTable("agency_shortlist", {
  agencyId: uuid("agency_id").notNull().references(() => agencies.id, { onDelete: "cascade" }),
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  stage: text("stage").notNull().default("watch"), // watch | scouted | contacted | trial
  note: text("note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.agencyId, t.playerId] }), check("agency_shortlist_stage_chk", sql`${t.stage} in ('watch','scouted','contacted','trial')`)]);

/**
 * A transfer offer from a buying club to the player's club. The two clubs take turns (turn) to accept, counter or
 * decline; once agreed the player consents (and, for a minor, the selling club records a guardian's consent), then
 * the buying club completes it and the player moves. Fees are agreed here and paid between the clubs.
 */
export const transferOffers = pgTable("transfer_offers", {
  id: uuid("id").primaryKey().defaultRandom(),
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  sellerClubId: uuid("seller_club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  buyerClubId: uuid("buyer_club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  /** The player's agency at the time, so it can follow the deal. */
  agencyId: uuid("agency_id").references(() => agencies.id, { onDelete: "set null" }),
  kind: text("kind").notNull(), // permanent | loan | free
  feeMinor: bigint("fee_minor", { mode: "number" }).notNull().default(0),
  currency: text("currency").notNull(),
  loanEndsOn: date("loan_ends_on"),
  sellOnPercent: integer("sell_on_percent").notNull().default(0),
  terms: text("terms"),
  status: text("status").notNull().default("negotiating"), // negotiating | agreed | completed | declined | withdrawn | player_declined
  turn: text("turn").notNull().default("seller"), // seller | buyer: whose move it is while negotiating
  playerConsentAt: timestamp("player_consent_at"),
  playerConsentBy: uuid("player_consent_by").references(() => users.id, { onDelete: "set null" }),
  guardianName: text("guardian_name"),
  guardianConsentAt: timestamp("guardian_consent_at"),
  guardianRecordedBy: uuid("guardian_recorded_by").references(() => users.id, { onDelete: "set null" }),
  expiresAt: timestamp("expires_at").notNull(),
  completedAt: timestamp("completed_at"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [
  index("transfer_offers_player_idx").on(t.playerId),
  index("transfer_offers_seller_idx").on(t.sellerClubId),
  index("transfer_offers_buyer_idx").on(t.buyerClubId),
  /** One open offer per buying club and player. */
  uniqueIndex("transfer_offers_one_open_idx").on(t.playerId, t.buyerClubId).where(sql`${t.status} in ('negotiating','agreed')`),
  check("transfer_offers_kind_chk", sql`${t.kind} in ('permanent','loan','free')`),
  check("transfer_offers_status_chk", sql`${t.status} in ('negotiating','agreed','completed','declined','withdrawn','player_declined')`),
  check("transfer_offers_turn_chk", sql`${t.turn} in ('seller','buyer')`),
  check("transfer_offers_fee_chk", sql`${t.feeMinor} >= 0 and (${t.kind} <> 'free' or ${t.feeMinor} = 0)`),
  check("transfer_offers_sellon_chk", sql`${t.sellOnPercent} between 0 and 50`),
  check("transfer_offers_clubs_chk", sql`${t.sellerClubId} <> ${t.buyerClubId}`),
]);

/** Every move on a transfer offer, with the terms at that moment: the negotiation history. */
export const transferEvents = pgTable("transfer_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  offerId: uuid("offer_id").notNull().references(() => transferOffers.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  side: text("side").notNull(), // buyer | seller | player | agency
  action: text("action").notNull(), // offer | counter | accept | decline | withdraw | consent | refuse | guardian | complete | note
  feeMinor: bigint("fee_minor", { mode: "number" }),
  note: text("note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("transfer_events_offer_idx").on(t.offerId)]);

/** A marketplace listing: a service (coaching, physio, video, printing ...) or second-hand gear. */
export const marketListings = pgTable("market_listings", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: text("kind").notNull(), // service | gear
  sellerId: uuid("seller_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  priceMinor: bigint("price_minor", { mode: "number" }),
  currency: text("currency").notNull(),
  priceUnit: text("price_unit").notNull(), // fixed | hour | session | day | month | ask
  condition: text("condition"), // gear: new | like_new | good | fair
  size: text("size"),
  city: text("city"),
  country: text("country"),
  imageKey: text("image_key"),
  contactEmail: text("contact_email").notNull(),
  status: text("status").notNull().default("active"), // active | paused | sold
  hidden: boolean("hidden").notNull().default(false),
  /** Percentage off for clubs on GSN, 1-50, or none. Shown on the listing; the seller honours it off-platform. */
  clubDiscountPct: integer("club_discount_pct"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  check("market_listings_discount_chk", sql`${t.clubDiscountPct} is null or ${t.clubDiscountPct} between 1 and 50`),
  index("market_listings_kind_idx").on(t.kind, t.status),
  check("market_listings_kind_chk", sql`${t.kind} in ('service','gear')`),
  check("market_listings_unit_chk", sql`${t.priceUnit} in ('fixed','hour','session','day','month','ask')`),
  check("market_listings_status_chk", sql`${t.status} in ('active','paused','sold')`),
  check("market_listings_price_chk", sql`(${t.priceUnit} = 'ask' and ${t.priceMinor} is null) or (${t.priceUnit} <> 'ask' and ${t.priceMinor} > 0)`),
  check("market_listings_condition_chk", sql`${t.condition} is null or ${t.condition} in ('new','like_new','good','fair')`),
]);

/** Something a club needs from suppliers: kit, transport, accommodation, coaching... Suppliers answer with quotes. */
export const clubNeeds = pgTable("club_needs", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  detail: text("detail").notNull(),
  budgetMinor: bigint("budget_minor", { mode: "number" }),
  currency: text("currency").notNull(),
  neededBy: date("needed_by"),
  city: text("city"),
  country: text("country"),
  status: text("status").notNull().default("open"), // open | filled | closed
  /** Shown on the public demand board, without the club's name. The club can turn it off. */
  onBoard: boolean("on_board").notNull().default(true),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("club_needs_club_idx").on(t.clubId, t.status),
  check("club_needs_status_chk", sql`${t.status} in ('open','filled','closed')`),
  check("club_needs_budget_chk", sql`${t.budgetMinor} is null or ${t.budgetMinor} > 0`),
]);

/** A club asking one supplier for a price against a need, and the supplier's answer. One row per need and supplier. */
export const quoteRequests = pgTable("quote_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  needId: uuid("need_id").notNull().references(() => clubNeeds.id, { onDelete: "cascade" }),
  supplierId: uuid("supplier_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  listingId: uuid("listing_id").references(() => marketListings.id, { onDelete: "set null" }),
  message: text("message"),
  status: text("status").notNull().default("sent"), // sent | quoted | declined | accepted | rejected | withdrawn
  priceMinor: bigint("price_minor", { mode: "number" }),
  currency: text("currency"),
  note: text("note"),
  validUntil: date("valid_until"),
  requestedBy: uuid("requested_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  respondedAt: timestamp("responded_at"),
  decidedAt: timestamp("decided_at"),
}, (t) => [
  uniqueIndex("quote_requests_need_supplier_uq").on(t.needId, t.supplierId),
  index("quote_requests_supplier_idx").on(t.supplierId, t.status),
  check("quote_requests_status_chk", sql`${t.status} in ('sent','quoted','declined','accepted','rejected','withdrawn')`),
  check("quote_requests_price_chk", sql`(${t.status} in ('quoted','accepted','rejected') and ${t.priceMinor} > 0) or (${t.status} not in ('quoted','accepted','rejected'))`),
]);

/** A buyer's message to a seller about a listing. The seller replies by email. */
export const marketEnquiries = pgTable("market_enquiries", {
  id: uuid("id").primaryKey().defaultRandom(),
  listingId: uuid("listing_id").notNull().references(() => marketListings.id, { onDelete: "cascade" }),
  fromUserId: uuid("from_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  message: text("message").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("market_enquiries_listing_idx").on(t.listingId)]);

/** A dated physical test result, entered by the player's club. value is in the test's unit (see PHYSICAL_TESTS). */
export const playerTests = pgTable("player_tests", {
  id: uuid("id").primaryKey().defaultRandom(),
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  test: text("test").notNull(),
  value: real("value").notNull(),
  testedOn: date("tested_on").notNull(),
  recordedBy: uuid("recorded_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("player_tests_player_idx").on(t.playerId, t.test, t.testedOn), check("player_tests_value_chk", sql`${t.value} > 0`)]);

/** A coach's development report: four areas scored 1-10, with strengths and targets. Shared with the player. */
export const playerAssessments = pgTable("player_assessments", {
  id: uuid("id").primaryKey().defaultRandom(),
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  coachId: uuid("coach_id").references(() => users.id, { onDelete: "set null" }),
  assessedOn: date("assessed_on").notNull(),
  technical: integer("technical").notNull(),
  tactical: integer("tactical").notNull(),
  physical: integer("physical").notNull(),
  mental: integer("mental").notNull(),
  strengths: text("strengths").notNull(),
  targets: text("targets").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("player_assessments_player_idx").on(t.playerId, t.assessedOn),
  check("player_assessments_scores_chk", sql`${t.technical} between 1 and 10 and ${t.tactical} between 1 and 10 and ${t.physical} between 1 and 10 and ${t.mental} between 1 and 10`),
]);

/** Clip plays per day, so a player's audience growth can be charted (clips.views is the running total). */
export const clipViewDays = pgTable("clip_view_days", {
  clipId: uuid("clip_id").notNull().references(() => clips.id, { onDelete: "cascade" }),
  day: date("day").notNull(),
  views: integer("views").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.clipId, t.day] })]);

/**
 * Fan Lounge: short chat messages in a room. Rooms are "gsn" (everyone), "club:<clubId>" (a club's fans) and
 * "live:<liveMatchId>" (during a broadcast). Moderated like comments: reports, auto-hide at three, admin review.
 */
export const loungeMessages = pgTable("lounge_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  room: text("room").notNull(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  hidden: boolean("hidden").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("lounge_messages_room_idx").on(t.room, t.createdAt),
  check("lounge_messages_body_chk", sql`char_length(${t.body}) between 1 and 280`),
  check("lounge_messages_room_chk", sql`${t.room} = 'gsn' or ${t.room} ~ '^(club|live):[0-9a-f-]{36}$' or ${t.room} in ('tier:plus','tier:premium','tier:vip')`),
]);

/**
 * Something an adult player offers fans: a meet-and-greet, a coaching session or a signed item.
 * Price in the club's currency, minor units. Players under 18 cannot offer experiences.
 */
export const experienceOffers = pgTable("experience_offers", {
  id: uuid("id").primaryKey().defaultRandom(),
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  priceMinor: integer("price_minor").notNull(),
  currency: text("currency").notNull(),
  durationMinutes: integer("duration_minutes"),
  place: text("place"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  check("experience_offers_kind_chk", sql`${t.kind} in ('meet_greet','coaching','signed_item')`),
  check("experience_offers_price_chk", sql`${t.priceMinor} > 0`),
  index("experience_offers_player_idx").on(t.playerId),
]);

/**
 * A fan's booking. requested -> accepted (player agrees) -> paid (provider confirmed) -> completed; or declined / cancelled.
 * The price is copied from the offer when requested, so later price changes do not touch it.
 */
export const experienceBookings = pgTable("experience_bookings", {
  id: uuid("id").primaryKey().defaultRandom(),
  offerId: uuid("offer_id").notNull().references(() => experienceOffers.id, { onDelete: "restrict" }),
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  fanUserId: uuid("fan_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("requested"),
  preferredAt: timestamp("preferred_at"),
  agreedAt: timestamp("agreed_at"),
  message: text("message"),
  delivery: text("delivery"),
  playerNote: text("player_note"),
  priceMinor: integer("price_minor").notNull(),
  currency: text("currency").notNull(),
  paymentId: uuid("payment_id").references((): AnyPgColumn => billingPayments.id, { onDelete: "set null" }),
  respondedAt: timestamp("responded_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  check("experience_bookings_status_chk", sql`${t.status} in ('requested','accepted','declined','cancelled','paid','completed')`),
  index("experience_bookings_player_idx").on(t.playerId, t.status),
  index("experience_bookings_fan_idx").on(t.fanUserId),
]);

/**
 * Player Access Fund: a player who cannot pay asks for a plan, and an administrator grants it from money donors and
 * sponsors gave to the fund. The reason is private to the player and administrators. On approval the cost is drawn
 * from the fund (ledger account access_fund) and the player gets the plan for the months granted.
 */
export const accessFundRequests = pgTable("access_fund_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  planId: uuid("plan_id").notNull().references(() => billingPlans.id, { onDelete: "restrict" }),
  months: integer("months").notNull(),
  reason: text("reason").notNull(),
  /** requested | approved | declined | withdrawn */
  status: text("status").notNull().default("requested"),
  /** What the grant drew from the fund, fixed at approval. */
  amountMinor: integer("amount_minor"),
  currency: text("currency"),
  subscriptionId: uuid("subscription_id").references(() => billingSubscriptions.id, { onDelete: "set null" }),
  decidedBy: uuid("decided_by").references(() => users.id, { onDelete: "set null" }),
  decidedAt: timestamp("decided_at"),
  decisionNote: text("decision_note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  check("access_fund_requests_status_chk", sql`${t.status} in ('requested','approved','declined','withdrawn')`),
  check("access_fund_requests_months_chk", sql`${t.months} between 1 and 6`),
  check("access_fund_requests_amount_chk", sql`${t.amountMinor} is null or ${t.amountMinor} > 0`),
  index("access_fund_requests_user_idx").on(t.userId),
  index("access_fund_requests_status_idx").on(t.status),
]);

/**
 * An association vouches for a member club's campaign: it has checked the campaign is real and the club is
 * affiliated. Requested by the club, decided by someone allowed to approve affiliations, and revocable later.
 * A verification says the campaign is genuine; it is not a guarantee of how the money is spent.
 */
export const campaignVerifications = pgTable("campaign_verifications", {
  id: uuid("id").primaryKey().defaultRandom(),
  campaignId: uuid("campaign_id").notNull().references(() => campaigns.id, { onDelete: "cascade" }),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  /** requested | verified | declined | revoked */
  status: text("status").notNull().default("requested"),
  note: text("note"),
  requestedBy: uuid("requested_by").references(() => users.id, { onDelete: "set null" }),
  decidedBy: uuid("decided_by").references(() => users.id, { onDelete: "set null" }),
  decidedAt: timestamp("decided_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  unique("campaign_verifications_uq").on(t.campaignId, t.organizationId),
  index("campaign_verifications_org_idx").on(t.organizationId, t.status),
  check("campaign_verifications_status_chk", sql`${t.status} in ('requested','verified','declined','revoked')`),
]);

/**
 * Ticketed events run by an association or tournament organiser (a match day, a final, a tournament weekend).
 * Sold online through GSN's payment service; tickets are issued only when the provider confirms payment.
 */
export const orgTicketEvents = pgTable("org_ticket_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  /** The league or cup edition it belongs to, if any: shown on that competition's page. */
  competitionSeasonId: uuid("competition_season_id").references(() => competitionSeasons.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  venue: text("venue").notNull(),
  startsAt: timestamp("starts_at").notNull(),
  priceMinor: integer("price_minor").notNull(),
  currency: text("currency").notNull().default("ZMW"),
  capacity: integer("capacity").notNull(),
  onSale: boolean("on_sale").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  check("org_ticket_events_price_chk", sql`${t.priceMinor} > 0`),
  check("org_ticket_events_capacity_chk", sql`${t.capacity} between 1 and 200000`),
  index("org_ticket_events_org_idx").on(t.organizationId, t.startsAt),
  index("org_ticket_events_edition_idx").on(t.competitionSeasonId),
]);

/** A fan's purchase of seats. pending holds the seats while the payment is open; paid issues the tickets. */
export const orgTicketOrders = pgTable("org_ticket_orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  eventId: uuid("event_id").notNull().references(() => orgTicketEvents.id, { onDelete: "restrict" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  quantity: integer("quantity").notNull(),
  amountMinor: integer("amount_minor").notNull(),
  currency: text("currency").notNull(),
  paymentId: uuid("payment_id").references(() => billingPayments.id, { onDelete: "set null" }),
  /** pending | paid | refunded */
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  check("org_ticket_orders_qty_chk", sql`${t.quantity} between 1 and 10`),
  check("org_ticket_orders_status_chk", sql`${t.status} in ('pending','paid','refunded')`),
  index("org_ticket_orders_event_idx").on(t.eventId, t.status),
  index("org_ticket_orders_user_idx").on(t.userId),
]);

/** A fan's pay-per-view access to one match video. paid opens it for good; refunded closes it again. */
export const videoPurchases = pgTable("video_purchases", {
  id: uuid("id").primaryKey().defaultRandom(),
  videoId: uuid("video_id").notNull().references(() => matchVideos.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  amountMinor: integer("amount_minor").notNull(),
  currency: text("currency").notNull(),
  paymentId: uuid("payment_id").references(() => billingPayments.id, { onDelete: "set null" }),
  /** pending | paid | refunded */
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  check("video_purchases_status_chk", sql`${t.status} in ('pending','paid','refunded')`),
  check("video_purchases_amount_chk", sql`${t.amountMinor} > 0`),
  index("video_purchases_lookup_idx").on(t.videoId, t.userId, t.status),
]);

/** A fan's season pass: every pay-per-view video of one club, until ends_at. Dates are set when the provider confirms payment. */
export const videoPasses = pgTable("video_passes", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  amountMinor: integer("amount_minor").notNull(),
  currency: text("currency").notNull(),
  days: integer("days").notNull(),
  startsAt: timestamp("starts_at"),
  endsAt: timestamp("ends_at"),
  paymentId: uuid("payment_id").references(() => billingPayments.id, { onDelete: "set null" }),
  /** pending | paid | refunded */
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  check("video_passes_status_chk", sql`${t.status} in ('pending','paid','refunded')`),
  check("video_passes_amount_chk", sql`${t.amountMinor} > 0 and ${t.days} > 0`),
  index("video_passes_lookup_idx").on(t.clubId, t.userId, t.status),
]);

/** Commercial Exchange: a GSN partner status a business can reach in its category, set by admins. Each part optional. */
export const partnershipTiers = pgTable("partnership_tiers", {
  id: uuid("id").primaryKey().defaultRandom(),
  category: text("category").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  currency: text("currency").notNull().default("ZMW"),
  minCashMinor: bigint("min_cash_minor", { mode: "number" }),
  minProductMinor: bigint("min_product_minor", { mode: "number" }),
  minDiscountPct: integer("min_discount_pct"),
  /** any | all */
  rule: text("rule").notNull().default("any"),
  termMonths: integer("term_months").notNull().default(12),
  active: boolean("active").notNull().default(true),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [check("partnership_tiers_rule_chk", sql`${t.rule} in ('any','all')`)]);

/** A business asks for a partner status, stating what it commits. Commitments are not money received. */
export const partnershipApplications = pgTable("partnership_applications", {
  id: uuid("id").primaryKey().defaultRandom(),
  brandId: uuid("brand_id").notNull().references(() => brands.id, { onDelete: "cascade" }),
  tierId: uuid("tier_id").notNull().references(() => partnershipTiers.id, { onDelete: "restrict" }),
  cashMinor: bigint("cash_minor", { mode: "number" }).notNull().default(0),
  productMinor: bigint("product_minor", { mode: "number" }).notNull().default(0),
  discountPct: integer("discount_pct").notNull().default(0),
  currency: text("currency").notNull(),
  note: text("note"),
  /** pending | approved (agreement sent) | active (agreement accepted) | rejected | withdrawn */
  status: text("status").notNull().default("pending"),
  decisionNote: text("decision_note"),
  agreementId: uuid("agreement_id"),
  requestedBy: uuid("requested_by").references(() => users.id, { onDelete: "set null" }),
  decidedBy: uuid("decided_by").references(() => users.id, { onDelete: "set null" }),
  decidedAt: timestamp("decided_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  check("partnership_applications_status_chk", sql`${t.status} in ('pending','approved','active','rejected','withdrawn')`),
  index("partnership_applications_brand_idx").on(t.brandId, t.status),
]);

/** Reusable agreement text with {{placeholders}}. A new version is a new row; old agreements keep their own copy. */
export const agreementTemplates = pgTable("agreement_templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: text("kind").notNull(),
  title: text("title").notNull(),
  body: text("body").notNull(),
  version: integer("version").notNull().default(1),
  active: boolean("active").notNull().default(true),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** One agreement between two parties, with a frozen copy of its terms. */
export const agreements = pgTable("agreements", {
  id: uuid("id").primaryKey().defaultRandom(),
  kind: text("kind").notNull(),
  templateId: uuid("template_id").references(() => agreementTemplates.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  /** gsn | brand | club | player | organization */
  partyAType: text("party_a_type").notNull(),
  partyAId: uuid("party_a_id"),
  partyBType: text("party_b_type").notNull(),
  partyBId: uuid("party_b_id"),
  valueMinor: bigint("value_minor", { mode: "number" }),
  currency: text("currency"),
  startsOn: date("starts_on"),
  endsOn: date("ends_on"),
  terms: text("terms").notNull(),
  termsHash: text("terms_hash").notNull(),
  sourceType: text("source_type"),
  sourceId: uuid("source_id"),
  /** sent | accepted (by every party) | declined | withdrawn */
  status: text("status").notNull().default("sent"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [check("agreements_status_chk", sql`${t.status} in ('sent','accepted','declined','withdrawn')`)]);

/** A party's digital acceptance: who, when, from where, and the hash of the exact text they saw. */
export const agreementAcceptances = pgTable("agreement_acceptances", {
  id: uuid("id").primaryKey().defaultRandom(),
  agreementId: uuid("agreement_id").notNull().references(() => agreements.id, { onDelete: "cascade" }),
  partyType: text("party_type").notNull(),
  partyId: uuid("party_id"),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  signerName: text("signer_name").notNull(),
  termsHash: text("terms_hash").notNull(),
  ip: text("ip"),
  userAgent: text("user_agent"),
  acceptedAt: timestamp("accepted_at").notNull().defaultNow(),
}, (t) => [uniqueIndex("agreement_acceptances_party_idx").on(t.agreementId, t.partyType)]);

/** Seasonal and national promotions shown across the site and app, by country. Managed by GSN admins. */
export const sitePromotions = pgTable("site_promotions", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** christmas | new_year | halloween | national_day | eid | diwali | lunar_new_year | custom (see THEMES) */
  theme: text("theme").notNull(),
  headline: text("headline").notNull(),
  body: text("body"),
  ctaLabel: text("cta_label"),
  ctaHref: text("cta_href"),
  /** Empty: worldwide. Two-letter codes. */
  countries: text("countries").array().notNull().default(sql`'{}'::text[]`),
  excludeCountries: text("exclude_countries").array().notNull().default(sql`'{}'::text[]`),
  /** Repeat every year on the same month and day window. */
  yearly: boolean("yearly").notNull().default(false),
  startsOn: date("starts_on").notNull(),
  endsOn: date("ends_on").notNull(),
  priority: integer("priority").notNull().default(0),
  active: boolean("active").notNull().default(true),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** One sponsor commitment split across several clubs or players. Each part is its own sponsorship offer. */
export const sponsorshipCommitments = pgTable("sponsorship_commitments", {
  id: uuid("id").primaryKey().defaultRandom(),
  brandId: uuid("brand_id").notNull().references(() => brands.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  brief: text("brief").notNull(),
  contributionKind: text("contribution_kind").notNull().default("cash"),
  currency: text("currency").notNull(),
  totalMinor: bigint("total_minor", { mode: "number" }).notNull(),
  /** The GSN programme allocation rate shown when it was made (the rate on each payment is fixed when paid). */
  feeBpShown: integer("fee_bp_shown"),
  startsOn: date("starts_on").notNull(),
  endsOn: date("ends_on").notNull(),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [check("sponsorship_commitments_total_chk", sql`${t.totalMinor} > 0`)]);

/** An accepted quote turned into an order: paid through GSN (or recorded as paid directly), delivered, confirmed, rated. */
export const purchaseOrders = pgTable("purchase_orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  quoteRequestId: uuid("quote_request_id").notNull().references(() => quoteRequests.id, { onDelete: "cascade" }),
  needId: uuid("need_id").notNull().references(() => clubNeeds.id, { onDelete: "cascade" }),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  supplierId: uuid("supplier_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  /** gear | service, from the listing the quote came through; decides the payment purpose. */
  listingKind: text("listing_kind"),
  title: text("title").notNull(),
  currency: text("currency").notNull(),
  totalMinor: bigint("total_minor", { mode: "number" }).notNull(),
  status: text("status").notNull().default("issued"),
  /** The supplier says the club paid outside GSN. Shown as such; never counted as money through GSN. */
  paidOutside: boolean("paid_outside").notNull().default(false),
  dispatchedAt: timestamp("dispatched_at"),
  deliveredAt: timestamp("delivered_at"),
  receivedAt: timestamp("received_at"),
  rating: integer("rating"),
  ratingNote: text("rating_note"),
  ratedAt: timestamp("rated_at"),
  agreementId: uuid("agreement_id").references(() => agreements.id, { onDelete: "set null" }),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("purchase_orders_quote_uq").on(t.quoteRequestId),
  index("purchase_orders_club_idx").on(t.clubId, t.createdAt),
  index("purchase_orders_supplier_idx").on(t.supplierId, t.createdAt),
  check("purchase_orders_status_chk", sql`${t.status} in ('issued','dispatched','delivered','received','disputed','cancelled')`),
  check("purchase_orders_total_chk", sql`${t.totalMinor} > 0`),
  check("purchase_orders_rating_chk", sql`${t.rating} is null or ${t.rating} between 1 and 5`),
]);

export const poLines = pgTable("po_lines", {
  id: uuid("id").primaryKey().defaultRandom(),
  poId: uuid("po_id").notNull().references(() => purchaseOrders.id, { onDelete: "cascade" }),
  description: text("description").notNull(),
  quantity: integer("quantity").notNull().default(1),
  unitMinor: bigint("unit_minor", { mode: "number" }).notNull(),
}, (t) => [index("po_lines_po_idx").on(t.poId), check("po_lines_qty_chk", sql`${t.quantity} > 0`)]);

/** What happened to an order and who did it, oldest first. */
export const poEvents = pgTable("po_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  poId: uuid("po_id").notNull().references(() => purchaseOrders.id, { onDelete: "cascade" }),
  actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
  kind: text("kind").notNull(),
  note: text("note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("po_events_po_idx").on(t.poId, t.createdAt)]);

/** A club's discount code for its shop and tickets. Never for donations. */
export const promoCodes = pgTable("promo_codes", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  code: text("code").notNull(),
  percentOff: integer("percent_off"),
  amountOffMinor: bigint("amount_off_minor", { mode: "number" }),
  appliesTo: text("applies_to").notNull().default("all"), // all | product | ticket
  maxUses: integer("max_uses"),
  used: integer("used").notNull().default(0),
  startsOn: date("starts_on"),
  endsOn: date("ends_on"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("promo_codes_club_code_uq").on(t.clubId, t.code),
  check("promo_codes_applies_chk", sql`${t.appliesTo} in ('all','product','ticket')`),
  check("promo_codes_shape_chk", sql`(${t.percentOff} is null) <> (${t.amountOffMinor} is null)`),
  check("promo_codes_pct_chk", sql`${t.percentOff} is null or ${t.percentOff} between 1 and 100`),
]);

/** A player's link to the club shop. Orders that arrive through it earn the player a commission the club pays. */
export const referralLinks = pgTable("referral_links", {
  id: uuid("id").primaryKey().defaultRandom(),
  code: text("code").notNull(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  commissionBp: integer("commission_bp").notNull(),
  active: boolean("active").notNull().default(true),
  clicks: integer("clicks").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("referral_links_code_uq").on(t.code),
  uniqueIndex("referral_links_player_uq").on(t.clubId, t.playerId),
  check("referral_links_bp_chk", sql`${t.commissionBp} between 1 and 3000`),
]);

/** One commission per order paid through GSN via a referral link. pending -> approved (after the refund window) -> paid; cancelled on refund. */
export const commissions = pgTable("commissions", {
  id: uuid("id").primaryKey().defaultRandom(),
  referralLinkId: uuid("referral_link_id").notNull().references(() => referralLinks.id, { onDelete: "cascade" }),
  orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  paymentId: uuid("payment_id"),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  baseMinor: bigint("base_minor", { mode: "number" }).notNull(),
  amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
  currency: text("currency").notNull(),
  status: text("status").notNull().default("pending"),
  holdUntil: timestamp("hold_until").notNull(),
  paidAt: timestamp("paid_at"),
  /** The club's payment of this commission to the player through GSN, when paid that way. */
  payoutPaymentId: uuid("payout_payment_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("commissions_order_uq").on(t.orderId),
  index("commissions_player_idx").on(t.playerId, t.status),
  check("commissions_status_chk", sql`${t.status} in ('pending','approved','paid','cancelled')`),
]);

/** A business's advertising campaign, offered to clubs to publish on their own channels. */
export const adCampaigns = pgTable("ad_campaigns", {
  id: uuid("id").primaryKey().defaultRandom(),
  brandId: uuid("brand_id").notNull().references(() => brands.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  message: text("message").notNull(),
  /** Where the tracked link sends people. Optional: some placements (a match-day screen) have no link. */
  linkUrl: text("link_url"),
  imageKey: text("image_key"),
  channels: text("channels").array().notNull(),
  startsOn: date("starts_on").notNull(),
  endsOn: date("ends_on").notNull(),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("ad_campaigns_brand_idx").on(t.brandId, t.createdAt)]);

/** One club's part in a campaign: its answer, its proof, and what GSN measured through its tracked link. */
export const adPlacements = pgTable("ad_placements", {
  id: uuid("id").primaryKey().defaultRandom(),
  campaignId: uuid("campaign_id").notNull().references(() => adCampaigns.id, { onDelete: "cascade" }),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("invited"),
  /** Estimated: the club's GSN subscriber count when it approved. Never presented as measured. */
  reachEstimated: integer("reach_estimated"),
  /** Measured: visits through /go/<id>, counted by GSN. */
  clicks: integer("clicks").notNull().default(0),
  proofUrl: text("proof_url"),
  proofNote: text("proof_note"),
  reviewNote: text("review_note"),
  approvedAt: timestamp("approved_at"),
  publishedAt: timestamp("published_at"),
  verifiedAt: timestamp("verified_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("ad_placements_campaign_club_uq").on(t.campaignId, t.clubId),
  index("ad_placements_club_idx").on(t.clubId, t.status),
  check("ad_placements_status_chk", sql`${t.status} in ('invited','approved','declined','published','verified','proof_rejected','withdrawn')`),
]);

/** A buyer purchasing a fixed-price gear listing through GSN. The seller is paid out once the provider confirms. */
export const marketOrders = pgTable("market_orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  listingId: uuid("listing_id").notNull().references(() => marketListings.id, { onDelete: "cascade" }),
  buyerId: uuid("buyer_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  sellerId: uuid("seller_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
  currency: text("currency").notNull(),
  /** pending (waiting for payment) | paid | shipped | received | cancelled | refunded */
  status: text("status").notNull().default("pending"),
  delivery: text("delivery").notNull(),
  paymentId: uuid("payment_id"),
  shippedAt: timestamp("shipped_at"),
  receivedAt: timestamp("received_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("market_orders_buyer_idx").on(t.buyerId, t.createdAt),
  index("market_orders_seller_idx").on(t.sellerId, t.createdAt),
  index("market_orders_listing_idx").on(t.listingId),
  check("market_orders_status_chk", sql`${t.status} in ('pending','paid','shipped','received','cancelled','refunded')`),
  check("market_orders_amount_chk", sql`${t.amountMinor} > 0`),
]);

/** How GSN pitches one industry to businesses: editable configuration, not code. */
export const industryTemplates = pgTable("industry_templates", {
  key: text("key").primaryKey(),
  name: text("name").notNull(),
  offer: text("offer").notNull(),
  businessBenefit: text("business_benefit").notNull(),
  beneficiaryBenefit: text("beneficiary_benefit").notNull(),
  /** sponsorship | purchase | advertising | commission */
  model: text("model").notNull(),
  /** Which fee rule the calculator uses (fee_rules.kind). */
  feeKind: text("fee_kind").notNull(),
  /** Club need kinds that count as demand for this industry. */
  needKinds: text("need_kinds").array().notNull(),
  metrics: text("metrics").notNull(),
  /** Finance, insurance, medical: listings must carry a licence number; GSN quotes and underwrites nothing. */
  licensed: boolean("licensed").notNull().default(false),
  active: boolean("active").notNull().default(true),
  sort: integer("sort").notNull().default(0),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [check("industry_templates_model_chk", sql`${t.model} in ('sponsorship','purchase','advertising','commission')`)]);

/** Where a club, player, seller or organisation is paid: one active account per party and currency (0053). */
export const payoutAccounts = pgTable("payout_accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  partyType: text("party_type").notNull(),
  partyId: uuid("party_id").notNull(),
  currency: text("currency").notNull(),
  method: text("method").notNull(), // mobile_money | bank
  network: text("network"),
  accountNumber: text("account_number").notNull(),
  accountName: text("account_name").notNull(),
  bankCode: text("bank_code"),
  country: text("country"),
  autoPayout: boolean("auto_payout").notNull().default(false),
  autoMinimumMinor: bigint("auto_minimum_minor", { mode: "number" }).notNull().default(0),
  /** No payout to this account before this time: set on every create or change. */
  usableFrom: timestamp("usable_from").notNull(),
  active: boolean("active").notNull().default(true),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("payout_accounts_party_idx").on(t.partyType, t.partyId, t.currency),
  check("payout_accounts_party_chk", sql`${t.partyType} in ('club','player','seller','organization')`),
  check("payout_accounts_method_chk", sql`${t.method} in ('mobile_money','bank')`),
]);

/** Money sent out of a provider balance to a party. Applied only when the provider confirms the transfer. */
export const payouts = pgTable("payouts", {
  id: uuid("id").primaryKey().defaultRandom(),
  partyType: text("party_type").notNull(),
  partyId: uuid("party_id").notNull(),
  accountId: uuid("account_id").notNull().references(() => payoutAccounts.id, { onDelete: "restrict" }),
  /** Copy of the account at the time of sending, so later edits never rewrite history. */
  method: text("method").notNull(),
  network: text("network"),
  accountNumber: text("account_number").notNull(),
  accountName: text("account_name").notNull(),
  bankCode: text("bank_code"),
  provider: text("provider").notNull(),
  providerMode: text("provider_mode"),
  currency: text("currency").notNull(),
  amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
  feeMinor: bigint("fee_minor", { mode: "number" }),
  status: text("status").notNull(),
  approvalReason: text("approval_reason"),
  reference: text("reference").notNull().unique(),
  providerRef: text("provider_ref"),
  failureReason: text("failure_reason"),
  auto: boolean("auto").notNull().default(false),
  requestedBy: uuid("requested_by").references(() => users.id, { onDelete: "set null" }),
  approvedBy: uuid("approved_by").references(() => users.id, { onDelete: "set null" }),
  checks: integer("checks").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  sentAt: timestamp("sent_at"),
  completedAt: timestamp("completed_at"),
}, (t) => [
  index("payouts_party_idx").on(t.partyType, t.partyId, t.createdAt),
  index("payouts_status_idx").on(t.status),
  check("payouts_status_chk", sql`${t.status} in ('awaiting_approval','queued','processing','succeeded','failed','cancelled')`),
  check("payouts_amount_chk", sql`${t.amountMinor} > 0`),
]);

/** Which payments a payout carries, and how much of each. */
export const payoutItems = pgTable("payout_items", {
  payoutId: uuid("payout_id").notNull().references(() => payouts.id, { onDelete: "cascade" }),
  paymentId: uuid("payment_id").notNull().references(() => billingPayments.id, { onDelete: "restrict" }),
  amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
  /** Set when the item is one receiver's share of a split payment (0055). */
  splitId: uuid("split_id"),
}, (t) => [primaryKey({ columns: [t.payoutId, t.paymentId] })]);


/* ------------------------------------------------------------------ 0054: bonuses, the player's own team, professionals */

/**
 * A bonus a club pays one of its players through GSN. awaiting_payment → paid (a provider-confirmed payment whose
 * beneficiary is the player, so it reaches the player's payout balance) | cancelled. Never marked paid by the browser.
 */
export const playerBonuses = pgTable("player_bonuses", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
  currency: text("currency").notNull(),
  reason: text("reason").notNull(),
  matchId: uuid("match_id").references(() => matches.id, { onDelete: "set null" }),
  status: text("status").notNull().default("awaiting_payment"),
  paymentId: uuid("payment_id"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  paidAt: timestamp("paid_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("player_bonuses_club_idx").on(t.clubId, t.createdAt),
  index("player_bonuses_player_idx").on(t.playerId),
  check("player_bonuses_amount_chk", sql`${t.amountMinor} > 0`),
  check("player_bonuses_status_chk", sql`${t.status} in ('awaiting_payment','paid','cancelled')`),
]);

/**
 * People who offer their services to players and clubs: nutritionists, social media managers, finance managers and
 * others. Listed in the professional directory of the transfer market, which is separate from the fans' marketplace.
 */
export const professionals = pgTable("professionals", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  role: text("role").notNull(),
  headline: text("headline").notNull(),
  about: text("about"),
  qualifications: text("qualifications"),
  country: text("country"),
  city: text("city"),
  rateMinor: bigint("rate_minor", { mode: "number" }),
  currency: text("currency"),
  rateUnit: text("rate_unit"), // month | session | hour | ask
  available: boolean("available").notNull().default(true),
  /** Checked by GSN (documents seen). Shown as a badge; never claimed by the professional. */
  verified: boolean("verified").notNull().default(false),
  hidden: boolean("hidden").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("professionals_role_idx").on(t.role, t.available)]);

/**
 * A player's own team: management, relatives and hired professionals. invited → active | declined; active → ended.
 * canChannel lets them edit the player's channel; canMoney lets them see earnings and request payouts to the
 * player's own saved account. Changing where money is paid stays with the player alone.
 */
export const playerTeamMembers = pgTable("player_team_members", {
  id: uuid("id").primaryKey().defaultRandom(),
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  professionalId: uuid("professional_id").references(() => professionals.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  email: text("email").notNull(),
  role: text("role").notNull(),
  relation: text("relation").notNull(), // relative | hired
  canChannel: boolean("can_channel").notNull().default(false),
  canMoney: boolean("can_money").notNull().default(false),
  note: text("note"),
  tokenHash: text("token_hash"),
  status: text("status").notNull().default("invited"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  answeredAt: timestamp("answered_at"),
  endedAt: timestamp("ended_at"),
}, (t) => [
  index("player_team_player_idx").on(t.playerId, t.status),
  index("player_team_user_idx").on(t.userId),
  uniqueIndex("player_team_one_open_idx").on(t.playerId, t.email, t.role).where(sql`${t.status} in ('invited','active')`),
  check("player_team_relation_chk", sql`${t.relation} in ('relative','hired')`),
  check("player_team_status_chk", sql`${t.status} in ('invited','active','declined','ended')`),
]);


/* ------------------------------------------------------------------ 0055: one payment, many receivers */

/**
 * A receiver's share of one payment: a squad bonus run paid in one checkout. Written only when the provider confirms
 * the payment. amountMinor is the share of what reached GSN after the provider's fee; refunds scale it down.
 */
export const paymentSplits = pgTable("payment_splits", {
  id: uuid("id").primaryKey().defaultRandom(),
  paymentId: uuid("payment_id").notNull().references(() => billingPayments.id, { onDelete: "restrict" }),
  partyType: text("party_type").notNull(),
  partyId: uuid("party_id").notNull(),
  grossMinor: bigint("gross_minor", { mode: "number" }).notNull(),
  amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
  sourceType: text("source_type"),
  sourceId: uuid("source_id"),
  payoutId: uuid("payout_id"),
  status: text("status").notNull().default("held_by_provider"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("payment_splits_payment_party_idx").on(t.paymentId, t.partyType, t.partyId),
  index("payment_splits_party_idx").on(t.partyType, t.partyId),
  index("payment_splits_payout_idx").on(t.payoutId),
  check("payment_splits_amount_chk", sql`${t.amountMinor} >= 0 AND ${t.grossMinor} > 0`),
  check("payment_splits_status_chk", sql`${t.status} in ('held_by_provider','settled')`),
]);

/** A club approaching a free agent: a trial, a contract or a first enquiry. Only the player's acceptance moves them into the squad. */
export const playerApproaches = pgTable("player_approaches", {
  id: uuid("id").primaryKey().defaultRandom(),
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  message: text("message").notNull(),
  wageMinor: bigint("wage_minor", { mode: "number" }),
  currency: text("currency"),
  status: text("status").notNull().default("open"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  answeredAt: timestamp("answered_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("player_approaches_open_idx").on(t.playerId, t.clubId).where(sql`${t.status} = 'open'`),
  index("player_approaches_club_idx").on(t.clubId, t.createdAt),
  check("player_approaches_kind_chk", sql`${t.kind} in ('trial','contract','enquiry')`),
  check("player_approaches_status_chk", sql`${t.status} in ('open','accepted','declined','withdrawn','closed')`),
  check("player_approaches_wage_chk", sql`${t.wageMinor} is null or ${t.wageMinor} > 0`),
]);


/* ------------------------------------------------------------------ 0057: GSN Wallet and the Grand */

/** The fixed price of one Grand in each currency, in minor units (USD: 10 cents). Published, never floating. */
export const walletRates = pgTable("wallet_rates", {
  currency: text("currency").primaryKey(),
  minorPerGrand: integer("minor_per_grand").notNull(),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [check("wallet_rates_rate_chk", sql`${t.minorPerGrand} > 0`)]);

/**
 * Grands a user holds, lot by lot: each top-up (or refund back into the wallet) remembers its currency, the provider
 * whose balance holds the money, and what is left. Spending takes from the oldest lots first.
 */
export const walletLots = pgTable("wallet_lots", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
  currency: text("currency").notNull(),
  provider: text("provider").notNull(),
  providerMode: text("provider_mode"),
  valueMinor: bigint("value_minor", { mode: "number" }).notNull(),
  remainingMinor: bigint("remaining_minor", { mode: "number" }).notNull(),
  origin: text("origin").notNull(),
  paymentId: uuid("payment_id").references(() => billingPayments.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("wallet_lots_user_idx").on(t.userId, t.currency, t.createdAt),
  uniqueIndex("wallet_lots_topup_idx").on(t.paymentId).where(sql`${t.origin} = 'topup'`),
  check("wallet_lots_amount_chk", sql`${t.remainingMinor} >= 0 AND ${t.remainingMinor} <= ${t.valueMinor}`),
  check("wallet_lots_origin_chk", sql`${t.origin} in ('topup','refund','bonus')`),
  uniqueIndex("wallet_lots_bonus_idx").on(t.paymentId).where(sql`${t.origin} = 'bonus'`),
]);

/** Every movement of Grands, for the statement. amountMinor is positive in, negative out. */
export const walletEntries = pgTable("wallet_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "restrict" }),
  lotId: uuid("lot_id").notNull().references(() => walletLots.id, { onDelete: "restrict" }),
  paymentId: uuid("payment_id").references(() => billingPayments.id, { onDelete: "restrict" }),
  kind: text("kind").notNull(),
  amountMinor: bigint("amount_minor", { mode: "number" }).notNull(),
  currency: text("currency").notNull(),
  memo: text("memo"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("wallet_entries_user_idx").on(t.userId, t.createdAt),
  index("wallet_entries_payment_idx").on(t.paymentId),
  check("wallet_entries_kind_chk", sql`${t.kind} in ('topup','spend','refund','topup_refund','bonus','bonus_reversed')`),
]);

/** A user's own spending limit for Grands, per calendar month. */
export const walletSettings = pgTable("wallet_settings", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  monthlyLimitMinor: bigint("monthly_limit_minor", { mode: "number" }),
  currency: text("currency"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [check("wallet_settings_limit_chk", sql`${t.monthlyLimitMinor} is null or ${t.monthlyLimitMinor} > 0`)]);

/** A child asks a parent or guardian to top up their GSN Wallet. The link goes to the guardian, who pays; never the child. */
export const walletTopupRequests = pgTable("wallet_topup_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  childUserId: uuid("child_user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  grands: integer("grands").notNull(),
  currency: text("currency").notNull(),
  note: text("note"),
  tokenHash: text("token_hash").notNull(),
  status: text("status").notNull().default("open"),
  guardianUserId: uuid("guardian_user_id").references(() => users.id, { onDelete: "set null" }),
  paymentId: uuid("payment_id").references(() => billingPayments.id, { onDelete: "set null" }),
  expiresAt: timestamp("expires_at").notNull(),
  answeredAt: timestamp("answered_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("wallet_topup_requests_token_idx").on(t.tokenHash),
  index("wallet_topup_requests_child_idx").on(t.childUserId, t.createdAt),
  check("wallet_topup_requests_status_chk", sql`${t.status} in ('open','paid','declined','cancelled')`),
  check("wallet_topup_requests_grands_chk", sql`${t.grands} > 0`),
]);

/** The Stand: a club's membership. Settings per club; null fee means joining is free. */
export const clubStandSettings = pgTable("club_stand_settings", {
  clubId: uuid("club_id").primaryKey().references(() => clubs.id, { onDelete: "cascade" }),
  open: boolean("open").notNull().default(true),
  feeMinor: integer("fee_minor"),
  founderLimit: integer("founder_limit").notNull().default(100),
  perks: text("perks"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [
  check("club_stand_settings_fee_chk", sql`${t.feeMinor} is null or ${t.feeMinor} > 0`),
  check("club_stand_settings_founders_chk", sql`${t.founderLimit} between 0 and 100000`),
]);

/** A fan's membership. The member number is given once, when the membership first becomes active, and never changes. */
export const clubMembers = pgTable("club_members", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  memberNo: integer("member_no"),
  status: text("status").notNull().default("pending"),
  onWall: boolean("on_wall").notNull().default(true),
  paidUntil: timestamp("paid_until"),
  lastPaymentId: uuid("last_payment_id").references(() => billingPayments.id, { onDelete: "set null" }),
  joinedAt: timestamp("joined_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("club_members_user_idx").on(t.clubId, t.userId),
  uniqueIndex("club_members_no_idx").on(t.clubId, t.memberNo).where(sql`${t.memberNo} is not null`),
  check("club_members_status_chk", sql`${t.status} in ('pending','active','left')`),
]);

/** Members' votes on what fans should decide. Never team selection or contracts. */
export const clubPolls = pgTable("club_polls", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  question: text("question").notNull(),
  details: text("details"),
  binding: boolean("binding").notNull().default(true),
  status: text("status").notNull().default("open"),
  closesAt: timestamp("closes_at").notNull(),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  closedAt: timestamp("closed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("club_polls_club_idx").on(t.clubId, t.createdAt),
  check("club_polls_status_chk", sql`${t.status} in ('open','closed')`),
]);
export const clubPollOptions = pgTable("club_poll_options", {
  id: uuid("id").primaryKey().defaultRandom(),
  pollId: uuid("poll_id").notNull().references(() => clubPolls.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  position: integer("position").notNull(),
});
export const clubPollVotes = pgTable("club_poll_votes", {
  pollId: uuid("poll_id").notNull().references(() => clubPolls.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  optionId: uuid("option_id").notNull().references(() => clubPollOptions.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [primaryKey({ name: "club_poll_votes_pk", columns: [t.pollId, t.userId] })]);

/** GSN Awards. An edition moves through stages; fans nominate, GSN shortlists, fans vote once per category, a jury adds its share. */
export const awardEditions = pgTable("award_editions", {
  id: uuid("id").primaryKey().defaultRandom(),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  intro: text("intro"),
  stage: text("stage").notNull().default("draft"),
  juryWeightBp: integer("jury_weight_bp").notNull().default(3000),
  ceremonyAt: timestamp("ceremony_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("award_editions_slug_idx").on(t.slug),
  check("award_editions_stage_chk", sql`${t.stage} in ('draft','nominations','shortlisting','voting','counting','results')`),
  check("award_editions_weight_chk", sql`${t.juryWeightBp} between 0 and 10000`),
]);
export const awardCategories = pgTable("award_categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  editionId: uuid("edition_id").notNull().references(() => awardEditions.id, { onDelete: "cascade" }),
  slug: text("slug").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  nomineeKind: text("nominee_kind").notNull().default("player"),
  position: integer("position").notNull().default(0),
}, (t) => [
  uniqueIndex("award_categories_slug_idx").on(t.editionId, t.slug),
  check("award_categories_kind_chk", sql`${t.nomineeKind} in ('player','club','person','moment')`),
]);
export const awardNominations = pgTable("award_nominations", {
  id: uuid("id").primaryKey().defaultRandom(),
  categoryId: uuid("category_id").notNull().references(() => awardCategories.id, { onDelete: "cascade" }),
  nomineeKey: text("nominee_key").notNull(),
  nomineeName: text("nominee_name").notNull(),
  link: text("link"),
  reason: text("reason").notNull(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  hidden: boolean("hidden").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("award_nominations_once_idx").on(t.categoryId, t.userId, t.nomineeKey),
  index("award_nominations_cat_idx").on(t.categoryId, t.nomineeKey),
]);
export const awardFinalists = pgTable("award_finalists", {
  id: uuid("id").primaryKey().defaultRandom(),
  categoryId: uuid("category_id").notNull().references(() => awardCategories.id, { onDelete: "cascade" }),
  nomineeKey: text("nominee_key").notNull(),
  name: text("name").notNull(),
  link: text("link"),
  blurb: text("blurb"),
  juryPoints: integer("jury_points").notNull().default(0),
  position: integer("position").notNull().default(0),
}, (t) => [
  uniqueIndex("award_finalists_key_idx").on(t.categoryId, t.nomineeKey),
  check("award_finalists_jury_chk", sql`${t.juryPoints} >= 0`),
]);
export const awardVotes = pgTable("award_votes", {
  categoryId: uuid("category_id").notNull().references(() => awardCategories.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  finalistId: uuid("finalist_id").notNull().references(() => awardFinalists.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [primaryKey({ name: "award_votes_pk", columns: [t.categoryId, t.userId] })]);

/**
 * A match video sent for analysis (see analysis-worker/). The worker tracks it, then, once the coach has marked pitch
 * landmarks (calibration), projects it to metres. Status: queued > tracking > tracked > project_queued > projecting > ready, or failed.
 */
export const analysisJobs = pgTable("analysis_jobs", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** A club's video, or a player's own footage (then clubId is null and ownerPlayerId is set): exactly one of the two. */
  clubId: uuid("club_id").references(() => clubs.id, { onDelete: "cascade" }),
  ownerPlayerId: uuid("owner_player_id").references(() => players.id, { onDelete: "cascade" }),
  matchId: uuid("match_id").references(() => matches.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  videoKey: text("video_key").notNull(),
  videoMime: text("video_mime").notNull(),
  sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
  status: text("status").notNull().default("queued"),
  /** How closely to analyse: draft, standard or detailed (see lib/analysis-speed.ts). */
  speed: text("speed").notNull().default("standard"),
  progress: real("progress").notNull().default(0),
  message: text("message"),
  error: text("error"),
  /** Worker output: tracking only, then with pitch metres once calibrated. */
  trackingKey: text("tracking_key"),
  analysisKey: text("analysis_key"),
  /** { keyframes: [{ frame, points: [{ v, x, y }] }] } see lib/analysis.ts */
  calibration: jsonb("calibration"),
  /** Track id (string) to squad player id, set by the coach. */
  mapping: jsonb("mapping"),
  /** Which side of the split is the club's own: 0 or 1. */
  ownTeam: integer("own_team"),
  /** Video second where the second half starts, set by the coach. Null means not split. */
  halftimeSec: real("halftime_sec"),
  /** Drawings on the video (arrows, rings, zones...): a JSON list, see lib/analysis-draw.ts. */
  drawings: jsonb("drawings"),
  dismissedEvents: jsonb("dismissed_events"),
  /** Unguessable token for a public page showing the full-time report. Null means not shared. */
  reportToken: text("report_token").unique(),
  /** When the coach sent this video's numbers to the match card and the player profiles. Null means not sent. */
  publishedAt: timestamp("published_at"),
  /** The team numbers sent to the match card, from the club's side: { clubId, us, them }. */
  summary: jsonb("summary"),
  /** Whether the numbers will reach the players, and who is left out (see lib/analysis-readiness.ts). Set by the sync. */
  readiness: jsonb("readiness"),
  /** How the last sync went: { at, ok, error? }. A failed sync must be visible to the coach. */
  sync: jsonb("sync"),
  /** The club confirmed at upload that it has the right to film and analyse this match. */
  rightsConfirmedAt: timestamp("rights_confirmed_at"),
  /** Compute accounting: when the worker took the current stage, and the total worker time spent on this video. */
  stageStartedAt: timestamp("stage_started_at"),
  computeMs: integer("compute_ms").notNull().default(0),
  /** Length of the filmed match in seconds, read from the analysis. */
  videoSeconds: real("video_seconds"),
  /** Retention: the stored video was deleted on this date (the numbers stay). Warned once before that. */
  videoRemovedAt: timestamp("video_removed_at"),
  retentionWarnedAt: timestamp("retention_warned_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [index("analysis_jobs_club_idx").on(t.clubId, t.createdAt)]);

/** A moment the coach marked on the video, shown on the timeline and shareable as a clip. */
/** One player's measured numbers for one match, worked out from a video analysis. The coach's own rating stays on match_players. */
export const analysisPlayerStats = pgTable("analysis_player_stats", {
  id: uuid("id").primaryKey().defaultRandom(),
  jobId: uuid("job_id").notNull().references(() => analysisJobs.id, { onDelete: "cascade" }),
  /** Null for training: those numbers stay inside the club and never reach a public page. */
  matchId: uuid("match_id").references(() => matches.id, { onDelete: "cascade" }),
  /** The day a training video was recorded. Set only when there is no match. */
  playedOn: date("played_on"),
  label: text("label"),
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  trackId: integer("track_id").notNull(),
  /** See Metrics in lib/player-rating.ts. */
  metrics: jsonb("metrics").notNull(),
  /** Data rating in tenths (10 = 1.0 ... 100 = 10.0), or null with a reason. */
  rating: integer("rating"),
  ratingParts: jsonb("rating_parts"),
  ratingReason: text("rating_reason"),
  ratingBasis: text("rating_basis"),
  /** Numbers that look wrong (tracking slipped, or the figure is linked to the wrong person). Kept for the club, never published. */
  needsReview: boolean("needs_review").notNull().default(false),
  reviewNote: text("review_note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  unique("analysis_player_stats_job_player_unique").on(t.jobId, t.playerId),
  index("analysis_player_stats_player_idx").on(t.playerId),
  index("analysis_player_stats_match_idx").on(t.matchId),
  check("analysis_player_stats_rating_chk", sql`${t.rating} is null or ${t.rating} between 10 and 100`),
  check("analysis_player_stats_where_chk", sql`${t.matchId} is not null or ${t.playedOn} is not null`),
]);

/** Moments the system found for a player (goals, shots, assists, key passes), rebuilt whenever the video's numbers are. Private to the player and their club. */
export const analysisMoments = pgTable("analysis_moments", {
  id: uuid("id").primaryKey().defaultRandom(),
  jobId: uuid("job_id").notNull().references(() => analysisJobs.id, { onDelete: "cascade" }),
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  trackId: integer("track_id").notNull(),
  kind: text("kind").notNull(), // goal | shot | assist | key_pass
  label: text("label").notNull(),
  note: text("note").notNull().default(""),
  startSec: real("start_sec").notNull(),
  endSec: real("end_sec").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  index("analysis_moments_player_idx").on(t.playerId),
  index("analysis_moments_job_idx").on(t.jobId),
  check("analysis_moments_len_chk", sql`${t.endSec} > ${t.startSec}`),
]);

/** A player questioning one of their video numbers. The coach answers; one open question per row of numbers. */
export const analysisChallenges = pgTable("analysis_challenges", {
  id: uuid("id").primaryKey().defaultRandom(),
  statId: uuid("stat_id").notNull().references(() => analysisPlayerStats.id, { onDelete: "cascade" }),
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  note: text("note").notNull(),
  status: text("status").notNull().default("open"), // open | answered
  reply: text("reply"),
  answeredBy: uuid("answered_by").references(() => users.id, { onDelete: "set null" }),
  answeredAt: timestamp("answered_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("analysis_challenges_one_open_idx").on(t.statId).where(sql`${t.status} = 'open'`),
  index("analysis_challenges_player_idx").on(t.playerId),
  check("analysis_challenges_status_chk", sql`${t.status} in ('open','answered')`),
  check("analysis_challenges_note_chk", sql`char_length(${t.note}) between 3 and 300`),
]);

export const analysisTags = pgTable("analysis_tags", {
  id: uuid("id").primaryKey().defaultRandom(),
  jobId: uuid("job_id").notNull().references(() => analysisJobs.id, { onDelete: "cascade" }),
  startSec: real("start_sec").notNull(),
  endSec: real("end_sec").notNull(),
  label: text("label").notNull(),
  note: text("note").notNull().default(""),
  /** The track the moment is about, if any. */
  trackId: integer("track_id"),
  /** Unguessable token for a public player link to just this clip. Null means not shared. */
  shareToken: text("share_token").unique(),
  /** Unguessable token for a player link that plays several clips in a row. Clips with the same token form one playlist. */
  playlistToken: text("playlist_token"),
  /** The player the coach sent the link to, shown at the top of the link page. */
  forPlayer: text("for_player"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("analysis_tags_job_idx").on(t.jobId, t.startSec), index("analysis_tags_playlist_idx").on(t.playlistToken)]);

/** A coach's own rating of a player's match, kept next to the system's rating so the weights can be tuned against coach opinion. */
export const analysisCoachRatings = pgTable("analysis_coach_ratings", {
  id: uuid("id").primaryKey().defaultRandom(),
  statId: uuid("stat_id").notNull().references(() => analysisPlayerStats.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  /** Tenths: 10 = 1.0 ... 100 = 10.0, the same scale as the system rating. */
  rating: integer("rating").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  unique("analysis_coach_ratings_stat_user_unique").on(t.statId, t.userId),
  check("analysis_coach_ratings_range_chk", sql`${t.rating} between 10 and 100`),
]);

/** A vacancy, trial, academy intake, talent-identification day or development programme a team publishes for players. */
export const opportunities = pgTable("opportunities", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  kind: text("kind").notNull(), // vacancy | trial | academy | talent_id | development
  title: text("title").notNull(),
  description: text("description").notNull(),
  /** Comma-separated positions wanted; empty means any. */
  positions: text("positions").notNull().default(""),
  ageMin: integer("age_min"),
  ageMax: integer("age_max"),
  gender: text("gender").notNull().default("mixed"), // men | women | mixed
  level: text("level").notNull(), // community | amateur | academy | semi_pro | professional
  city: text("city"),
  country: text("country"),
  /** The day of a trial or event. Null for an open vacancy. */
  eventDate: date("event_date"),
  deadline: date("deadline"),
  requirements: text("requirements").notNull().default(""),
  /** open | closed | filled | removed | flagged: flagged is held for a moderator and not shown. */
  status: text("status").notNull().default("open"),
  flagReason: text("flag_reason"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [
  index("opportunities_club_idx").on(t.clubId, t.status),
  index("opportunities_status_idx").on(t.status, t.kind),
  check("opportunities_kind_chk", sql`${t.kind} in ('vacancy','trial','academy','talent_id','development')`),
  check("opportunities_status_chk", sql`${t.status} in ('open','closed','filled','removed','flagged')`),
  check("opportunities_gender_chk", sql`${t.gender} in ('men','women','mixed')`),
]);

/** A player's interest or application for an opportunity, and how far it has got. One per player per opportunity. */
export const opportunityApplications = pgTable("opportunity_applications", {
  id: uuid("id").primaryKey().defaultRandom(),
  opportunityId: uuid("opportunity_id").notNull().references(() => opportunities.id, { onDelete: "cascade" }),
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  /** interest | submitted | viewed | shortlisted | trial_invited | trial_confirmed | discussion | agreed | registered | declined | rejected | withdrawn */
  status: text("status").notNull().default("submitted"),
  message: text("message"),
  /** Clips or analysed matches the player attached. */
  attachments: jsonb("attachments"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
}, (t) => [
  unique("opportunity_applications_unique").on(t.opportunityId, t.playerId),
  index("opportunity_applications_player_idx").on(t.playerId, t.status),
  index("opportunity_applications_opp_idx").on(t.opportunityId, t.status),
]);

/** The conversation between a player and the team about one application. Both sides can read it. */
export const applicationMessages = pgTable("application_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  applicationId: uuid("application_id").notNull().references(() => opportunityApplications.id, { onDelete: "cascade" }),
  senderUserId: uuid("sender_user_id").references(() => users.id, { onDelete: "set null" }),
  side: text("side").notNull(), // player | team
  body: text("body").notNull(),
  /** A status change recorded in the thread, e.g. "trial_invited". Null for a plain message. */
  statusChange: text("status_change"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("application_messages_app_idx").on(t.applicationId, t.createdAt), check("application_messages_side_chk", sql`${t.side} in ('player','team')`)]);

/** Two players connecting. Either side starts it; it only counts once accepted. */
export const playerConnections = pgTable("player_connections", {
  id: uuid("id").primaryKey().defaultRandom(),
  fromPlayerId: uuid("from_player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  toPlayerId: uuid("to_player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  status: text("status").notNull().default("requested"), // requested | accepted | declined
  createdAt: timestamp("created_at").notNull().defaultNow(),
  answeredAt: timestamp("answered_at"),
}, (t) => [
  index("player_connections_to_idx").on(t.toPlayerId, t.status),
  check("player_connections_status_chk", sql`${t.status} in ('requested','accepted','declined')`),
]);

/** A team asking GSN to verify it. Until approved, it can recruit only adults. */
export const teamVerificationRequests = pgTable("team_verification_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  requestedBy: uuid("requested_by").references(() => users.id, { onDelete: "set null" }),
  note: text("note").notNull(),
  status: text("status").notNull().default("pending"), // pending | approved | declined
  decidedBy: uuid("decided_by").references(() => users.id, { onDelete: "set null" }),
  decidedAt: timestamp("decided_at"),
  decisionNote: text("decision_note"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  uniqueIndex("team_verification_one_pending_idx").on(t.clubId).where(sql`${t.status} = 'pending'`),
  check("team_verification_status_chk", sql`${t.status} in ('pending','approved','declined')`),
]);

/** A player blocks a team, or a team blocks a player. Either side's block stops applications and messages between them. */
export const recruitmentBlocks = pgTable("recruitment_blocks", {
  playerId: uuid("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  clubId: uuid("club_id").notNull().references(() => clubs.id, { onDelete: "cascade" }),
  bySide: text("by_side").notNull(), // player | club
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [
  primaryKey({ name: "recruitment_blocks_pk", columns: [t.playerId, t.clubId, t.bySide] }),
  check("recruitment_blocks_side_chk", sql`${t.bySide} in ('player','club')`),
]);

/**
 * Where players come from and how far they get. Attribution (campaign, source) is stored only when the visitor accepted cookies;
 * without consent a row records just that the step happened. Nothing here is personal data beyond an optional user id.
 */
export const acquisitionEvents = pgTable("acquisition_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  event: text("event").notNull(), // landing_view | cta_click | player_registered | profile_completed | team_application
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  source: text("source"),
  medium: text("medium"),
  campaign: text("campaign"),
  content: text("content"),
  consented: boolean("consented").notNull().default(false),
  sentToMeta: boolean("sent_to_meta").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (t) => [index("acquisition_events_idx").on(t.event, t.createdAt), index("acquisition_events_campaign_idx").on(t.campaign, t.createdAt)]);
