import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { SiteSections, type SiteData } from "@/components/club-site/sections";
import { siteVars } from "@/components/club-site/site-theme";
import type { SiteClub } from "@/components/club-site/types";
import { PRESETS, starterDoc } from "@/lib/site/designs";

export const metadata: Metadata = { title: "Preset preview", robots: { index: false } };

const club: SiteClub = { id: "x", name: "Red Lions FC", slug: "red-lions", about: null, city: "Accra", country: "GH", accent: "#c9f53b", skin: "stadium", tagline: "Ours since 1998", logoKey: null, heroKey: null, email: null, phone: null, address: null, social: {} as SiteClub["social"], currency: "GHS", payInstructions: null };
const day = 864e5, now = Date.now();
const data: SiteData = {
  posts: [["Late winner seals the derby", "Match report", "stock:celebrate"], ["Academy trials open this month", "Club news", "stock:training"], ["New away kit unveiled", "Club news", "stock:fanshirt"], ["Women's team top the table", "Match report", "stock:women"]].map(([title, category, imageKey], i) => ({ id: "p" + i, title, category, body: "", imageKey, createdAt: new Date(now - i * day), excerpt: "Everything you need to know, straight from the club." })),
  events: [["Hearts of Oak", 3], ["Kotoko", 10], ["Dreams FC", 17]].map(([o, d], i) => ({ id: "e" + i, title: `Red Lions vs ${o}`, opponent: String(o), startsAt: new Date(now + Number(d) * day), venue: "Lions Park", priceCents: 500, soldOut: false })),
  results: [["Hearts of Oak", 2, 1], ["Kotoko", 0, 0], ["Dreams FC", 3, 1]].map(([o, a, b], i) => ({ id: "r" + i, date: new Date(now - (i + 1) * 7 * day).toISOString().slice(0, 10), opponent: String(o), ours: Number(a), theirs: Number(b), confirmed: true })),
  products: [], campaign: null, sponsors: [],
  squad: [["Kwame Mensah", "GK", 1, "stock:player"], ["Yaw Boateng", "DEF", 4, "stock:striker"], ["Kofi Adjei", "DEF", 5, "stock:celebrate"], ["Chola Banda", "MID", 8, "stock:goal"], ["Tendai Moyo", "MID", 10, "stock:team"], ["Sipho Dlamini", "FWD", 9, "stock:matchday"], ["Ama Owusu", "FWD", 11, "stock:crowd"], ["Musa Phiri", "DEF", 3, ""]].map(([name, position, n, photoKey], i) => ({ id: "s" + i, name: String(name), position: String(position), shirtNumber: Number(n), photoKey: photoKey ? String(photoKey) : null, team: "first", headline: "Club captain" })),
  bench: [["Coach Adu", "coach", null], ["Naledi Zulu", "team_manager", "Women"], ["Ben Tetteh", "coach", "Academy"], ["Efua Quaye", "media", null]].map(([name, role, team], i) => ({ id: "b" + i, name: String(name), role: String(role), team: team ? String(team) : null })),
  wall: { total: 1284, rows: ["Kojo A.", "Abena M.", "Nana Yaw", "Lerato", "Tariq", "Esi", "Chidi", "Zanele", "Femi", "Akosua"].map((name, i) => ({ no: i + 1, name })) },
  chatter: ["What a goal! Chills.", "See you all Saturday, bring a drum.", "Best atmosphere in the league, no debate."].map((body, i) => ({ id: "c" + i, body, name: ["Kojo A.", "Abena M.", "Tariq"][i], at: new Date(now - i * 3600e3) })),
  clubEvents: [],
};

export const instant = false; // read per request, like the report page

/** Renders one ready-made block on a sample club. Used only to make the library thumbnails, never in production. */
export default async function PresetPreview({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  if (process.env.NODE_ENV === "production") notFound();
  const { id } = await params;
  const preset = PRESETS.find((p) => p.id === id);
  if (!preset) notFound();
  const doc = starterDoc(preset.tone === "light" ? "editorial" : "cinematic", { name: club.name, accent: club.accent, tagline: club.tagline ?? "" });
  const section = preset.make();
  return (
    <div id="thumb" style={{ ...siteVars(doc.theme), background: "var(--ground)", color: "var(--ink)", width: 1280, minHeight: 560, display: "flex", flexDirection: "column", justifyContent: "center" }} className={doc.theme.grain ? "fx-grain-site" : ""}>
      <SiteSections page={{ id: "p", slug: "home", title: "Home", seoTitle: "", seoDescription: "", sections: [section] } as never} club={club} theme={doc.theme} data={data} edit />
    </div>
  );
}
