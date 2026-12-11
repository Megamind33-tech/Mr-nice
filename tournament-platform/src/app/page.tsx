import Link from "next/link";
import {
  Trophy, Users, IdCard, BarChart3, Apple, HeartPulse, CalendarDays, ClipboardList,
  Wallet, Handshake, Dumbbell, Smartphone, ArrowRight, Check, Crown, MapPin, Shield,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Marquee } from "@/components/ui/marquee";
import { NumberTicker } from "@/components/ui/number-ticker";
import { BorderBeam } from "@/components/ui/border-beam";

const P = "#38003c";
const GREEN = "#00ff85";
const PINK = "#e90052";
const CYAN = "#04f5ff";

const matches = [
  { c: "MW", a: "Lilongwe Stars", b: "Blantyre Rovers", sa: 2, sb: 1, t: "FT" },
  { c: "ZM", a: "Kitwe Lions", b: "Lusaka Eagles", sa: 0, sb: 0, t: "FT" },
  { c: "ZW", a: "Bulawayo Chiefs", b: "Harare Flames", sa: 1, sb: 3, t: "FT" },
  { c: "MW", a: "Mzuzu United", b: "Zomba City", sa: null, sb: null, t: "Sat 15:00" },
  { c: "ZM", a: "Ndola Athletic", b: "Livingstone FC", sa: null, sb: null, t: "Sat 16:00" },
  { c: "ZW", a: "Mutare Warriors", b: "Gweru Giants", sa: null, sb: null, t: "Sun 14:00" },
];

const table = [
  ["1", "Lilongwe Stars", 8, 19, "WWWDW"],
  ["2", "Blantyre Rovers", 8, 17, "WDWWL"],
  ["3", "Mzuzu United", 8, 15, "WLWDW"],
  ["4", "Zomba City", 8, 12, "DLWWD"],
  ["5", "Salima Sharks", 8, 10, "LWDLW"],
  ["6", "Kasungu FC", 8, 7, "LLDWL"],
];

const players = [
  ["1", "K. Mensah", "Lilongwe Stars", "MW", "1,842"],
  ["2", "T. Banda", "Kitwe Lions", "ZM", "1,797"],
  ["3", "L. Moyo", "Bulawayo Chiefs", "ZW", "1,761"],
  ["4", "A. Phiri", "Lusaka Eagles", "ZM", "1,730"],
  ["5", "D. Chirwa", "Blantyre Rovers", "MW", "1,702"],
];

const tools = [
  { icon: Users, t: "Squad management", d: "Rosters, positions, contracts, eligibility and player ID cards in one place." },
  { icon: Apple, t: "Nutrition plans", d: "Match-day and training meal plans built around local, affordable food." },
  { icon: HeartPulse, t: "Fitness & injuries", d: "Track injuries, recovery and training load so key players stay fit." },
  { icon: Dumbbell, t: "Training planner", d: "Weekly sessions, drills and attendance for coaches with no staff." },
  { icon: ClipboardList, t: "Match reports", d: "Line-ups, goals, cards and stats, saved automatically after every game." },
  { icon: Wallet, t: "Club finances", d: "Simple income and expense tracking, plus mobile-money friendly fee collection." },
  { icon: BarChart3, t: "Player rankings", d: "Every performance feeds a rating that follows the player across leagues." },
  { icon: Handshake, t: "Sponsor toolkit", d: "A professional club profile and sponsor packs to attract local backers." },
];

const stories = [
  { tag: "Tournament", t: "Southern Africa Cup: registration is open to every club", g: "from-[#e90052] to-[#38003c]" },
  { tag: "Platform", t: "New: free nutrition plans for club coaches", g: "from-[#04f5ff]/70 to-[#38003c]" },
  { tag: "Rankings", t: "The top 10 players across three countries", g: "from-[#00ff85]/60 to-[#38003c]" },
];

const countries = [
  { n: "Malawi", c: "MW", d: "Lilongwe, Blantyre, Mzuzu, Zomba", teams: 64 },
  { n: "Zambia", c: "ZM", d: "Lusaka, Kitwe, Ndola, Livingstone", teams: 52 },
  { n: "Zimbabwe", c: "ZW", d: "Harare, Bulawayo, Mutare, Gweru", teams: 48 },
];

