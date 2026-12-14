/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowRight, ChevronDown, Mail, MapPin, Phone } from "lucide-react";
import { Crest, FixtureCard, NewsCard, PlayerCard, ProductCard, SectionTitle, Wrap, href } from "./blocks";
import { Countdown } from "./countdown";
import { NewsletterForm } from "./newsletter";
import { padOf, sectionVars, skinOf } from "./site-theme";
import { STOCK, img, kickoff, longDate, shortDate, type SiteClub } from "./types";
import { resolveLink, videoEmbed, type Page, type Section, type Theme } from "@/lib/site/spec";

/** Everything the data sections need, loaded once by the page (or by the editor's preview). */
export type SiteData = {
  posts: { id: string; title: string; category: string; body: string; imageKey: string | null; createdAt: Date; excerpt?: string | null }[];
  events: { id: string; title: string; opponent: string | null; startsAt: Date; venue: string | null; priceCents: number; soldOut: boolean }[];
  results: { id: string; date: string; opponent: string; ours: number; theirs: number; confirmed: boolean }[];
  products: { id: string; name: string; priceCents: number; imageKey: string | null }[];
  squad: { id: string; name: string; position: string; shirtNumber: number | null; photoKey: string | null }[];
  sponsors: { id: string; name: string; url: string | null; logoKey: string | null }[];
  campaign: { id: string; title: string; description: string } | null;
  clubEvents: { id: string; title: string; kind: string; startsAt: Date; venue: string | null; imageKey: string | null; capacity: number | null; going: number; rsvpOpen: boolean }[];
};
type Ctx = { club: SiteClub; theme: Theme; d: SiteData; edit: boolean };
type P = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" ? v : "");
const n = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const ed = (c: Ctx, key: string) => (c.edit ? { "data-prop": key } : {});
const H: React.CSSProperties = { fontFamily: "var(--h-font)", textTransform: "var(--h-case)" as "none", fontWeight: "var(--h-weight)" as unknown as number, lineHeight: 1.04 };
const kind = (c: Ctx) => skinOf(c.theme);

const Paras = ({ text, c, k = "body", className = "" }: { text: string; c: Ctx; k?: string; className?: string }) => (
  <div {...ed(c, k)} className={`space-y-4 ${className}`} style={{ color: "var(--muted)" }}>{text.split(/\n\s*\n/).filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}</div>);

