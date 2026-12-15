import type { Metadata } from "next";
import { connection } from "next/server";
import { MkHeader, MkFooter } from "@/components/marketing";
import { FinderForm, FinderList } from "@/components/player-finder";
import { BRAND } from "@/lib/brand";
import { findPlayers } from "@/lib/recruitment-data";

export const metadata: Metadata = { title: `Players open to a team | ${BRAND.name}` };
export const instant = false;

/** Public: only adult players who chose "anyone can see it". Never anyone under 18, never anyone hidden. */
export default async function FindPlayers({ searchParams }: PageProps<"/find-players">) {
  await connection();
  const sp = await searchParams;
  const g = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).slice(0, 60) : "");
  const v = { q: g("q"), position: g("position"), level: g("level"), place: g("place") };
  const rows = await findPlayers({ ...v, viewer: "anonymous" });
  return (
    <main className="mk bg-white text-black"><MkHeader />
      <section className="mx-auto max-w-3xl px-5 py-12">
        <h1 className="mk-h text-5xl">Players open to a team</h1>
        <p className="mt-3 text-black/70">Adult players who chose to be found. Under-18s are never listed.</p>
        <div className="mt-6"><FinderForm action="/find-players" v={v} /></div>
        <div className="mt-6"><FinderList rows={rows} /></div>
      </section><MkFooter /></main>
  );
}
