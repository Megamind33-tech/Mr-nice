import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { answerTeamInvite, endTeamMember, saveProfessional } from "@/app/actions/player-team";
import { ActButton, WsArea, WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { btnLime } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { minorPerMajor } from "@/lib/billing/rules";
import { RATE_UNITS, TEAM_ROLES, type TeamRole } from "@/lib/player-team";
import { hireRequestsFor, invitesFor, myProfessional, playersIWorkFor } from "@/lib/player-team-data";

export const metadata: Metadata = { title: `Work for players | ${BRAND.name}` };
const role = (r: string) => TEAM_ROLES[r as TeamRole] ?? r;
const PRO_ROLES = Object.entries(TEAM_ROLES).filter(([k]) => k !== "other") as [string, string][];

export default async function Work() {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/me/work");
  const [invites, players, pro] = await Promise.all([invitesFor(user), playersIWorkFor(user.id), myProfessional(user.id)]);
  const requests = pro ? (await hireRequestsFor(pro.id)).filter((r) => r.m.status === "invited") : [];
  const waiting = [...invites, ...requests.filter((r) => !invites.some((i) => i.m.id === r.m.id))];
  return (
    <main className="mx-auto grid max-w-4xl gap-8 px-5 py-10">
      <div>
        <h1 className="mk-h text-5xl">Work for players</h1>
        <p className="mt-2 text-black/65">Players invite family and hire professionals to their own team. Here you answer invites, see what each player lets you do, and manage your listing in the professional directory.</p>
      </div>

      <section aria-labelledby="w-inv">
        <h2 id="w-inv" className="text-xl font-semibold">Waiting for your answer</h2>
        {!waiting.length ? <p className="mt-2 text-sm text-black/60">Nothing waiting.</p> : (
          <ul className="mt-3 grid gap-3">{waiting.map(({ m, player }) => (
            <li key={m.id} className="rounded-lg bg-white p-4 ring-1 ring-black/10">
              <p><b>{player}</b> asks you to be their {role(m.role).toLowerCase()}.</p>
              {m.note && <p className="mt-1 text-sm text-black/65">&ldquo;{m.note}&rdquo;</p>}
              <p className="mt-1 text-xs text-black/55">Access: {[m.canChannel && "edit their channel", m.canMoney && "see their earnings and pay out to their account"].filter(Boolean).join(", ") || "none on GSN"}.</p>
              <div className="mt-3 flex flex-wrap gap-2"><ActButton act={answerTeamInvite.bind(null, m.id, true)} className={btnLime}>Accept</ActButton><ActButton act={answerTeamInvite.bind(null, m.id, false)}>Decline</ActButton></div>
            </li>))}</ul>)}
      </section>

      <section aria-labelledby="w-pl">
        <h2 id="w-pl" className="text-xl font-semibold">Players you work for</h2>
        {!players.length ? <p className="mt-2 text-sm text-black/60">None yet.</p> : (
          <ul className="mt-3 divide-y divide-black/5 rounded-lg bg-white ring-1 ring-black/10">{players.map(({ m, player }) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
              <span><b>{player}</b> · {role(m.role)}</span>
              <span className="flex flex-wrap items-center gap-3">
                {m.canChannel && <Link href={`/me/work/${m.playerId}`} className="underline">Edit their channel</Link>}
                {m.canMoney && <Link href={`/me/payouts?party=player&id=${m.playerId}`} className="underline">Their payouts</Link>}
                <ActButton act={endTeamMember.bind(null, m.id)} confirm={`Stop working for ${player}? Your access ends at once.`}>Leave</ActButton>
              </span>
            </li>))}</ul>)}
      </section>

      <section aria-labelledby="w-pro" className="rounded-lg bg-white p-5 ring-1 ring-black/10">
        <h2 id="w-pro" className="text-xl font-semibold">{pro ? "Your listing in the professional directory" : "Offer your services to players"}</h2>
        <p className="mt-1 text-sm text-black/65">Listed in the transfer market&apos;s <Link href="/transfers/professionals" className="underline">professional directory</Link>, separate from the fans&apos; marketplace. Players contact you through GSN. {pro?.verified ? "GSN has verified your documents." : "GSN can verify your qualifications; a verified badge is never self-declared."}</p>
        <WsForm action={saveProfessional} submit={pro ? "Save listing" : "Publish listing"} saved="Saved." className="mt-4 grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <WsField label="Name" name="name" required defaultValue={pro?.name} />
            <WsSelect label="What you offer" name="role" options={PRO_ROLES} defaultValue={pro?.role} />
            <WsField label="One line about you" name="headline" required maxLength={120} defaultValue={pro?.headline} className="sm:col-span-2" placeholder="Sports nutritionist for professional footballers" />
            <WsField label="Country" name="country" maxLength={2} defaultValue={pro?.country ?? ""} placeholder="ZM" />
            <WsField label="City" name="city" defaultValue={pro?.city ?? ""} />
            <WsSelect label="How you charge" name="rateUnit" options={Object.entries(RATE_UNITS).map(([k, v]) => [k, k === "ask" ? "Ask me" : `Per ${v.replace(/^an? /, "")}`])} defaultValue={pro?.rateUnit ?? "month"} />
            <div className="grid grid-cols-[1fr_6rem] gap-2">
              <WsField label="Rate" name="rate" inputMode="decimal" defaultValue={pro?.rateMinor != null && pro.currency ? String(pro.rateMinor / minorPerMajor(pro.currency)) : ""} />
              <WsField label="Currency" name="currency" maxLength={3} defaultValue={pro?.currency ?? ""} placeholder="ZMW" />
            </div>
          </div>
          <WsArea label="Qualifications" name="qualifications" rows={2} maxLength={500} defaultValue={pro?.qualifications ?? ""} hint="Degrees, licences and certificates. GSN may ask to see them." />
          <WsArea label="About your work" name="about" rows={4} maxLength={2000} defaultValue={pro?.about ?? ""} />
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="available" defaultChecked={pro ? pro.available : true} className="accent-black" />Taking new clients</label>
        </WsForm>
      </section>
    </main>
  );
}
