import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { PayoutPanel } from "@/components/payouts/payout-panel";
import { PageHead } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { clubForTreasurer } from "@/lib/club-studio";

export const metadata: Metadata = { title: `Club money | ${BRAND.name}` };

export default async function Treasury() {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForTreasurer(user.id);
  if (!ctx) redirect("/login?next=/treasury");
  return (
    <>
      <PageHead title="Club money" sub={ctx.role === "finance" ? "What GSN holds for the club and every payout. You can pay out to the club's saved accounts; only the owner or an admin can change them." : "What GSN holds for the club and every payout."} />
      <PayoutPanel party={{ type: "club", id: ctx.club.id }} defaultCurrency={ctx.club.currency} canEditAccounts={ctx.role !== "finance"} />
    </>
  );
}
