import { Suspense } from "react";
import { connection } from "next/server";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Play, BadgeCheck, ShieldCheck, Check, Ticket, Shirt, HeartHandshake, Radio } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { PlayerTile } from "@/components/player-tile";
import { getLeaderboard } from "@/lib/data";
import { MkHeader, MkFooter, Feature, BtnPair } from "@/components/marketing";

import dust from "../../public/img/dust-pitch.jpg";
import training from "../../public/img/training.jpg";
import team from "../../public/img/team.jpg";
import girl from "../../public/img/girl-ball.jpg";
import womens from "../../public/img/womens-match.jpg";
import ghana from "../../public/img/player-ghana.jpg";

import fans from "../../public/img/crowd-10463656.jpg";

const Mk = ({ children }: { children: React.ReactNode }) => <span className="mk-mark">{children}</span>;

function Section({ id, title, sub, children, image, alt, flip }: { id: string; title: React.ReactNode; sub: string; children: React.ReactNode; image: typeof team; alt: string; flip?: boolean }) {
  return (
    <section id={id} className="mx-auto grid max-w-[90rem] items-center gap-10 px-5 py-20 lg:grid-cols-2 lg:gap-16">
      <div className={flip ? "lg:order-2" : ""}>
        <h2 className="mk-h text-5xl md:text-6xl">{title}</h2>
        <p className="mt-6 max-w-md text-xl text-black/50">{sub}</p>
        <div className="mt-10 max-w-xl">{children}</div>
      </div>
      <div className={`relative aspect-[4/3] overflow-hidden rounded-[2rem] ${flip ? "lg:order-1" : ""}`}>
        <Image src={image} alt={alt} fill sizes="(min-width:1024px) 45vw, 100vw" className="object-cover object-[50%_40%]" />
      </div>
    </section>
  );
}

function MarketPreview() {
  const pos = ["MID", "FWD", "WNG", "DEF"]; const imgs = [ghana, girl, dust, training];
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      {imgs.map((im, k) => (
        <div key={k} className="overflow-hidden rounded-2xl bg-[#17171a]">
          <div className="relative h-64">
            <Image src={im} alt="Stock photo showing the layout of a market player card" fill sizes="(min-width:1024px) 300px, 50vw" className="object-cover" />
            <span className="absolute inset-0 m-auto flex size-14 items-center justify-center rounded-full bg-[#c9f53b] text-black"><Play className="size-6 translate-x-0.5 fill-current" /></span>
            <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-[#c9f53b] px-2.5 py-1 text-xs font-semibold text-black"><BadgeCheck className="size-3.5" />Video verified</span>
          </div>
          <div className="p-4"><div className="text-lg font-semibold">Player name</div><div className="text-sm text-white/55">Club name · Position {pos[k]}</div></div>
        </div>
      ))}
    </div>
  );
}

async function TopPlayers() {
  await connection(); // live data: render per request, not at build time
  const top = (await getLeaderboard({ limit: 4 })).filter((p) => p.points > 0);
  if (top.length === 0) return <><MarketPreview /><p className="mt-4 text-xs text-white/45">Layout preview. Real players appear here as clubs post verified results.</p></>;
  return <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{top.map((p, i) => <PlayerTile key={p.id} p={p} rank={i + 1} />)}</div>;
}

const tilt = (d: number) => ({ transform: `rotate(${d}deg)` });

