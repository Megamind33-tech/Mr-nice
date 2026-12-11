import Image from "next/image";
import Link from "next/link";
import { inkOn } from "@/lib/color";
import { POS_LABEL, POS_ORDER, fmtDate, place, type SiteProps } from "./types";
import { PoweredBy } from "./powered-by";
import womens from "../../../public/img/womens-match.jpg";

/** ELECTRIC: deep navy, a glowing accent, glass panels and a geometric display face. Modern night-match look. */
export function Electric({ club, squad, matches, stars, counts }: SiteProps) {
  const a = club.accent, ink = inkOn(a);
  const t = { fontFamily: "var(--font-tech), sans-serif", fontWeight: 800 } as const;
  const glass = "border border-white/10 bg-white/[0.05] backdrop-blur-sm";
  return (
    <div className="relative min-h-screen overflow-hidden bg-[#060a18] text-white">
      <div className="pointer-events-none absolute -left-40 -top-40 size-[640px] rounded-full opacity-30 blur-[120px]" style={{ background: a }} />
      <div className="pointer-events-none absolute -right-48 top-[900px] size-[560px] rounded-full opacity-20 blur-[120px]" style={{ background: a }} />
      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between px-5 py-6">
        <span className="flex items-center gap-3 text-lg" style={t}><span className="size-9 rounded-xl" style={{ background: `linear-gradient(135deg, ${a}, transparent)`, boxShadow: `0 0 24px ${a}` }} />{club.name}</span>
        <nav className="hidden gap-2 text-sm font-semibold md:flex">{["Results", "Stars", "Squad", "About"].map((n) => <a key={n} href={`#${n.toLowerCase()}`} className={`${glass} rounded-full px-4 py-2 hover:bg-white/10`}>{n}</a>)}</nav>
      </header>

      <section className="relative z-10 mx-auto grid max-w-7xl items-center gap-10 px-5 pb-20 pt-10 lg:grid-cols-2">
        <div>
          <span className="rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-widest" style={{ background: a, color: ink }}>Official club site</span>
          <h1 className="mt-6 text-5xl leading-[1.05] sm:text-7xl" style={t}>{club.name}</h1>
          {place(club) && <p className="mt-4 text-white/70">{place(club)}</p>}
          <div className="mt-10 grid max-w-md grid-cols-3 gap-3">
            {[[counts.players, "Players"], [counts.results, "Matches"], [counts.confirmed, "Confirmed"]].map(([v, l]) => (
              <div key={l as string} className={`${glass} rounded-2xl p-4`}><div className="text-3xl" style={{ ...t, color: a }}>{v}</div><div className="text-[11px] uppercase tracking-widest text-white/55">{l}</div></div>
            ))}
          </div>
        </div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-[2rem] border border-white/15" style={{ boxShadow: `0 0 80px -20px ${a}` }}>
          <Image src={womens} alt="" fill priority sizes="(min-width:1024px) 600px, 100vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#060a18] via-transparent to-transparent" />
        </div>
      </section>

      <section id="results" className="relative z-10 mx-auto max-w-7xl px-5 py-16">
        <h2 className="text-3xl" style={t}>Results</h2>
        {matches.length === 0 ? <p className="mt-6 text-white/60">No results posted yet.</p> : (
          <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {matches.slice(0, 6).map((m) => (
              <li key={m.id}><Link href={`/matches/${m.id}`} className={`${glass} block rounded-3xl p-6 transition hover:-translate-y-1 hover:bg-white/10`}>
                <div className="flex items-center justify-between text-xs text-white/55"><span>{fmtDate(m.date)}</span>{m.confirmed && <span className="rounded-full px-2 py-0.5 font-bold" style={{ background: a, color: ink }}>Confirmed</span>}</div>
                <div className="mt-4 text-5xl" style={{ ...t, color: a, textShadow: `0 0 30px ${a}66` }}>{m.ours}<span className="text-white/30"> : </span>{m.theirs}</div>
                <div className="mt-2 font-semibold">vs {m.opponent}</div>
              </Link></li>
            ))}
          </ul>
        )}
      </section>

      {stars.length > 0 && <section id="stars" className="relative z-10 mx-auto max-w-7xl px-5 py-16">
        <h2 className="text-3xl" style={t}>Star players</h2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stars.slice(0, 4).map((p, i) => (
            <li key={p.id}><Link href={`/players/${p.id}`} className={`${glass} relative block overflow-hidden rounded-3xl p-6 hover:bg-white/10`}>
              <span className="absolute -right-2 -top-4 text-8xl opacity-10" style={t}>{i + 1}</span>
              <div className="text-xs font-bold uppercase tracking-widest" style={{ color: a }}>{POS_LABEL[p.position].slice(0, -1)}</div>
              <div className="mt-8 text-xl" style={t}>{p.name}</div>
              <div className="mt-1 text-sm text-white/60">{p.goals} goals · {p.assists} assists</div>
              <div className="mt-4 text-3xl" style={{ ...t, color: a }}>{p.points % 1 ? p.points.toFixed(1) : p.points}<span className="text-xs text-white/50"> pts</span></div>
            </Link></li>
          ))}
        </ul>
      </section>}

      <section id="squad" className="relative z-10 mx-auto max-w-7xl px-5 py-16">
        <h2 className="text-3xl" style={t}>Squad</h2>
        {squad.length === 0 ? <p className="mt-6 text-white/60">Squad coming soon.</p> : POS_ORDER.map((c) => {
          const g = squad.filter((p) => p.position === c); if (!g.length) return null;
          return <div key={c} className="mt-8"><h3 className="text-xs font-bold uppercase tracking-[0.25em] text-white/50">{POS_LABEL[c]}</h3>
            <ul className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-6">{g.map((p) => (
              <li key={p.id} className={`${glass} rounded-2xl p-4`}><div className="text-4xl" style={{ ...t, color: a }}>{p.shirtNumber ?? "-"}</div><div className="mt-2 text-sm font-semibold leading-tight">{p.name}</div><div className="text-xs text-white/50">Age {p.age}</div></li>
            ))}</ul></div>;
        })}
      </section>

      <section id="about" className="relative z-10 mx-auto max-w-4xl px-5 py-20">
        <div className={`${glass} rounded-[2rem] p-8 md:p-12`}><h2 className="text-3xl" style={t}>About</h2><p className="mt-5 whitespace-pre-line text-lg leading-relaxed text-white/75">{club.about || "This club has not added its story yet."}</p></div>
      </section>
      <footer className="relative z-10 border-t border-white/10 py-8"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 text-sm text-white/50"><span>&copy; {new Date().getFullYear()} {club.name}</span><PoweredBy /></div></footer>
    </div>
  );
}
