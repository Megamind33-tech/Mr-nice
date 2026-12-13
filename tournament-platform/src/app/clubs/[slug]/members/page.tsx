import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { joinStand, setOnWall, vote } from "@/app/actions/stand";
import { D, Wrap } from "@/components/club-site/blocks";
import { PageHero } from "@/components/club-site/shell";
import { STOCK, longDate } from "@/components/club-site/types";
import { ActButton, WsForm } from "@/components/workspace/forms";
import { ProviderPay } from "@/components/workspace/provider-pay";
import { isAdminEmail } from "@/lib/admin";
import { getUser } from "@/lib/auth";
import { buyerCountry } from "@/lib/billing/server";
import { formatMoney } from "@/lib/billing/rules";
import { payChoices } from "@/lib/pay-choices";
import { loadSiteClub } from "@/lib/site-club";
import { isActive, isFounder, memberLabel, pollResults } from "@/lib/stand";
import { clubPolls, myMembership, standSettings, standWall } from "@/lib/stand-server";

const muted = { color: "var(--muted)" } as const;
const box = { border: "1px solid var(--line)" } as const;

export default async function Stand({ params }: PageProps<"/clubs/[slug]/members">) {
  await connection();
  const club = await loadSiteClub((await params).slug);
  if (!club) notFound();
  const user = await getUser();
  const [set, wall, me, polls] = await Promise.all([standSettings(club.id), standWall(club.id), user ? myMembership(club.id, user.id) : null, clubPolls(club.id, user?.id ?? null)]);
  const active = isActive(me);
  const country = await buyerCountry(undefined);
  const choices = user && set.feeMinor !== null && set.open ? (await payChoices({ userId: user.id, country: country || null, currency: club.currency, includeSandbox: isAdminEmail(user.email), purpose: "membership", grossMinor: set.feeMinor })).map((p) => ({ ...p, methods: [], testMode: p.test })) : [];
  const fee = set.feeMinor === null ? "Free to join" : `${formatMoney(set.feeMinor, club.currency)} a year`;
  const founders = wall.rows.filter((r) => isFounder(r.no, set.founderLimit));
  const others = wall.rows.filter((r) => !isFounder(r.no, set.founderLimit));
  const openPolls = polls.filter((p) => !p.closed), closedPolls = polls.filter((p) => p.closed);
  return <><title>{`The Stand | ${club.name}`}</title><PageHero skin={club.skinId} title="The Stand" kicker="Members" image={STOCK.hero} />
    <Wrap className="grid gap-14 py-14">
      <section className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
        <div>
          <h2 style={D(club.skinId)} className="text-4xl">Be part of {club.name}</h2>
          <p className="mt-3 text-lg leading-relaxed" style={muted}>Members keep the club going, wherever they live. You get a member number that is yours for good, a vote on the things fans decide, and your name on the wall. {set.founderLimit === 0 ? "" : set.founderLimit === 1 ? "The first member is the club's founder." : `The first ${set.founderLimit.toLocaleString("en-US")} members are the club's founders.`}</p>
          <dl className="mt-6 grid grid-cols-2 gap-4 sm:max-w-md">
            <div className="p-4" style={box}><dt className="text-sm" style={muted}>Members</dt><dd style={D(club.skinId)} className="text-4xl tabular-nums" data-testid="member-count">{wall.total.toLocaleString("en-US")}</dd></div>
            <div className="p-4" style={box}><dt className="text-sm" style={muted}>Membership</dt><dd className="mt-2 text-lg font-bold">{fee}</dd></div>
          </dl>
          {set.perks && <div className="mt-6"><h3 style={D(club.skinId)} className="text-xl">What members get</h3><p className="mt-2 whitespace-pre-line" style={muted}>{set.perks}</p></div>}
        </div>
        <div className="self-start p-6" style={box} id="join">
          {active && me ? <div data-testid="member-card">
            <p className="text-sm" style={muted}>Your membership</p>
            <p style={D(club.skinId)} className="mt-1 text-5xl tabular-nums">{memberLabel(me.memberNo!)}</p>
            <p className="mt-1 font-semibold">{isFounder(me.memberNo, set.founderLimit) ? "Founder member" : "Member"} since {longDate(me.joinedAt ?? me.createdAt)}</p>
            {me.paidUntil && <p className="mt-1 text-sm" style={muted}>Paid until {longDate(me.paidUntil)}</p>}
            <div className="mt-4 text-sm"><ActButton act={setOnWall.bind(null, club.id, !me.onWall)}>{me.onWall ? "Hide my name from the wall" : "Show my name on the wall"}</ActButton></div>
            {me.paidUntil && choices.length > 0 && <div className="mt-6"><h3 className="mb-3 font-semibold">Renew for another year</h3><ProviderPay action={joinStand.bind(null, club.id)} providers={choices} country={country} submit={`Renew for ${formatMoney(set.feeMinor!, club.currency)}`} /></div>}
          </div>
          : !set.open ? <p className="text-lg" style={muted}>{club.name} isn&apos;t taking new members right now.</p>
          : !user ? <><h3 style={D(club.skinId)} className="text-2xl">Join the Stand</h3><p className="mt-2" style={muted}>{fee}. Sign in or create a free GSN account to join.</p>
            <Link href={`/login?next=/clubs/${club.slug}/members`} className="mt-4 inline-block px-6 py-3 font-bold" style={{ background: "var(--accent)", color: "var(--on-accent)" }}>Sign in to join</Link></>
          : set.feeMinor === null ? <><h3 style={D(club.skinId)} className="mb-3 text-2xl">Join the Stand</h3><WsForm action={joinStand.bind(null, club.id)} submit="Join for free" pendingText="Joining..." saved="Welcome to the Stand."><p className="text-sm" style={muted}>Your next member number is #{String(wall.total + 1).padStart(5, "0")} or close to it.</p></WsForm></>
          : choices.length ? <><h3 style={D(club.skinId)} className="mb-3 text-2xl">{me?.memberNo ? "Rejoin the Stand" : "Join the Stand"}</h3><ProviderPay action={joinStand.bind(null, club.id)} providers={choices} country={country} submit={`Join for ${formatMoney(set.feeMinor, club.currency)}`} />
            <p className="mt-3 text-xs" style={muted}>Your member number is given when the payment is confirmed. The membership lasts a year from then.</p></>
          : <p style={muted}>Payments in {club.currency} aren&apos;t open in your country yet.</p>}
        </div>
      </section>

      <section aria-labelledby="votes">
        <h2 id="votes" style={D(club.skinId)} className="text-3xl">Members&apos; votes</h2>
        <p className="mt-2 max-w-2xl" style={muted}>Members decide things fans should decide: kits, songs, the club&apos;s charity, which project to fund next. Team selection, signings and contracts stay with the club&apos;s staff. Results are public, and a vote can&apos;t be deleted once it opens.</p>
        {!polls.length ? <p className="mt-4" style={muted}>No votes yet.</p> : <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {[...openPolls, ...closedPolls].map((p) => {
            const r = pollResults(p.options, p.counts);
            const showResults = p.closed || p.myChoice !== null;
            return <article key={p.id} className="p-6" style={box} data-testid="poll">
              <p className="text-xs font-bold uppercase tracking-wider" style={muted}>{p.closed ? "Closed" : `Open until ${longDate(p.closesAt)}`} · {p.binding ? "The club will follow the result" : "Advisory: the club will listen"}</p>
              <h3 style={D(club.skinId)} className="mt-2 text-2xl">{p.question}</h3>
              {p.details && <p className="mt-2 whitespace-pre-line text-sm" style={muted}>{p.details}</p>}
              {!showResults && active ? <div className="mt-4"><WsForm action={vote.bind(null, p.id)} submit="Cast my vote" pendingText="Voting..." saved="Vote counted.">
                <fieldset className="grid gap-2"><legend className="sr-only">Choices</legend>{p.options.map((o) => <label key={o.id} className="flex cursor-pointer items-center gap-3 p-3 text-sm has-[:checked]:font-bold" style={box}><input type="radio" name="option" value={o.id} required />{o.label}</label>)}</fieldset></WsForm></div>
              : !showResults ? <p className="mt-4 text-sm" style={muted}>{user ? "Join the Stand to vote." : "Sign in and join the Stand to vote."} Results show once you vote or the vote closes.</p>
              : <ul className="mt-4 grid gap-2">{r.rows.map((o) => <li key={o.id} className="text-sm">
                  <span className="flex justify-between gap-3"><span className={o.leading && r.total ? "font-bold" : ""}>{o.label}{p.myChoice === o.id ? " (your vote)" : ""}</span><span className="tabular-nums">{o.pct}%</span></span>
                  <span className="mt-1 block h-2" style={{ background: "var(--line)" }}><span className="block h-full" style={{ width: `${o.pct}%`, background: "var(--accent)" }} /></span></li>)}
                <li className="text-xs" style={muted}>{r.total.toLocaleString("en-US")} {r.total === 1 ? "vote" : "votes"}{p.closed && r.total ? ` · Result: ${r.rows.filter((x) => x.leading).map((x) => x.label).join(" and ")}` : ""}</li></ul>}
            </article>; })}
        </div>}
      </section>

      <section aria-labelledby="wall">
        <h2 id="wall" style={D(club.skinId)} className="text-3xl">The wall</h2>
        <p className="mt-2" style={muted}>Every member who chose to be listed, by member number. Numbers are never reused.</p>
        {!wall.rows.length ? <p className="mt-4" style={muted}>No members yet. The first to join becomes member #00001.</p> : <>
          {founders.length > 0 && <><h3 style={D(club.skinId)} className="mt-6 text-xl">Founders</h3><ul className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-4" data-testid="founders">{founders.map((r) => <li key={r.no} className="flex gap-3 text-sm"><span className="tabular-nums" style={muted}>{memberLabel(r.no)}</span><span className="font-semibold">{r.name}</span></li>)}</ul></>}
          {others.length > 0 && <><h3 style={D(club.skinId)} className="mt-6 text-xl">Members</h3><ul className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-4">{others.map((r) => <li key={r.no} className="flex gap-3 text-sm"><span className="tabular-nums" style={muted}>{memberLabel(r.no)}</span><span>{r.name}</span></li>)}</ul></>}</>}
      </section>
    </Wrap></>;
}
