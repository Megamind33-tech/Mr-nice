/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowRight, Ticket } from "lucide-react";
import { Cta, D, FixtureCard, NewsCard, PlayerCard, ProductCard, SectionTitle, SponsorWall, Wrap, href } from "./blocks";
import { STOCK, img, kickoff, longDate, type SiteClub } from "./types";
import type { SkinId } from "./theme";
import { money } from "@/lib/site-data";

type Row<T> = T;
export type HomeData = {
  club: SiteClub; skin: SkinId;
  posts: Row<{ id: string; title: string; category: string; body: string; imageKey: string | null; createdAt: Date }>[];
  events: Row<{ id: string; title: string; opponent: string | null; startsAt: Date; venue: string | null; priceCents: number; soldOut: boolean }>[];
  results: { id: string; date: string; opponent: string; ours: number; theirs: number; confirmed: boolean }[];
  products: { id: string; name: string; priceCents: number; imageKey: string | null }[];
  squad: { id: string; name: string; position: string; shirtNumber: number | null; photoKey: string | null }[];
  sponsors: { id: string; name: string; url: string | null; logoKey: string | null }[];
  campaign: { id: string; title: string; description: string } | null;
};

const Empty = ({ children }: { children: React.ReactNode }) => <p className="border border-dashed p-8 text-center" style={{ borderColor: "var(--line)", color: "var(--muted)" }}>{children}</p>;
const Section = ({ children, alt }: { children: React.ReactNode; alt?: boolean }) => <section className="py-16" style={alt ? { background: "color-mix(in srgb, var(--ground) 88%, #000)" } : undefined}><Wrap>{children}</Wrap></section>;

