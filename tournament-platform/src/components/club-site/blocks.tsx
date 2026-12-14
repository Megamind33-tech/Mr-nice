/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { ArrowRight, Shirt } from "lucide-react";
import { money } from "@/lib/money";
import { STOCK, img, kickoff, shortDate, type SiteClub } from "./types";
import type { SkinId } from "./theme";

export const href = (c: { slug: string }, p = "") => `/clubs/${c.slug}${p}`;
/** Heading style per skin. A site-builder theme overrides the font, case and weight through --h-font, --h-case and --h-weight. */
const disp = (skin: SkinId) => {
  const base = skin === "pitch" ? { fontFamily: "var(--font-inter), sans-serif", fontWeight: 800, letterSpacing: "-0.03em", textTransform: "none" as const } : skin === "clean" ? { fontFamily: "var(--font-wide), sans-serif", fontStretch: "125%", fontWeight: 900, textTransform: "uppercase" as const } : { fontFamily: "var(--font-display), sans-serif", fontWeight: 800, textTransform: "uppercase" as const };
  return { ...base, fontFamily: `var(--h-font, ${base.fontFamily})`, textTransform: `var(--h-case, ${base.textTransform})` as "none" };
};
export const D = disp;

export function Crest({ club, size = 56 }: { club: Pick<SiteClub, "name" | "logoKey" | "accent">; size?: number }) {
  if (club.logoKey) return <img src={`/media/${club.logoKey}`} alt={`${club.name} crest`} width={size} height={size} style={{ width: size, height: size }} className="object-contain" />;
  const ini = club.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return (
    <span aria-label={`${club.name} crest`} style={{ width: size, height: size, background: "var(--accent)", color: "var(--on-accent)", clipPath: "polygon(50% 0, 100% 12%, 100% 60%, 50% 100%, 0 60%, 0 12%)", fontFamily: "var(--font-display)", fontSize: size * 0.4 }} className="inline-flex items-center justify-center pb-1 font-extrabold">{ini}</span>
  );
}

export function SectionTitle({ skin, children, href: to, cta = "View all", center }: { skin: SkinId; children: React.ReactNode; href?: string; cta?: string; center?: boolean }) {
  return (
    <div className={`mb-8 flex items-end gap-4 ${center ? "justify-center text-center" : "justify-between"}`}>
      <h2 style={{ ...disp(skin), color: "var(--ink)" }} className={skin === "clean" || skin === "pitch" ? "text-3xl md:text-5xl" : "text-4xl md:text-5xl"}>{children}</h2>
      {to && !center && <Link href={to} className="inline-flex shrink-0 items-center gap-1.5 border-b-2 pb-0.5 text-sm font-bold uppercase tracking-wider" style={{ borderColor: "var(--hi)", color: "var(--ink)" }}>{cta} <ArrowRight className="size-4" /></Link>}
    </div>
  );
}
export const Wrap = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => <div className={`mx-auto w-full max-w-7xl px-5 ${className}`}>{children}</div>;

type Post = { id: string; title: string; category: string; body: string; imageKey: string | null; createdAt: Date; excerpt?: string | null };
export function NewsCard({ club, skin, post, big }: { club: SiteClub; skin: SkinId; post: Post; big?: boolean }) {
  const full = post.excerpt?.trim() || post.body.replace(/\s+/g, " "), plain = full.slice(0, 130);
  return (
    <Link href={href(club, `/news/${post.id}`)} className="group relative flex flex-col overflow-hidden" style={{ background: "var(--card)", color: "var(--card-ink)" }}>
      <span className="absolute inset-x-0 top-0 z-10 h-1" style={{ background: "var(--accent)" }} />
      <span className="absolute right-0 top-1 z-10 px-3 py-1 text-xs font-bold uppercase tracking-widest" style={{ background: "var(--accent)", color: "var(--on-accent)" }}>{post.category}</span>
      <div className={`overflow-hidden ${big ? "aspect-[16/10]" : "aspect-[4/3]"}`}><img src={img(post.imageKey, STOCK.pitch)} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" /></div>
      <div className="flex flex-1 flex-col gap-2 p-5">
        <time className="text-xs font-bold uppercase tracking-widest" style={{ color: skin === "stadium" ? "var(--hi)" : "inherit", opacity: skin === "stadium" ? 1 : 0.6 }}>{shortDate(post.createdAt)} {post.createdAt.getUTCFullYear()}</time>
        <h3 style={disp(skin)} className="text-xl leading-tight md:text-2xl">{post.title}</h3>
        <p className="text-sm opacity-70">{plain}{full.length > 130 ? "..." : ""}</p>
      </div>
    </Link>
  );
}

