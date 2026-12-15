import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { GrowthSections } from "@/components/growth";
import { PageHead } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { myPlayer } from "@/lib/player-studio";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `My growth | ${BRAND.name}` };

export default async function PlayerGrowth() {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/me");
  return (
    <>
      <PageHead title="My growth" sub="Your match record by season, the tests and coach reports your club recorded, and how your audience grows. Tests and reports are private to you, your club and your agent." />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6"><GrowthSections playerId={me.p.id} privateData video /></div>
    </>
  );
}
