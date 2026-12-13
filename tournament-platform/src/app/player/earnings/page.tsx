import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Handshake, Shirt } from "lucide-react";
import { MediaEarningsPanel } from "@/components/media-earnings-panel";
import { PageHead, Panel, Stat } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { myMerch, myPlayer, mySponsorship } from "@/lib/player-studio";
import { money } from "@/lib/site-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Earnings | ${BRAND.name}` };
const sum = (rows: { currency: string; cents: number }[]) => {
  const by = new Map<string, number>(); for (const r of rows) by.set(r.currency, (by.get(r.currency) ?? 0) + r.cents);
  return by.size ? [...by].map(([c, n]) => money(n, c)).join(" + ") : "0";
};

export default async function EarningsPage() {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/me");
  const [deals, merch] = await Promise.all([mySponsorship(me.p.id), myMerch(me.p.id)]);
  const agreed = deals.filter((d) => d.status !== "sent");
  const waiting = deals.filter((d) => d.status === "sent");
  return (
    <>
      <PageHead title="Earnings" sub="Money linked to your name on this platform." />
      <div className="grid gap-3 sm:grid-cols-2">
        <Stat label="Sponsorship agreed" value={sum(agreed)} icon={Handshake} hint={`${agreed.reduce((n, d) => n + d.n, 0)} live or completed deal(s) · ${waiting.reduce((n, d) => n + d.n, 0)} offer(s) waiting`} />
        <Stat label="Merch sales (to your club)" value={sum(merch.flatMap((m) => m.revenue))} icon={Shirt} hint={`${merch.reduce((n, m) => n + m.sold, 0)} items sold`} />
      </div>
      <Panel title="How you get paid" className="mt-6">
        <ul className="grid gap-2 text-sm text-black/75">
          <li><b>Sponsorship:</b> brands pay you as agreed in the offer. Payment happens outside the platform for now. <Link href="/offers" className="underline">See your offers</Link>.</li>
          <li><b>Merch:</b> shop sales are paid to your club. Your share is agreed with them.</li>
          <li><b>Views:</b> there is no payout per view yet. Views and followers make your channel more attractive to sponsors.</li>
        </ul>
      </Panel>
      <MediaEarningsPanel type="player" id={me.p.id} />
    </>
  );
}
