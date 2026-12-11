import Image from "next/image";
import Link from "next/link";
import { inkOn } from "@/lib/color";
import { POS_LABEL, POS_ORDER, fmtDate, place, type SiteProps } from "./types";
import { PoweredBy } from "./powered-by";
import hero from "../../../public/img/hero-striker.jpg";

/** MATCHDAY: white, oversized wide sans, a bold accent block and a live-feeling score strip. Modern top-flight media look. */
export function Matchday({ club, squad, matches, stars, counts }: SiteProps) {
  const a = club.accent, ink = inkOn(a);
  const w = { fontFamily: "var(--font-wide), sans-serif", fontStretch: "125%", fontWeight: 900 } as const;
  return (
    <div className="min-h-screen bg-white text-[#0b0b0f]">
      <div className="flex gap-3 overflow-x-auto bg-[#0b0b0f] px-5 py-2.5 text-xs text-white">
        {matches.length === 0 ? <span className="text-white/60">Results will appear here</span> : matches.slice(0, 6).map((m) => (
          <Link key={m.id} href={`/matches/${m.id}`} className="flex shrink-0 items-center gap-2 border-r border-white/20 pr-3 hover:text-white/70"><b>{club.name}</b><b style={{ color: a }}>{m.ours}-{m.theirs}</b><span>{m.opponent}</span></Link>
        ))}
      </div>
      <header className="sticky top-0 z-20 border-b border-black/10 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5">
          <span className="flex items-center gap-2 text-xl" style={w}><span className="size-7" style={{ background: a }} />{club.name.toUpperCase()}</span>
          <nav className="hidden gap-7 text-sm font-bold uppercase md:flex">{["Results", "Players", "Squad", "About"].map((n) => <a key={n} href={`#${n.toLowerCase()}`} className="hover:underline" style={{ textDecorationColor: a, textDecorationThickness: 3, textUnderlineOffset: 6 }}>{n}</a>)}</nav>
        </div>
      </header>

      <section className="relative isolate overflow-hidden bg-[#0b0b0f] text-white">
        <Image src={hero} alt="" fill priority sizes="100vw" className="-z-20 object-cover object-[60%_35%] opacity-80" />
        <div className="absolute inset-y-0 left-0 -z-10 w-[62%] origin-top-left -skew-x-12 -translate-x-16" style={{ background: a }} />
        <div className="mx-auto max-w-7xl px-5 py-24 md:py-36">
          <h1 className="max-w-3xl text-5xl leading-[.95] sm:text-7xl md:text-8xl" style={{ ...w, color: ink }}>{club.name.toUpperCase()}</h1>
          {place(club) && <p className="mt-5 text-lg font-bold uppercase tracking-widest" style={{ color: ink }}>{place(club)}</p>}
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl grid-cols-3 gap-px bg-black/10">
        {[[counts.players, "Players"], [counts.results, "Matches"], [counts.confirmed, "Confirmed"]].map(([v, l]) => (
          <div key={l as string} className="bg-white py-8 text-center"><div className="text-5xl md:text-7xl" style={w}>{v}</div><div className="mt-1 text-xs font-bold uppercase tracking-widest text-black/50">{l}</div></div>
        ))}
      </section>

      <section id="results" className="mx-auto max-w-7xl px-5 py-20">
        <h2 className="text-4xl md:text-5xl" style={w}>RESULTS</h2>
        {matches.length === 0 ? <p className="mt-6 text-black/60">No results posted yet.</p> : (
          <ul className="mt-8 grid gap-4 md:grid-cols-2">
            {matches.slice(0, 6).map((m) => (
              <li key={m.id}><Link href={`/matches/${m.id}`} className="flex items-center gap-5 border-2 border-black p-5 transition hover:-translate-y-1 hover:shadow-[6px_6px_0_0_var(--a)]" style={{ ["--a" as string]: a }}>
                <span className="text-5xl" style={{ ...w, color: a === "#ffffff" ? "#000" : a }}>{m.ours}-{m.theirs}</span>
                <span className="flex-1"><b className="block text-lg">vs {m.opponent}</b><span className="text-sm text-black/55">{fmtDate(m.date)}</span></span>
                {m.confirmed && <span className="px-2 py-1 text-xs font-bold uppercase" style={{ background: a, color: ink }}>Confirmed</span>}
              </Link></li>
            ))}
          </ul>
        )}
      </section>

      {stars.length > 0 && <section id="players" className="bg-[#f2f2f4] py-20"><div className="mx-auto max-w-7xl px-5">
        <h2 className="text-4xl md:text-5xl" style={w}>TOP PERFORMERS</h2>
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {stars.slice(0, 4).map((p) => (
            <li key={p.id}><Link href={`/players/${p.id}`} className="group relative block overflow-hidden bg-[#0b0b0f] p-6 text-white">
              <span className="absolute -right-3 -top-6 text-[8rem] leading-none opacity-20" style={{ ...w, color: a }}>{p.shirtNumber ?? ""}</span>
              <div className="relative"><div className="text-xs font-bold uppercase tracking-widest" style={{ color: a }}>{POS_LABEL[p.position].slice(0, -1)}</div><div className="mt-10 text-2xl leading-tight" style={w}>{p.name.toUpperCase()}</div><div className="mt-2 text-sm text-white/65">{p.goals} goals · {p.assists} assists</div><div className="mt-3 text-3xl" style={{ ...w, color: a }}>{p.points % 1 ? p.points.toFixed(1) : p.points}<span className="text-xs text-white/60"> PTS</span></div></div>
            </Link></li>
          ))}
        </ul>
      </div></section>}

      <section id="squad" className="mx-auto max-w-7xl px-5 py-20">
        <h2 className="text-4xl md:text-5xl" style={w}>SQUAD</h2>
        {squad.length === 0 ? <p className="mt-6 text-black/60">Squad coming soon.</p> : POS_ORDER.map((c) => {
          const g = squad.filter((p) => p.position === c); if (!g.length) return null;
          return <div key={c} className="mt-10"><h3 className="text-xs font-bold uppercase tracking-[0.25em] text-black/50">{POS_LABEL[c]}</h3>
            <ul className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-6">{g.map((p) => (
              <li key={p.id} className="border-2 border-black p-4"><div className="text-5xl" style={{ ...w, WebkitTextStroke: `2px ${a === "#ffffff" ? "#000" : a}`, color: "transparent" }}>{p.shirtNumber ?? "-"}</div><div className="mt-2 font-bold leading-tight">{p.name}</div><div className="text-xs text-black/50">Age {p.age}</div></li>
            ))}</ul></div>;
        })}
      </section>

      <section id="about" className="py-20 text-white" style={{ background: "#0b0b0f" }}><div className="mx-auto max-w-4xl px-5">
        <h2 className="text-4xl md:text-5xl" style={{ ...w, color: a }}>THE CLUB</h2>
        <p className="mt-6 whitespace-pre-line text-xl leading-relaxed text-white/80">{club.about || "This club has not added its story yet."}</p>
      </div></section>
      <footer className="bg-black py-8 text-white"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 text-sm text-white/60"><span>&copy; {new Date().getFullYear()} {club.name}</span><PoweredBy /></div></footer>
    </div>
  );
}
