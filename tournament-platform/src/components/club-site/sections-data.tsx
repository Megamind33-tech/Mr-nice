import { Track } from "./sections-pro";
import { Empty, H, ed, s, type Ctx, type P } from "./section-kit";
import type { SiteData } from "./sections";

type Pl = SiteData["squad"][number];
const POS: Record<string, string> = { GK: "Goalkeepers", DEF: "Defenders", MID: "Midfielders", FWD: "Forwards" };
const POS1: Record<string, string> = { GK: "Goalkeeper", DEF: "Defender", MID: "Midfielder", FWD: "Forward" };
const initials = (t: string) => t.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]!.toUpperCase()).join("");

function Head({ p, c, def }: { p: P; c: Ctx; def: string }) {
  const k = s(p.kicker), t = s(p.title);
  if (!k && !t && !c.edit) return null;
  return (<div className="mb-10 md:mb-14">
    {(k || c.edit) && <p {...ed(c, "kicker")} className="mb-3 inline-flex items-center gap-3 text-xs font-bold uppercase tracking-[.3em]" style={{ color: "var(--accent)" }}><span className="h-px w-10" style={{ background: "var(--accent)" }} aria-hidden />{k || "Kicker"}</p>}
    <h2 {...ed(c, "title")} style={H} className="text-5xl md:text-7xl">{t || def}</h2>
  </div>);
}

function Face({ pl, big }: { pl: Pl; big?: boolean }) {
  return pl.photoKey ? <img src={`/media/${pl.photoKey}`} alt={pl.name} loading="lazy" className="h-full w-full object-cover object-top transition duration-500 group-hover:scale-105" />
    : <div className="flex h-full w-full items-center justify-center" style={{ background: "linear-gradient(160deg, color-mix(in srgb, var(--accent) 32%, #0b0b0f), #0b0b0f 85%)" }}><span style={H} className={`${big ? "text-[10rem]" : "text-7xl"} text-white opacity-25`}>{initials(pl.name)}</span></div>;
}

function Tile({ pl, big }: { pl: Pl; big?: boolean }) {
  const [first, ...rest] = pl.name.split(" ");
  return (
    <article className="group relative isolate overflow-hidden" style={{ background: "var(--card)", color: "var(--card-ink)", borderRadius: "var(--r)" }}>
      <div className={`relative ${big ? "aspect-[4/5] md:aspect-auto md:h-full md:min-h-[28rem]" : "aspect-[3/4]"}`}>
        <Face pl={pl} big={big} />
        <span aria-hidden style={{ ...H, WebkitTextStroke: "2px var(--accent)", color: "transparent" }} className={`absolute right-2 top-0 select-none leading-none ${big ? "text-[11rem]" : "text-8xl"}`}>{pl.shirtNumber ?? ""}</span>
        <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/85 via-black/35 to-transparent" aria-hidden />
        <div className="absolute inset-x-0 bottom-0 p-4 text-white">
          <p className="text-[11px] font-bold uppercase tracking-[.25em]" style={{ color: "var(--accent)" }}>{POS1[pl.position] ?? pl.position}</p>
          <p style={H} className={big ? "text-4xl md:text-5xl" : "text-2xl"}><span className="font-medium opacity-75">{first}</span> {rest.join(" ")}</p>
          {big && pl.headline && <p className="mt-2 max-w-md text-sm text-white/80">{pl.headline}</p>}
        </div>
      </div>
    </article>);
}

export function Roster({ p, c }: { p: P; c: Ctx }) {
  const side = s(p.side) || "all", layout = s(p.layout) || "lineup";
  const list = c.d.squad.filter((x) => side === "all" || (x.team ?? "first") === side);
  const head = <Head p={p} c={c} def="Meet the squad" />;
  if (!list.length) return <>{head}<Empty>Your players appear here as soon as you add them to the squad. Nothing to type twice.</Empty></>;
  if (layout === "spotlight") {
    const [lead, ...rest] = list;
    return (<>{head}<div className="grid gap-4 md:grid-cols-[1.1fr_1.4fr]"><Tile pl={lead} big /><div className="grid grid-cols-2 gap-4 lg:grid-cols-3">{rest.slice(0, 9).map((x) => <Tile key={x.id} pl={x} />)}</div></div></>);
  }
  if (layout === "tiles") {
    return (<>{head}<ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">{list.map((x) => (
      <li key={x.id} className="group relative aspect-square overflow-hidden p-3" style={{ background: "var(--card)", color: "var(--card-ink)", borderRadius: "var(--r)" }}>
        <span style={{ ...H, color: "var(--accent)" }} className="text-6xl leading-none md:text-7xl">{x.shirtNumber ?? "–"}</span>
        <span className="absolute inset-x-3 bottom-3"><span className="block text-[10px] font-bold uppercase tracking-widest opacity-60">{x.position}</span><span style={H} className="block text-lg leading-tight">{x.name}</span></span>
      </li>))}</ul></>);
  }
  const groups: [string, Pl[]][] = [...(["GK", "DEF", "MID", "FWD"] as const).map((g): [string, Pl[]] => [POS[g], list.filter((x) => x.position === g)]), ["More", list.filter((x) => !(x.position in POS))]];
  const shown = groups.filter(([, l]) => l.length);
  return (<>{head}<div className="space-y-12">{shown.map(([g, l]) => (
    <div key={g}>
      <div className="mb-4 flex items-baseline gap-4"><h3 style={H} className="text-3xl md:text-4xl">{g}</h3><span className="h-px flex-1" style={{ background: "var(--line)" }} /><span className="text-sm font-bold opacity-60">{l.length}</span></div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-5">{l.map((x) => <Tile key={x.id} pl={x} />)}</div>
    </div>))}</div></>);
}