function Form({ f }: { f: string }) {
  return (
    <span className="flex gap-1">
      {f.split("").map((c, i) => (
        <span key={i} className={cn("flex size-5 items-center justify-center rounded-full text-[10px] font-bold",
          c === "W" ? "bg-[#00ff85] text-[#38003c]" : c === "D" ? "bg-white/30 text-white" : "bg-[#e90052] text-white")}>{c}</span>
      ))}
    </span>
  );
}

export default function Home() {
  return (
    <main className="bg-white text-[#38003c]">
      {/* utility bar */}
      <div className="bg-[#2a002e] text-xs text-white/80">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-2">
          <span className="flex items-center gap-2"><MapPin className="size-3" /> Malawi · Zambia · Zimbabwe</span>
          <span className="hidden sm:inline">Free for every club. Always.</span>
        </div>
      </div>

      {/* nav */}
      <header className="sticky top-0 z-40 text-white" style={{ background: `linear-gradient(90deg, ${P}, #4b0a50)` }}>
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5">
          <Link href="/" className="flex items-center gap-2 text-xl font-black tracking-tight">
            <span className="flex size-9 items-center justify-center rounded-full" style={{ background: GREEN, color: P }}><Trophy className="size-5" /></span>
            Southern<span style={{ color: GREEN }}>League</span>
          </Link>
          <nav className="hidden gap-8 text-sm font-semibold lg:flex">
            {["Matches", "Tables", "Tournaments", "Players", "Team HQ", "News"].map((n) => (
              <a key={n} href={`#${n.toLowerCase().replace(" ", "")}`} className="border-b-2 border-transparent py-5 hover:border-[#00ff85]">{n}</a>
            ))}
          </nav>
          <div className="flex gap-2">
            <a href="#join" className="hidden rounded-full border border-white/30 px-4 py-2 text-sm font-semibold hover:bg-white/10 sm:block">Sign in</a>
            <a href="#join" className="rounded-full px-5 py-2 text-sm font-bold" style={{ background: GREEN, color: P }}>Register free</a>
          </div>
        </div>
      </header>

      {/* match centre strip */}
      <section id="matches" className="border-b border-[#38003c]/10 bg-[#f4f0f5]">
        <div className="mx-auto flex max-w-7xl gap-3 overflow-x-auto px-5 py-4">
          {matches.map((m, i) => (
            <div key={i} className="min-w-[230px] rounded-xl border border-[#38003c]/10 bg-white p-3 shadow-sm">
              <div className="mb-2 flex justify-between text-[11px] font-bold text-[#38003c]/55"><span>{m.c}</span><span>{m.t}</span></div>
              {[[m.a, m.sa], [m.b, m.sb]].map(([n, s], j) => (
                <div key={j} className="flex justify-between py-0.5 text-sm font-semibold"><span>{n}</span><span>{s ?? "–"}</span></div>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* hero */}
      <section className="relative overflow-hidden text-white" style={{ background: `linear-gradient(135deg, ${P} 0%, #5a0a62 55%, #2a002e 100%)` }}>
        <div className="absolute -right-32 -top-32 size-[520px] rounded-full opacity-30 blur-3xl" style={{ background: PINK }} />
        <div className="absolute -bottom-40 left-1/3 size-[420px] rounded-full opacity-25 blur-3xl" style={{ background: CYAN }} />
        <div className="absolute inset-y-0 right-0 hidden w-1/2 skew-x-[-12deg] border-l-4 opacity-20 md:block" style={{ borderColor: GREEN, background: "linear-gradient(180deg,#fff2,transparent)" }} />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-5 py-20 md:grid-cols-[1.15fr_1fr] md:py-28">
          <div>
            <span className="inline-block rounded-full px-3 py-1 text-xs font-black uppercase tracking-widest" style={{ background: GREEN, color: P }}>Free to join</span>
            <h1 className="mt-6 text-5xl font-black uppercase leading-[0.95] tracking-tight md:text-7xl">
              Football <br />for every <span style={{ color: GREEN }}>club.</span><br />From village to <span style={{ color: CYAN }}>continent.</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg text-white/75">
              The home of independent football in Malawi, Zambia and Zimbabwe. Register your team free, manage your squad, and compete in tournaments that lead to national and international glory.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a id="join" href="#team-hq" className="inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-base font-black" style={{ background: GREEN, color: P }}>Register your team free <ArrowRight className="size-5" /></a>
              <a href="#tournaments" className="rounded-full border-2 border-white/40 px-7 py-3.5 text-base font-bold hover:bg-white/10">View tournaments</a>
            </div>
            <div className="mt-10 flex gap-8">
              {[[164, "+", "Teams"], [3200, "+", "Players"], [3, "", "Countries"]].map(([v, s, l]) => (
                <div key={l as string}>
                  <div className="text-4xl font-black" style={{ color: GREEN }}><NumberTicker value={v as number} className="text-inherit" />{s}</div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-white/60">{l}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="grid gap-4">
            {stories.map((s, i) => (
              <article key={i} className={cn("relative overflow-hidden rounded-2xl bg-gradient-to-br p-6", s.g, i === 0 && "md:p-8")}>
                <span className="text-[11px] font-black uppercase tracking-widest text-white/80">{s.tag}</span>
                <h3 className={cn("mt-2 font-black leading-tight", i === 0 ? "text-2xl md:text-3xl" : "text-lg")}>{s.t}</h3>
                {i === 0 && <BorderBeam size={160} duration={8} colorFrom={GREEN} colorTo={CYAN} />}
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* club strip */}
      <section className="border-b border-[#38003c]/10 bg-white py-5">
        <Marquee pauseOnHover className="[--duration:35s]">
          {["Lilongwe Stars", "Kitwe Lions", "Bulawayo Chiefs", "Blantyre Rovers", "Lusaka Eagles", "Harare Flames", "Mzuzu United", "Ndola Athletic", "Mutare Warriors"].map((c) => (
            <span key={c} className="mx-6 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-[#38003c]/55"><Shield className="size-4" />{c}</span>
          ))}
        </Marquee>
      </section>

      {/* tables */}
      <section id="tables" className="mx-auto max-w-7xl px-5 py-20">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-[#38003c]/10 shadow-sm">
            <div className="flex items-center justify-between px-5 py-4 text-white" style={{ background: P }}>
              <h2 className="text-lg font-black uppercase tracking-wide">League table · Malawi Central</h2>
              <span className="text-xs text-white/60">Sample data</span>
            </div>
            <table className="w-full text-sm">
              <thead className="bg-[#f4f0f5] text-xs uppercase text-[#38003c]/55"><tr><th className="px-4 py-2 text-left">Pos</th><th className="text-left">Club</th><th>P</th><th>Pts</th><th className="pr-4 text-left">Form</th></tr></thead>
              <tbody>
                {table.map(([p, c, pl, pts, f]) => (
                  <tr key={p as string} className="border-t border-[#38003c]/10">
                    <td className="px-4 py-3 font-black" style={{ borderLeft: `4px solid ${Number(p) <= 2 ? GREEN : Number(p) <= 4 ? CYAN : "transparent"}` }}>{p}</td>
                    <td className="font-bold">{c}</td><td className="text-center">{pl}</td><td className="text-center font-black">{pts}</td>
                    <td className="py-3 pr-4"><Form f={f as string} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex gap-4 bg-[#f4f0f5] px-5 py-2 text-[11px] font-semibold text-[#38003c]/60">
              <span className="flex items-center gap-1"><i className="size-2 rounded-full" style={{ background: GREEN }} />National qualifiers</span>
              <span className="flex items-center gap-1"><i className="size-2 rounded-full" style={{ background: CYAN }} />Regional playoffs</span>
            </div>
          </div>

          <div id="players" className="overflow-hidden rounded-2xl border border-[#38003c]/10 shadow-sm">
            <div className="flex items-center justify-between px-5 py-4 text-white" style={{ background: `linear-gradient(90deg, ${PINK}, ${P})` }}>
              <h2 className="text-lg font-black uppercase tracking-wide">Player rankings · Top 5</h2>
              <span className="text-xs text-white/70">Sample data</span>
            </div>
            <ul>
              {players.map(([r, n, c, cc, e]) => (
                <li key={r} className="flex items-center gap-4 border-t border-[#38003c]/10 px-5 py-3 first:border-t-0">
                  <span className="w-6 text-2xl font-black" style={{ color: Number(r) === 1 ? PINK : P }}>{r}</span>
                  <span className="flex size-11 items-center justify-center rounded-full bg-[#f4f0f5] text-sm font-black">{(n as string).split(" ").map(x => x[0]).join("")}</span>
                  <div className="flex-1"><div className="font-bold">{n}</div><div className="text-xs text-[#38003c]/55">{c} · {cc}</div></div>
                  <div className="text-right"><div className="font-mono text-lg font-black">{e}</div><div className="text-[10px] font-semibold uppercase text-[#38003c]/45">Rating</div></div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* team HQ */}
      <section id="teamhq" className="text-white" style={{ background: `linear-gradient(180deg, ${P}, #2a002e)` }}>
        <div id="team-hq" className="mx-auto max-w-7xl px-5 py-24">
          <span className="text-xs font-black uppercase tracking-widest" style={{ color: GREEN }}>Team HQ</span>
          <h2 className="mt-3 max-w-3xl text-4xl font-black uppercase leading-tight md:text-6xl">Run your club like the professionals do</h2>
          <p className="mt-4 max-w-2xl text-lg text-white/70">Most independent teams manage everything on paper and WhatsApp. Team HQ gives you the tools big clubs pay staff for, free the moment you register.</p>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {tools.map(({ icon: Icon, t, d }) => (
              <div key={t} className="group rounded-2xl border border-white/10 bg-white/5 p-6 transition hover:-translate-y-1 hover:border-[#00ff85]/60 hover:bg-white/10">
                <div className="mb-4 flex size-12 items-center justify-center rounded-xl" style={{ background: GREEN, color: P }}><Icon className="size-6" /></div>
                <h3 className="text-lg font-black">{t}</h3>
                <p className="mt-2 text-sm text-white/65">{d}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 flex items-center gap-2 text-sm text-white/60"><Smartphone className="size-4" /> Built mobile-first and light on data, for coaches who run everything from a phone.</div>
        </div>
      </section>

      {/* free vs premium */}
      <section className="mx-auto max-w-7xl px-5 py-24">
        <div className="text-center">
          <span className="text-xs font-black uppercase tracking-widest" style={{ color: PINK }}>Membership</span>
          <h2 className="mt-3 text-4xl font-black uppercase md:text-6xl">Join free. Pay only to compete.</h2>
          <p className="mx-auto mt-4 max-w-2xl text-lg text-[#38003c]/65">Registering costs nothing. You pay a small entry fee only when you enter a tournament. Premium unlocks extra tools if you want them.</p>
        </div>
        <div className="mt-14 grid gap-6 lg:grid-cols-3">
          {[
            { n: "Free Member", p: "$0", s: "forever", hot: false, perks: ["Club profile and public page", "Squad and player ID cards", "Fixtures, tables and rankings", "Basic nutrition and training plans", "Apply to enter any tournament"], cta: "Register free" },
            { n: "Tournament Entry", p: "Per event", s: "pay when you play", hot: true, perks: ["Everything in Free", "Entry to local, national and international rounds", "Referee and match-day support", "Official results and ranking points", "Pay by mobile money or bank"], cta: "See tournaments" },
            { n: "Premium Member", p: "Optional", s: "unlock more tools", hot: false, perks: ["Everything in Free", "Advanced fitness and injury tracking", "Full nutrition planner and analytics", "Sponsor pack and promoted profile", "Priority seeding and discounts on entry"], cta: "Learn more" },
          ].map((t) => (
            <div key={t.n} className={cn("relative overflow-hidden rounded-3xl border p-8", t.hot ? "text-white shadow-2xl" : "border-[#38003c]/10 bg-white shadow-sm")} style={t.hot ? { background: `linear-gradient(160deg, ${P}, #5a0a62)` } : undefined}>
              {t.hot && <span className="absolute right-5 top-5 flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-black uppercase" style={{ background: GREEN, color: P }}><Crown className="size-3" />Popular</span>}
              <h3 className="text-xl font-black uppercase">{t.n}</h3>
              <div className="mt-3 text-5xl font-black" style={t.hot ? { color: GREEN } : undefined}>{t.p}</div>
              <div className={cn("text-sm", t.hot ? "text-white/60" : "text-[#38003c]/55")}>{t.s}</div>
              <ul className="mt-6 space-y-3 text-sm">
                {t.perks.map((x) => <li key={x} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0" style={{ color: t.hot ? GREEN : PINK }} />{x}</li>)}
              </ul>
              <a href="#join" className="mt-8 block rounded-full py-3 text-center font-black" style={t.hot ? { background: GREEN, color: P } : { background: P, color: "#fff" }}>{t.cta}</a>
            </div>
          ))}
        </div>
        <p className="mt-6 text-center text-xs text-[#38003c]/45">Tier names and fees are placeholders until you set them.</p>
      </section>

      {/* tournaments / pathway */}
      <section id="tournaments" className="bg-[#f4f0f5] py-24">
        <div className="mx-auto max-w-7xl px-5">
          <span className="text-xs font-black uppercase tracking-widest" style={{ color: PINK }}>Tournaments</span>
          <h2 className="mt-3 text-4xl font-black uppercase md:text-6xl">Local glory to international stage</h2>
          <div className="mt-12 grid gap-4 md:grid-cols-4">
            {[["01", "Local Cup", "District and town rounds"], ["02", "National Finals", "Best clubs in each country"], ["03", "Regional Cup", "Malawi, Zambia and Zimbabwe champions"], ["04", "International Cup", "Open to partner countries"]].map(([n, t, d], i) => (
              <div key={n} className="relative overflow-hidden rounded-2xl bg-white p-6 shadow-sm">
                <div className="text-6xl font-black" style={{ color: i % 2 ? PINK : P, opacity: 0.9 }}>{n}</div>
                <h3 className="mt-2 text-xl font-black uppercase">{t}</h3>
                <p className="mt-1 text-sm text-[#38003c]/60">{d}</p>
                <div className="absolute bottom-0 left-0 h-1.5 w-full" style={{ background: i % 2 ? PINK : GREEN }} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* countries */}
      <section className="mx-auto max-w-7xl px-5 py-24">
        <h2 className="text-4xl font-black uppercase md:text-5xl">Starting in three countries</h2>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {countries.map((c, i) => (
            <div key={c.n} className="rounded-3xl p-8 text-white" style={{ background: i === 0 ? `linear-gradient(140deg, ${P}, ${PINK})` : i === 1 ? `linear-gradient(140deg, #5a0a62, ${P})` : `linear-gradient(140deg, ${P}, #0a6b5a)` }}>
              <div className="text-5xl font-black" style={{ color: GREEN }}>{c.c}</div>
              <h3 className="mt-3 text-2xl font-black uppercase">{c.n}</h3>
              <p className="mt-1 text-sm text-white/70">{c.d}</p>
              <div className="mt-6 text-sm font-bold">{c.teams} teams registered (sample)</div>
              <a href="#join" className="mt-6 inline-flex items-center gap-2 text-sm font-black" style={{ color: GREEN }}>Register a {c.n} team <ArrowRight className="size-4" /></a>
            </div>
          ))}
        </div>
      </section>

      {/* sponsors + news strip */}
      <section id="news" className="border-t border-[#38003c]/10 bg-white py-16">
        <div className="mx-auto max-w-7xl px-5 text-center">
          <div className="text-xs font-black uppercase tracking-widest text-[#38003c]/50">Official partners</div>
          <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {["Your brand here", "Your brand here", "Your brand here", "Your brand here"].map((s, i) => (
              <div key={i} className="flex h-20 items-center justify-center rounded-xl border border-dashed border-[#38003c]/25 text-sm font-semibold text-[#38003c]/40"><Handshake className="mr-2 size-4" />{s}</div>
            ))}
          </div>
        </div>
      </section>

      {/* final CTA */}
      <section className="text-white" style={{ background: `linear-gradient(120deg, ${PINK}, ${P})` }}>
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-6 px-5 py-20 text-center">
          <CalendarDays className="size-10" style={{ color: GREEN }} />
          <h2 className="max-w-3xl text-4xl font-black uppercase md:text-6xl">Your club deserves a bigger stage</h2>
          <p className="max-w-xl text-white/80">Register in two minutes. No fees, no contracts.</p>
          <a href="#join" className="inline-flex items-center gap-2 rounded-full px-9 py-4 text-lg font-black" style={{ background: GREEN, color: P }}>Register your team free <ArrowRight /></a>
        </div>
      </section>

      <footer className="bg-[#2a002e] py-10 text-center text-sm text-white/50">
        © 2027 SouthernLeague. Placeholder brand. Independent football for Malawi, Zambia and Zimbabwe.
      </footer>
    </main>
  );
}
