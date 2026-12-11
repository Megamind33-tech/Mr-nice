import Image from "next/image";
import Link from "next/link";
import { MapPin } from "lucide-react";
import { inkOn } from "@/lib/color";
import { POS_LABEL, POS_ORDER, fmtDate, place, type SiteProps } from "./types";
import { PoweredBy } from "./powered-by";
import team from "../../../public/img/team.jpg";

/** NOIR: black, condensed uppercase type, news-card results. Modelled on the dark club-site tradition. */
export function Noir({ club, squad, matches, stars, counts }: SiteProps) {
  const a = club.accent, ink = inkOn(a);
  const f = { fontFamily: "var(--font-display), sans-serif" };
  return (
    <div className="min-h-screen bg-[#08080a] text-white">
      <header className="absolute inset-x-0 top-0 z-20 border-b-2 bg-black/75 backdrop-blur" style={{ borderColor: a }}>
        <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-5">
          <span className="flex items-center gap-3 text-3xl font-extrabold uppercase" style={f}><span className="flex size-11 items-center justify-center rounded-full text-xl" style={{ background: a, color: ink }}>{club.name[0]}</span>{club.name}</span>
          <nav className="hidden gap-7 text-xl font-bold uppercase md:flex" style={f}>{["About", "Results", "Stars", "Squad"].map((n) => <a key={n} href={`#${n.toLowerCase()}`} className="border-b-2 border-transparent hover:border-current" style={{ ["--tw" as string]: a }}>{n}</a>)}</nav>
        </div>
      </header>
      <section className="relative isolate overflow-hidden">
        <Image src={team} alt="" fill priority sizes="100vw" className="-z-20 object-cover" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#08080a_8%,rgba(8,8,10,.82)_45%,rgba(8,8,10,.2))]" />
        <div className="mx-auto max-w-7xl px-5 pb-28 pt-52">
          <span className="px-3 py-1 text-sm font-extrabold uppercase tracking-widest" style={{ background: a, color: ink }}>Official club website</span>
          <h1 className="mt-5 text-7xl font-extrabold uppercase leading-[.9] sm:text-9xl" style={f}>{club.name}</h1>
          {place(club) && <p className="mt-5 flex items-center gap-2 text-lg text-white/80"><MapPin className="size-5" style={{ color: a }} />{place(club)}</p>}
        </div>
      </section>
      <div className="grid grid-cols-3 text-center" style={{ background: a, color: ink }}>
        {[[counts.players, "Players"], [counts.results, "Results"], [counts.confirmed, "Confirmed"]].map(([v, l]) => (
          <div key={l as string} className="py-5"><div className="text-5xl font-extrabold" style={f}>{v}</div><div className="text-xs font-bold uppercase tracking-widest">{l}</div></div>
        ))}
      </div>

      <section id="about" className="mx-auto max-w-7xl px-5 py-20">
        <H a={a}>About the club</H>
        <p className="mt-6 max-w-2xl whitespace-pre-line text-lg text-white/75">{club.about || "This club has not added its story yet."}</p>
      </section>

      <section id="results" className="bg-[#111114] py-20"><div className="mx-auto max-w-7xl px-5">
        <H a={a}>Results</H>
        {matches.length === 0 ? <p className="mt-6 text-white/60">No results posted yet.</p> : (
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {matches.slice(0, 8).map((m) => (
              <li key={m.id}><Link href={`/matches/${m.id}`} className="block border-t-4 bg-[#08080a] p-6 transition hover:-translate-y-1" style={{ borderColor: a }}>
                <div className="text-xs font-bold uppercase tracking-widest text-white/50">{fmtDate(m.date)}{m.confirmed && <span className="ml-2" style={{ color: a }}>Confirmed</span>}</div>
                <div className="mt-3 text-6xl font-extrabold" style={{ ...f, color: a }}>{m.ours}-{m.theirs}</div>
                <div className="mt-1 text-xl font-bold uppercase" style={f}>vs {m.opponent}</div>
              </Link></li>
            ))}
          </ul>
        )}
      </div></section>

      {stars.length > 0 && <section id="stars" className="mx-auto max-w-7xl px-5 py-20">
        <H a={a}>Star players</H>
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {stars.slice(0, 4).map((p, i) => (
            <li key={p.id}><Link href={`/players/${p.id}`} className="block bg-[#111114] p-6 transition hover:bg-[#18181c]">
              <div className="text-6xl font-extrabold text-white/15" style={f}>#{i + 1}</div>
              <div className="text-3xl font-extrabold uppercase" style={f}>{p.name}</div>
              <div className="mt-2 text-sm text-white/60">{p.goals} goals · {p.assists} assists</div>
              <div className="mt-3 text-2xl font-extrabold" style={{ ...f, color: a }}>{p.points % 1 ? p.points.toFixed(1) : p.points} pts</div>
            </Link></li>
          ))}
        </ul>
      </section>}

      <section id="squad" className="bg-[#111114] py-20"><div className="mx-auto max-w-7xl px-5">
        <H a={a}>The squad</H>
        {squad.length === 0 ? <p className="mt-6 text-white/60">Squad coming soon.</p> : POS_ORDER.map((c) => {
          const g = squad.filter((p) => p.position === c); if (!g.length) return null;
          return <div key={c} className="mt-10"><h3 className="text-2xl font-bold uppercase text-white/60" style={f}>{POS_LABEL[c]}</h3>
            <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{g.map((p) => (
              <li key={p.id} className="border-l-4 bg-[#08080a] p-5" style={{ borderColor: a }}><div className="text-5xl font-extrabold" style={{ ...f, color: a }}>{p.shirtNumber ?? "-"}</div><div className="mt-1 text-xl font-bold">{p.name}</div><div className="text-sm text-white/50">Age {p.age}</div></li>
            ))}</ul></div>;
        })}
      </div></section>
      <footer className="border-t border-white/10 py-8"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 text-sm text-white/50"><span>© {new Date().getFullYear()} {club.name}</span><PoweredBy /></div></footer>
    </div>
  );
}

function H({ a, children }: { a: string; children: React.ReactNode }) {
  return <div><h2 className="text-5xl font-extrabold uppercase" style={{ fontFamily: "var(--font-display), sans-serif" }}>{children}</h2><div className="mt-2 h-1 w-16" style={{ background: a }} /></div>;
}
