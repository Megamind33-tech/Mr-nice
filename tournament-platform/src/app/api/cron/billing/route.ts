import { runPayouts } from "@/lib/payouts-server";
import { expireDue, reconcilePending, remindRenewals } from "@/lib/billing/server";

/** Run hourly by the scheduler with "Authorization: Bearer $CRON_SECRET": ends lapsed plans, sends renewal reminders, and re-checks unconfirmed payments with their provider, starts automatic payouts and checks payouts in progress. */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "unauthorised" }, { status: 401 });
  const [expired, reminded, reconciled, payouts] = [await expireDue(), await remindRenewals(), await reconcilePending(), await runPayouts()];
  return Response.json({ expired, reminded, reconciled, payouts });
}
