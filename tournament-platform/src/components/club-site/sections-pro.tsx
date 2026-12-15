/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Camera, CalendarDays, Check, Dumbbell, Flag, Globe, GraduationCap, Handshake, Heart, MapPin, Medal, Shield, Shirt, Star, Target, Ticket, Trophy, Users, Zap, type LucideIcon } from "lucide-react";
import { Crest, Wrap, href } from "./blocks";
import { Btn, Empty, H, ed, n, s, type Ctx, type P } from "./section-kit";
import { STOCK, img } from "./types";
import { resolveLink, type Section } from "@/lib/site/spec";

const ICON: Record<string, LucideIcon> = { trophy: Trophy, users: Users, shield: Shield, heart: Heart, star: Star, zap: Zap, target: Target, calendar: CalendarDays, map: MapPin, ticket: Ticket, shirt: Shirt, camera: Camera, flag: Flag, medal: Medal, dumbbell: Dumbbell, handshake: Handshake, graduation: GraduationCap, globe: Globe };
const list = (v: unknown) => (Array.isArray(v) ? v : []) as P[];
const SEP = { star: "✦", dot: "●", slash: "/" } as const;

/** Small label, big heading and optional intro: the head of most showcase sections. */
export function Head({ p, c, center }: { p: P; c: Ctx; center?: boolean }) {
  return (
    <header className={`mb-10 max-w-3xl md:mb-14 ${center ? "mx-auto text-center" : ""}`}>
      {(s(p.kicker) || c.edit) && <p {...ed(c, "kicker")} className="mb-3 text-sm font-bold uppercase tracking-[.28em]" style={{ color: "var(--hi)" }}>{s(p.kicker)}</p>}
      {(s(p.title) || c.edit) && <h2 {...ed(c, "title")} style={H} className="text-4xl md:text-6xl">{s(p.title)}</h2>}
      {s(p.text) && <p {...ed(c, "text")} className="mt-4 text-lg" style={{ color: "var(--muted)" }}>{s(p.text)}</p>}
    </header>
  );
}

/** A band of words that scrolls forever. Also used for the hero strip and sponsor logos. */
export function Track({ children, dur = 28 }: { children: React.ReactNode; dur?: number }) {
  return (
    <div className="fx-marq overflow-hidden" aria-hidden={undefined}>
      <div className="fx-marq-track" style={{ ["--dur" as string]: `${dur}s` }}>
        <div className="flex shrink-0 items-center">{children}</div>
        <div className="flex shrink-0 items-center" aria-hidden>{children}</div>
      </div>
    </div>
  );
}

export function Marquee({ p, st }: { p: P; st: Section["style"] }) {
  const words = list(p.items).map((i) => s(i.text)).filter(Boolean), look = s(p.look), size = { m: "text-4xl", l: "text-6xl md:text-7xl", xl: "text-7xl md:text-9xl" }[s(p.size) as "l"] ?? "text-6xl";
  const sep = SEP[s(p.sep) as "star"] ?? "✦";
  if (!words.length) return null;
  const word: React.CSSProperties = look === "outline" ? { WebkitTextStroke: "2px var(--ink)", color: "transparent" } : {};
  return (
    <div className={look === "accent" ? "py-4" : ""} style={{ transform: p.tilt === true ? "rotate(-2deg) scale(1.04)" : undefined, background: look === "accent" ? "var(--accent)" : undefined, color: look === "accent" ? "var(--on-accent)" : undefined }} data-align={st.align}>
      <Track dur={n(p.speed, 28)}>{words.map((w, i) => <span key={i} className="flex items-center whitespace-nowrap"><span style={{ ...H, ...word }} className={`${size} px-6 leading-none`}>{w}</span><span className="text-2xl opacity-60" style={{ color: look === "accent" ? "currentColor" : "var(--hi)" }}>{sep}</span></span>)}</Track>
    </div>
  );
}

