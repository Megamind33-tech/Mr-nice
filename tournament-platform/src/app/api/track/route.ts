import { recordEvent } from "@/lib/acquisition";
import { rateLimitedBeacon } from "./limit";

const ALLOWED = ["landing_view", "cta_click"] as const;

/** Beacon for the two steps that happen in the browser. The sign-up steps are recorded on the server where they happen. */
export async function POST(request: Request) {
  const { event } = (await request.json().catch(() => ({}))) as { event?: string };
  if (!ALLOWED.includes(event as never)) return new Response(null, { status: 400 });
  if (await rateLimitedBeacon()) return new Response(null, { status: 429 });
  await recordEvent(event as (typeof ALLOWED)[number]);
  return new Response(null, { status: 204 });
}
