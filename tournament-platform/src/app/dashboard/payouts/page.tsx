import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { PayoutPanel } from "@/components/payouts/payout-panel";
import { PageHead } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { clubForUser } from "@/lib/club-studio";
import { visitorRegion } from "@/lib/region";

export const metadata: Metadata = { title: `Payouts | ${BRAND.name}` };

export default async function ClubPayouts() {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login?next=/dashboard/payouts");
  return (
    <>
      <PageHead title="Payouts" sub="What GSN holds for your club, where it is paid, and every payout. A payout counts as paid only when the payment provider confirms the transfer." />
      <PayoutPanel party={{ type: "club", id: ctx.club.id }} defaultCurrency={(await visitorRegion()).currency} />
    </>
  );
}