function News({ d, n = 4 }: { d: HomeData; n?: number }) {
  return <Section><SectionTitle skin={d.skin} href={href(d.club, "/news")} center={d.skin === "stadium"}>Latest news</SectionTitle>
    {d.posts.length ? <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{d.posts.slice(0, n).map((p) => <NewsCard key={p.id} club={d.club} skin={d.skin} post={p} />)}</div> : <Empty>The club has not published any stories yet.</Empty>}</Section>;
}
function Fixtures({ d }: { d: HomeData }) {
  return <Section alt><SectionTitle skin={d.skin} href={href(d.club, "/tickets")} cta="All tickets" center={d.skin === "stadium"}>Fixtures and tickets</SectionTitle>
    {d.events.length ? <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{d.events.slice(0, 3).map((e) => <FixtureCard key={e.id} club={d.club} skin={d.skin} ev={e} />)}</div> : <Empty>Upcoming matches and ticket sales will be listed here.</Empty>}</Section>;
}
function Results({ d }: { d: HomeData }) {
  if (!d.results.length) return null;
  return <Section><SectionTitle skin={d.skin} center={d.skin === "stadium"}>Results</SectionTitle>
    <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">{d.results.slice(0, 6).map((r) => (
      <li key={r.id}><Link href={`/matches/${r.id}`} className="flex items-center gap-4 p-4 transition hover:brightness-110" style={{ background: "var(--card)", color: "var(--card-ink)", borderLeft: "4px solid var(--accent)" }}>
        <span style={D(d.skin)} className="text-4xl">{r.ours}-{r.theirs}</span><span className="flex-1"><b className="block">vs {r.opponent}</b><span className="text-xs opacity-60">{longDate(r.date)}</span></span>{r.confirmed && <span className="px-2 py-0.5 text-[10px] font-bold uppercase" style={{ background: "var(--accent)", color: "var(--on-accent)" }}>Confirmed</span>}</Link></li>))}</ul></Section>;
}
function Team({ d }: { d: HomeData }) {
  return <Section alt><SectionTitle skin={d.skin} href={href(d.club, "/team")} cta="Full squad" center={d.skin === "stadium"}>The team</SectionTitle>
    {d.squad.length ? <div className="grid grid-cols-2 gap-5 md:grid-cols-4 lg:grid-cols-5">{d.squad.slice(0, 5).map((p) => <PlayerCard key={p.id} skin={d.skin} p={p} />)}</div> : <Empty>The squad will appear here once the club adds its players.</Empty>}</Section>;
}
function Shop({ d }: { d: HomeData }) {
  return <Section><SectionTitle skin={d.skin} href={href(d.club, "/shop")} cta="Visit shop" center={d.skin === "stadium"}>Club shop</SectionTitle>
    {d.products.length ? <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">{d.products.slice(0, 4).map((p) => <ProductCard key={p.id} club={d.club} skin={d.skin} p={p} />)}</div> : <Empty>Jerseys and club merchandise will be sold here.</Empty>}</Section>;
}
function Support({ d }: { d: HomeData }) {
  return <Cta skin={d.skin} title={d.campaign?.title ?? "Back the club"} text={d.campaign ? d.campaign.description.slice(0, 140) + (d.campaign.description.length > 140 ? "..." : "") : `Every donation helps ${d.club.name} train, travel and grow.`} to={href(d.club, "/support")} label="Donate" />;
}

function Hero({ d, tall }: { d: HomeData; tall?: boolean }) {
  const { club, skin } = d;
  return (
    <section className={`relative isolate flex items-center justify-center overflow-hidden text-center text-white ${tall ? "min-h-[78vh]" : "min-h-[62vh]"}`}>
      <img src={img(club.heroKey, club.heroFallback ?? STOCK.hero)} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" />
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,.35),rgba(0,0,0,.8))]" />
      <div className="px-5 py-20">
        <h1 style={{ ...D(skin), textShadow: "0 4px 30px rgba(0,0,0,.6)" }} className="text-6xl leading-[.95] sm:text-8xl md:text-[9rem]">{club.name}</h1>
        {club.tagline && <p className="mx-auto mt-5 max-w-2xl text-xl text-white/85">{club.tagline}</p>}
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Link href={href(club, "/tickets")} style={{ ...D(skin), background: "var(--accent)", color: "var(--on-accent)" }} className="inline-flex items-center gap-2 px-8 py-4 text-xl"><Ticket className="size-5" /> Tickets</Link>
          <Link href={href(club, "/shop")} style={D(skin)} className="border-2 border-white px-8 py-[14px] text-xl transition hover:bg-white hover:text-black">Shop</Link>
        </div>
      </div>
    </section>
  );
}

export function StadiumHome(d: HomeData) {
  return <>
    <Hero d={d} tall />
    <div className="bg-white py-5 text-center text-black"><p style={D("stadium")} className="px-5 text-3xl md:text-5xl">{d.club.tagline ?? `We are ${d.club.name}.`}</p></div>
    <News d={d} /><Fixtures d={d} /><Results d={d} /><Team d={d} /><Shop d={d} /><Support d={d} /><SponsorWall sponsors={d.sponsors} skin="stadium" />
  </>;
}