export function HeroPro({ p, c, st }: { p: P; c: Ctx; st: Section["style"] }) {
  const variant = s(p.variant), photo = img(s(p.image) || null, c.club.heroFallback ?? STOCK.hero);
  const words = s(p.ticker).split(",").map((x) => x.trim()).filter(Boolean);
  const h = { s: "min-h-[60svh]", m: "min-h-[75svh]", l: "min-h-[90svh]", full: "min-h-[100svh]" }[s(p.height) as "s"] ?? "min-h-[100svh]";
  const parts = s(p.title).split(/\s*\|\s*/).filter(Boolean);
  const lines = parts.length > 1 ? parts : (() => { const w = s(p.title).split(" "); return w.length > 1 ? [w.slice(0, -1).join(" "), w[w.length - 1]] : [s(p.title)]; })();
  if (variant === "split") {
    return (
      <div className={`grid ${h} md:grid-cols-[1.05fr_1fr]`}>
        <Wrap className="flex flex-col justify-center gap-6 py-20 md:pr-12">
          {(s(p.kicker) || c.edit) && <p {...ed(c, "kicker")} className="text-sm font-bold uppercase tracking-[.3em]" style={{ color: "var(--hi)" }}>{s(p.kicker)}</p>}
          <h1 {...ed(c, "title")} style={{ ...H, fontSize: "clamp(2.8rem, 7vw, 6.5rem)" }}>{s(p.title)}</h1>
          {s(p.text) && <p {...ed(c, "text")} className="max-w-xl text-lg md:text-xl" style={{ color: "var(--muted)" }}>{s(p.text)}</p>}
          <div className="flex flex-wrap gap-3"><Btn to={s(p.btn1Link)} label={s(p.btn1)} c={c} edit="btn1" /><Btn to={s(p.btn2Link)} label={s(p.btn2)} c={c} tone="outline" edit="btn2" /></div>
        </Wrap>
        <div className="relative min-h-[50svh] overflow-hidden md:[clip-path:polygon(14%_0,100%_0,100%_100%,0_100%)]"><img src={photo} alt="" className={`absolute inset-0 size-full object-cover ${p.kenburns === true ? "fx-kb" : ""}`} /><div className="absolute inset-0" style={{ background: `rgba(0,0,0,${n(p.overlay, 0.2)})` }} /></div>
      </div>
    );
  }
  // cinematic
  return (
    <div className={`relative isolate flex ${h} flex-col justify-end overflow-hidden text-white`}>
      <img src={photo} alt="" className={`absolute inset-0 -z-20 size-full object-cover ${p.kenburns === false ? "" : "fx-kb"}`} />
      <div className="absolute inset-0 -z-10" style={{ background: `linear-gradient(to top, rgba(0,0,0,.92) 0%, rgba(0,0,0,.35) 45%, rgba(0,0,0,${n(p.overlay, 0.45) * 0.6}) 100%)` }} />
      <Wrap className={`flex flex-col gap-6 pb-32 pt-40 ${st.align === "center" ? "items-center text-center" : st.align === "right" ? "items-end text-right" : ""}`}>
        {(s(p.kicker) || c.edit) && <p {...ed(c, "kicker")} className="inline-flex items-center gap-3 text-sm font-bold uppercase tracking-[.35em]" style={{ color: "var(--accent)" }}><span className="h-px w-10 bg-current" aria-hidden />{s(p.kicker)}</p>}
        <h1 {...ed(c, "title")} style={{ ...H, fontSize: "clamp(3.4rem, 12.5vw, 12rem)", lineHeight: 0.86, textShadow: "0 6px 50px rgba(0,0,0,.45)" }}>
          {lines.map((l, i) => <span key={i} className="block" style={i === lines.length - 1 && lines.length > 1 ? { WebkitTextStroke: "2px #fff", color: "transparent" } : {}}>{l}</span>)}</h1>
        {s(p.text) && <p {...ed(c, "text")} className="max-w-xl text-lg text-white/85 md:text-2xl">{s(p.text)}</p>}
        <div className="flex flex-wrap gap-3"><Btn to={s(p.btn1Link)} label={s(p.btn1)} c={c} edit="btn1" /><Btn to={s(p.btn2Link)} label={s(p.btn2)} c={c} tone="outline" edit="btn2" /></div>
      </Wrap>
      {p.showLogo === true && (
        <div className="absolute bottom-28 right-6 hidden size-36 md:block lg:right-12 lg:size-44" aria-hidden>
          <svg viewBox="0 0 200 200" className="fx-spin absolute inset-0"><defs><path id="ring" d="M100,100 m-82,0 a82,82 0 1,1 164,0 a82,82 0 1,1 -164,0" /></defs><text fontSize="15" fontWeight="700" letterSpacing="5" fill="currentColor" style={{ fontFamily: "var(--h-font)" }}><textPath href="#ring">{`${c.club.name.toUpperCase()} • ${c.club.city ?? "SINCE THE START"} • `.repeat(2)}</textPath></text></svg>
          <div className="absolute inset-0 grid place-items-center"><Crest club={c.club} size={64} /></div>
        </div>)}
      <div className="absolute inset-x-0 bottom-0">
        {words.length > 0 && <div className="border-t border-white/20 bg-black/30 py-3 backdrop-blur"><Track dur={36}>{words.map((w, i) => <span key={i} className="flex items-center whitespace-nowrap text-sm font-bold uppercase tracking-[.3em]"><span className="px-8">{w}</span><span style={{ color: "var(--accent)" }}>✦</span></span>)}</Track></div>}
        <div className="pointer-events-none absolute -top-16 left-1/2 hidden h-12 w-px -translate-x-1/2 overflow-hidden bg-white/25 md:block" aria-hidden><span className="fx-cue block h-1/2 w-px bg-white" /></div>
      </div>
    </div>
  );
}