type Ev = { id: string; title: string; opponent: string | null; startsAt: Date; venue: string | null; priceCents: number; soldOut: boolean };
export function FixtureCard({ club, skin, ev }: { club: SiteClub; skin: SkinId; ev: Ev }) {
  return (
    <div className="flex flex-col" style={{ background: "var(--card)", color: "var(--card-ink)" }}>
      <div className="flex items-center justify-center gap-5 px-5 py-7">
        <Crest club={club} size={64} />
        <span style={disp(skin)} className="text-2xl opacity-60">vs</span>
        <span className="flex size-16 items-center justify-center rounded-full border-2 text-xl font-extrabold" style={{ borderColor: "var(--accent)", fontFamily: "var(--font-display)" }}>{(ev.opponent ?? "TBC").split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase()}</span>
      </div>
      <div className="flex items-stretch">
        <div className="flex-1 px-5 py-4"><div style={disp(skin)} className="text-xl">{kickoff(ev.startsAt)}</div><div className="text-sm opacity-70">{ev.title}{ev.venue ? ` · ${ev.venue}` : ""}</div></div>
        {ev.soldOut ? <span style={{ ...disp(skin), background: "#7a7a7a", color: "#fff" }} className="flex items-center px-6 text-lg">Sold out</span>
          : <Link href={href(club, `/tickets/${ev.id}`)} style={{ ...disp(skin), background: "var(--accent)", color: "var(--on-accent)" }} className="flex items-center px-6 text-lg transition hover:brightness-110">Tickets {money(ev.priceCents, club.currency)}</Link>}
      </div>
    </div>
  );
}

type Prod = { id: string; name: string; priceCents: number; imageKey: string | null };
export function ProductCard({ club, skin, p }: { club: SiteClub; skin: SkinId; p: Prod }) {
  return (
    <Link href={href(club, `/shop/${p.id}`)} className="group block" style={{ color: "var(--ink)" }}>
      <div className="relative aspect-square overflow-hidden" style={{ background: "var(--card)", color: "var(--card-ink)" }}>
        {p.imageKey ? <img src={`/media/${p.imageKey}`} alt={p.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" loading="lazy" />
          : <div className="flex h-full items-center justify-center" style={{ color: "var(--accent)" }}><Shirt className="size-1/2" strokeWidth={1.2} /></div>}
      </div>
      <div className="mt-3 flex items-start justify-between gap-3"><h3 style={disp(skin)} className="text-lg leading-tight">{p.name}</h3><b style={{ color: "var(--hi)" }} className="shrink-0 text-lg">{money(p.priceCents, club.currency)}</b></div>
    </Link>
  );
}

type Pl = { id: string; name: string; position: string; shirtNumber: number | null; photoKey: string | null };
export function PlayerCard({ skin, p }: { skin: SkinId; p: Pl }) {
  const [first, ...rest] = p.name.split(" ");
  return (
    <div className="relative overflow-hidden" style={{ background: "var(--card)", color: "var(--card-ink)" }}>
      <span className="absolute -right-2 -top-3 select-none text-[7.5rem] leading-none opacity-[.1]" style={{ ...disp(skin), color: "var(--accent)" }}>{p.shirtNumber ?? ""}</span>
      <div className="relative aspect-[4/5]">{p.photoKey ? <img src={`/media/${p.photoKey}`} alt={p.name} className="h-full w-full object-cover" loading="lazy" /> :
        <div className="flex h-full items-end p-4"><span style={{ ...disp(skin), color: "var(--accent)" }} className="text-8xl opacity-90">{p.shirtNumber ?? "-"}</span></div>}</div>
      <div className="relative p-4" style={{ borderTop: "3px solid var(--accent)" }}>
        <div className="text-xs font-bold uppercase tracking-widest opacity-60">{POS[p.position] ?? p.position}</div>
        <div style={disp(skin)} className="text-xl leading-tight"><span className="font-medium opacity-70">{first}</span> {rest.join(" ")}</div>
      </div>
    </div>
  );
}
const POS: Record<string, string> = { GK: "Goalkeeper", DEF: "Defender", MID: "Midfielder", FWD: "Forward" };

export function SponsorWall({ sponsors, skin }: { sponsors: { id: string; name: string; url: string | null; logoKey: string | null }[]; skin: SkinId }) {
  if (!sponsors.length) return null;
  return (
    <section className="py-14" style={{ borderTop: "1px solid var(--line)" }}>
      <Wrap><p style={disp(skin)} className="mb-6 text-center text-sm tracking-[.3em] opacity-70">Our partners</p>
        <ul className="flex flex-wrap items-center justify-center gap-x-12 gap-y-6">
          {sponsors.map((s) => { const inner = s.logoKey ? <img src={`/media/${s.logoKey}`} alt={s.name} className="h-12 w-auto max-w-40 object-contain" /> : <span style={disp(skin)} className="text-2xl opacity-80">{s.name}</span>;
            return <li key={s.id}>{s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer sponsored" className="block opacity-80 transition hover:opacity-100">{inner}</a> : inner}</li>; })}
        </ul></Wrap>
    </section>
  );
}

export function Cta({ skin, title, text, to, label }: { skin: SkinId; title: string; text: string; to: string; label: string }) {
  return (
    <section style={{ background: "var(--accent)", color: "var(--on-accent)" }}>
      <Wrap className="flex flex-col items-start justify-between gap-6 py-12 md:flex-row md:items-center">
        <div className="max-w-2xl"><h2 style={disp(skin)} className="text-4xl md:text-5xl">{title}</h2><p className="mt-2 text-lg opacity-85">{text}</p></div>
        <Link href={to} style={{ ...disp(skin), background: "var(--on-accent)", color: "var(--accent)" }} className="inline-flex items-center gap-2 px-8 py-4 text-xl transition hover:opacity-90">{label} <ArrowRight className="size-5" /></Link>
      </Wrap>
    </section>
  );
}
