import { stockUrl } from "@/lib/site/stock";
import type { Social } from "@/lib/site-data";

export type SiteClub = {
  id: string; name: string; slug: string; about: string | null; city: string | null; country: string | null; accent: string; skin: string;
  tagline: string | null; logoKey: string | null; heroKey: string | null; email: string | null; phone: string | null; address: string | null;
  social: Social; currency: string; payInstructions: string | null; premium?: boolean; isExample?: boolean; heroFallback?: string;
};
export const img = (key: string | null | undefined, fallback: string) => (key ? stockUrl(key) ?? (key.startsWith("stock:") ? fallback : `/media/${key}`) : fallback);
export const STOCK = { hero: "/img/team.jpg", hero2: "/img/hero-striker.jpg", pitch: "/img/dust-pitch.jpg", training: "/img/training.jpg", women: "/img/womens-match.jpg", girl: "/img/girl-ball.jpg", player: "/img/player-ghana.jpg" };
export const longDate = (d: Date | string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const shortDate = (d: Date | string) => new Date(d).toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });
export const kickoff = (d: Date) => d.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "UTC" }) + " UTC";
export const TEAM_LABEL: Record<string, string> = { first: "Men's team", women: "Women's team", academy: "Academy" };
export const POS_LABEL: Record<string, string> = { GK: "Goalkeepers", DEF: "Defenders", MID: "Midfielders", FWD: "Forwards" };
