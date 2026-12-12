import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { TransferList } from "@/components/transfer-view";
import { btnLime, Empty, PageHead, Tabs } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { clubTransfers } from "@/lib/talent-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Transfers | ${BRAND.name}` };

export default async function ClubTransfers({ searchParams }: PageProps<"/dashboard/transfers">) {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login");
  const tab = (await searchParams).tab;
  const all = await clubTransfers(ctx.club.id);
  const open = (s: string) => s === "negotiating" || s === "agreed";
  const rows = all.filter(({ o }) => tab === "in" ? o.buyerClubId === ctx.club.id && open(o.status) : tab === "out" ? o.sellerClubId === ctx.club.id && open(o.status) : tab === "closed" ? !open(o.status) : open(o.status));
  const d = "/dashboard/transfers";
  return (
    <>
      <PageHead title="Transfers" sub="Offers you made and offers for your players. Clubs take turns to accept, counter or decline; the player agrees before the move completes. Fees are paid between the clubs."
        actions={<Link href="/transfers" className={btnLime}>Transfer market</Link>} />
      <Tabs items={[
        { href: d, label: "Open", on: !tab, count: all.filter(({ o }) => open(o.status)).length },
        { href: `${d}?tab=in`, label: "Buying", on: tab === "in" }, { href: `${d}?tab=out`, label: "Selling", on: tab === "out" }, { href: `${d}?tab=closed`, label: "Closed", on: tab === "closed" },
      ]} />
      {rows.length ? <TransferList rows={rows} clubId={ctx.club.id} /> : <Empty title="Nothing here" body="Make an offer from a player's profile in the transfer market. Open your own players to offers on the Squad page." action={<Link href="/dashboard/squad" className="text-sm underline">Go to squad</Link>} />}
    </>
  );
}