function Btn({ to, label, c, tone = "solid", edit }: { to: string; label: string; c: Ctx; tone?: "solid" | "outline" | "light"; edit?: string }) {
  if (!label) return null;
  const pill = c.theme.button === "pill", outline = c.theme.button === "outline" || tone === "outline";
  const style: React.CSSProperties = { borderRadius: pill ? 9999 : "var(--r)", fontFamily: "var(--h-font)", textTransform: "var(--h-case)" as "none", fontWeight: 700,
    ...(tone === "light" ? { background: "#fff", color: "#0b0b0f" } : outline ? { border: "2px solid currentColor", background: "transparent" } : { background: "var(--accent)", color: "var(--on-accent)" }) };
  const cls = "inline-flex items-center gap-2 px-7 py-3.5 text-lg transition hover:opacity-85";
  const url = to ? resolveLink(c.club.slug, to) : href(c.club);
  const inner = <><span {...(edit && c.edit ? { "data-prop": edit } : {})}>{label}</span><ArrowRight className="size-5" aria-hidden /></>;
  return /^https?:|^mailto:|^tel:/.test(url) ? <a href={url} target={url.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className={cls} style={style}>{inner}</a> : <Link href={url} className={cls} style={style}>{inner}</Link>;
}

function Title({ p, c, more, center }: { p: P; c: Ctx; more?: string; center?: boolean }) {
  const t = s(p.title); if (!t && !c.edit) return null;
  return <SectionTitle skin={kind(c)} href={more ? resolveLink(c.club.slug, more) : undefined} center={center}><span {...ed(c, "title")}>{t || "Heading"}</span></SectionTitle>;
}
const Empty = ({ children }: { children: React.ReactNode }) => <p className="border border-dashed p-8 text-center" style={{ borderColor: "var(--line)", color: "var(--muted)", borderRadius: "var(--r)" }}>{children}</p>;
const Round = "[&>*]:overflow-hidden [&>*]:rounded-[var(--r)]";

/* ---------------------------------------------------------------- the sections */

function Hero({ p, c, st }: { p: P; c: Ctx; st: Section["style"] }) {
  const h = { s: "min-h-[38vh]", m: "min-h-[55vh]", l: "min-h-[75vh]", full: "min-h-[100svh]" }[s(p.height) as "s"] ?? "min-h-[75vh]";
  const vid = s(p.video) ? videoEmbed(s(p.video)) : null;
  const yt = vid?.kind === "youtube" ? `${vid.src}?autoplay=1&mute=1&loop=1&controls=0&playlist=${vid.src.split("/").pop()}&playsinline=1&modestbranding=1` : null;
  const align = st.align === "left" ? "items-start text-left" : st.align === "right" ? "items-end text-right" : "items-center text-center";
  return (
    <div className={`relative isolate flex ${h} text-white`}>
      {s(p.image) || !vid ? <img src={img(s(p.image) || null, c.club.heroFallback ?? STOCK.hero)} alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" /> : null}
      {vid?.kind === "file" && <video src={vid.src} autoPlay muted loop playsInline className="absolute inset-0 -z-20 h-full w-full object-cover" />}
      {yt && <iframe title="Background video" src={yt} className="pointer-events-none absolute left-1/2 top-1/2 -z-20 h-[56.25vw] min-h-full w-[177.78vh] min-w-full -translate-x-1/2 -translate-y-1/2" allow="autoplay; encrypted-media" tabIndex={-1} aria-hidden />}
      <div className="absolute inset-0 -z-10" style={{ background: `rgba(0,0,0,${n(p.overlay, 0.45)})` }} />
      <Wrap className={`flex flex-1 flex-col justify-center gap-5 py-24 ${align}`}>
        {p.showLogo === true && <Crest club={c.club} size={88} />}
        <h1 {...ed(c, "title")} style={{ ...H, textShadow: "0 4px 30px rgba(0,0,0,.5)" }} className="max-w-5xl text-[clamp(2.6rem,8vw,7rem)]">{s(p.title)}</h1>
        {s(p.text) && <p {...ed(c, "text")} className="max-w-2xl text-lg text-white/85 md:text-xl">{s(p.text)}</p>}
        <div className="mt-2 flex flex-wrap gap-3"><Btn to={s(p.btn1Link)} label={s(p.btn1)} c={c} edit="btn1" /><Btn to={s(p.btn2Link)} label={s(p.btn2)} c={c} tone="outline" edit="btn2" /></div>
      </Wrap>
    </div>
  );
}

function TextBlock({ p, c, st }: { p: P; c: Ctx; st: Section["style"] }) {
  return (
    <div className={st.align === "center" ? "mx-auto text-center" : st.align === "right" ? "ml-auto text-right" : ""}>
      {(s(p.kicker) || c.edit) && <p {...ed(c, "kicker")} className="mb-3 text-sm font-bold uppercase tracking-[.25em]" style={{ color: "var(--hi)" }}>{s(p.kicker)}</p>}
      {s(p.title) && <h2 {...ed(c, "title")} style={H} className="mb-5 text-4xl md:text-6xl">{s(p.title)}</h2>}
      <Paras text={s(p.body)} c={c} className="max-w-3xl text-lg [&:is(.text-center_*)]:mx-auto" />
      {s(p.btn) && <div className="mt-7"><Btn to={s(p.btnLink)} label={s(p.btn)} c={c} edit="btn" /></div>}
    </div>
  );
}

function Split({ p, c }: { p: P; c: Ctx }) {
  const shape = { rect: "", rounded: "rounded-[var(--r)]", round: "rounded-[var(--r)]", tall: "aspect-[3/4] rounded-[var(--r)]", circle: "aspect-square rounded-full" }[s(p.shape) as "rect"] ?? "rounded-[var(--r)]";
  return (
    <div className={`grid items-center gap-10 md:grid-cols-2 md:gap-16 ${s(p.side) === "left" ? "" : "md:[&>*:first-child]:order-2"}`}>
      <img src={img(s(p.image) || null, STOCK.training)} alt="" className={`w-full object-cover ${shape}`} loading="lazy" />
      <TextBlock p={p} c={c} st={{ bg: "default", color: "#000", pad: "m", width: "normal", align: "left", hide: false }} />
    </div>
  );
}

function Gallery({ p, c }: { p: P; c: Ctx }) {
  const imgs = Array.isArray(p.images) ? (p.images as string[]) : [];
  const cols = { "2": "sm:grid-cols-2", "3": "grid-cols-2 md:grid-cols-3", "4": "grid-cols-2 md:grid-cols-4" }[s(p.columns) as "3"] ?? "grid-cols-2 md:grid-cols-3";
  const gap = { "0": "gap-0", s: "gap-2", m: "gap-5" }[s(p.gap) as "s"] ?? "gap-2";
  return (<><Title p={p} c={c} />{imgs.length ? <ul className={`grid ${cols} ${gap}`}>{imgs.map((k) => <li key={k} className="aspect-[4/3] overflow-hidden" style={{ borderRadius: s(p.gap) === "0" ? 0 : "var(--r)" }}><img src={img(k, STOCK.pitch)} alt="" className="h-full w-full object-cover transition duration-500 hover:scale-105" loading="lazy" /></li>)}</ul> : <Empty>Add photos to this gallery.</Empty>}</>);
}

function Cards({ p, c }: { p: P; c: Ctx }) {
  const items = (Array.isArray(p.items) ? p.items : []) as P[];
  const cols = { "2": "md:grid-cols-2", "3": "md:grid-cols-3", "4": "md:grid-cols-2 lg:grid-cols-4" }[s(p.columns) as "3"] ?? "md:grid-cols-3";
  return (<><Title p={p} c={c} />{s(p.text) && <p className="mb-8 max-w-2xl text-lg" style={{ color: "var(--muted)" }}>{s(p.text)}</p>}
    <ul className={`grid gap-6 ${cols}`}>{items.map((it, i) => { const inner = (<>
      {s(it.image) && <img src={img(s(it.image), STOCK.pitch)} alt="" className="aspect-[4/3] w-full object-cover" loading="lazy" />}
      <div className="p-6"><h3 style={H} className="text-2xl">{s(it.title)}</h3>{s(it.text) && <p className="mt-2" style={{ opacity: 0.75 }}>{s(it.text)}</p>}</div></>);
      return <li key={i} className="overflow-hidden" style={{ background: "var(--card)", color: "var(--card-ink)", borderRadius: "var(--r)" }}>{s(it.to) ? <Link href={resolveLink(c.club.slug, s(it.to))} className="block transition hover:opacity-90">{inner}</Link> : inner}</li>; })}</ul></>);
}

function Stats({ p, c }: { p: P; c: Ctx }) {
  const items = (Array.isArray(p.items) ? p.items : []) as P[];
  return (<><Title p={p} c={c} center />
    <ul className="grid grid-cols-2 gap-8 text-center md:grid-cols-4">{items.map((it, i) => <li key={i}><div style={{ ...H, color: "var(--hi)" }} className="text-5xl md:text-7xl">{s(it.value)}</div><div className="mt-2 text-sm font-bold uppercase tracking-widest" style={{ color: "var(--muted)" }}>{s(it.label)}</div></li>)}</ul></>);
}

function Quote({ p, c }: { p: P; c: Ctx }) {
  return (
    <figure className="mx-auto flex max-w-4xl flex-col items-center gap-6 text-center">
      {s(p.image) && <img src={img(s(p.image), STOCK.player)} alt="" className="size-24 rounded-full object-cover" />}
      <blockquote {...ed(c, "text")} style={H} className="text-3xl md:text-5xl">&ldquo;{s(p.text)}&rdquo;</blockquote>
      <figcaption {...ed(c, "by")} className="text-sm font-bold uppercase tracking-widest" style={{ color: "var(--hi)" }}>{s(p.by)}</figcaption>
    </figure>);
}

function Faq({ p, c }: { p: P; c: Ctx }) {
  const items = (Array.isArray(p.items) ? p.items : []) as P[];
  return (<><Title p={p} c={c} /><div className="mx-auto max-w-3xl divide-y" style={{ borderColor: "var(--line)" }}>{items.map((it, i) => (
    <details key={i} className="group py-4" style={{ borderColor: "var(--line)" }}><summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold">{s(it.q)}<ChevronDown className="size-5 shrink-0 transition group-open:rotate-180" aria-hidden /></summary><p className="mt-3" style={{ color: "var(--muted)" }}>{s(it.a)}</p></details>))}</div></>);
}

function Cta({ p, c }: { p: P; c: Ctx }) {
  return (
    <div className="flex flex-col items-center gap-5 text-center">
      <h2 {...ed(c, "title")} style={H} className="max-w-3xl text-4xl md:text-6xl">{s(p.title)}</h2>
      {s(p.text) && <p {...ed(c, "text")} className="max-w-2xl text-lg" style={{ opacity: 0.85 }}>{s(p.text)}</p>}
      <Btn to={s(p.btnLink)} label={s(p.btn)} c={c} tone="light" edit="btn" />
    </div>);
}

function Video({ p, c }: { p: P; c: Ctx }) {
  const v = videoEmbed(s(p.url));
  return (<><Title p={p} c={c} />{v ? <div className="mx-auto aspect-video max-w-5xl overflow-hidden bg-black" style={{ borderRadius: "var(--r)" }}>
    {v.kind === "file" ? <video src={v.src} controls playsInline className="h-full w-full" /> : <iframe title={s(p.title) || "Video"} src={v.src} className="h-full w-full" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" />}</div> : <Empty>Paste a YouTube, Vimeo or MP4 link to show a video here.</Empty>}</>);
}

function Contact({ p, c }: { p: P; c: Ctx }) {
  const k = c.club, rows = [k.address && [MapPin, k.address], k.phone && [Phone, k.phone], k.email && [Mail, k.email]].filter(Boolean) as [typeof Mail, string][];
  return (
    <div className="grid gap-10 md:grid-cols-2">
      <div><Title p={p} c={c} />{s(p.text) && <p className="text-lg" style={{ color: "var(--muted)" }}>{s(p.text)}</p>}
        {s(p.mapLink) && <div className="mt-6"><Btn to={s(p.mapLink)} label="Get directions" c={c} tone="outline" /></div>}</div>
      <ul className="space-y-4 self-center text-lg">{rows.length ? rows.map(([I, t], i) => <li key={i} className="flex items-start gap-3"><I className="mt-1 size-5 shrink-0" style={{ color: "var(--hi)" }} aria-hidden />{I === Mail ? <a className="underline" href={`mailto:${t}`}>{t}</a> : I === Phone ? <a className="underline" href={`tel:${t.replace(/\s/g, "")}`}>{t}</a> : <span>{t}</span>}</li>) : <li><Empty>Add your address, phone and email under Website and branding.</Empty></li>}</ul>
    </div>);
}

function Newsletter({ p, c }: { p: P; c: Ctx }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <h2 {...ed(c, "title")} style={H} className="text-4xl md:text-5xl">{s(p.title)}</h2>
      {s(p.text) && <p {...ed(c, "text")} className="mb-6 mt-3 text-lg" style={{ color: "var(--muted)" }}>{s(p.text)}</p>}
      <NewsletterForm clubId={c.club.id} />
    </div>);
}

function News({ p, c }: { p: P; c: Ctx }) {
  const cnt = n(p.count, 4), list = c.d.posts.slice(0, cnt), k = kind(c), layout = s(p.layout);
  return (<><Title p={p} c={c} more="/news" />{!list.length ? <Empty>Stories you publish appear here.</Empty> :
    layout === "feature" ? <div className={`grid gap-6 lg:grid-cols-[1.6fr_1fr] ${Round}`}><NewsCard club={c.club} skin={k} post={list[0]} big /><div className={`grid gap-6 ${Round}`}>{list.slice(1, 3).map((x) => <NewsCard key={x.id} club={c.club} skin={k} post={x} />)}</div></div> :
    layout === "list" ? <ul className="divide-y" style={{ borderColor: "var(--line)" }}>{list.map((x) => <li key={x.id}><Link href={href(c.club, `/news/${x.id}`)} className="flex items-center gap-5 py-4 transition hover:opacity-75"><img src={img(x.imageKey, STOCK.pitch)} alt="" className="size-20 shrink-0 object-cover" style={{ borderRadius: "var(--r)" }} loading="lazy" /><span className="min-w-0 flex-1"><span className="block text-xs font-bold uppercase tracking-widest" style={{ color: "var(--hi)" }}>{x.category} · {shortDate(x.createdAt)}</span><span style={H} className="block truncate text-2xl">{x.title}</span></span></Link></li>)}</ul> :
    <div className={`grid gap-6 sm:grid-cols-2 lg:grid-cols-4 ${Round}`}>{list.map((x) => <NewsCard key={x.id} club={c.club} skin={k} post={x} />)}</div>}</>);
}
function Fixtures({ p, c }: { p: P; c: Ctx }) {
  const list = c.d.events.slice(0, n(p.count, 3));
  return (<><Title p={p} c={c} more="/tickets" />{list.length ? <div className={`grid gap-6 md:grid-cols-2 lg:grid-cols-3 ${Round}`}>{list.map((e) => <FixtureCard key={e.id} club={c.club} skin={kind(c)} ev={e} />)}</div> : <Empty>Upcoming matches with tickets appear here.</Empty>}</>);
}
function Results({ p, c }: { p: P; c: Ctx }) {
  const list = c.d.results.slice(0, n(p.count, 6));
  return (<><Title p={p} c={c} />{list.length ? <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">{list.map((r) => <li key={r.id}><Link href={`/matches/${r.id}`} className="flex items-center gap-4 p-4 transition hover:brightness-110" style={{ background: "var(--card)", color: "var(--card-ink)", borderLeft: "4px solid var(--accent)", borderRadius: "var(--r)" }}><span style={H} className="text-4xl">{r.ours}-{r.theirs}</span><span className="flex-1"><b className="block">vs {r.opponent}</b><span className="text-xs opacity-60">{longDate(r.date)}</span></span></Link></li>)}</ul> : <Empty>Confirmed match results appear here.</Empty>}</>);
}
function Team({ p, c }: { p: P; c: Ctx }) {
  const list = c.d.squad.slice(0, n(p.count, 5));
  return (<><Title p={p} c={c} more="/team" />{list.length ? <div className={`grid grid-cols-2 gap-5 md:grid-cols-4 lg:grid-cols-5 ${Round}`}>{list.map((x) => <PlayerCard key={x.id} skin={kind(c)} p={x} />)}</div> : <Empty>Your squad appears here once players are added.</Empty>}</>);
}
function Shop({ p, c }: { p: P; c: Ctx }) {
  const list = c.d.products.slice(0, n(p.count, 4));
  return (<><Title p={p} c={c} more="/shop" />{list.length ? <div className="grid grid-cols-2 gap-6 lg:grid-cols-4">{list.map((x) => <ProductCard key={x.id} club={c.club} skin={kind(c)} p={x} />)}</div> : <Empty>Add products in the shop and they appear here.</Empty>}</>);
}
function Events({ p, c }: { p: P; c: Ctx }) {
  const list = c.d.clubEvents.slice(0, n(p.count, 3));
  return (<><Title p={p} c={c} more="/events" />{list.length ? <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{list.map((e) => (
    <li key={e.id}><Link href={href(c.club, `/events/${e.id}`)} className="group flex h-full flex-col overflow-hidden transition hover:-translate-y-0.5" style={{ background: "var(--card)", color: "var(--card-ink)", borderRadius: "var(--r)" }}>
      <div className="relative aspect-[16/10] overflow-hidden"><img src={img(e.imageKey, STOCK.training)} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
        <span className="absolute left-3 top-3 px-3 py-1 text-xs font-bold uppercase tracking-widest" style={{ background: "var(--accent)", color: "var(--on-accent)", borderRadius: "var(--r)" }}>{e.kind}</span></div>
      <div className="flex flex-1 flex-col gap-1 p-5"><time className="text-sm font-bold" style={{ color: "var(--hi)" }}>{kickoff(e.startsAt)}</time><h3 style={H} className="text-2xl">{e.title}</h3>{e.venue && <p className="text-sm opacity-70">{e.venue}</p>}
        <p className="mt-auto pt-3 text-sm font-semibold">{e.capacity && e.going >= e.capacity ? "Full" : e.rsvpOpen ? `${e.going} going${e.capacity ? ` · ${e.capacity - e.going} places left` : ""}` : "RSVP closed"}</p></div></Link></li>))}</ul> : <Empty>Events you create appear here.</Empty>}</>);
}
function Donate({ p, c }: { p: P; c: Ctx }) {
  const k = c.d.campaign;
  return (<div className="mx-auto max-w-3xl text-center"><h2 style={H} className="text-4xl md:text-6xl">{s(p.title) || k?.title || "Back the club"}</h2><p className="mb-7 mt-3 text-lg" style={{ color: "var(--muted)" }}>{k ? k.description.slice(0, 180) : "Every donation helps the team."}</p><Btn to="/support" label="Support us" c={c} /></div>);
}
function Sponsors({ p, c }: { p: P; c: Ctx }) {
  if (!c.d.sponsors.length) return <Empty>Add sponsor logos and they appear here.</Empty>;
  return (<>{s(p.title) && <p style={H} className="mb-6 text-center text-sm tracking-[.3em] opacity-70">{s(p.title)}</p>}
    <ul className="flex flex-wrap items-center justify-center gap-x-12 gap-y-6">{c.d.sponsors.map((x) => { const inner = x.logoKey ? <img src={`/media/${x.logoKey}`} alt={x.name} className="h-12 w-auto max-w-40 object-contain" /> : <span style={H} className="text-2xl opacity-80">{x.name}</span>; return <li key={x.id}>{x.url ? <a href={x.url} target="_blank" rel="noopener noreferrer sponsored" className="block opacity-80 transition hover:opacity-100">{inner}</a> : inner}</li>; })}</ul></>);
}
function CountdownSection({ p, c }: { p: P; c: Ctx }) {
  const next = c.d.events[0];
  if (!next) return <Empty>The countdown appears when a match with tickets is scheduled.</Empty>;
  return (<div className="flex flex-col items-center gap-4 text-center"><p className="text-sm font-bold uppercase tracking-[.3em]" style={{ color: "var(--hi)" }}>{s(p.title) || "Next match"}</p><h2 style={H} className="text-3xl md:text-5xl">{next.title}</h2><Countdown to={next.startsAt.toISOString()} /><p style={{ color: "var(--muted)" }}>{kickoff(next.startsAt)}{next.venue ? ` · ${next.venue}` : ""}</p>{!next.soldOut && <Btn to={`/tickets/${next.id}`} label="Get tickets" c={c} />}</div>);
}

function Body({ sec, c }: { sec: Section; c: Ctx }) {
  const p = sec.props;
  switch (sec.type) {
    case "hero": return <Hero p={p} c={c} st={sec.style} />;
    case "text": return <TextBlock p={p} c={c} st={sec.style} />;
    case "split": return <Split p={p} c={c} />;
    case "gallery": return <Gallery p={p} c={c} />;
    case "cards": return <Cards p={p} c={c} />;
    case "stats": return <Stats p={p} c={c} />;
    case "quote": return <Quote p={p} c={c} />;
    case "faq": return <Faq p={p} c={c} />;
    case "cta": return <Cta p={p} c={c} />;
    case "video": return <Video p={p} c={c} />;
    case "contact": return <Contact p={p} c={c} />;
    case "newsletter": return <Newsletter p={p} c={c} />;
    case "spacer": return <div style={{ height: { s: 16, m: 48, l: 96 }[s(p.size) as "m"] ?? 48 }}>{s(p.line) === "yes" && <hr className="relative top-1/2" style={{ borderColor: "var(--line)" }} />}</div>;
    case "news": return <News p={p} c={c} />;
    case "fixtures": return <Fixtures p={p} c={c} />;
    case "results": return <Results p={p} c={c} />;
    case "team": return <Team p={p} c={c} />;
    case "shop": return <Shop p={p} c={c} />;
    case "events": return <Events p={p} c={c} />;
    case "donate": return <Donate p={p} c={c} />;
    case "sponsors": return <Sponsors p={p} c={c} />;
    case "countdown": return <CountdownSection p={p} c={c} />;
  }
}

/** One page's sections, in order. `edit` marks them for the builder's preview (select, inline editing). */
export function SiteSections({ page, club, theme, data, edit = false }: { page: Page; club: SiteClub; theme: Theme; data: SiteData; edit?: boolean }) {
  const c: Ctx = { club, theme, d: data, edit };
  return (
    <>{page.sections.filter((x) => edit || !x.style.hide).map((sec) => {
      const full = sec.style.width === "full" || sec.type === "hero";
      const max = { narrow: "max-w-3xl", normal: "max-w-7xl", wide: "max-w-[100rem]", full: "" }[sec.style.width];
      const align = sec.style.align === "center" ? "text-center" : sec.style.align === "right" ? "text-right" : "";
      return (
        <section key={sec.id} data-sid={edit ? sec.id : undefined} data-hidden={edit && sec.style.hide ? "1" : undefined} style={{ ...sectionVars(sec.style), ...(sec.type === "hero" ? {} : { paddingBlock: padOf(sec.style.pad) }), opacity: edit && sec.style.hide ? 0.35 : undefined }}>
          {full ? <Body sec={sec} c={c} /> : <div className={`mx-auto w-full px-5 ${max} ${align}`}><Body sec={sec} c={c} /></div>}
        </section>);
    })}</>
  );
}
