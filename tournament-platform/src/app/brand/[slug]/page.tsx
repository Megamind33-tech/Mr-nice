import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { BadgeCheck, Building2, CircleDollarSign, FileSignature, Handshake, Hourglass, LineChart, User } from "lucide-react";
import { brandFor, brandOffers, brandStats, discoverClubs, discoverPlayers } from "@/lib/brand-data";
import { compact } from "@/lib/sponsor";
import { money } from "@/lib/site-data";
import { inkFor } from "@/lib/form-guide";
import { Avatar, btnLime, Empty, OfferPill, Panel } from "@/components/workspace/ui";
import { Crest } from "@/components/scoreboard";
import { BRAND } from "@/lib/brand";
import crowd from "../../../../public/img/crowd-10463656.jpg";

export const metadata: Metadata = { title: `Sponsor overview | ${BRAND.name}` };

export default async function BrandOverview({ params }: PageProps<"/brand/[slug]">) {
  await connection(); // per-request data
  const { slug } = await params;
  const ctx = await brandFor(slug);
  if (!ctx) notFound();
  const b = `/brand/${slug}`;
  const [stats, offers, clubs, players] = await Promise.all([
    brandStats(ctx.brand.id), brandOffers(ctx.brand.id),
    discoverClubs(ctx.brand.id, { type: "clubs", sort: "followers" }, 6), discoverPlayers(ctx.brand.id, { type: "players", sort: "followers" }, 5),
  ]);
  const committed = stats.committed.length ? stats.committed.map((c) => money(c.cents, c.currency)) : ["0"];
  const decided = stats.live + stats.done + stats.declined;
  const tiles: [string, React.ReactNode, typeof Handshake, string][] = [
    ["Committed value", <span key="c" className="grid">{committed.map((m) => <span key={m}>{m}</span>)}</span>, CircleDollarSign, "Live and completed deals"],
    ["Live deals", stats.live, Handshake, "Accepted and running"],
    ["Awaiting reply", stats.sent, Hourglass, "Sent, not answered"],
    ["Completed", stats.done, BadgeCheck, `${stats.declined} declined`],
  ];
  return (
    <>
      {/* Sponsor hero: a stadium crowd as backdrop (decoration only, not a club), the brand's own logo and name. */}
      <section className="relative isolate overflow-hidden rounded-lg bg-[#14160f] text-white">
        <Image src={crowd} alt="" fill priority sizes="(min-width:1024px) 70vw, 100vw" className="-z-10 object-cover" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-r from-black/90 via-black/70 to-black/20" />
        <div className="flex flex-wrap items-end gap-5 px-5 pb-6 pt-12 sm:px-8 sm:pt-20">
          <Avatar name={ctx.brand.name} src={ctx.brand.logoKey ? `/media/${ctx.brand.logoKey}` : null} />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-white/70">Sponsor dashboard</p>
            <h1 className="font-[family-name:var(--font-display)] text-4xl font-bold leading-none sm:text-6xl">{ctx.brand.name}</h1>
            <p className="mt-2 text-sm text-white/75">{[ctx.brand.industry, ctx.brand.country].filter(Boolean).join(", ")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`${b}/players`} className="inline-flex h-10 items-center rounded-md bg-white/90 px-4 text-sm font-semibold text-black hover:bg-white">Find players</Link>
            <Link href={`${b}/clubs`} className="inline-flex h-10 items-center gap-2 rounded-md bg-[#c9f53b] px-4 text-sm font-semibold text-black"><FileSignature className="size-4" />New offer</Link>
          </div>
        </div>
      </section>

      <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">{tiles.map(([label, v, I, note]) => (
        <li key={label} className="rounded-lg border border-black/10 bg-white p-4">
          <I className="size-6 text-[#5c8a00]" aria-hidden />
          <p className="mt-3 font-[family-name:var(--font-display)] text-3xl font-bold leading-none tabular-nums">{v}</p>
          <p className="mt-1.5 text-sm font-semibold">{label}</p>
          <p className="text-xs text-black/55">{note}</p>
        </li>))}</ul>

      <section className="mt-8">
        <div className="mb-3 flex items-end justify-between gap-4">
          <h2 className="font-[family-name:var(--font-display)] text-3xl font-bold">Clubs to partner with</h2>
          <Link href={`${b}/clubs`} className="text-sm text-black/60 hover:text-black hover:underline">Browse all clubs</Link>
        </div>
        {clubs.length ? (
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">{clubs.map((c) => (
            <li key={c.id} className="flex flex-col overflow-hidden rounded-lg border border-black/10 bg-white">
              <div className="relative flex aspect-[4/3] items-center justify-center" style={{ background: c.accent, color: inkFor(c.accent) }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- the club's own uploaded cover */}
                {c.heroKey ? <img src={`/media/${c.heroKey}`} alt="" className="absolute inset-0 size-full object-cover" /> : <Crest side={{ name: c.name, accent: c.accent, logoKey: c.logoKey }} size={64} />}
              </div>
              <div className="flex flex-1 flex-col p-3">
                <p className="truncate text-sm font-semibold">{c.name}</p>
                <p className="truncate text-xs text-black/55">{[c.city, c.country].filter(Boolean).join(", ") || "Club"}</p>
                <p className="mt-2 text-xs tabular-nums text-black/60"><b className="text-black">{compact(c.followers)}</b> followers, {compact(c.views)} views</p>
                <Link href={`${b}/offers/new?club=${c.id}`} className="mt-3 inline-flex h-8 items-center justify-center rounded-md bg-[#c9f53b] text-xs font-semibold text-black">Make an offer</Link>
              </div>
            </li>))}</ul>
        ) : <p className="rounded-lg border border-black/10 bg-white p-6 text-center text-sm text-black/55">No clubs on GSN yet.</p>}
      </section>

      <div className="mt-8 grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Panel title="Recent offers" pad={false} action={<Link href={`${b}/offers`} className="text-sm text-black/60 hover:text-black hover:underline">All offers</Link>}>
          {offers.length ? (
            <div className="overflow-x-auto"><table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-black/50"><th className="px-4 py-2 font-medium">To</th><th className="px-2 py-2 font-medium">Offer</th><th className="hidden px-2 py-2 text-right font-medium sm:table-cell">Value</th><th className="px-4 py-2 font-medium">Status</th></tr></thead>
              <tbody className="divide-y divide-black/5">{offers.slice(0, 6).map(({ o, clubName, playerName, playerClub }) => (
                <tr key={o.id} className="hover:bg-black/[0.02]">
                  <td className="px-4 py-3"><span className="flex items-center gap-2">{o.clubId ? <Building2 className="size-4 shrink-0 text-black/40" /> : <User className="size-4 shrink-0 text-black/40" />}<span className="truncate">{clubName ?? `${playerName}, ${playerClub}`}</span></span></td>
                  <td className="px-2 py-3"><Link href={`${b}/offers/${o.id}`} className="font-semibold hover:underline">{o.title}</Link></td>
                  <td className="hidden px-2 py-3 text-right tabular-nums sm:table-cell">{money(o.amountCents, o.currency)}</td>
                  <td className="px-4 py-3"><OfferPill status={o.status} /></td>
                </tr>))}</tbody>
            </table></div>
          ) : <div className="p-4"><Empty title="No offers yet" body="Pick a club or player above, then send them an offer. They accept or decline here." action={<Link href={`${b}/clubs`} className={btnLime}><FileSignature className="size-4" />Start with clubs</Link>} /></div>}
        </Panel>
        <div className="grid min-w-0 grid-cols-1 content-start gap-6 [&>*]:min-w-0">
          <Panel title="Deal outcomes">
            {decided ? (<>
              <div className="flex h-3 overflow-hidden rounded-full bg-black/5" role="img" aria-label={`${stats.live} live, ${stats.done} completed, ${stats.declined} declined`}>
                <span className="bg-[#c9f53b]" style={{ width: `${(stats.live / decided) * 100}%` }} />
                <span className="border-l-2 border-white bg-[#14160f]" style={{ width: `${(stats.done / decided) * 100}%` }} />
                <span className="border-l-2 border-white bg-black/20" style={{ width: `${(stats.declined / decided) * 100}%` }} />
              </div>
              <ul className="mt-3 grid grid-cols-3 gap-2 text-sm">
                {([["Live", stats.live, "bg-[#c9f53b]"], ["Completed", stats.done, "bg-[#14160f]"], ["Declined", stats.declined, "bg-black/20"]] as const).map(([l, n, c]) => (
                  <li key={l}><span className="flex items-center gap-1.5 text-black/60"><span className={`size-2.5 rounded-sm ${c}`} />{l}</span><b className="tabular-nums">{n}</b></li>))}
              </ul>
            </>) : <p className="text-sm text-black/55">Outcomes appear once clubs and players answer your offers.</p>}
            <p className="mt-4 flex gap-2 border-t border-black/10 pt-3 text-xs text-black/55"><LineChart className="size-4 shrink-0" />Campaign reach and deliverable tracking are not built yet, so no performance figures are shown.</p>
          </Panel>
          <Panel title="Players with the most followers" pad={false} action={<Link href={`${b}/players`} className="text-sm text-black/60 hover:text-black hover:underline">Browse</Link>}>
            {players.length ? <ol className="divide-y divide-black/5">{players.map((p, i) => (
              <li key={p.id} className="flex items-center gap-3 px-4 py-2.5">
                <span className="w-4 text-xs tabular-nums text-black/40">{i + 1}</span>
                <Avatar name={p.name} src={p.photoKey ? `/media/${p.photoKey}` : null} round />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{p.name}</span><span className="block truncate text-xs text-black/55">{p.position}, {p.club}</span></span>
                <span className="text-xs tabular-nums text-black/60"><b className="text-black">{compact(p.followers)}</b> followers</span>
                <Link href={`${b}/offers/new?player=${p.id}`} className="rounded-md px-2 py-1 text-xs font-semibold text-black/70 ring-1 ring-black/15 hover:bg-black hover:text-white">Offer</Link>
              </li>))}</ol> : <p className="px-4 py-6 text-center text-sm text-black/55">Nobody to show yet.</p>}
          </Panel>
        </div>
      </div>
    </>
  );
}
