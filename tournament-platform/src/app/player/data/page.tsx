import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Empty, PageHead } from "@/components/workspace/ui";
import { PlayerDataProfile } from "@/components/analysis/player-data-profile";
import { getUser } from "@/lib/auth";
import { myPlayer } from "@/lib/player-studio";
import { getPlayerAnalysis } from "@/lib/analysis-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `My game data | ${BRAND.name}` };

/**
 * The player's own measured numbers: every match and every training session on video, with the evidence behind each
 * rating. It lives in the studio rather than on the public profile, so it works for a hidden player or an under-18
 * who is not yet public, and it is the only place a player sees their training.
 */
export default async function PlayerData() {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/me");
  const measured = await getPlayerAnalysis(me.p.id, { all: true });
  const usable = measured?.lines.some((l) => l.metrics.seconds >= 300) ?? false;
  return (
    <>
      <PageHead title="My game data" sub="Your speed, distance, work rate and rating from match and training video, with the evidence behind each number. Match numbers also appear on your public profile. Training numbers are only ever visible to you and your club." />
      {measured && usable ? (
        <PlayerDataProfile lines={measured.lines} squadMPerMin={measured.squadMPerMin} firstName={me.p.name.split(" ")[0]} clubView own />
      ) : (
        <Empty title="No numbers yet" body="Your numbers appear after your club uploads a match or training video, finishes the analysis and links you to your figure in the video. You need at least five minutes on the pitch in a video for a rating. Ask your coach if a video you played in has not shown up." />
      )}
    </>
  );
}
