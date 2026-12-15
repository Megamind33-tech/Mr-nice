import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { PageHead } from "@/components/workspace/ui";
import { ProfileEditForm } from "./edit-form";
import { getUser } from "@/lib/auth";
import { myPlayer } from "@/lib/player-studio";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `My football profile | ${BRAND.name}` };

export default async function MyProfile() {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/join/player");
  const p = me.p, prefs = (p.contactPrefs as { inApp?: boolean; email?: boolean } | null) ?? {};
  const initial = {
    name: p.name, dateOfBirth: p.dateOfBirth, gender: p.gender ?? "", nationality: p.nationality ?? "", locationCity: p.locationCity ?? "", locationCountry: p.locationCountry ?? "",
    position: p.position, altPositions: (p.altPositions ?? "").split(",").filter(Boolean), preferredFoot: p.preferredFoot ?? "", heightCm: p.heightCm?.toString() ?? "",
    playingStatus: p.playingStatus ?? "", playingLevel: p.playingLevel ?? "", currentTeamName: p.currentTeamName ?? "", previousTeams: (p.previousTeams as { name: string; from?: number; to?: number }[] | null) ?? [],
    experienceYears: p.experienceYears?.toString() ?? "", achievements: p.achievements ?? "", aspirations: p.aspirations ?? "", contactInApp: prefs.inApp ?? true, contactEmail: prefs.email ?? false, photoKey: p.photoKey,
  };
  return (
    <>
      <PageHead title="My football profile" sub="What teams see about you. Everything you write here is marked player-submitted until it is verified." />
      <div className="min-w-0 max-w-2xl"><ProfileEditForm initial={initial} /></div>
    </>
  );
}
