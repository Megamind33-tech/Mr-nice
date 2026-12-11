import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { MapPin } from "lucide-react";
import { getClubBySlug, getClubMatches, getClubNames, getPublicSquad } from "@/lib/data";
import { ageOn } from "@/lib/slug";
import { Logo } from "@/components/brand";
import { BRAND } from "@/lib/brand";
import team from "../../../../public/img/team.jpg";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const club = await getClubBySlug(slug);
  if (!club) return { title: "Club not found" };
  return { title: `${club.name} | ${BRAND.name}`, description: club.about ?? `${club.name}, a club on ${BRAND.name}.` };
}

export default function ClubSite({ params }: Props) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0d0710]" />}>
      <Site params={params} />
    </Suspense>
  );
}

const POS: Record<string, string> = { GK: "Goalkeepers", DEF: "Defenders", MID: "Midfielders", FWD: "Forwards" };

async function Site({ params }: Props) {
  const { slug } = await params;
  const club = await getClubBySlug(slug);
  if (!club) notFound();
  const squad = await getPublicSquad(club.id);
  const matches = (await getClubMatches(club.id, 10)).filter((m) => m.status !== "disputed");
  const names = await getClubNames([...new Set(matches.flatMap((m) => [m.clubId, m.opponentClubId]).filter(Boolean) as string[])]);
  const place = [club.city, club.country].filter(Boolean).join(", ");

  return (
    <div className="min-h-screen bg-[#0d0710] text-white">
      <header className="absolute inset-x-0 top-0 z-20 border-b-2 bg-black/70 backdrop-blur" style={{ borderColor: club.accent }}>
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <span className="display text-2xl">{club.name}</span>
          <nav className="display flex gap-5 text-lg"><a href="#about" className="hover:underline">About</a><a href="#results" className="hover:underline">Results</a><a href="#squad" className="hover:underline">Squad</a></nav>
        </div>
      </header>

      <section className="relative isolate overflow-hidden">
        <Image src={team} alt="" fill priority sizes="100vw" className="-z-20 object-cover" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,#0d0710_10%,rgba(13,7,16,0.8)_50%,rgba(13,7,16,0.3))]" />
        <div className="mx-auto max-w-6xl px-5 pb-24 pt-44">
          <span className="display px-3 py-1 text-sm tracking-wider text-[#2a0a33]" style={{ background: club.accent }}>Official club website</span>
          <h1 className="display mt-4 text-6xl sm:text-8xl">{club.name}</h1>
          {place && <p className="mt-4 flex items-center gap-2 text-lg text-white/80"><MapPin className="size-5" style={{ color: club.accent }} />{place}</p>}
        </div>
      </section>

      <section id="about" className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="display text-4xl">About the club</h2>
        <div className="mt-2 h-1 w-14" style={{ background: club.accent }} />
        <p className="mt-6 max-w-2xl whitespace-pre-line text-lg text-white/75">{club.about || "This club has not added its story yet."}</p>
      </section>

      <section id="results" className="bg-[#17101c] py-16">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="display text-4xl">Results</h2>
          <div className="mt-2 h-1 w-14" style={{ background: club.accent }} />
          {matches.length === 0 ? <p className="mt-6 text-white/60">No results posted yet.</p> : (
            <ul className="mt-6 divide-y divide-white/10 border border-white/10 bg-[#0d0710]">
              {matches.map((m) => {
                const mine = m.clubId === club.id;
                const opp = mine ? (m.opponentClubId ? names.get(m.opponentClubId)?.name : null) ?? m.opponentName : names.get(m.clubId)?.name;
                const [a, b] = mine ? [m.goalsFor, m.goalsAgainst] : [m.goalsAgainst, m.goalsFor];
                return (
                  <li key={m.id}>
                    <Link href={`/matches/${m.id}`} className="flex flex-wrap items-center gap-4 px-5 py-4 hover:bg-white/5">
                      <span className="display w-24 text-4xl" style={{ color: club.accent }}>{a}-{b}</span>
                      <span className="flex-1 font-bold">vs {opp}</span>
                      <span className="text-sm text-white/55">{m.playedOn}</span>
                      {m.status === "confirmed" && <span className="display px-2 py-0.5 text-sm text-[#2a0a33]" style={{ background: club.accent }}>Confirmed</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      <section id="squad" className="py-16">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="display text-4xl">The squad</h2>
          <div className="mt-2 h-1 w-14" style={{ background: club.accent }} />
          {squad.length === 0 ? (
            <p className="mt-6 text-white/60">The squad will appear here once players are added.</p>
          ) : (
            Object.entries(POS).map(([code, label]) => {
              const group = squad.filter((p) => p.position === code);
              if (group.length === 0) return null;
              return (
                <div key={code} className="mt-8">
                  <h3 className="display text-2xl text-white/70">{label}</h3>
                  <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {group.map((p) => (
                      <li key={p.id} className="border-t-4 bg-[#0d0710] p-5" style={{ borderColor: club.accent }}>
                        <div className="display text-5xl" style={{ color: club.accent }}>{p.shirtNumber ?? "-"}</div>
                        <div className="mt-2 text-xl font-bold">{p.name}</div>
                        <div className="text-sm text-white/55">Age {ageOn(p.dateOfBirth)}</div>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })
          )}
        </div>
      </section>

      <footer className="border-t border-white/10 py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 text-sm text-white/55">
          <span>© {new Date().getFullYear()} {club.name}</span>
          <Link href="/" className="flex items-center gap-2 hover:text-white"><span className="text-xs">Powered by</span><Logo className="text-lg [&>span]:size-7 [&_svg]:size-5" /></Link>
        </div>
      </footer>
    </div>
  );
}