export function Bento({ p, c }: { p: P; c: Ctx }) {
  const tiles = list(p.items);
  const span = (z: string) => ({ s: "", w: "col-span-2", t: "row-span-2", b: "col-span-2 row-span-2" }[z] ?? "");
  return (<><Head p={p} c={c} />
    <ul className="grid grid-flow-dense auto-rows-[11rem] grid-cols-2 gap-3 md:auto-rows-[14rem] md:grid-cols-4 md:gap-4">{tiles.map((t, i) => {
      const k = s(t.kind), box = `group relative isolate flex h-full flex-col justify-end overflow-hidden p-5 md:p-6 ${span(s(t.size))}`, rad: React.CSSProperties = { borderRadius: "var(--r)" };
      const body = k === "image" ? (<>
        <img src={img(s(t.image) || null, STOCK.pitch)} alt="" className="absolute inset-0 -z-20 size-full object-cover transition duration-700 group-hover:scale-105" loading="lazy" />
        <div className="absolute inset-0 -z-10" style={{ background: "linear-gradient(to top, rgba(0,0,0,.78), transparent 60%)" }} />
        <div className="text-white">{s(t.title) && <h3 style={H} className="text-2xl md:text-3xl">{s(t.title)}</h3>}{s(t.text) && <p className="mt-1 text-sm text-white/80">{s(t.text)}</p>}</div></>)
        : k === "stat" ? (<><div style={{ ...H, color: "var(--hi)" }} className="mt-auto text-6xl md:text-7xl" data-count={undefined}>{s(t.value)}</div><p className="mt-1 text-sm font-bold uppercase tracking-widest opacity-75">{s(t.title)}</p></>)
        : (<>{s(t.title) && <h3 style={H} className="text-2xl md:text-3xl">{s(t.title)}</h3>}{s(t.text) && <p className="mt-2 opacity-80">{s(t.text)}</p>}</>);
      const skin: React.CSSProperties = k === "accent" ? { background: "var(--accent)", color: "var(--on-accent)" } : k === "image" ? { background: "#111" } : { background: "var(--card)", color: "var(--card-ink)" };
      const cls = `${box} transition hover:-translate-y-0.5`;
      return <li key={i} className={span(s(t.size))} style={{ display: "contents" }}>{s(t.to) ? <Link href={resolveLink(c.club.slug, s(t.to))} className={cls} style={{ ...rad, ...skin }}>{body}</Link> : <div className={cls} style={{ ...rad, ...skin }}>{body}</div>}</li>;
    })}</ul></>);
}

