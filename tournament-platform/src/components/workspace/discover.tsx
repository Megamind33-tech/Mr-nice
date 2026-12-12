import Link from "next/link";
import { Star } from "lucide-react";
import { toggleShortlist } from "@/app/actions/brand";
import { discoverClubs, discoverPlayers, type DiscoverQuery } from "@/lib/brand-data";
import { packagesForClubs } from "@/lib/sponsorship-data";
import { compact } from "@/lib/sponsor";
import { ActButton, INPUT } from "./forms";
import { Avatar, btnGhost, btnPrimary, Empty, PageHead } from "./ui";

const POSITIONS = ["Goalkeeper", "Defender", "Midfielder", "Forward"];
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 60) || undefined;

export async function Discover({ slug, brandId, type, search }: { slug: string; brandId: string; type: "clubs" | "players"; search: Record<string, string | string[] | undefined> }) {
  const sort = one(search.sort);
  const f: DiscoverQuery = { type, q: one(search.q), country: one(search.country), position: one(search.position), team: one(search.team), sort: sort === "views" || sort === "newest" ? sort : "followers" };
  const b = `/brand/${slug}`;
  const rows = type === "clubs" ? await discoverClubs(brandId, f) : await discoverPlayers(brandId, f);
  const packs = type === "clubs" ? await packagesForClubs(rows.map((r) => r.id)) : new Map();
  const filtered = Boolean(f.q || f.country || f.position || f.team);
  return (
    <>
      <PageHead title={type === "clubs" ? "Find clubs" : "Find players"}
        sub={type === "clubs" ? "Clubs ranked by real followers and video views on the platform." : "Adult players only. Players under 18 are never shown to sponsors."} />
      <form className="mb-4 grid gap-2 rounded-lg border border-black/10 bg-white p-3 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end" role="search">
        <label className="grid gap-1 text-xs font-medium text-black/60 lg:w-64">Search<input name="q" defaultValue={f.q} placeholder={type === "clubs" ? "Club or city" : "Player or club"} className={INPUT} /></label>
        <label className="grid gap-1 text-xs font-medium text-black/60 lg:w-40">Country<input name="country" defaultValue={f.country} placeholder="Any" className={INPUT} /></label>
        {type === "players" && <>
          <label className="grid gap-1 text-xs font-medium text-black/60 lg:w-40">Position<select name="position" defaultValue={f.position ?? ""} className={INPUT}><option value="">Any</option>{POSITIONS.map((p) => <option key={p}>{p}</option>)}</select></label>
          <label className="grid gap-1 text-xs font-medium text-black/60 lg:w-36">Team<select name="team" defaultValue={f.team ?? ""} className={INPUT}><option value="">Any</option><option value="first">Men&apos;s first team</option><option value="women">Women</option></select></label>
        </>}
        <label className="grid gap-1 text-xs font-medium text-black/60 lg:w-40">Sort by<select name="sort" defaultValue={f.sort} className={INPUT}><option value="followers">Most followers</option><option value="views">Most video views</option><option value="newest">Newest</option></select></label>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-1"><button className={btnPrimary}>Apply</button>{filtered && <Link href={`${b}/${type}`} className={btnGhost}>Clear</Link>}</div>
      </form>
      <p className="mb-2 text-xs text-black/50">{rows.length === 60 ? "Showing the top 60. Narrow the search to see others." : `${rows.length} ${rows.length === 1 ? type.slice(0, -1) : type}`}</p>
      {!rows.length ? <Empty title={filtered ? "Nothing matches these filters" : `No ${type} yet`} body={filtered ? "Try a wider search or clear the filters." : undefined} action={filtered ? <Link href={`${b}/${type}`} className={btnGhost}>Clear filters</Link> : undefined} /> : (
        <div className="overflow-hidden rounded-lg border border-black/10 bg-white">
          <table className="w-full text-sm">
            <thead className="border-b border-black/10 bg-[#fafbf7] text-left text-xs text-black/55">
              <tr><th className="px-4 py-2.5 font-medium">{type === "clubs" ? "Club" : "Player"}</th>
                <th className="hidden px-4 py-2.5 font-medium md:table-cell">{type === "clubs" ? "Location" : "Club"}</th>
                <th className="px-4 py-2.5 text-right font-medium">Followers</th>
                <th className="hidden px-4 py-2.5 text-right font-medium sm:table-cell">Video views</th>
                <th className="hidden px-4 py-2.5 text-right font-medium lg:table-cell">{type === "clubs" ? "Players" : "Clips"}</th>
                <th className="px-4 py-2.5"><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {type === "clubs" ? (rows as Awaited<ReturnType<typeof discoverClubs>>).map((c) => (
                <Row key={c.id} slug={slug} kind="club" id={c.id} name={c.name} img={c.logoKey} sub={[c.city, c.country].filter(Boolean).join(", ") || "-"} href={`/clubs/${c.slug}`}
                  followers={c.followers} views={c.views} extra={c.players} shortlisted={c.shortlisted}
                  note={packs.get(c.id)?.length ? `${packs.get(c.id)!.length} sponsorship package${packs.get(c.id)!.length > 1 ? "s" : ""}` : undefined} />
              )) : (rows as Awaited<ReturnType<typeof discoverPlayers>>).map((p) => (
                <Row key={p.id} slug={slug} kind="player" id={p.id} name={p.name} img={p.photoKey} round sub={`${p.club}${p.country ? `, ${p.country}` : ""}`} tag={p.position} href={`/players/${p.id}`}
                  followers={p.followers} views={p.views} extra={p.clips} shortlisted={p.shortlisted} note={p.claimed ? undefined : "Offers go to the club"} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function Row({ slug, kind, id, name, img, round, sub, tag, href, followers, views, extra, shortlisted, note }: {
  slug: string; kind: "club" | "player"; id: string; name: string; img: string | null; round?: boolean; sub: string; tag?: string; href: string;
  followers: number; views: number; extra: number; shortlisted: boolean; note?: string;
}) {
  return (
    <tr className="hover:bg-black/[0.015]">
      <td className="px-4 py-2.5"><div className="flex items-center gap-3"><Avatar name={name} src={img ? `/media/${img}` : null} round={round} />
        <div className="min-w-0"><Link href={href} target="_blank" className="block truncate font-semibold hover:underline">{name}</Link>
          <span className="block truncate text-xs text-black/55">{tag ? `${tag}` : ""}<span className="md:hidden">{tag ? " · " : ""}{sub}</span>{note && <span className="text-black/40"> · {note}</span>}</span></div></div></td>
      <td className="hidden px-4 py-2.5 text-black/65 md:table-cell">{sub}</td>
      <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{compact(followers)}</td>
      <td className="hidden px-4 py-2.5 text-right tabular-nums text-black/70 sm:table-cell">{compact(views)}</td>
      <td className="hidden px-4 py-2.5 text-right tabular-nums text-black/70 lg:table-cell">{extra}</td>
      <td className="px-4 py-2.5"><div className="flex justify-end gap-1.5">
        <ActButton act={toggleShortlist.bind(null, slug, kind, id)} className={`inline-flex size-8 items-center justify-center rounded-md ring-1 ring-black/15 hover:bg-black/5 ${shortlisted ? "text-amber-500" : "text-black/40"}`}>
          <Star className={`size-4 ${shortlisted ? "fill-current" : ""}`} aria-hidden /><span className="sr-only">{shortlisted ? `Remove ${name} from shortlist` : `Add ${name} to shortlist`}</span>
        </ActButton>
        <Link href={`/brand/${slug}/offers/new?${kind}=${id}`} className="inline-flex h-8 items-center rounded-md bg-[#14160f] px-3 text-xs font-semibold text-white hover:bg-black">Send offer</Link>
      </div></td>
    </tr>
  );
}
