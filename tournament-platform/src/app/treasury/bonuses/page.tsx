import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { BonusDesk } from "@/components/bonuses/bonus-desk";
import { PageHead } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { clubForTreasurer } from "@/lib/club-studio";

export const metadata: Metadata = { title: `Player bonuses | ${BRAND.name}` };

export default async function TreasuryBonuses() {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForTreasurer(user.id);
  if (!ctx || !user) redirect("/login?next=/treasury/bonuses");
  return (
    <>
      <PageHead title="Player bonuses" sub="Pay win, appearance and other bonuses to your players through GSN, with a receipt for every payment." />
      <BonusDesk club={ctx.club} email={user.email} />
    </>
  );
}
