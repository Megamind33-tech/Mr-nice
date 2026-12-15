import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { LEVELS, POSITIONS, ageFrom } from "@/lib/player-onboarding-options";
import { myPlayer } from "@/lib/player-studio";
import { findOpportunities } from "@/lib/recruitment-data";
import { OPP_KINDS, TEAM_KINDS } from "@/lib/recruitment";

export const metadata: Metadata = { title: `Find a team | ${BRAND.name}` };
const field = "h-11 w-full min-w-0 rounded-md border border-black/15 bg-white px-3 text-sm";

export default async function FindTeam({ searchParams }: PageProps<"/player/find-team">) {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/join/player?next=/player/find-team");
  const sp = await searchParams;
  const g = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).slice(0, 80) : "");
  const age = ageFrom(me.p.dateOfBirth);
  const f = { q: g("q"), kind: g("kind"), position: g("position"), level: g("level"), place: g("place"), gender: g("gender"), age: g("fit") ? age : null, minor: age < 18 };
  const rows = await findOpportunities(f, me.p.id);
  return (
    <>
      <PageHead title="Find your next team" sub="Real opportunities published by teams. Free to browse and free to apply: nobody may charge you to be seen, tried out or signed." />
      <Panel className="mb-6">
        <form className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4" action="/player/find-team">
          <label className="grid gap-1 text-sm">Search<input name="q" defaultValue={f.q} className={field} placeholder="Team or keyword" /></label>
          <label className="grid gap-1 text-sm">Place<input name="place" defaultValue={f.place} className={field} placeholder="City or country" /></label>
          <label className="grid gap-1 text-sm">Position<select name="position" defaultValue={f.position} className={field}><option value="">Any</option>{POSITIONS.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label className="grid gap-1 text-sm">Level<select name="level" defaultValue={f.level} className={field}><option value="">Any</option>{Object.entries(LEVELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label className="grid gap-1 text-sm">Kind<select name="kind" defaultValue={f.kind} className={field}><option value="">Any</option>{Object.entries(OPP_KINDS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label className="grid gap-1 text-sm">Football<select name="gender" defaultValue={f.gender} className={field}><option value="">Any</option><option value="men">Men&apos;s</option><option value="women">Women&apos;s</option></select></label>
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="fit" value="1" defaultChecked={!!f.age} className="size-4" />Only my age ({age})</label>
          <div className="flex items-end"><button className="h-11 w-full rounded-md bg-[#14160f] px-4 text-sm font-semibold text-white" type="submit">Search</button></div>
        </form>
      </Panel>
      {rows.length === 0 ? <Empty title="Nothing matches yet" body="Teams publish opportunities as they recruit. Try widening the search, and set yourself as open on the movement page so teams can find you." action={<Link href="/player/movement" className="text-sm underline">Set my availability</Link>} /> : (
        <ul className="grid min-w-0 gap-3">{rows.map((r) => (
          <li key={r.o.id}><Link href={`/player/find-team/${r.o.id}`} className="block min-w-0 rounded-lg border border-black/10 bg-white p-4 hover:border-black/40">
            <div className="flex flex-wrap items-center gap-2 text-xs"><span className="rounded-full bg-black/5 px-2 py-0.5">{OPP_KINDS[r.o.kind as keyof typeof OPP_KINDS]}</span><span className="rounded-full bg-black/5 px-2 py-0.5">{TEAM_KINDS[r.clubKind as keyof typeof TEAM_KINDS] ?? "Club"}</span>{r.verified ? <span className="rounded-full bg-[#c9f53b]/60 px-2 py-0.5 font-semibold">Verified by GSN</span> : <span className="rounded-full bg-amber-100 px-2 py-0.5">Not verified yet</span>}</div>
            <h3 className="mt-2 break-words font-semibold">{r.o.title}</h3>
            <p className="break-words text-sm text-black/70">{r.club} · {[r.o.city, r.o.country].filter(Boolean).join(", ") || "Location not given"} · {r.o.positions.replaceAll(",", ", ") || "All positions"}{r.o.ageMin != null || r.o.ageMax != null ? ` · ages ${r.o.ageMin ?? "any"}–${r.o.ageMax ?? "any"}` : ""}</p>
            {(r.o.deadline || r.o.eventDate) && <p className="mt-1 text-xs text-black/60">{r.o.eventDate ? `Date ${r.o.eventDate}` : ""}{r.o.eventDate && r.o.deadline ? " · " : ""}{r.o.deadline ? `Apply by ${r.o.deadline}` : ""}</p>}
          </Link></li>))}</ul>)}
    </>
  );
}
