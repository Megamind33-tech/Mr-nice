import { expireDue, remindRenewals } from "@/lib/billing/server";

/** Run hourly by the scheduler with "Authorization: Bearer $CRON_SECRET": ends lapsed plans and sends renewal reminders. */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "unauthorised" }, { status: 401 });
  const [expired, reminded] = [await expireDue(), await remindRenewals()];
  return Response.json({ expired, reminded });
}