export function Features({ p, c }: { p: P; c: Ctx }) {
  const items = list(p.items), look = s(p.look), cols = { "2": "md:grid-cols-2", "3": "md:grid-cols-2 lg:grid-cols-3", "4": "md:grid-cols-2 lg:grid-cols-4" }[s(p.columns) as "3"] ?? "md:grid-cols-2 lg:grid-cols-3";
  return (<><Head p={p} c={c} />
    <ul className={`grid gap-5 ${cols}`}>{items.map((it, i) => { const I = ICON[s(it.icon)] ?? Star; return (
      <li key={i} className={`flex flex-col gap-4 ${look === "cards" ? "p-7" : look === "line" ? "border-t pt-6" : ""}`} style={{ borderRadius: "var(--r)", ...(look === "cards" ? { background: "var(--card)", color: "var(--card-ink)" } : look === "line" ? { borderColor: "var(--line)" } : {}) }}>
        <span className="grid size-12 place-items-center" style={{ background: "color-mix(in srgb, var(--accent) 20%, transparent)", color: "var(--hi)", borderRadius: "var(--r)" }}><I className="size-6" aria-hidden /></span>
        <h3 style={H} className="text-2xl">{s(it.title)}</h3>{s(it.text) && <p className="opacity-75">{s(it.text)}</p>}</li>); })}</ul></>);
}

export function Story({ p, c }: { p: P; c: Ctx }) {
  const items = list(p.items);
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-20">
      <div className="lg:sticky lg:top-28 lg:self-start">
        <Head p={p} c={c} />
        {s(p.btn) && <Btn to={s(p.btnLink)} label={s(p.btn)} c={c} edit="btn" />}
      </div>
      <ul className="space-y-6">{items.map((it, i) => (
        <li key={i} className="relative aspect-[4/3] overflow-hidden lg:aspect-[5/4]" style={{ borderRadius: "var(--r)" }}>
          <img src={img(s(it.image) || null, STOCK.pitch)} alt="" className="absolute inset-0 size-full object-cover" loading="lazy" />
          <div className="absolute inset-0" style={{ background: "linear-gradient(to top, rgba(0,0,0,.7), transparent 55%)" }} />
          <span className="absolute bottom-5 left-6 text-white"><span className="block text-sm font-bold tracking-[.3em] opacity-70">{String(i + 1).padStart(2, "0")}</span><span style={H} className="text-3xl">{s(it.title)}</span></span></li>))}</ul>
    </div>);
}

export function Timeline({ p, c }: { p: P; c: Ctx }) {
  const items = list(p.items);
  return (<><Head p={p} c={c} center />
    <ol className="relative mx-auto max-w-5xl">
      <span className="absolute bottom-0 left-4 top-0 w-px md:left-1/2" style={{ background: "var(--line)" }} aria-hidden />
      {items.map((it, i) => { const right = i % 2 === 1; return (
        <li key={i} className="relative grid gap-4 pb-14 pl-14 last:pb-0 md:grid-cols-2 md:gap-20 md:pl-0">
          <span className="absolute left-4 top-2 size-4 -translate-x-1/2 rounded-full ring-8 md:left-1/2" style={{ background: "var(--accent)", ["--tw-ring-color" as string]: "color-mix(in srgb, var(--accent) 25%, transparent)" }} aria-hidden />
          <div className={`${right ? "md:col-start-2" : "md:text-right"}`}>
            <div style={{ ...H, color: "var(--hi)" }} className="text-5xl md:text-6xl">{s(it.year)}</div>
            <h3 style={H} className="mt-1 text-2xl">{s(it.title)}</h3>{s(it.text) && <p className="mt-2" style={{ color: "var(--muted)" }}>{s(it.text)}</p>}
            {s(it.image) && <img src={img(s(it.image), STOCK.pitch)} alt="" className={`mt-4 aspect-[16/10] w-full object-cover ${right ? "" : "md:ml-auto"}`} style={{ borderRadius: "var(--r)" }} loading="lazy" />}
          </div>
        </li>); })}
    </ol></>);
}

