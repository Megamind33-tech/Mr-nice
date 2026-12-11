import "server-only";
import { cache } from "react";
import { getClubBySlug } from "@/lib/data";
import { parseSocial } from "@/lib/site-data";
import { asSkin, type SkinId } from "@/components/club-site/theme";
import type { SiteClub } from "@/components/club-site/types";

export const loadSiteClub = cache(async (slug: string): Promise<(SiteClub & { skinId: SkinId }) | null> => {
  const c = await getClubBySlug(slug);
  if (!c || c.suspended) return null;
  return {
    id: c.id, name: c.name, slug: c.slug, about: c.about, city: c.city, country: c.country, accent: c.accent, skin: c.template, skinId: asSkin(c.template),
    tagline: c.tagline, logoKey: c.logoKey, heroKey: c.heroKey, email: c.email, phone: c.phone, address: c.address,
    social: parseSocial(c.social), currency: c.currency, payInstructions: c.payInstructions, premium: c.plan === "premium",
  };
});
