/** Player channel rules: pure, tested in tests/player.test.ts. */
import { z } from "zod";

export const SOCIAL_SITES = {
  instagram: ["Instagram", ["instagram.com"]],
  tiktok: ["TikTok", ["tiktok.com"]],
  x: ["X", ["x.com", "twitter.com"]],
  youtube: ["YouTube", ["youtube.com", "youtu.be"]],
  facebook: ["Facebook", ["facebook.com", "fb.com"]],
} as const;
export type SocialSite = keyof typeof SOCIAL_SITES;

/** A link is accepted only on its own site, over https, so a channel cannot point fans somewhere unexpected. */
export function socialOk(site: SocialSite, url: string) {
  if (!url) return true;
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase().replace(/^(www|m)\./, "");
    return u.protocol === "https:" && SOCIAL_SITES[site][1].some((d) => host === d || host.endsWith(`.${d}`));
  } catch { return false; }
}

export const channelSchema = z.object({
  headline: z.string().trim().max(80, "Keep the headline to 80 characters."),
  bio: z.string().trim().max(300, "Keep your bio to 300 characters."),
  photoKey: z.string().trim().regex(/^([\w./-]{1,200})?$/, "That photo could not be used. Upload it again."),
  pinnedClipId: z.string().trim().regex(/^([0-9a-f-]{36})?$/i, "Choose a clip from the list."),
  ...Object.fromEntries((Object.keys(SOCIAL_SITES) as SocialSite[]).map((k) => [k, z.string().trim().max(200).refine((v) => socialOk(k, v), `Enter your full ${SOCIAL_SITES[k][0]} link starting with https://, or leave it empty.`)])),
}) as unknown as z.ZodType<{ headline: string; bio: string; photoKey: string; pinnedClipId: string } & Record<SocialSite, string>>;

export function parsePlayerSocial(raw: string | null): Partial<Record<SocialSite, string>> {
  if (!raw) return {};
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(o).filter(([k, v]) => k in SOCIAL_SITES && typeof v === "string" && socialOk(k as SocialSite, v))) as Partial<Record<SocialSite, string>>;
  } catch { return {}; }
}

/** Share of plays watched to the end, as a whole percent, or null with no plays. */
export const watchThrough = (views: number, completions: number) => (views ? Math.min(100, Math.round((completions / views) * 100)) : null);
