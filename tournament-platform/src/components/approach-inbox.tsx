import Link from "next/link";
import { answerApproach } from "@/app/actions/approaches";
import { ActButton } from "@/components/workspace/forms";
import { btnLime, Panel } from "@/components/workspace/ui";
import { formatMoney } from "@/lib/billing/rules";
import { APPROACH_KINDS, APPROACH_STATUS } from "@/lib/approaches";
import { approachesForPlayer } from "@/lib/approaches-data";

/** A free agent's approaches from clubs. Accepting puts the player in that club's squad. */
export async function ApproachInbox({ playerId, freeAgent }: { playerId: string; freeAgent: boolean }) {
  const rows = await approachesForPlayer(playerId);
  if (!rows.length && !freeAgent) return null;
  return (
    <Panel title="Approaches from clubs" pad={false}>
      {!rows.length ? <p className="p-4 text-sm text-black/60">You are a free agent. Clubs can approach you from your public profile; their approaches show here.</p> : (
        <ul className="divide-y divide-black/5">{rows.map(({ a, club, slug, country }) => (
          <li key={a.id} className="grid gap-2 px-4 py-3">
            <span className="flex flex-wrap items-baseline justify-between gap-2">
              <span><Link href={`/clubs/${slug}`} className="font-semibold underline">{club}</Link>{country ? ` (${country})` : ""} · {APPROACH_KINDS[a.kind as keyof typeof APPROACH_KINDS]}{a.wageMinor && a.currency ? ` · ${formatMoney(a.wageMinor, a.currency)} a month` : ""}</span>
              <span className="text-sm text-black/60">{a.createdAt.toISOString().slice(0, 10)} · {APPROACH_STATUS[a.status as keyof typeof APPROACH_STATUS]}</span>
            </span>
            <p className="whitespace-pre-line text-sm text-black/75">{a.message}</p>
            {a.status === "open" && freeAgent && (
              <span className="flex flex-wrap gap-2">
                <ActButton act={answerApproach.bind(null, a.id, "accept")} className={btnLime} confirm={`Join ${club}? You will be in their squad and other open approaches close.`}>Accept and join {club}</ActButton>
                <ActButton act={answerApproach.bind(null, a.id, "decline")} confirm={`Decline ${club}'s approach?`}>Decline</ActButton>
              </span>)}
          </li>))}</ul>)}
    </Panel>
  );
}