export default function Home() {
  return (
    <main className="mk bg-white text-black">
      <MkHeader />

      {/* HERO */}
      <section className="relative isolate overflow-hidden">
        <div className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute left-[12%] top-0 h-full w-px bg-black/10" />
          <div className="absolute left-0 right-0 top-[18%] h-px bg-black/10" />
          <div className="absolute left-0 right-0 bottom-[22%] h-px bg-black/10" />
          <div className="absolute -right-40 top-10 size-[44rem] rounded-full border border-black/10" />
          <div className="absolute -left-32 bottom-0 size-[36rem] rounded-full border border-black/10" />
        </div>
        {/* floating cards */}
        <div style={tilt(-5)} className="absolute left-6 top-16 hidden w-52 rounded-2xl bg-black p-4 text-white shadow-xl xl:block">
          <div className="text-sm font-semibold">Club ratings</div>
          <div className="mt-3 flex h-20 items-end gap-1.5">{[30, 45, 38, 60, 52, 78, 90].map((h, i) => <i key={i} style={{ height: `${h}%` }} className={`w-4 rounded-sm ${i % 2 ? "bg-purple-400" : "bg-[#c9f53b]"}`} />)}</div>
          <div className="mt-2 text-[10px] text-white/50">Illustration</div>
        </div>
        <div style={tilt(4)} className="absolute right-8 top-10 hidden w-60 rounded-2xl border border-black/5 bg-white p-4 shadow-xl xl:block">
          <div className="text-sm font-bold">Your Club FC</div>
          <div className="mt-1 text-[11px] text-black/50">Next match · Saturday</div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]"><div><b className="block">Opponent</b>To be announced</div><div><b className="block">Tickets</b>On sale</div></div>
          <div className="mt-3 rounded-lg bg-black px-3 py-2 text-center text-[11px] font-semibold text-white">Buy tickets</div>
        </div>
        <div style={tilt(-3)} className="absolute bottom-24 left-10 hidden w-56 rounded-2xl bg-[#f4f5ef] p-4 shadow-lg xl:block">
          <div className="text-sm font-semibold">Club shop</div>
          {["Home shirt", "Away shirt", "Training top"].map((n) => <div key={n} className="mt-2 flex justify-between text-xs"><span>{n}</span><span className="text-black/45">Price</span></div>)}
        </div>
        <div style={tilt(4)} className="absolute bottom-20 right-10 hidden w-64 rounded-2xl bg-[#f4f5ef] p-4 shadow-lg xl:block">
          <div className="flex flex-wrap gap-2">{["Tickets", "Shop", "Donations", "YouTube live", "Facebook live", "Newsletter"].map((c) => <span key={c} className="rounded-full bg-white px-3 py-1 text-xs font-medium shadow-sm">{c}</span>)}</div>
        </div>

        <div className="mx-auto max-w-4xl px-5 pb-24 pt-24 text-center">
          <h1 className="mk-h text-5xl sm:text-7xl md:text-[5.5rem]">Football clubs,<br />run like the <Mk>pros</Mk></h1>
          <p className="mx-auto mt-8 max-w-2xl text-lg text-black/55">Every club gets a free website with a shop, tickets and donations. Stream matches to YouTube and Facebook, put your best players in front of buyers with video proof, and play your way up through tournaments. Anywhere in the world.</p>
          <div className="mt-12 flex items-center justify-center gap-10 text-center">
            {[["Free", "website per club"], ["2 platforms", "YouTube + Facebook live"], ["Any club", "anywhere"]].map(([a, b]) => <div key={a}><div className="text-2xl font-bold">{a}</div><div className="text-sm text-black/50">{b}</div></div>)}
          </div>
          <Link href="/register" className="mt-12 inline-flex items-center gap-3 rounded-xl bg-[#c9f53b] px-8 py-4 text-lg font-medium hover:bg-black hover:text-white">Register your club free <ArrowRight className="size-5" /></Link>
        </div>
      </section>

      {/* BLACK PANEL */}
      <section className="px-4"><div className="mx-auto grid max-w-[90rem] gap-10 rounded-[2rem] bg-black p-8 text-white md:p-14 lg:grid-cols-2">
        <h2 className="mk-h text-5xl md:text-6xl">The home of <span className="mk-lime">every club</span>, big or small</h2>
        <div><h3 className="text-xl font-semibold">Grow faster with a smarter football platform</h3>
          <p className="mt-5 max-w-lg text-white/65">Stop juggling WhatsApp groups, spreadsheets and paper. Your website, matchday income, player profiles, live streams and competitions live in one free account, and you pay only when you want a premium extra or enter a tournament.</p></div>
      </div></section>

      <Section id="websites" title={<>A free <Mk>club website</Mk></>} sub="Register and your club is live. Choose a template, add your colours, news and squad." image={team} alt="A football team in striped shirts posing on a pitch">
        <div className="grid grid-cols-2 gap-3">
          <Feature icon={[0, 1, 2, 4, 6, 7, 8]}>A professional site on {BRAND.domain} the moment you register. No developer needed.</Feature>
          <Feature icon={[1, 3, 4, 5, 7]}>Four designer templates, from stadium black to clean editorial, each in your club colours.</Feature>
          <Feature icon={[0, 2, 4, 6, 8]}>Free advertising: every club site carries a small &ldquo;Powered by {BRAND.name}&rdquo; badge.</Feature>
          <Feature icon={[0, 1, 2, 5, 8]}>Go Premium for your own domain, no branding and advanced tools.</Feature>
        </div>
        <BtnPair a="See clubs" ah="/clubs" />
      </Section>

      <Section id="sell" flip title={<>Sell <Mk>kits, tickets</Mk> and take donations</>} sub="Your club earns on and off the pitch, straight from your own website." image={womens} alt="A women's football match in progress">
        <div className="grid grid-cols-2 gap-3">
          <Feature icon={[0, 3, 4, 5, 6, 8]}><Shirt className="mb-2 size-5" />Jerseys and merchandise with sizes and stock, ordered right from your shop.</Feature>
          <Feature icon={[1, 4, 7, 3, 5]}><Ticket className="mb-2 size-5" />Matchday tickets with capacity limits so you never oversell.</Feature>
          <Feature icon={[0, 4, 8, 2, 6]}><HeartHandshake className="mb-2 size-5" />Donation campaigns with a public total of what has been raised.</Feature>
          <Feature icon={[3, 4, 5]}>Orders arrive as requests with your payment instructions. Online card payments come once a provider is connected.</Feature>
        </div>
        <BtnPair />
      </Section>

      {/* MARKET */}
      <section id="market" className="px-4 py-10"><div className="mx-auto max-w-[90rem] rounded-[2rem] bg-black p-8 text-white md:p-14">
        <div className="mb-10 grid items-end gap-6 lg:grid-cols-2">
          <h2 className="mk-h text-5xl md:text-6xl">The <span className="mk-lime">player market</span> with video proof</h2>
          <p className="text-lg text-white/60">Post results with match footage. Confirmed results build ratings, the best players rise to the top, and clubs that want to sign can watch the proof first.</p>
        </div>
        <Suspense fallback={<MarketPreview />}><TopPlayers /></Suspense>
        <div className="mt-8 flex items-start gap-3 rounded-2xl bg-white/5 p-5 text-sm text-white/70"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-[#c9f53b]" /><p><b className="text-white">Built for trust.</b> Footage is moderated and can be reported. Under-18 players need verified age and guardian consent before any video or listing goes public.</p></div>
        <div className="mt-8 flex flex-wrap gap-3"><Link href="/players" className="rounded-xl bg-[#c9f53b] px-6 py-3 font-medium text-black">Explore the market</Link><Link href="/register" className="rounded-xl border border-white/30 px-6 py-3">List your players</Link></div>
      </div></section>

      <Section id="live" title={<>Go <Mk>live</Mk> to YouTube and Facebook</>} sub="Reach far more people than the touchline. Matchday, shown everywhere." image={fans} alt="A crowd of football fans watching a match from the stands">
        <div className="grid grid-cols-2 gap-3">
          <Feature icon={[1, 4, 7, 3, 5]}><Radio className="mb-2 size-5" />Add a live match, paste your YouTube or Facebook live link, and it plays on your site.</Feature>
          <Feature icon={[0, 4, 8, 2, 6]}>Update the score during play. Watchers see it refresh without reloading.</Feature>
          <Feature icon={[0, 1, 2, 3, 5]}>Every live match is listed on the platform live page for extra reach.</Feature>
          <Feature icon={[2, 4, 6]}>Finished matches become results that feed your club rating.</Feature>
        </div>
        <BtnPair a="Watch live" ah="/live" />
      </Section>

      <Section id="tournaments" flip title={<>Tournaments <Mk>from local to international</Mk></>} sub="Registration is free. You pay a small entry fee only for the events you choose to play." image={dust} alt="Boys playing football on a dusty pitch">
        <div className="grid grid-cols-2 gap-3">
          <Feature icon={[0, 1, 2, 4, 7]}>Knockout cups with byes, and leagues with automatic fixtures and tables.</Feature>
          <Feature icon={[0, 3, 6, 7, 8]}>Clubs enter, organisers confirm payment, and brackets build themselves.</Feature>
          <Feature icon={[2, 4, 6, 0, 8]}>Club ratings move with every confirmed result, so strength is earned.</Feature>
          <Feature icon={[1, 4, 7]}>Local cups, national finals, regional cups and international finals.</Feature>
        </div>
        <BtnPair a="Browse tournaments" ah="/tournaments" b="Run one" bh="/tournaments/new" />
      </Section>

      <Section id="teamhq" title={<>Team HQ for <Mk>coaches</Mk></>} sub="Squad, results, training and nutrition. Built for a coach with a phone and no assistant." image={training} alt="Players training on a pitch">
        <div className="grid grid-cols-2 gap-3">
          <Feature icon={[0, 1, 2, 3, 5, 6, 8]}>Squad and player profiles with photos, positions and shirt numbers.</Feature>
          <Feature icon={[1, 4, 7, 0, 2]}>First team, women and academy sections in one account.</Feature>
          <Feature icon={[0, 4, 8]}>Post results, confirm or dispute them, and keep records straight.</Feature>
          <Feature icon={[3, 4, 5, 1, 7]}>A newsletter to your supporters, with unsubscribe built in.</Feature>
        </div>
        <BtnPair />
      </Section>

      {/* PRICING */}
      <section id="pricing" className="mx-auto max-w-[90rem] px-5 py-20">
        <h2 className="mk-h text-5xl md:text-6xl">Start <Mk>free</Mk>. Upgrade when you grow.</h2>
        <div className="mt-12 grid gap-4 lg:grid-cols-3">
          {[
            { n: "Free club", p: "Free", s: "forever", perks: [`Website on ${BRAND.domain}`, "Shop, tickets and donations", "Squad, results and news", "Player market listings", "Live match embeds"], dark: false },
            { n: "Premium club", p: "Premium", s: "for clubs that want more", perks: ["Your own domain", "No platform branding", "Advanced tools", "Priority placement"], dark: true },
            { n: "Tournament entry", p: "Per event", s: "pay when you play", perks: ["Local to international rounds", "Official results and rating points", "Fees set by each organiser"], dark: false },
          ].map((t) => (
            <div key={t.n} className={`rounded-[1.5rem] p-8 ${t.dark ? "bg-black text-white" : "bg-[#f4f5ef]"}`}>
              <h3 className="text-lg font-semibold">{t.n}</h3>
              <p className="mk-h mt-4 text-5xl">{t.p}</p><p className={t.dark ? "text-white/55" : "text-black/50"}>{t.s}</p>
              <ul className="mt-8 space-y-3">{t.perks.map((x) => <li key={x} className="flex gap-2 text-[15px]"><Check className={`mt-0.5 size-4 shrink-0 ${t.dark ? "text-[#c9f53b]" : ""}`} />{x}</li>)}</ul>
            </div>
          ))}
        </div>
        <p className="mt-5 text-sm text-black/45">Premium pricing and tournament fees will be confirmed before launch.</p>
      </section>

      {/* PARTNERS */}
      <section id="partners" className="mx-auto max-w-[90rem] px-5 pb-20">
        <h2 className="mk-h text-4xl md:text-5xl">Partners and <Mk>sponsors</Mk></h2>
        <p className="mt-4 max-w-xl text-black/50">Put your brand beside the clubs, players and communities who make football what it is.</p>
        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {["Title partner", "Official partner", "Nutrition partner", "Payments partner", "Kit partner"].map((t) => <div key={t} className="flex h-32 items-center justify-center rounded-2xl border border-dashed border-black/20 text-center font-semibold">{t}<br /><span className="text-xs font-normal text-black/45">Available</span></div>)}
        </div>
      </section>

      {/* CTA */}
      <section className="relative isolate mx-4 mb-4 overflow-hidden rounded-[2rem]">
        <Image src={fans} alt="" fill sizes="100vw" className="-z-20 object-cover" />
        <div className="absolute inset-0 -z-10 bg-black/70" />
        <div className="mx-auto max-w-4xl px-5 py-28 text-center text-white">
          <h2 className="mk-h text-5xl md:text-7xl">Put your club on the <span className="mk-lime">map</span></h2>
          <p className="mx-auto mt-5 max-w-xl text-lg text-white/75">Register free and your website goes live straight away. No contracts, no fees until you want more.</p>
          <Link href="/register" className="mt-10 inline-flex items-center gap-3 rounded-xl bg-[#c9f53b] px-9 py-4 text-lg font-medium text-black hover:bg-white">Begin now <ArrowRight className="size-5" /></Link>
        </div>
      </section>

      <MkFooter />
    </main>
  );
}