const ROLE: Record<string, string> = { coach: "Head of the technical area", team_manager: "Team manager", media: "Media and content" };
const ROLE_S: Record<string, string> = { coach: "Coach", team_manager: "Team manager", media: "Media" };

export function Bench({ p, c }: { p: P; c: Ctx }) {
  const list = c.d.bench, strip = s(p.layout) === "strip";
  const head = <Head p={p} c={c} def="The bench" />;
  if (!list.length) return <>{head}<Empty>Coaches and team managers you add under Team appear here, by the name they chose.</Empty></>;
  if (strip) return (<>{head}<ul className="divide-y" style={{ borderColor: "var(--line)" }}>{list.map((b) => (
    <li key={b.id} className="flex items-center gap-5 py-4" style={{ borderColor: "var(--line)" }}>
      <span style={{ ...H, background: "var(--accent)", color: "var(--on-accent)", borderRadius: "var(--r)" }} className="flex size-14 items-center justify-center text-xl">{initials(b.name ?? ROLE_S[b.role] ?? "S")}</span>
      <span className="flex-1"><span style={H} className="block text-2xl">{b.name ?? ROLE_S[b.role]}</span><span className="text-sm opacity-70">{ROLE_S[b.role] ?? b.role}{b.team ? ` · ${b.team}` : ""}</span></span>
    </li>))}</ul></>);
  return (<>{head}<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{list.map((b, i) => (
    <article key={b.id} className="relative isolate flex min-h-64 flex-col justify-end overflow-hidden p-6" style={{ background: "var(--card)", color: "var(--card-ink)", borderRadius: "var(--r)" }}>
      <span aria-hidden style={{ ...H, color: "var(--accent)" }} className="absolute -right-3 -top-6 select-none text-[11rem] leading-none opacity-[.14]">{String(i + 1).padStart(2, "0")}</span>
      <span style={{ ...H, border: "2px solid var(--accent)", color: "var(--accent)", borderRadius: "var(--r)" }} className="mb-auto flex size-16 items-center justify-center text-2xl">{initials(b.name ?? ROLE_S[b.role] ?? "S")}</span>
      <p className="mt-6 text-[11px] font-bold uppercase tracking-[.25em]" style={{ color: "var(--accent)" }}>{ROLE_S[b.role] ?? b.role}{b.team ? ` · ${b.team}` : ""}</p>
      <h3 style={H} className="text-3xl md:text-4xl">{b.name ?? ROLE[b.role] ?? b.role}</h3>
    </article>))}</div></>);
}

export function FanWall({ p, c }: { p: P; c: Ctx }) {
  const layout = s(p.layout) || "both", w = c.d.wall, ch = c.d.chatter;
  const showNames = layout !== "voices", showVoices = layout !== "names";
  const head = <Head p={p} c={c} def="The fan wall" />;
  if (!w.rows.length && !ch.length) return <>{head}<Empty>Members who choose to be listed and fan-lounge messages appear here automatically.</Empty></>;
  return (<>{head}
    {showNames && w.rows.length > 0 && (<div className="mb-10">
      <p className="mb-4 flex items-baseline gap-3"><span style={{ ...H, color: "var(--accent)" }} className="text-7xl leading-none md:text-8xl">{w.total}</span><span className="text-sm font-bold uppercase tracking-[.25em] opacity-70">founding and active members</span></p>
      <div className="-mx-5 overflow-hidden md:mx-0" style={{ maskImage: "linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent)" }}>
        <Track dur={Math.max(30, w.rows.length * 3)}>{w.rows.map((r) => <span key={r.no} className="flex shrink-0 items-center gap-3 px-6"><span style={{ ...H, color: "var(--accent)" }} className="text-lg opacity-80">#{String(r.no).padStart(3, "0")}</span><span style={H} className="text-3xl md:text-5xl">{r.name}</span></span>)}</Track>
      </div></div>)}
    {showVoices && ch.length > 0 && <div className="columns-1 gap-4 sm:columns-2 lg:columns-3">{ch.slice(0, 9).map((m) => (
      <figure key={m.id} className="mb-4 break-inside-avoid p-5" style={{ background: "var(--card)", color: "var(--card-ink)", borderRadius: "var(--r)" }}>
        <blockquote className="text-lg leading-snug">“{m.body}”</blockquote>
        <figcaption className="mt-3 text-xs font-bold uppercase tracking-widest" style={{ color: "var(--accent)" }}>{m.name}</figcaption>
      </figure>))}</div>}
  </>);
}
