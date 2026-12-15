import { runRetention } from "@/lib/analysis-usage";

/** Run daily by the scheduler with "Authorization: Bearer $CRON_SECRET": warns clubs a month before a match video is deleted, then deletes videos past the retention period (numbers stay). */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "unauthorised" }, { status: 401 });
  return Response.json(await runRetention());
}
