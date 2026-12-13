import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { btnGhost, Empty, OfferPill, PageHead, Tabs } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { receivedOffers, recipientScope } from "@/lib/brand-data";
import { money } from "@/lib/site-data";
import { PLACEMENTS, type Placement } from "@/lib/sponsor";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Sponsorship offers | ${BRAND.name}` };

export default async function ReceivedOffers({ searchParams }: PageProps<"/offers">) {
  await connection();
  const user = await getUser();
  if (!user) return null;
  const [all, scope] = await Promise.all([receivedOffers(user.id), recipientScope(user.id)]);
  const tab = (await searchParams).show === "all" ? "all" : "open";
  const rows = tab === "all" ? all : all.filter((r) => r.o.status === "sent" || r.o.status === "accepted");
  const none = !scope.clubIds.length && !scope.playerIds.length && !scope.tournamentIds.length && !scope.competitionSeasonIds.length;
  return (
    <>
      <PageHead title="Sponsorship offers" sub="Offers brands sent you, and applications you sent to brands. Ask questions in the messages before anyone decides."
        actions={<Link href="/offers/brands" className={btnGhost}>Find sponsors</Link>} />
      {none ? <Empty title="Nothing to sponsor yet" body="Offers arrive here once you run a club, a tournament or an association competition, or have claimed your player profile." /> : <>
        <Tabs items={[{ href: "/offers", label: "Needs attention", on: tab === "open", count: all.filter((r) => r.o.status === "sent" || r.o.status === "accepted").length }, { href: "/offers?show=all", label: "All", on: tab === "all", count: all.length }]} />
        {!rows.length ? <Empty title="No offers here" body="When a brand sends an offer you get a notification and it appears here. You can also apply to brands yourself." action={<Link href="/offers/brands" className={btnGhost}>Find sponsors</Link>} /> : (
          <ul className="grid gap-3">{rows.map(({ o, brandName, brandIndustry, brandVerified, clubName, playerName, eventName, messages }) => (
            <li key={o.id}><Link href={`/offers/${o.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-black/10 bg-white p-4 hover:border-black/30">
              <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="font-semibold">{o.title}</span><OfferPill status={o.status} />{o.origin === "recipient" && <span className="rounded-full bg-[#eef0e7] px-2 py-0.5 text-xs font-medium">{o.status === "sent" ? "Your application · waiting for the brand" : "Your application"}</span>}</div>
                <p className="mt-0.5 text-sm text-black/60">{o.origin === "recipient" ? `${clubName ?? eventName ?? playerName} → ${brandName} · ${brandIndustry}` : `${brandName}${brandVerified ? " (verified by GSN)" : ""} · ${brandIndustry} → ${clubName ?? eventName ?? playerName}`}</p>
                <p className="mt-1 text-xs text-black/50">{(o.placements as Placement[]).map((p) => PLACEMENTS[p]).join(", ")} · {o.startsOn} to {o.endsOn}{messages ? ` · ${messages} message${messages > 1 ? "s" : ""}` : ""}</p></div>
              <p className="text-lg font-bold tabular-nums">{money(o.amountCents, o.currency)}</p>
            </Link></li>))}</ul>
        )}
      </>}
    </>
  );
}
