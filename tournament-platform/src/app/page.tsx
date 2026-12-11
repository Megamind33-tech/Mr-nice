import Link from "next/link";
import { cn } from "@/lib/utils";
import {
  Trophy, Users, IdCard, Handshake, BarChart3, Megaphone, Swords, ShieldCheck, ArrowRight, Globe2,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Marquee } from "@/components/ui/marquee";
import { NumberTicker } from "@/components/ui/number-ticker";
import { BorderBeam } from "@/components/ui/border-beam";
import { AnimatedShinyText } from "@/components/ui/animated-shiny-text";

const features = [
  { icon: Trophy, title: "Tournaments & leagues", text: "Groups, knockouts, round-robin and Swiss formats with live brackets and tables." },
  { icon: Users, title: "Team registration", text: "Clubs enter online, upload squads and pay fees. No more WhatsApp spreadsheets." },
  { icon: IdCard, title: "Player management", text: "Verified player profiles, squad lists, eligibility, cards and suspensions." },
  { icon: BarChart3, title: "Player rankings", text: "Elo-style ratings, top scorers and form tables across every league." },
  { icon: Megaphone, title: "Membership", text: "Supporter, club and player memberships with tiers and renewals." },
  { icon: Handshake, title: "Sponsorship", text: "Packages, logo placements and sponsor reporting for every tier." },
];

const stages = [
  { n: "01", t: "Local Cup", d: "Town and district rounds" },
  { n: "02", t: "Regional", d: "District champions meet" },
  { n: "03", t: "National Finals", d: "Best independents in the country" },
  { n: "04", t: "International Cup", d: "National champions go global" },
];

const ranking = [
  ["1", "K. Mensah", "Eastside United", "1,842"],
  ["2", "T. Banda", "Riverbank FC", "1,797"],
  ["3", "L. Ortiz", "Hilltop Rovers", "1,761"],
  ["4", "A. Okafor", "Market Town AFC", "1,730"],
  ["5", "D. Silva", "Harbour City", "1,702"],
];

const clubs = ["Eastside United", "Riverbank FC", "Hilltop Rovers", "Market Town AFC", "Harbour City", "Northgate Athletic", "Valley Rangers", "Sunset FC"];

const tiers = [
  { name: "Community", price: "Free", perks: ["Club profile", "Fixtures & tables", "Player cards"], hot: false },
  { name: "Club Pro", price: "$29/mo", perks: ["Online registration", "Squad management", "Rankings & stats", "Custom club page"], hot: true },
  { name: "Sponsor", price: "Custom", perks: ["Logo on every page", "Match-day features", "Reporting & reach"], hot: false },
];

