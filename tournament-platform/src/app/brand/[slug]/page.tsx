import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Building2, FileSignature, User } from "lucide-react";
import { brandFor, brandOffers, brandStats, discoverClubs, discoverPlayers } from "@/lib/brand-data";
import { compact } from "@/lib/sponsor";
import { money } from "@/lib/site-data";
import { Avatar, btnGhost, btnLime, Empty, OfferPill, PageHead, Panel } from "@/components/workspace/ui";
import { Desk, Pipeline, StatRow } from "@/components/workspace/desk";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Sponsor overview | ${BRAND.name}` };

export default async function BrandOverview({ params }: PageProps<"/brand/[slug]">) {
  await connection(); // per-request data
  const { slug } = await params;
  const ctx = await brandFor(slug);
  if (!ctx) notFound();
  const b = `/brand/${slug}`;
  const [stats, offers, clubs, players] = await Promise.all([
    brandStats(ctx.brand.id), brandOffers(ctx.brand.id),
    discoverClubs(ctx.brand.id, { type: "clubs", sort: "followers" }, 5), discoverPlayers(ctx.brand.id, { type: "players", sort: "followers" }, 5),
  ]);
  const spend = stats.committed.length ? stats.committed.map((c) => money(c.cents, c.currency)).join(" + ") : "0";
  return (
    <>
      <PageHead title={`Welcome back, ${ctx.brand.name}`} sub="Find clubs and players, send offers and track your sponsorships."
        actions={<><Link href={`${b}/players`} className={btnGhost}>Find players</Link><Link href={`${b}/clubs`} className={btnLime}>Find clubs</Link></>} />
      <Desk heading="Your sponsorships"
        side={<>
          <div><p className="text-sm text-black/60">Committed</p><p className="font-[family-name:var(--font-display)] text-4xl font-bold leading-tight tabular-nums">{spend}</p><p className="text-xs text-black/50">Live and completed deals</p></div>
          <div className="flex flex-wrap gap-2"><Link href={`${b}/clubs`} className={btnLime}><FileSignature className="size-4" />New offer</Link><Link href={`${b}/offers`} className={btnGhost}>All offers</Link></div>
        </>}>
        <Pipeline stages={[
          { label: "Awaiting reply", n: stats.sent, href: `${b}/offers`, note: "Sent, not answered" },
          { label: "Live", n: stats.live, href: `${b}/offers`, hot: true, note: "Accepted and running" },
          { label: "Completed", n: stats.done, href: `${b}/offers` },
          { label: "Declined", n: stats.declined, href: `${b}/offers` },
        ]} />
      </Desk>
      <StatRow items={[["Offers sent", stats.total], ["On your shortlist", stats.shortlist]]} />
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Recent offers" pad={false} action={<Link href={`${b}/offers`} className="text-sm text-black/60 hover:text-black hover:underline">All offers</Link>}>
          {offers.length ? (
            <ul className="divide-y divide-black/5">{offers.slice(0, 6).map(({ o, clubName, playerName, playerClub }) => (
              <li key={o.id}><Link href={`${b}/offers/${o.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-black/[0.02]">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-[#eef0e7] text-black/50">{o.clubId ? <Building2 className="size-4" /> : <User className="size-4" />}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{o.title}</span>
                  <span className="block truncate text-xs text-black/55">{clubName ?? `${playerName} · ${playerClub}`}</span></span>
                <span className="hidden text-sm tabular-nums sm:block">{money(o.amountCents, o.currency)}</span><OfferPill status={o.status} />
              </Link></li>))}</ul>
          ) : <div className="p-4"><Empty title="No offers yet" body="Find a club or player that fits your brand, then send them an offer. They accept or decline here." action={<Link href={`${b}/clubs`} className={btnLime}><FileSignature className="size-4" />Start with clubs</Link>} /></div>}
        </Panel>
        <div className="grid min-w-0 content-start gap-6">
          <Panel title="Clubs with the most followers" pad={false} action={<Link href={`${b}/clubs`} className="text-sm text-black/60 hover:text-black hover:underline">Browse</Link>}>
            <Ranked rows={clubs.map((c) => ({ id: c.id, name: c.name, sub: [c.city, c.country].filter(Boolean).join(", ") || "Club", img: c.logoKey, followers: c.followers, views: c.views, href: `${b}/offers/new?club=${c.id}` }))} />
          </Panel>
          <Panel title="Players with the most followers" pad={false} action={<Link href={`${b}/players`} className="text-sm text-black/60 hover:text-black hover:underline">Browse</Link>}>
            <Ranked round rows={players.map((p) => ({ id: p.id, name: p.name, sub: `${p.position} · ${p.club}`, img: p.photoKey, followers: p.followers, views: p.views, href: `${b}/offers/new?player=${p.id}` }))} />
          </Panel>
        </div>
      </div>
    </>
  );
}

function Ranked({ rows, round }: { rows: { id: string; name: string; sub: string; img: string | null; followers: number; views: number; href: string }[]; round?: boolean }) {
  if (!rows.length) return <p className="px-4 py-6 text-center text-sm text-black/55">Nobody to show yet.</p>;
  return (
    <ol className="divide-y divide-black/5">{rows.map((r, i) => (
      <li key={r.id} className="flex items-center gap-3 px-4 py-2.5">
        <span className="w-4 text-xs tabular-nums text-black/40">{i + 1}</span>
        <Avatar name={r.name} src={r.img ? `/media/${r.img}` : null} round={round} />
        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{r.name}</span><span className="block truncate text-xs text-black/55">{r.sub}</span></span>
        <span className="text-right text-xs tabular-nums text-black/60"><b className="text-black">{compact(r.followers)}</b> followers<br />{compact(r.views)} views</span>
        <Link href={r.href} className="rounded-md px-2 py-1 text-xs font-semibold text-black/70 ring-1 ring-black/15 hover:bg-black hover:text-white">Offer</Link>
      </li>))}</ol>
  );
}
