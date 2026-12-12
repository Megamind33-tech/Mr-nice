import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { requestAccess, withdrawRequest } from "@/app/actions/access-fund";
import { ActButton, WsArea, WsForm, WsSelect } from "@/components/workspace/forms";
import { PageHead, Panel } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { myPlayer } from "@/lib/player-studio";
import { formatMoney } from "@/lib/billing/rules";
import { FUND_CURRENCY, MAX_MONTHS, REQUEST_STATUS, type RequestStatus } from "@/lib/access-fund";
import { grantablePlans, requestsOf } from "@/lib/access-fund-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Player Access Fund | ${BRAND.name}` };
const TONE: Record<RequestStatus, string> = { requested: "bg-amber-100 text-amber-900", approved: "bg-emerald-100 text-emerald-900", declined: "bg-black/5 text-black/60", withdrawn: "bg-black/5 text-black/60" };
const day = (d: Date | null) => d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";

export default async function PlayerAccessFund() {
  await connection();
  const user = await getUser();
  const me = user && await myPlayer(user.id);
  if (!me) redirect("/me");
  const [plans, mine] = await Promise.all([grantablePlans(), requestsOf(user!.id)]);
  const open = mine.find((m) => m.r.status === "requested");
  return (
    <>
      <PageHead title="Player Access Fund" sub="Can't pay for a player plan? Ask the fund. Donors and sponsors pay for plans for players who need them. If you're approved, you pay nothing." />
      <Panel title="Ask the fund" className="mb-6">
        {open ? <p className="text-sm text-black/70">Your request for {open.plan} is waiting for a decision. You&apos;ll get a notification when it&apos;s decided.</p>
          : !plans.length ? <p className="text-sm text-black/60">No plans can be granted from the fund right now.</p>
          : <WsForm action={requestAccess} submit="Send request" pendingText="Sending..." saved="Request sent. You'll get a notification when it's decided.">
            <WsSelect label="Plan" name="plan" required options={plans.map((p) => [p.code, `${p.name} (${formatMoney(p.monthMinor, FUND_CURRENCY)} a month)`])} />
            <WsSelect label="For how long" name="months" required defaultValue="3" options={Array.from({ length: MAX_MONTHS }, (_, i) => [String(i + 1), `${i + 1} month${i ? "s" : ""}`])} />
            <WsArea label="Why you're asking" name="reason" required rows={5} maxLength={1500} hint="What the plan would help you do, and why paying is hard right now. At least 20 characters." />
            <p className="flex gap-2 text-xs text-black/60"><Lock className="mt-0.5 size-3.5 shrink-0" />Only GSN administrators read this. Donors see totals, never names or reasons.</p>
          </WsForm>}
      </Panel>
      {mine.length > 0 && <Panel title="Your requests" pad={false}>
        <ul className="divide-y divide-black/5">{mine.map(({ r, plan, end }) => {
          const s = r.status as RequestStatus;
          return (
            <li key={r.id} className="grid gap-1.5 px-4 py-4 text-sm">
              <div className="flex flex-wrap items-center gap-2"><b className="min-w-0 flex-1">{plan}, {r.months} month{r.months > 1 ? "s" : ""}</b>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONE[s]}`}>{REQUEST_STATUS[s]}</span></div>
              <p className="text-black/60">Asked {day(r.createdAt)}{s === "approved" && end ? `. Your plan runs until ${day(end)}.` : ""}</p>
              {r.decisionNote && <p className="rounded bg-black/[.03] p-2">{r.decisionNote}</p>}
              {s === "requested" && <div><ActButton act={withdrawRequest.bind(null, r.id)} confirm="Withdraw this request?">Withdraw request</ActButton></div>}
              {s === "approved" && <Link href="/billing" className="text-black/70 underline">See it in Plans and billing</Link>}
            </li>);
        })}</ul>
      </Panel>}
    </>
  );
}
