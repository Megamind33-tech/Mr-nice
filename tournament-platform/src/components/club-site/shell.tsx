/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Menu } from "lucide-react";
import { NewsletterForm } from "./newsletter";
import { ReportButton } from "@/components/report-button";
import { PoweredBy } from "@/components/club-templates/powered-by";
import { BRAND } from "@/lib/brand";
import { Crest, D, Wrap, href } from "./blocks";
import { themeVars, type SkinId } from "./theme";
import type { SiteClub } from "./types";

const NAV = [["", "Home"], ["/news", "News"], ["/live", "Live"], ["/events", "Events"], ["/team", "Team"], ["/tickets", "Tickets"], ["/shop", "Shop"], ["/support", "Support us"], ["/members", "The Stand"], ["/contact", "Contact"]] as const;
const SOC: [keyof SiteClub["social"], string][] = [["facebook", "f"], ["instagram", "ig"], ["x", "x"], ["youtube", "yt"], ["tiktok", "tt"], ["whatsapp", "wa"]];

export function Socials({ club, className = "" }: { club: SiteClub; className?: string }) {
  const on = SOC.filter(([k]) => club.social[k]);
  if (!on.length) return null;
  return <ul className={`flex gap-2 ${className}`} aria-label="Social media">{on.map(([k, l]) => <li key={k}><a href={club.social[k]} target="_blank" rel="noopener noreferrer" aria-label={k} className="flex size-9 items-center justify-center rounded-full border text-xs font-extrabold uppercase transition hover:brightness-125" style={{ borderColor: "currentColor" }}>{l}</a></li>)}</ul>;
}

function MobileMenu({ club, skin }: { club: SiteClub; skin: SkinId }) {
  return (
    <details className="group relative lg:hidden">
      <summary className="flex size-11 cursor-pointer list-none items-center justify-center" aria-label="Menu"><Menu /></summary>
      <nav className="absolute right-0 top-12 z-50 w-64 border p-3 shadow-2xl" style={{ background: "var(--ground)", borderColor: "var(--line)", color: "var(--ink)" }} aria-label="Mobile">
        {NAV.map(([p, l]) => <Link key={l} href={href(club, p)} style={D(skin)} className="block px-3 py-2.5 text-xl hover:opacity-70">{l}</Link>)}
      </nav>
    </details>
  );
}

function Header({ club, skin }: { club: SiteClub; skin: SkinId }) {
  const links = (cls: string) => NAV.map(([p, l]) => <Link key={l} href={href(club, p)} className={cls}>{l}</Link>);
  if (skin === "stadium") return (
    <header className="relative z-30" style={{ background: "#000", color: "#fff", borderBottom: "2px solid var(--accent)" }}>
      <Wrap className="flex min-h-24 items-center justify-between gap-6">
        <Link href={href(club)} className="flex items-center gap-3" aria-label={`${club.name} home`}><Crest club={club} size={72} /></Link>
        <div className="hidden flex-1 flex-col items-end gap-3 py-3 lg:flex"><Socials club={club} /><nav style={D(skin)} className="flex gap-6 text-xl" aria-label="Main">{links("border-b-2 border-transparent pb-1 hover:border-[var(--accent)]")}</nav></div>
        <MobileMenu club={club} skin={skin} />
      </Wrap>
    </header>
  );
  if (skin === "broadcast") return (
    <header className="relative z-30" style={{ background: "#fff", color: "#0b0b0f", borderTop: "4px solid var(--accent)" }}>
      <div className="hidden border-b border-black/10 lg:block"><Wrap className="flex h-12 items-center justify-between text-xs font-bold uppercase tracking-widest"><span className="flex gap-6"><Link href={href(club, "/tickets")}>Tickets</Link><Link href={href(club, "/shop")}>Shop</Link><Link href={href(club, "/support")}>Support us</Link></span><Socials club={club} className="[&_a]:size-7" /></Wrap></div>
      <Wrap className="flex h-24 items-center justify-between gap-6">
        <Link href={href(club)} className="flex items-center gap-4" aria-label={`${club.name} home`}><Crest club={club} size={64} /><span className="hidden text-lg font-extrabold uppercase tracking-wide sm:block" style={D(skin)}>{club.name}</span></Link>
        <nav style={D(skin)} className="hidden gap-8 text-xl lg:flex" aria-label="Main">{links("border-b-[3px] border-transparent pb-1 hover:border-[var(--accent)]")}</nav>
        <div className="flex items-center gap-2"><MobileMenu club={club} skin={skin} /></div>
      </Wrap>
    </header>
  );
  if (skin === "pitch") return (
    <header className="relative z-30" style={{ background: "#000", color: "#fff" }}>
      <Wrap className="flex h-16 items-center justify-between gap-6">
        <Link href={href(club)} className="flex items-center gap-3" aria-label={`${club.name} home`}><Crest club={club} size={40} /><span style={D(skin)} className="hidden text-lg sm:block">{club.name}</span></Link>
        <nav className="hidden items-center gap-7 text-[15px] lg:flex" aria-label="Main">{links("hover:text-[var(--hi)] hover:opacity-80")}</nav>
        <div className="flex items-center gap-3"><Link href={href(club, "/tickets")} style={{ background: "var(--accent)", color: "var(--on-accent)" }} className="hidden rounded-xl px-5 py-2 text-[15px] font-medium sm:block">Buy tickets</Link><MobileMenu club={club} skin={skin} /></div>
      </Wrap>
    </header>
  );
  return (
    <header className="relative z-30" style={{ background: "#fff", color: "#0b0b0f" }}>
      <div style={{ background: "#0b0b0f", color: "#fff" }} className="text-xs"><Wrap className="flex h-9 items-center justify-between"><span className="opacity-70">{[club.city, club.country].filter(Boolean).join(", ") || "Official club website"}</span><Socials club={club} className="[&_a]:size-6 [&_a]:text-[10px]" /></Wrap></div>
      <Wrap className="flex h-20 items-center justify-between gap-6">
        <Link href={href(club)} className="flex items-center gap-3" aria-label={`${club.name} home`}><Crest club={club} size={52} /><span style={D(skin)} className="hidden text-lg sm:block">{club.name}</span></Link>
        <nav className="hidden items-center gap-7 text-sm font-bold uppercase tracking-wider lg:flex" aria-label="Main">{links("border-b-2 border-transparent pb-1 hover:border-[var(--accent)]")}</nav>
        <div className="flex items-center gap-3"><Link href={href(club, "/tickets")} style={{ background: "var(--accent)", color: "var(--on-accent)" }} className="hidden px-5 py-2.5 text-sm font-extrabold uppercase tracking-wider sm:block">Buy tickets</Link><MobileMenu club={club} skin={skin} /></div>
      </Wrap>
    </header>
  );
}

