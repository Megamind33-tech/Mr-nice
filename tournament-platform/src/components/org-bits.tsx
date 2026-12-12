export const LABELS: Record<string, string> = {
  planning: "Planning", registration: "Registration open", active: "In play", completed: "Finished", archived: "Archived",
  draft: "Draft", scheduled: "Fixtures out", in_progress: "In progress", cancelled: "Cancelled",
  pending: "Waiting", approved: "Approved", rejected: "Rejected", suspended: "Suspended", accepted: "Accepted", withdrawn: "Withdrawn",
  planned: "Planned", recording: "Recording", ended: "Ended", online: "Online", offline: "Offline", revoked: "Revoked", partial: "Part missing",
};
/** What the button that moves a record to a status says. */
export const VERBS: Record<string, string> = {
  planning: "Back to planning", registration: "Open registration", active: "Start season", completed: "Finish", archived: "Archive",
  draft: "Back to draft", scheduled: "Close registration", in_progress: "Start competition", cancelled: "Cancel",
  approved: "Approve", rejected: "Reject", remove: "Remove", revoke: "Cancel invitation", ended: "End registration", suspended: "Suspend", pending: "Reconsider", accepted: "Accept", withdrawn: "Withdraw",
};

/** Names of the AI event kinds (venue box detector). */
export const AI_NAME: Record<string, string> = { dangerous_attack: "Dangerous attack", shot: "Shot", goal: "Goal", save: "Save", near_miss: "Near miss", corner: "Corner", foul: "Foul" };

export const QUIET = ["cancelled", "archived", "rejected", "suspended", "withdrawn", "remove", "revoke", "ended"];

export function StatusPill({ status }: { status: string }) {
  return <span className="mk-h bg-black/10 px-2 py-0.5 text-sm uppercase">{LABELS[status] ?? status}</span>;
}

/** One small form per allowed next status. `act` is a server action already bound to the record. */
export function StatusButtons({ next, act }: { next: string[]; act: (to: string) => () => Promise<void> }) {
  if (!next.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {next.map((to) => (
        <form key={to} action={act(to)}>
          <button className={QUIET.includes(to) ? "text-sm text-black/55 underline hover:text-red-600" : "mk-h border border-black/40 px-3 py-1 text-sm text-black/70 hover:border-black hover:text-black"}>{VERBS[to] ?? to}</button>
        </form>
      ))}
    </div>
  );
}

export const FORMAT: Record<string, string> = { league: "League", knockout: "Knockout cup", groups_knockout: "Groups then knockout" };
export const GENDER: Record<string, string> = { men: "Men", women: "Women", mixed: "Mixed" };
export const AGE_GROUPS: [string, string][] = [["open", "Open age"], ...["U9", "U11", "U13", "U15", "U17", "U19", "U20", "U21", "U23"].map((g) => [g, g] as [string, string])];