export function BroadcastHome(d: HomeData) {
  const { club, posts, results, events } = d;
  const lead = posts[0], side = posts.slice(1, 3), strip = posts.slice(3, 7);
  const next = events[0];
  return <>
    <section style={{ background: "var(--ground)" }} className="py-8 md:py-10">
      <Wrap className="grid gap-5 lg:grid-cols-[1.7fr_1fr_1fr]">
        <Link href={lead ? href(club, `/news/${lead.id}`) : href(club, "/news")} className="group relative isolate flex min-h-[420px] items-end overflow-hidden text-white lg:row-span-1">
          <img src={img(lead?.imageKey ?? club.heroKey, club.heroFallback ?? STOCK.hero)} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
          <div className="p-6 md:p-8"><span className="px-3 py-1 text-xs font-bold uppercase tracking-widest" style={{ background: "var(--accent)", color: "var(--on-accent)" }}>{lead?.category ?? "Welcome"}</span>
            <h1 style={D("broadcast")} className="mt-3 text-4xl leading-none md:text-6xl">{lead?.title ?? club.name}</h1>{!lead && club.tagline && <p className="mt-2 text-lg text-white/85">{club.tagline}</p>}</div>
        </Link>
        <div className="grid gap-5 lg:grid-rows-2">
          {[0, 1].map((i) => side[i] ? (
            <Link key={side[i].id} href={href(club, `/news/${side[i].id}`)} className="group relative isolate flex min-h-[200px] items-end overflow-hidden text-white">
              <img src={img(side[i].imageKey, i ? STOCK.training : STOCK.pitch)} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover transition duration-700 group-hover:scale-105" /><div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 to-transparent" />
              <div className="p-4"><span className="text-[11px] font-bold uppercase tracking-widest opacity-80">{side[i].category}</span><h3 style={D("broadcast")} className="text-xl leading-tight">{side[i].title}</h3></div></Link>
          ) : <Link key={i} href={href(club, i ? "/shop" : "/tickets")} className="relative isolate flex min-h-[200px] items-end overflow-hidden text-white"><img src={i ? STOCK.girl : STOCK.women} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" /><div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 to-transparent" /><div className="p-4"><h3 style={D("broadcast")} className="text-xl">{i ? "Club shop" : "Match tickets"}</h3></div></Link>)}
        </div>
        <aside className="flex flex-col gap-4 bg-white p-5 text-black">
          <h2 style={D("broadcast")} className="text-2xl">Next match</h2>
          {next ? <div><div className="text-sm font-semibold opacity-60">{kickoff(next.startsAt)}</div><div style={D("broadcast")} className="text-2xl leading-tight">{next.title}</div>{next.venue && <div className="text-sm opacity-70">{next.venue}</div>}
            {next.soldOut ? <p className="mt-3 text-center font-bold uppercase opacity-60">Sold out</p> : <Link href={href(club, `/tickets/${next.id}`)} style={{ ...D("broadcast"), background: "var(--accent)", color: "var(--on-accent)" }} className="mt-3 block py-3 text-center text-lg">Buy tickets · {money(next.priceCents, club.currency)}</Link>}</div> : <p className="text-sm opacity-70">The next fixture will be announced here.</p>}
          <h2 style={D("broadcast")} className="mt-2 border-t border-black/10 pt-4 text-2xl">Results</h2>
          {results.length ? <ul className="text-sm">{results.slice(0, 5).map((r) => <li key={r.id} className="flex items-center justify-between border-b border-black/10 py-2"><span className="truncate pr-2">vs {r.opponent}</span><b style={{ color: r.ours > r.theirs ? "#0a7a3b" : r.ours < r.theirs ? "#b3261e" : "inherit" }}>{r.ours} - {r.theirs}</b></li>)}</ul> : <p className="text-sm opacity-70">No results posted yet.</p>}
        </aside>
      </Wrap>
      {strip.length > 0 && <Wrap className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{strip.map((p) => <Link key={p.id} href={href(club, `/news/${p.id}`)} className="flex items-center gap-4 text-white"><img src={img(p.imageKey, STOCK.pitch)} alt="" className="size-20 shrink-0 object-cover" /><span className="text-base font-semibold leading-snug">{p.title}</span></Link>)}</Wrap>}
    </section>
    <Fixtures d={d} /><Shop d={d} /><Team d={d} /><Results d={d} /><Support d={d} /><SponsorWall sponsors={d.sponsors} skin="broadcast" />
  </>;
}

