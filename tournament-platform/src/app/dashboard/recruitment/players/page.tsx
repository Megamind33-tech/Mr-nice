import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { PageHead } from "@/components/workspace/ui";
import { FinderForm, FinderList } from "@/components/player-finder";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { clubForArea } from "@/lib/club-studio";
import { findPlayers } from "@/lib/recruitment-data";

export const metadata: Metadata = { title: `Find players | ${BRAND.name}` };

export default async function TeamFinder({ searchParams }: PageProps<"/dashboard/recruitment/players">) {
  await connection();
  const user = await getUser();
  const club = user && await clubForArea(user.id, "squad");
  if (!club) redirect("/login?next=/dashboard/recruitment/players");
  const sp = await searchParams;
  const g = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).slice(0, 60) : "");
  const v = { q: g("q"), position: g("position"), level: g("level"), place: g("place") };
  // "Verified teams only" players are shown only to a team GSN has verified.
  const rows = await findPlayers({ ...v, clubId: club.id, viewer: club.verifiedAt ? "verified_team" : "anonymous" });
  return (
    <>
      <PageHead title="Find players" sub={club.verifiedAt ? "Adult players who are open to a move and chose to be found by public or verified teams." : "Adult players who chose to be found by anyone. Get your team verified to also see players who only show to verified teams."} crumbs={[["Recruitment", "/dashboard/recruitment"]]} />
      <div className="mb-6"><FinderForm action="/dashboard/recruitment/players" v={v} /></div>
      <FinderList rows={rows} approach />
    </>
  );
}
