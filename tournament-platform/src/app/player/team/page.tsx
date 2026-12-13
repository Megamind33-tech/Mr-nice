import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { endTeamMember, inviteTeamMember, setTeamAccess } from "@/app/actions/player-team";
import { ActButton, WsArea, WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { btnLime, Empty, PageHead, Panel } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { RELATIONS, TEAM_ROLES, type TeamRole } from "@/lib/player-team";
import { teamOf } from "@/lib/player-team-data";
import { myPlayer } from "@/lib/player-studio";

export const metadata: Metadata = { title: `My team | ${BRAND.name}` };

export default async function MyTeam() {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/me");
  const team = await teamOf(me.p.id);
  return (
    <>
      <PageHead title="My team" sub="The people who work for you, not for your club: family who help you, and professionals you hire. You decide what each of them can do." actions={<Link href="/transfers/professionals" className={btnLime}>Find professionals</Link>} />
      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Your team" pad={false}>
          {!team.length ? <div className="p-4"><Empty title="Nobody yet" body="Add a relative who helps you, or hire a nutritionist, social media manager or finance manager from the professional directory." /></div> : (
            <ul className="divide-y divide-black/5">{team.map(({ m, pro }) => (
              <li key={m.id} className="grid gap-3 px-4 py-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <span><b>{m.name}</b>{pro?.verified && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">Verified by GSN</span>}
                    <span className="block text-sm text-black/60">{TEAM_ROLES[m.role as TeamRole] ?? m.role} · {RELATIONS[m.relation as keyof typeof RELATIONS]} · {m.status === "invited" ? "Invite sent, waiting for them" : `On your team since ${m.answeredAt?.toISOString().slice(0, 10)}`}</span></span>
                  <ActButton act={endTeamMember.bind(null, m.id)} confirm={m.status === "invited" ? `Withdraw the invite to ${m.name}?` : `Remove ${m.name} from your team? They lose any access straight away.`}>{m.status === "invited" ? "Withdraw" : "Remove"}</ActButton>
                </div>
                <WsForm action={setTeamAccess.bind(null, m.id)} submit="Save access" saved="Saved." className="flex flex-wrap items-center gap-4 text-sm">
                  <label className="flex items-center gap-2"><input type="checkbox" name="canChannel" defaultChecked={m.canChannel} className="accent-black" />Can edit my channel</label>
                  <label className="flex items-center gap-2"><input type="checkbox" name="canMoney" defaultChecked={m.canMoney} className="accent-black" />Can see my earnings and pay out to my account</label>
                </WsForm>
              </li>))}</ul>)}
          <p className="px-4 py-3 text-xs text-black/55">Nobody on your team can change where your money is paid: only you can. Removing someone ends their access at once.</p>
        </Panel>
        <Panel title="Add someone you know">
          <WsForm action={inviteTeamMember} submit="Send invite" saved="Invite sent. They join once they accept.">
            <WsField label="Their name" name="name" required />
            <WsField label="Their email" name="email" type="email" required hint="Only an account with this email can accept." />
            <WsSelect label="What they do for you" name="role" options={Object.entries(TEAM_ROLES)} />
            <WsSelect label="Who they are" name="relation" options={Object.entries(RELATIONS)} />
            <fieldset className="grid gap-2 text-sm"><legend className="mb-1 text-[13px] font-semibold text-black/75">Access</legend>
              <label className="flex items-center gap-2"><input type="checkbox" name="canChannel" className="accent-black" />Can edit my channel</label>
              <label className="flex items-center gap-2"><input type="checkbox" name="canMoney" className="accent-black" />Can see my earnings and pay out to my account</label>
            </fieldset>
            <WsArea label="Note" name="note" rows={2} maxLength={300} />
          </WsForm>
        </Panel>
      </div>
    </>
  );
}
