import "server-only";
import { cookies, headers } from "next/headers";
import { getDb, schema as S } from "@/db";
import { pickPromo, resolveRegion, type Promo } from "@/lib/locale";

export const REGION_COOKIE = "gsn_country";

/** The visitor's country, locale and currency: their saved choice, else the network's country, else the browser language. */
export async function visitorRegion() {
  const [c, h] = await Promise.all([cookies(), headers()]);
  return resolveRegion({ chosen: c.get(REGION_COOKIE)?.value, geo: h.get("x-vercel-ip-country") ?? h.get("cf-ipcountry"), acceptLanguage: h.get("accept-language") });
}

/** The promotion this visitor sees right now (admins can preview another country with ?as=). */
export async function currentPromo(asCountry?: string) {
  const region = await visitorRegion();
  const rows = await (await getDb()).select().from(S.sitePromotions);
  return pickPromo(rows as Promo[], new Date(), asCountry ?? region.country);
}