export function PitchHome(d: HomeData) {
  const { club } = d; const next = d.events[0];
  return <>
    <section className="mx-auto max-w-7xl px-4 pt-4">
      <div className="relative isolate overflow-hidden rounded-[2rem] text-white">
        <img src={img(club.heroKey, STOCK.hero2)} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/35 to-black/20" />
        <div className="flex min-h-[70vh] flex-col items-center justify-end px-6 pb-16 text-center">
          <h1 style={D("pitch")} className="max-w-4xl text-5xl leading-[1.02] sm:text-7xl"><span style={{ background: "linear-gradient(transparent 62%, var(--accent) 62%)", color: "inherit" }}>{club.name}</span></h1>
          {club.tagline && <p className="mt-5 max-w-xl text-lg text-white/85">{club.tagline}</p>}
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={next && !next.soldOut ? href(club, `/tickets/${next.id}`) : href(club, "/tickets")} style={{ background: "var(--accent)", color: "var(--on-accent)" }} className="inline-flex items-center gap-2 rounded-xl px-7 py-3.5 font-medium"><Ticket className="size-5" /> {next ? next.title : "Tickets"}</Link>
            <Link href={href(club, "/shop")} className="rounded-xl bg-white px-7 py-3.5 font-medium text-black">Club shop</Link>
          </div>
        </div>
      </div>
    </section>
    <News d={d} /><Fixtures d={d} /><Shop d={d} /><Team d={d} /><Results d={d} /><Support d={d} /><SponsorWall sponsors={d.sponsors} skin="pitch" />
  </>;
}

export function CleanHome(d: HomeData) {
  const { club } = d; const next = d.events[0];
  return <>
    <section className="relative isolate overflow-hidden text-white">
      <img src={img(club.heroKey, STOCK.hero2)} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-black/20 to-black/10" />
      <Wrap className="flex min-h-[78vh] flex-col justify-end pb-28 md:pb-32">
        <h1 style={D("clean")} className="max-w-5xl text-5xl leading-[.95] sm:text-7xl md:text-8xl">{club.name}</h1>
        {club.tagline && <p className="mt-4 max-w-xl text-lg text-white/85">{club.tagline}</p>}
      </Wrap>
    </section>
    <Wrap className="relative z-10 -mt-14 md:-mt-16">
      <div className="flex flex-col items-stretch gap-4 bg-white p-5 shadow-[0_20px_60px_-20px_rgba(0,0,0,.45)] md:flex-row md:items-center md:justify-between md:p-6" style={{ borderTop: "4px solid var(--accent)", color: "#0b0b0f" }}>
        <div><p className="text-xs font-bold uppercase tracking-[.25em] opacity-60">Next match</p>{next ? <p style={D("clean")} className="mt-1 text-xl md:text-2xl">{next.title}</p> : <p style={D("clean")} className="mt-1 text-xl md:text-2xl">To be announced</p>}{next && <p className="text-sm opacity-70">{kickoff(next.startsAt)}{next.venue ? ` · ${next.venue}` : ""}</p>}</div>
        <Link href={next && !next.soldOut ? href(club, `/tickets/${next.id}`) : href(club, "/tickets")} style={{ background: "var(--accent)", color: "var(--on-accent)" }} className="inline-flex items-center justify-center gap-2 px-8 py-4 text-sm font-extrabold uppercase tracking-wider">{next?.soldOut ? "Sold out" : "Get tickets"} <ArrowRight className="size-4" /></Link>
      </div>
    </Wrap>
    <Section><SectionTitle skin="clean" href={href(club, "/news")}>Latest</SectionTitle>
      {d.posts.length ? <div className="-mx-5 flex snap-x gap-6 overflow-x-auto px-5 pb-4">{d.posts.slice(0, 8).map((p) => <div key={p.id} className="w-[82%] shrink-0 snap-start sm:w-[44%] lg:w-[31%]"><NewsCard club={club} skin="clean" post={p} big /></div>)}</div> : <Empty>The club has not published any stories yet.</Empty>}</Section>
    <Shop d={d} /><Team d={d} /><Results d={d} /><Fixtures d={d} /><Support d={d} /><SponsorWall sponsors={d.sponsors} skin="clean" />
  </>;
}
