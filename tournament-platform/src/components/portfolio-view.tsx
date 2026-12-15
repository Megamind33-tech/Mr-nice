import { LEVELS, STATUSES } from "@/lib/player-onboarding-options";
import type { Portfolio } from "@/lib/portfolio";

const Row = ({ k, v }: { k: string; v: React.ReactNode }) => v ? <><dt className="text-black/60">{k}</dt><dd className="min-w-0 break-words">{v}</dd></> : null;

/** The same facts on the web page and on the printable CV. Player-written and recorded facts sit in separate blocks. */
export function PortfolioView({ d }: { d: Portfolio }) {
  const s = d.submitted;
  return (
    <div className="grid min-w-0 gap-8">
      <header className="flex min-w-0 items-center gap-4">
        {d.photoKey && /* eslint-disable-next-line @next/next/no-img-element */ <img src={`/api/images/${d.photoKey}`} alt="" className="size-20 rounded-full object-cover" />}
        <div className="min-w-0"><h1 className="mk-h break-words text-4xl md:text-5xl">{d.name}</h1><p className="text-black/70">{d.position}{s.altPositions ? ` (also ${s.altPositions.replaceAll(",", ", ")})` : ""} · Player ID {d.code}</p>
          {d.availability && <p className="mt-1 inline-block bg-[#c9f53b] px-2 py-0.5 text-sm font-semibold">{d.availability}</p>}</div>
      </header>
      <section><h2 className="text-sm font-bold uppercase tracking-wide">Recorded by clubs on GSN</h2>
        {d.recorded.matches > 0 ? <dl className="mt-2 grid grid-cols-[8rem_1fr] gap-y-1 text-sm"><Row k="Team" v={d.recorded.team} /><Row k="Confirmed matches" v={d.recorded.matches} /><Row k="Goals" v={d.recorded.goals} /><Row k="Assists" v={d.recorded.assists} /></dl> : <p className="mt-2 text-sm text-black/60">No confirmed match records yet.</p>}</section>
      <section><h2 className="text-sm font-bold uppercase tracking-wide">Written by the player <span className="font-normal normal-case text-black/55">(not verified by GSN)</span></h2>
        <dl className="mt-2 grid grid-cols-[8rem_1fr] gap-y-1 text-sm">
          <Row k="Level" v={s.level ? LEVELS[s.level as keyof typeof LEVELS] : null} /><Row k="Status" v={s.status ? STATUSES[s.status as keyof typeof STATUSES] : null} />
          <Row k="Preferred foot" v={s.foot} /><Row k="Height" v={s.heightCm ? `${s.heightCm} cm` : null} /><Row k="Years playing" v={s.experienceYears} />
          <Row k="Based in" v={s.place} /><Row k="Nationality" v={s.nationality} /><Row k="Current team" v={s.currentTeam} />
        </dl>
        {s.previousTeams.length > 0 && <><h3 className="mt-4 text-sm font-semibold">Previous teams</h3><ul className="mt-1 text-sm">{s.previousTeams.map((t, i) => <li key={i}>{t.name}{t.from ? ` (${t.from}${t.to ? `–${t.to}` : ""})` : ""}</li>)}</ul></>}
        {s.achievements && <><h3 className="mt-4 text-sm font-semibold">Achievements</h3><p className="whitespace-pre-wrap break-words text-sm">{s.achievements}</p></>}
        {s.aspirations && <><h3 className="mt-4 text-sm font-semibold">Aims</h3><p className="whitespace-pre-wrap break-words text-sm">{s.aspirations}</p></>}
      </section>
    </div>
  );
}
