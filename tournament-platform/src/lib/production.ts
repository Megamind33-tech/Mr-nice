import { z } from "zod";

/**
 * Pure rules for the venue recording link. No database or server imports, so tests and the API share them.
 *
 * A device secret is "rpd_" + 43 base64url characters (32 random bytes). The platform stores only its SHA-256.
 */
export const DEVICE_SECRET_RE = /^rpd_[A-Za-z0-9_-]{43}$/;

/** Reads "Authorization: Bearer rpd_..." and returns the secret, or null. */
export function bearerSecret(header: string | null): string | null {
  const m = /^Bearer\s+(\S+)$/.exec(header?.trim() ?? "");
  return m && DEVICE_SECRET_RE.test(m[1]) ? m[1] : null;
}

export const STREAM_PATH_RE = /^[a-z0-9][a-z0-9_-]{0,39}$/;
export const CAMERA_KINDS = ["rtsp", "srt", "hdmi"] as const;

const iso = z.string().datetime({ offset: true });
export const heartbeatSchema = z.object({
  agentVersion: z.string().max(40).optional(),
  /** Device clock minus server clock, measured by the box from the round trip of the previous heartbeat. */
  clockOffsetMs: z.number().int().min(-86_400_000).max(86_400_000).optional(),
  cameras: z.array(z.object({
    cameraId: z.string().uuid(),
    online: z.boolean(),
    recording: z.boolean().default(false),
    fps: z.number().min(0).max(240).optional(),
    bitrateKbps: z.number().int().min(0).max(1_000_000).optional(),
    width: z.number().int().min(0).max(8192).optional(),
    height: z.number().int().min(0).max(8192).optional(),
    lastSegmentAt: iso.optional(),
    pendingUploads: z.number().int().min(0).max(10_000_000).default(0),
    freeDiskMb: z.number().int().min(0).optional(),
  })).max(32),
});
export type Heartbeat = z.infer<typeof heartbeatSchema>;

/** How long after the last report a camera or device counts as offline in the control room. */
export const STALE_AFTER_MS = 30_000;

export type CameraState = "offline" | "no_signal" | "live" | "recording" | "stale";
/** What the organiser sees for a camera, from its latest health row (or none). */
export function cameraState(h: { online: boolean; recording: boolean; reportedAt: Date } | null | undefined, now = new Date()): CameraState {
  if (!h) return "offline";
  if (now.getTime() - h.reportedAt.getTime() > STALE_AFTER_MS) return "stale";
  if (!h.online) return "no_signal";
  return h.recording ? "recording" : "live";
}

/** Session status flow. An ended or cancelled recording cannot be restarted: open a new session. */
const SESSION_FLOW: Record<string, readonly string[]> = {
  planned: ["recording", "cancelled"],
  recording: ["ended"],
  ended: [],
  cancelled: [],
};
export const canMoveSession = (from: string, to: string) => SESSION_FLOW[from]?.includes(to) ?? false;
export const nextSessionStatuses = (from: string) => SESSION_FLOW[from] ?? [];

export const MAX_SEGMENT_BYTES = 64 * 1024 * 1024;
export const segmentQuerySchema = z.object({
  session: z.string().uuid(),
  camera: z.string().uuid(),
  startedAt: iso,
  durationMs: z.coerce.number().int().min(1).max(60_000),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
});

/** Whether a piece of video starting at `at` belongs to a session (a little slack before the start for the first keyframe). */
export function segmentInSession(at: Date, s: { status: string; startedAt: Date | null; endedAt: Date | null }) {
  if (!s.startedAt || (s.status !== "recording" && s.status !== "ended")) return false;
  if (at.getTime() < s.startedAt.getTime() - 5_000) return false;
  return !s.endedAt || at.getTime() <= s.endedAt.getTime();
}

export const REPLAY_KINDS = ["goal", "chance", "save", "foul", "card", "corner", "other"] as const;
export const MAX_REPLAY_BYTES = 200 * 1024 * 1024;
export const replayQuerySchema = z.object({
  session: z.string().uuid(),
  camera: z.string().uuid(),
  kind: z.enum(REPLAY_KINDS),
  note: z.string().max(200).optional(),
  eventAt: iso,
  startedAt: iso,
  durationMs: z.coerce.number().int().min(1).max(300_000),
  partial: z.enum(["0", "1"]).default("0"),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
});

export const AI_KINDS = ["dangerous_attack", "shot", "goal", "save", "near_miss", "corner", "foul"] as const;
export const AI_DEFAULT_THRESHOLDS: Record<(typeof AI_KINDS)[number], number> = {
  dangerous_attack: 0.6, shot: 0.55, goal: 0.5, save: 0.5, near_miss: 0.5, corner: 0.6, foul: 0.65,
};
export const suggestionsSchema = z.object({
  items: z.array(z.object({
    id: z.string().uuid(),
    sessionId: z.string().uuid(),
    cameraId: z.string().uuid().nullable(),
    kind: z.enum(AI_KINDS),
    confidence: z.number().min(0).max(1),
    at: iso,
    why: z.string().min(1).max(300),
    model: z.string().min(1).max(80),
    status: z.enum(["pending", "accepted", "rejected"]),
    decidedAt: iso.nullable().optional(),
  })).max(200),
});

/**
 * Merging a suggestion's status from the box with the platform's. A decision is final: the first one wins.
 * Returns the status to store and whether the box must be told about a platform decision.
 */
export function mergeDecision(platform: { status: string; decidedVia: string | null } | undefined, box: string): { status: string; tellBox: boolean } {
  if (!platform || platform.status === "pending") return { status: box, tellBox: false };
  return { status: platform.status, tellBox: box === "pending" && platform.decidedVia === "platform" };
}
