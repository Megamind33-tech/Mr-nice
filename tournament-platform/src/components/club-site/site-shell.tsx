/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { Menu } from "lucide-react";
import { Crest, Wrap, href } from "./blocks";
import { NewsletterForm } from "./newsletter";
import { Socials } from "./shell";
import { Fx } from "./fx";
import { siteVars } from "./site-theme";
import { ReportButton } from "@/components/report-button";
import { PoweredBy } from "@/components/club-templates/powered-by";
import { BRAND } from "@/lib/brand";
import { resolveLink, type SiteDoc } from "@/lib/site/spec";
import type { SiteClub } from "./types";

const H: React.CSSProperties = { fontFamily: "var(--h-font)", textTransform: "var(--h-case)" as "none", fontWeight: "var(--h-weight)" as unknown as number };

function NavLink({ club, to, label, className = "" }: { club: SiteClub; to: string; label: string; className?: string }) {
  const u = resolveLink(club.slug, to);
  return /^https?:|^mailto:|^tel:/.test(u) ? <a href={u} className={className}>{label}</a> : <Link href={u} className={className}>{label}</Link>;
}

function Header({ club, doc }: { club: SiteClub; doc: SiteDoc }) {
  const t = doc.theme, overlay = t.header === "overlay", centered = t.header === "centered";
  const links = doc.nav.map((l) => <NavLink key={l.label + l.to} club={club} to={l.to} label={l.label} className="py-1 transition hover:opacity-70" />);
  const cta = doc.cta && <NavLink club={club} to={doc.cta.to} label={doc.cta.label} className="inline-flex px-5 py-2.5 text-sm font-bold transition hover:opacity-85" />;
  const ctaStyle: React.CSSProperties = { background: "var(--accent)", color: "var(--on-accent)", borderRadius: t.button === "pill" ? 9999 : "var(--r)", ...H };
  const menu = (
    <details className="group relative lg:hidden">
      <summary className="flex size-11 cursor-pointer list-none items-center justify-center" aria-label="Menu"><Menu /></summary>
      <nav className="absolute right-0 top-12 z-50 w-64 border p-3 shadow-2xl" style={{ background: "var(--ground)", borderColor: "var(--line)", color: "var(--ink)", borderRadius: "var(--r)" }} aria-label="Mobile">
        {doc.nav.map((l) => <NavLink key={l.label + l.to} club={club} to={l.to} label={l.label} className="block px-3 py-2.5 text-lg hover:opacity-70" />)}
        {doc.cta && <div className="mt-2 px-1"><span className="block text-center" style={ctaStyle}>{cta}</span></div>}
      </nav>
    </details>
  );
  const bar = overlay ? { position: "absolute" as const, insetInline: 0, top: 0, background: "linear-gradient(rgba(0,0,0,.55), transparent)", color: "#fff" } : { background: "var(--ground)", color: "var(--ink)", borderBottom: "1px solid var(--line)" };
  return (
    <header className="z-30" style={bar}>
      {centered ? (
        <Wrap className="flex flex-col items-center gap-3 py-4">
          <div className="flex w-full items-center justify-between lg:justify-center"><Link href={href(club)} className="flex items-center gap-3" aria-label={`${club.name} home`}><Crest club={club} size={56} /><span style={H} className="text-2xl">{club.name}</span></Link><div className="lg:hidden">{menu}</div></div>
          <nav className="hidden items-center gap-8 lg:flex" style={H} aria-label="Main">{links}<span style={ctaStyle}>{cta}</span></nav>
        </Wrap>
      ) : (
        <Wrap className="flex h-20 items-center justify-between gap-6">
          <Link href={href(club)} className="flex items-center gap-3" aria-label={`${club.name} home`}><Crest club={club} size={48} /><span style={H} className="hidden text-xl sm:block">{club.name}</span></Link>
          <nav className="hidden items-center gap-7 text-lg lg:flex" style={H} aria-label="Main">{links}<span style={ctaStyle}>{cta}</span></nav>
          {menu}
        </Wrap>
      )}
    </header>
  );
}

function Footer({ club, doc }: { club: SiteClub; doc: SiteDoc }) {
  const f = doc.footer;
  return (
    <footer style={{ background: "color-mix(in srgb, var(--ground) 86%, var(--ink))", color: "var(--ink)", borderTop: "1px solid var(--line)" }}>
      {f.newsletter && <div style={{ borderBottom: "1px solid var(--line)" }}><Wrap className="grid items-center gap-4 py-8 md:grid-cols-2"><div><h3 style={H} className="text-2xl">Stay up to date with {club.name}</h3><p className="text-sm" style={{ color: "var(--muted)" }}>Fixtures, news and offers by email. No spam.</p></div><NewsletterForm clubId={club.id} /></Wrap></div>}
      <Wrap className="grid gap-10 py-12 md:grid-cols-4">
        <div className="space-y-4"><Crest club={club} size={64} /><p style={H} className="text-2xl">{club.name}</p>{(f.text || club.tagline) && <p className="text-sm" style={{ color: "var(--muted)" }}>{f.text || club.tagline}</p>}{f.socials && <Socials club={club} />}</div>
        {f.columns.map((col) => <div key={col.title}><h3 style={H} className="mb-3 text-lg">{col.title}</h3><ul className="text-sm" style={{ color: "var(--muted)" }}>{col.links.map((l) => <li key={l.label}><NavLink club={club} to={l.to} label={l.label} className="inline-flex min-h-9 items-center hover:underline" /></li>)}</ul></div>)}
        <div><h3 style={H} className="mb-3 text-lg">Contact</h3><ul className="space-y-1.5 text-sm" style={{ color: "var(--muted)" }}>{club.address && <li>{club.address}</li>}{club.email && <li><a className="hover:underline" href={`mailto:${club.email}`}>{club.email}</a></li>}{club.phone && <li>{club.phone}</li>}</ul></div>
      </Wrap>
      <div style={{ borderTop: "1px solid var(--line)" }}><Wrap className="flex flex-wrap items-center justify-between gap-3 py-5 text-xs" ><span style={{ color: "var(--muted)" }}>&copy; {new Date().getFullYear()} {club.name}. All rights reserved.</span><span className="flex items-center gap-5" style={{ color: "var(--muted)" }}><ReportButton type="club" id={club.id} />{!club.premium && <><Link href="/register" className="hover:underline">Get a free club website on {BRAND.name}</Link><PoweredBy /></>}</span></Wrap></div>
    </footer>
  );
}

/** The frame around a club's builder-made site: its own header and footer in the theme's fonts and colours. */
export function SiteShell({ club, doc, children, edit = false }: { club: SiteClub; doc: SiteDoc; children: React.ReactNode; edit?: boolean }) {
  return (
    <div className={`relative flex min-h-screen flex-col ${doc.theme.grain ? "fx-grain-site" : ""}`} style={{ ...siteVars(doc.theme), background: "var(--ground)", color: "var(--ink)" }}>
      {club.isExample && <p role="note" className="bg-[#c9f53b] px-4 py-2 text-center text-sm font-semibold text-black">Example club. GSN made this page to show what a club gets. It is not a real club, and nothing here can be bought or joined. <a href="/register" className="underline">Put your real club on GSN</a></p>}
      {!edit && <Fx />}
      <Header club={club} doc={doc} />
      <div className="flex-1">{children}</div>
      <Footer club={club} doc={doc} />
    </div>
  );
}