function Footer({ club, skin }: { club: SiteClub; skin: SkinId }) {
  const bg = skin === "broadcast" ? "color-mix(in srgb, var(--ground) 55%, #000)" : skin === "clean" || skin === "pitch" ? "#0b0b0f" : "#0a0a0a";
  const col = (title: string, items: [string, string][]) => (
    <div><h3 style={D(skin)} className="mb-3 border-b-2 pb-2 text-xl" >{title}</h3><ul className="text-sm text-white/75">{items.map(([p, l]) => <li key={l}><Link href={href(club, p)} className="inline-flex min-h-9 items-center hover:text-white">{l}</Link></li>)}</ul></div>
  );
  return (
    <footer style={{ background: bg, color: "#fff" }}>
      <div className="border-b border-white/10"><Wrap className="grid items-center gap-4 py-8 md:grid-cols-2"><div><h3 style={D(skin)} className="text-2xl">Stay up to date with {club.name}</h3><p className="text-sm text-white/65">News, fixtures and offers by email. Unsubscribe any time.</p></div><NewsletterForm clubId={club.id} /></Wrap></div>
      <Wrap className="grid gap-10 py-14 md:grid-cols-4 [&_h3]:border-[var(--accent)]">
        <div className="space-y-4"><Crest club={club} size={72} /><p style={D(skin)} className="text-2xl">{club.name}</p>{club.tagline && <p className="text-sm text-white/70">{club.tagline}</p>}<Socials club={club} /></div>
        {col("Club", [["/news", "News"], ["/team", "The team"], ["/contact", "About the club"]])}
        {col("Fans", [["/tickets", "Tickets"], ["/shop", "Club shop"], ["/support", "Support the club"], ["/members", "The Stand: members"]])}
        <div><h3 style={D(skin)} className="mb-3 border-b-2 pb-2 text-xl">Contact</h3><ul className="space-y-1.5 text-sm text-white/75">{club.address && <li>{club.address}</li>}{club.email && <li><a className="hover:text-white" href={`mailto:${club.email}`}>{club.email}</a></li>}{club.phone && <li>{club.phone}</li>}{!club.address && !club.email && !club.phone && <li>Contact details coming soon.</li>}</ul></div>
      </Wrap>
      <div className="border-t border-white/10"><Wrap className="flex flex-wrap items-center justify-between gap-3 py-5 text-xs text-white/55"><span>&copy; {new Date().getFullYear()} {club.name}. All rights reserved.</span><span className="flex items-center gap-5"><ReportButton type="club" id={club.id} />{!club.premium && <><Link href="/register" className="hover:text-white">Get a free club website on {BRAND.name}</Link><PoweredBy /></>}</span></Wrap></div>
    </footer>
  );
}

export function ClubShell({ club, skin, children }: { club: SiteClub; skin: SkinId; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col" style={{ ...themeVars(skin, club.accent), background: "var(--ground)", color: "var(--ink)" }}>
      {club.isExample && (
        <p role="note" className="bg-[#c9f53b] px-4 py-2 text-center text-sm font-semibold text-black">
          Example club. GSN made this page to show what a club gets. It is not a real club, and nothing here can be bought or joined. <a href="/register" className="underline">Put your real club on GSN</a>
        </p>
      )}
      <Header club={club} skin={skin} />
      <div className="flex-1">{children}</div>
      <Footer club={club} skin={skin} />
    </div>
  );
}

/** Banner at the top of inner pages. */
export function PageHero({ skin, title, kicker, image }: { skin: SkinId; title: string; kicker?: string; image?: string }) {
  return (
    <section className="relative isolate overflow-hidden" style={{ background: skin === "clean" || skin === "pitch" ? "#0b0b0f" : "color-mix(in srgb, var(--ground) 80%, #000)", color: "#fff" }}>
      {image && <img src={image} alt="" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-35" />}
      <Wrap className="py-14 md:py-20">{kicker && <p className="mb-2 text-sm font-bold uppercase tracking-[.3em]" style={{ color: "var(--hi)" }}>{kicker}</p>}<h1 style={D(skin)} className="text-5xl md:text-7xl">{title}</h1></Wrap>
      <span className="absolute inset-x-0 bottom-0 h-1" style={{ background: "var(--accent)" }} />
    </section>
  );
}
