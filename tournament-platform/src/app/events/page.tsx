import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { SiteHeader } from "@/components/site-header";
import { sportsList, upcomingEvents } from "@/lib/events";
import { EVENT_KINDS, groupByDay, type EventKind } from "@/lib/event-rules";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Events | ${BRAND.name}`, description: "Fixtures, tournaments, live streams and ticketed matches coming up." };

export default function Events({ searchParams }: PageProps<"/events">) {
  return (
    <div className="min-h-screen bg-[#f5f6f1] text-black"><SiteHeader />
      <main className="mx-auto max-w-5xl px-5 py-10">
        <h1 className="mk-h text-5xl md:text-6xl">Events</h1>
        <p className="mt-2 max-w-2xl text-black/65">Everything coming up across the network: association fixtures, club tournaments, live streams and matches with tickets on sale.</p>
        <Suspense fallback={<p className="mt-8 text-black/60">Loading events...</p>}><Body searchParams={searchParams} /></Suspense>
      </main>
    </div>
  );
}

const dayLabel = (d: string | null) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }) : "Date to be confirmed");
const time = (w: string | null) => (w && w.length > 10 ? w.slice(11, 16) : "");

async function Body({ searchParams }: { searchParams: PageProps<"/events">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).slice(0, 60) : "");
  const kind = one("kind") in EVENT_KINDS ? (one("kind") as EventKind) : undefined;
  const sports = await sportsList();
  const sport = sports.some((s) => s.slug === one("sport")) ? one("sport") : undefined;
  const days = one("days") === "7" ? 7 : one("days") === "90" ? 90 : 30;
  const q = one("q") || undefined;
  const groups = groupByDay(await upcomingEvents({ kind, sport, q, days }));
  const sel = "rounded-md border border-black/15 bg-white px-3 py-2 text-sm";
  return (
    <>
      <form className="mt-6 flex flex-wrap gap-2" role="search">
        <label className="sr-only" htmlFor="ek">Type</label><select id="ek" name="kind" defaultValue={kind ?? ""} className={sel}><option value="">Everything</option>{Object.entries(EVENT_KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <label className="sr-only" htmlFor="es">Sport</label><select id="es" name="sport" defaultValue={sport ?? ""} className={sel}><option value="">All sports</option>{sports.map((s) => <option key={s.slug} value={s.slug}>{s.name}</option>)}</select>
        <label className="sr-only" htmlFor="ed">When</label><select id="ed" name="days" defaultValue={String(days)} className={sel}><option value="7">Next 7 days</option><option value="30">Next 30 days</option><option value="90">Next 90 days</option></select>
        <label className="sr-only" htmlFor="eq">Search</label><input id="eq" name="q" defaultValue={q} placeholder="Team, competition or place" className={sel} />
        <button className="rounded-md bg-black px-4 py-2 text-sm font-semibold text-white">Show</button>
      </form>
      {!groups.length ? <div className="mt-10 text-black/60"><p>{kind || sport || q ? "Nothing matches. Try fewer filters or a longer period." : "Nothing scheduled yet."}</p><p className="mt-2"><Link href="/tournaments/new" className="underline">Run a tournament</Link> · <Link href="/organisers/register" className="underline">Register an association</Link></p></div> : (
        <div className="mt-8 grid gap-8">{groups.map((g) => (
          <section key={g.day ?? "tbc"} aria-label={dayLabel(g.day)}>
            <h2 className="mk-h text-2xl">{dayLabel(g.day)}</h2>
            <ul className="mt-3 divide-y divide-black/10 border border-black/10 bg-white">{g.rows.map((e) => (
              <li key={`${e.kind}-${e.id}`}><Link href={e.href} className="grid gap-1 px-4 py-3 hover:bg-black/[0.03] sm:grid-cols-[4rem_1fr_auto] sm:items-baseline">
                <span className="text-sm tabular-nums text-black/55">{time(e.when) || "–"}</span>
                <span><span className="font-semibold">{e.title}</span>{e.detail && <span className="ml-2 text-sm text-black/60">{e.detail}</span>}{e.place && <span className="block text-xs text-black/50">{e.place}</span>}</span>
                <span className="text-xs uppercase tracking-wide text-black/50">{EVENT_KINDS[e.kind]}</span></Link></li>))}</ul>
          </section>))}</div>)}
    </>
  );
}
