import Image from "next/image";
import Link from "next/link";
import { place, fmtDate, POS_LABEL, POS_ORDER, type SiteProps } from "./types";
import { PoweredBy } from "./powered-by";
import dust from "../../../public/img/dust-pitch.jpg";

/** HERITAGE: ivory paper, serif type, thin rules. The classical, established-club look. */
export function Heritage({ club, squad, matches, stars, counts }: SiteProps) {
  const a = club.accent;
  const serif = { fontFamily: "var(--font-serif), Georgia, serif" };
  const roman = ["I", "II", "III", "IV", "V"];
  return (
    <div className="min-h-screen bg-[#f6f1e6] text-[#1d1a14]">
      <div className="h-2" style={{ background: a }} />
      <header className="mx-auto max-w-6xl px-5 pt-8 text-center">
        <div className="mx-auto flex size-20 items-center justify-center rounded-full border-2 text-4xl font-bold" style={{ ...serif, borderColor: a, color: a }}>{club.name[0]}</div>
        <h1 className="mt-4 text-5xl font-bold tracking-tight sm:text-7xl" style={serif}>{club.name}</h1>
        {place(club) && <p className="mt-2 text-sm uppercase tracking-[0.3em] text-[#1d1a14]/60">{place(club)}</p>}
        <nav className="mt-6 flex justify-center gap-8 border-y-2 border-double py-3 text-sm uppercase tracking-[0.2em]" style={{ borderColor: `${a}` }}>
          {["History", "Fixtures", "Players", "Squad"].map((n, i) => <a key={n} href={`#${["history", "results", "stars", "squad"][i]}`} className="hover:underline" style={{ textDecorationColor: a }}>{n === "Fixtures" ? "Results" : n}</a>)}
        </nav>
      </header>

      <section className="mx-auto mt-10 max-w-6xl px-5">
        <div className="relative aspect-[21/9] overflow-hidden border-4 border-double p-2" style={{ borderColor: a }}>
          <div className="relative size-full"><Image src={dust} alt="" fill priority sizes="1100px" className="object-cover sepia-[.25]" /></div>
        </div>
        <p className="mt-3 text-center text-sm italic text-[#1d1a14]/60">Played every week. Recorded here.</p>
      </section>

      <section id="history" className="mx-auto max-w-3xl px-5 py-20 text-center">
        <p className="text-sm uppercase tracking-[0.3em]" style={{ color: a }}>The club</p>
        <p className="mt-6 whitespace-pre-line text-2xl leading-relaxed" style={serif}>{club.about || "The history of this club is still being written."}</p>
        <div className="mx-auto mt-10 grid max-w-md grid-cols-3 border-y border-[#1d1a14]/20 py-6">
          {[[counts.players, "Players"], [counts.results, "Matches"], [counts.confirmed, "Confirmed"]].map(([v, l]) => (
            <div key={l as string}><div className="text-4xl font-bold" style={{ ...serif, color: a }}>{v}</div><div className="text-xs uppercase tracking-widest text-[#1d1a14]/55">{l}</div></div>
          ))}
        </div>
      </section>

      <section id="results" className="mx-auto max-w-4xl px-5 pb-20">
        <h2 className="text-center text-4xl font-bold" style={serif}>Results</h2>
        <div className="mx-auto mt-3 h-px w-24" style={{ background: a }} />
        {matches.length === 0 ? <p className="mt-8 text-center text-[#1d1a14]/60">No results recorded yet.</p> : (
          <ul className="mt-8 divide-y divide-[#1d1a14]/15">
            {matches.slice(0, 8).map((m, i) => (
              <li key={m.id}><Link href={`/matches/${m.id}`} className="grid grid-cols-[2.5rem_1fr_auto] items-baseline gap-4 py-4 hover:bg-black/[.03]">
                <span className="text-sm italic text-[#1d1a14]/40" style={serif}>{roman[i] ?? i + 1}</span>
                <span><span className="text-xl font-semibold" style={serif}>{club.name} v {m.opponent}</span><span className="ml-3 text-xs uppercase tracking-widest text-[#1d1a14]/50">{fmtDate(m.date)}{m.confirmed ? " · confirmed" : ""}</span></span>
                <span className="text-3xl font-bold" style={{ ...serif, color: a }}>{m.ours}&ndash;{m.theirs}</span>
              </Link></li>
            ))}
          </ul>
        )}
      </section>

      {stars.length > 0 && <section id="stars" className="border-y border-[#1d1a14]/15 bg-[#efe8d8] py-20"><div className="mx-auto max-w-5xl px-5">
        <h2 className="text-center text-4xl font-bold" style={serif}>Players of note</h2>
        <div className="mx-auto mt-3 h-px w-24" style={{ background: a }} />
        <ul className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {stars.slice(0, 4).map((p) => (
            <li key={p.id} className="text-center"><Link href={`/players/${p.id}`} className="group block">
              <div className="mx-auto flex size-24 items-center justify-center rounded-full border-2 text-3xl font-bold" style={{ ...serif, borderColor: a, color: a }}>{p.shirtNumber ?? p.name[0]}</div>
              <div className="mt-3 text-xl font-semibold group-hover:underline" style={serif}>{p.name}</div>
              <div className="text-sm text-[#1d1a14]/60">{p.goals} goals · {p.assists} assists</div>
            </Link></li>
          ))}
        </ul>
      </div></section>}

      <section id="squad" className="mx-auto max-w-4xl px-5 py-20">
        <h2 className="text-center text-4xl font-bold" style={serif}>The squad</h2>
        <div className="mx-auto mt-3 h-px w-24" style={{ background: a }} />
        {squad.length === 0 ? <p className="mt-8 text-center text-[#1d1a14]/60">The squad will be listed here.</p> : POS_ORDER.map((c) => {
          const g = squad.filter((p) => p.position === c); if (!g.length) return null;
          return <div key={c} className="mt-10"><h3 className="text-sm uppercase tracking-[0.3em]" style={{ color: a }}>{POS_LABEL[c]}</h3>
            <ul className="mt-3 divide-y divide-[#1d1a14]/10 border-y border-[#1d1a14]/20">{g.map((p) => (
              <li key={p.id} className="flex items-baseline gap-5 py-3"><span className="w-10 text-right text-2xl font-bold" style={{ ...serif, color: a }}>{p.shirtNumber ?? ""}</span><span className="flex-1 text-xl" style={serif}>{p.name}</span><span className="text-sm text-[#1d1a14]/50">Age {p.age}</span></li>
            ))}</ul></div>;
        })}
      </section>
      <footer className="border-t-2 border-double py-8 text-center text-sm text-[#1d1a14]/60" style={{ borderColor: a }}>
        <p style={serif}>&copy; {new Date().getFullYear()} {club.name}</p><div className="mt-2"><PoweredBy /></div>
      </footer>
    </div>
  );
}
