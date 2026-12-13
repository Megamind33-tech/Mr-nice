import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { TransferList } from "@/components/transfer-view";
import { ApproachInbox } from "@/components/approach-inbox";
import { Empty, PageHead } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { myPlayer } from "@/lib/player-studio";
import { playerTransfers } from "@/lib/talent-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Transfers | ${BRAND.name}` };

export default async function PlayerTransfersPage() {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/me");
  const rows = await playerTransfers(me.p.id);
  return (
    <>
      <PageHead title="Transfers" sub="When two clubs agree a move for you, it waits here for your answer. Nothing completes without your consent." />
      <div className="mb-6"><ApproachInbox playerId={me.p.id} freeAgent={!me.p.clubId} /></div>
      {rows.length ? <TransferList rows={rows} /> : <Empty title="No agreed moves" body="Offers show here once your club and the other club agree terms." />}
    </>
  );
}
