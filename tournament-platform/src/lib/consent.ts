/** Cookie names and parsing shared by the banner (browser) and the server. No Node imports. */
export const CONSENT_COOKIE = "gsn_consent"; // granted | denied
export const ATTR_COOKIE = "gsn_attr"; // utm values, set only after consent
export type Attribution = { source?: string; medium?: string; campaign?: string; content?: string };
export const EVENTS = ["landing_view", "cta_click", "player_registered", "profile_completed", "team_application"] as const;
export type AcqEvent = (typeof EVENTS)[number];

const clean = (v: unknown) => (typeof v === "string" && /^[\w .:@+\-]{1,80}$/.test(v) ? v : undefined);
export function readAttribution(raw: string | undefined | null): Attribution {
  if (!raw) return {};
  try { const o = JSON.parse(decodeURIComponent(raw)); return { source: clean(o.source), medium: clean(o.medium), campaign: clean(o.campaign), content: clean(o.content) }; } catch { return {}; }
}
export function fromQuery(q: URLSearchParams): Attribution | null {
  const a = { source: clean(q.get("utm_source")), medium: clean(q.get("utm_medium")), campaign: clean(q.get("utm_campaign")), content: clean(q.get("utm_content")) };
  return a.source || a.medium || a.campaign || a.content ? a : null;
}