export default function Home() {
  return (
    <main className="bg-[#07130c] text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#07130c]/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <Trophy className="size-5 text-amber-400" /> Grassroots<span className="text-amber-400">Cup</span>
          </Link>
          <nav className="hidden gap-7 text-sm text-white/60 md:flex">
            <a href="#features" className="hover:text-white">Platform</a>
            <a href="#pathway" className="hover:text-white">Pathway</a>
            <a href="#rankings" className="hover:text-white">Rankings</a>
            <a href="#pricing" className="hover:text-white">Membership</a>
          </nav>
          <a href="#join" className={cn(buttonVariants({ size: "sm" }), "bg-amber-400 text-black hover:bg-amber-300")}>Register team</a>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(52,211,99,0.22),transparent_60%)]" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:linear-gradient(#fff_1px,transparent_1px),linear-gradient(90deg,#fff_1px,transparent_1px)] [background-size:56px_56px]" />
        <div className="relative mx-auto max-w-6xl px-5 py-28 text-center md:py-36">
          <div className="mx-auto mb-7 inline-flex rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-sm">
            <AnimatedShinyText>Built for independent and non-commissioned football</AnimatedShinyText>
          </div>
          <h1 className="mx-auto max-w-4xl text-5xl font-extrabold leading-[1.05] tracking-tight md:text-7xl">
            Your league. Your pitch.{" "}
            <span className="bg-gradient-to-r from-amber-300 to-emerald-400 bg-clip-text text-transparent">The world stage.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-white/65">
            One platform to run tournaments, register teams, manage players, rank talent and win sponsors.
            Start with a local cup, grow into national and international competition.
          </p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <a id="join" href="#pricing" className={cn(buttonVariants({ size: "lg" }), "bg-amber-400 text-black hover:bg-amber-300")}>Register your team <ArrowRight /></a>
            <a href="#pathway" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "border-white/20 bg-transparent text-white hover:bg-white/10")}>See the pathway</a>
          </div>
          <div className="mx-auto mt-16 grid max-w-3xl grid-cols-3 gap-4">
            {[[120, "+", "Teams"], [2400, "+", "Players"], [18, "", "Countries"]].map(([v, s, l]) => (
              <div key={l as string} className="rounded-2xl border border-white/10 bg-white/5 p-5">
                <div className="text-3xl font-bold text-amber-300 md:text-4xl"><NumberTicker value={v as number} />{s}</div>
                <div className="mt-1 text-sm text-white/55">{l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-white/10 py-6">
        <Marquee pauseOnHover className="[--duration:30s]">
          {clubs.map((c) => (
            <span key={c} className="mx-6 flex items-center gap-2 text-white/50"><ShieldCheck className="size-4" />{c}</span>
          ))}
        </Marquee>
      </section>

      <section id="features" className="mx-auto max-w-6xl px-5 py-24">
        <Badge variant="outline" className="border-emerald-400/40 text-emerald-300">The platform</Badge>
        <h2 className="mt-4 max-w-2xl text-4xl font-bold tracking-tight md:text-5xl">Everything a professional league has. Built for yours.</h2>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, text }) => (
            <Card key={title} className="border-white/10 bg-white/[0.04] text-white transition hover:border-emerald-400/40 hover:bg-white/[0.07]">
              <CardHeader>
                <div className="mb-2 flex size-11 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-300"><Icon className="size-5" /></div>
                <CardTitle className="text-lg">{title}</CardTitle>
                <CardDescription className="text-white/60">{text}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>

      <section id="pathway" className="bg-white/[0.03] py-24">
        <div className="mx-auto max-w-6xl px-5">
          <Badge variant="outline" className="border-amber-400/40 text-amber-300"><Globe2 className="mr-1 size-3" />Pathway</Badge>
          <h2 className="mt-4 text-4xl font-bold tracking-tight md:text-5xl">From the local pitch to the international stage</h2>
          <div className="mt-12 grid gap-4 md:grid-cols-4">
            {stages.map((s) => (
              <div key={s.n} className="relative rounded-2xl border border-white/10 bg-[#0b1f14] p-6">
                <div className="text-5xl font-extrabold text-amber-300/90">{s.n}</div>
                <div className="mt-3 text-xl font-semibold">{s.t}</div>
                <div className="mt-1 text-sm text-white/55">{s.d}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="rankings" className="mx-auto grid max-w-6xl gap-10 px-5 py-24 md:grid-cols-2 md:items-center">
        <div>
          <Badge variant="outline" className="border-emerald-400/40 text-emerald-300"><Swords className="mr-1 size-3" />Rankings</Badge>
          <h2 className="mt-4 text-4xl font-bold tracking-tight">Every player gets a rating that travels with them</h2>
          <p className="mt-4 text-white/60">Results from every league feed one ranking, so scouts, sponsors and clubs can see who is rising. Sample data shown.</p>
        </div>
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-2">
          <table className="w-full text-left text-sm">
            <thead className="text-white/45"><tr><th className="p-3">#</th><th>Player</th><th>Club</th><th className="pr-3 text-right">Rating</th></tr></thead>
            <tbody>
              {ranking.map(([r, p, c, e]) => (
                <tr key={r} className="border-t border-white/10">
                  <td className="p-3 font-bold text-amber-300">{r}</td><td className="font-medium">{p}</td><td className="text-white/60">{c}</td><td className="pr-3 text-right font-mono">{e}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <BorderBeam size={180} duration={9} />
        </div>
      </section>

      <section id="pricing" className="bg-white/[0.03] py-24">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-center text-4xl font-bold tracking-tight md:text-5xl">Join the movement</h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-white/60">Free to start. Upgrade when your club or brand is ready. Prices are placeholders.</p>
          <div className="mt-12 grid gap-4 md:grid-cols-3">
            {tiers.map((t) => (
              <Card key={t.name} className={`relative overflow-hidden text-white ${t.hot ? "border-amber-400/60 bg-amber-400/10" : "border-white/10 bg-white/[0.04]"}`}>
                <CardHeader>
                  <CardTitle>{t.name}</CardTitle>
                  <div className="text-4xl font-extrabold">{t.price}</div>
                </CardHeader>
                <CardContent>
                  <ul className="space-y-2 text-sm text-white/70">{t.perks.map((p) => <li key={p}>✓ {p}</li>)}</ul>
                  <Button className={`mt-6 w-full ${t.hot ? "bg-amber-400 text-black hover:bg-amber-300" : ""}`} variant={t.hot ? "default" : "outline"}>Get started</Button>
                </CardContent>
                {t.hot && <BorderBeam size={140} duration={8} />}
              </Card>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-white/10 py-10 text-center text-sm text-white/45">
        © 2027 Grassroots Cup. Placeholder brand, replace with your own.
      </footer>
    </main>
  );
}
