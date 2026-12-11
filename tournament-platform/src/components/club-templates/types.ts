import type { RankedPlayer } from "@/lib/data";

export type SiteProps = {
  club: { name: string; slug: string; about: string | null; city: string | null; country: string | null; accent: string };
  squad: { id: string; name: string; position: string; shirtNumber: number | null; age: number }[];
  matches: { id: string; date: string; opponent: string; ours: number; theirs: number; confirmed: boolean }[];
  stars: RankedPlayer[];
  counts: { results: number; confirmed: number; players: number };
};

export const POS_LABEL: Record<string, string> = { GK: "Goalkeepers", DEF: "Defenders", MID: "Midfielders", FWD: "Forwards" };
export const POS_ORDER = ["GK", "DEF", "MID", "FWD"] as const;
export const fmtDate = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const place = (c: SiteProps["club"]) => [c.city, c.country].filter(Boolean).join(", ");
