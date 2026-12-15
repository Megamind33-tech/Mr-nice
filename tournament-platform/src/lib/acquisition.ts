import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { getDb, schema as S } from "@/db";
import { ATTR_COOKIE, CONSENT_COOKIE, readAttribution, type AcqEvent } from "@/lib/consent";

const metaOn = () => !!process.env.META_PIXEL_ID && !!process.env.META_CAPI_TOKEN;
const META_NAME: Record<AcqEvent, string | null> = { landing_view: null, cta_click: null, player_registered: "CompleteRegistration", profile_completed: "Lead", team_application: "SubmitApplication" };

/**
 * Records that a step in the player journey happened. With cookie consent it also stores the campaign and, when a Meta pixel
 * and Conversions API token are configured, sends the matching event to Meta. Never for someone under 18, never without
 * consent, and it never throws: tracking must not break the page.
 */
export async function recordEvent(event: AcqEvent, o: { userId?: string; email?: string; minor?: boolean } = {}) {
  try {
    const jar = await cookies();
    const consented = jar.get(CONSENT_COOKIE)?.value === "granted" && !o.minor;
    const a = consented ? readAttribution(jar.get(ATTR_COOKIE)?.value) : {};
    let sent = false;
    const name = META_NAME[event];
    if (consented && name && metaOn()) sent = await sendToMeta(name, o.email);
    await (await getDb()).insert(S.acquisitionEvents).values({ event, userId: o.userId ?? null, source: a.source ?? null, medium: a.medium ?? null, campaign: a.campaign ?? null, content: a.content ?? null, consented, sentToMeta: sent });
  } catch (e) { console.error("recordEvent failed", e instanceof Error ? e.message : e); }
}

async function sendToMeta(name: string, email?: string): Promise<boolean> {
  try {
    const h = await headers();
    const url = `https://graph.facebook.com/v19.0/${process.env.META_PIXEL_ID}/events?access_token=${encodeURIComponent(process.env.META_CAPI_TOKEN!)}`;
    const user_data: Record<string, unknown> = {};
    if (email) user_data.em = [createHash("sha256").update(email.trim().toLowerCase()).digest("hex")];
    const ua = h.get("user-agent"); if (ua) user_data.client_user_agent = ua;
    const body = { data: [{ event_name: name, event_time: Math.floor(Date.now() / 1000), event_id: randomUUID(), action_source: "website", user_data }], ...(process.env.META_TEST_EVENT_CODE ? { test_event_code: process.env.META_TEST_EVENT_CODE } : {}) };
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(4000) });
    return r.ok;
  } catch { return false; }
}

export async function funnel(days = 30) {
  const db = await getDb();
  const since = new Date(Date.now() - days * 86_400_000);
  const rows = await db.select({ event: S.acquisitionEvents.event, campaign: S.acquisitionEvents.campaign, source: S.acquisitionEvents.source, consented: S.acquisitionEvents.consented, createdAt: S.acquisitionEvents.createdAt }).from(S.acquisitionEvents);
  return rows.filter((r) => r.createdAt >= since);
}