export function Tiers({ p, c }: { p: P; c: Ctx }) {
  const items = list(p.items);
  return (<><Head p={p} c={c} center />
    <ul className={`mx-auto grid max-w-6xl items-stretch gap-6 ${items.length === 2 ? "md:grid-cols-2 max-w-4xl" : items.length >= 4 ? "md:grid-cols-2 lg:grid-cols-4" : "md:grid-cols-3"}`}>{items.map((t, i) => { const f = t.featured === true; return (
      <li key={i} className={`relative flex flex-col gap-5 p-8 ${f ? "md:-my-4 md:py-12" : ""}`} style={{ background: f ? "var(--accent)" : "var(--card)", color: f ? "var(--on-accent)" : "var(--card-ink)", borderRadius: "var(--r)", border: f ? "none" : "1px solid var(--line)", boxShadow: f ? "0 30px 80px -20px color-mix(in srgb, var(--accent) 60%, transparent)" : undefined }}>
        {f && <span className="absolute right-5 top-5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-widest" style={{ background: "var(--on-accent)", color: "var(--accent)" }}>Most popular</span>}
        <h3 style={H} className="text-2xl">{s(t.name)}</h3>
        <p className="flex items-baseline gap-1"><span style={H} className="text-6xl">{s(t.price)}</span>{s(t.period) && <span className="opacity-70">/ {s(t.period)}</span>}</p>
        <ul className="flex-1 space-y-2.5">{s(t.perks).split("\n").map((x) => x.trim()).filter(Boolean).map((x, j) => <li key={j} className="flex items-start gap-2.5"><Check className="mt-1 size-4 shrink-0" aria-hidden />{x}</li>)}</ul>
        {s(t.btn) && <Btn to={s(t.to)} label={s(t.btn)} c={c} tone={f ? "light" : "solid"} />}</li>); })}</ul></>);
}

export function Testimonials({ p, c }: { p: P; c: Ctx }) {
  const items = list(p.items);
  return (<><Head p={p} c={c} />
    <ul className="grid gap-5 md:grid-cols-3">{items.map((t, i) => (
      <li key={i} className="flex flex-col gap-6 p-7" style={{ background: "var(--card)", color: "var(--card-ink)", borderRadius: "var(--r)" }}>
        <span style={{ ...H, color: "var(--hi)" }} className="text-7xl leading-[.5]" aria-hidden>&ldquo;</span>
        <p className="flex-1 text-xl leading-snug">{s(t.text)}</p>
        <div className="flex items-center gap-3">{s(t.image) ? <img src={img(s(t.image), STOCK.player)} alt="" className="size-11 rounded-full object-cover" /> : <span className="grid size-11 place-items-center rounded-full text-sm font-bold" style={{ background: "var(--accent)", color: "var(--on-accent)" }}>{s(t.by).slice(0, 1)}</span>}
          <span><b className="block">{s(t.by)}</b><span className="text-sm opacity-65">{s(t.role)}</span></span></div></li>))}</ul></>);
}

/** A row of cards you swipe sideways: news and players. */
export function Rail({ children }: { children: React.ReactNode[] }) {
  if (!children.length) return <Empty>Nothing to show yet.</Empty>;
  return <div className="fx-rail -mx-5 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-4 [scrollbar-width:thin] md:mx-0 md:px-0">{children.map((x, i) => <div key={i} className="w-[78%] shrink-0 snap-start sm:w-[44%] lg:w-[28%] [&>*]:h-full [&>*]:overflow-hidden [&>*]:rounded-[var(--r)]">{x}</div>)}</div>;
}
