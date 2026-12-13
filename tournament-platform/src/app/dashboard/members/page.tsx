import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { closePoll, createPoll, saveStandSettings } from "@/app/actions/stand";
import { ActButton, WsArea, WsField, WsForm } from "@/components/workspace/forms";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { clubForUser } from "@/lib/club-studio";
import { pollResults } from "@/lib/stand";
import { clubPolls, standSettings, standWall } from "@/lib/stand-server";

export const metadata: Metadata = { title: `The Stand: members | ${BRAND.name}` };

export default async function ClubMembers() {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx || !user) redirect("/login?next=/dashboard/members");
  const { club } = ctx;
  const [set, wall, polls] = await Promise.all([standSettings(club.id), standWall(club.id, 1), clubPolls(club.id, null, 50)]);
  return (
    <>
      <PageHead title="The Stand: members" sub="Your club's membership. Fans join for free or a yearly fee, get a member number for good, and vote on what fans should decide." />
      <p className="mb-6 text-sm"><Link href={`/clubs/${club.slug}/members`} className="underline">Open the public members page</Link> · {wall.total.toLocaleString("en-US")} {wall.total === 1 ? "member" : "members"}</p>
      <div className="grid gap-6">
        <Panel title="Membership">
          <WsForm action={saveStandSettings} submit="Save membership" saved="Saved.">
            <div className="grid gap-4 sm:grid-cols-2">
              <WsField label={`Yearly fee in ${club.currency}`} name="fee" inputMode="decimal" placeholder="Free" defaultValue={set.feeMinor === null ? "" : String(set.feeMinor / 100)} hint="Leave empty for free membership. The fee goes to the club, less GSN's fan-support fee and the provider's fee." />
              <WsField label="Number of founder members" name="founders" inputMode="numeric" defaultValue={String(set.founderLimit)} hint="The first members by number are listed as founders, for good." />
            </div>
            <WsArea label="What members get" name="perks" rows={4} defaultValue={set.perks ?? ""} maxLength={1000} hint="Only promise what the club will deliver, for example priority for away tickets or a members' evening." />
            <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="open" defaultChecked={set.open} className="accent-black" />Open to new members</label>
          </WsForm>
        </Panel>

        <Panel title="Start a members' vote">
          <WsForm action={createPoll} submit="Open the vote" pendingText="Opening..." saved="The vote is open to members.">
            <WsField label="Question" name="question" required maxLength={200} placeholder="Which design should be our third kit?" />
            <WsArea label="Choices, one per line" name="options" rows={4} required hint="2 to 6 choices." />
            <WsArea label="Details (optional)" name="details" rows={2} maxLength={1000} />
            <WsField label="Days open" name="days" inputMode="numeric" defaultValue="7" hint="1 to 60 days." />
            <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="binding" defaultChecked className="accent-black" />The club will follow the result</label>
            <p className="text-xs text-black/55">Members can&apos;t vote on team selection, signings, contracts or pay: those decisions affect players&apos; careers. Once open, a vote can be closed early but not edited or deleted, and its result stays public.</p>
          </WsForm>
        </Panel>

        <Panel title="Votes" pad={false}>
          {!polls.length ? <div className="p-4"><Empty title="No votes yet" body="Start one above. Members see it on the members page." /></div> : (
            <ul className="divide-y divide-black/5">{polls.map((p) => { const r = pollResults(p.options, p.counts); return (
              <li key={p.id} className="grid gap-2 px-4 py-3 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2"><b>{p.question}</b><span className="text-black/55">{p.closed ? "Closed" : `Open until ${p.closesAt.toISOString().slice(0, 10)}`} · {r.total} {r.total === 1 ? "vote" : "votes"}</span></div>
                <ul className="grid gap-0.5">{r.rows.map((o) => <li key={o.id} className="flex justify-between"><span className={o.leading && r.total ? "font-semibold" : ""}>{o.label}</span><span className="tabular-nums">{o.votes} · {o.pct}%</span></li>)}</ul>
                {!p.closed && <div><ActButton act={closePoll.bind(null, p.id)} confirm="Close this vote now? The result becomes final and public.">Close the vote now</ActButton></div>}
              </li>); })}</ul>)}
        </Panel>
      </div>
    </>
  );
}
