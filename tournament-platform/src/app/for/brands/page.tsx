import type { Metadata } from "next";
import { AudiencePage } from "@/components/for/audience";
import { BRAND } from "@/lib/brand";
import img from "../../../../public/img/womens-match.jpg";

export const metadata: Metadata = { title: `For brands and sponsors | ${BRAND.name}`, description: "Sponsor clubs, players and competitions in every sport, with proof of what your money did." };

export default function ForBrands() {
  return <AudiencePage a={{
    title: "Sponsor sport, and see what it did.", img, imgAlt: "A women's match",
    lead: "Find clubs, players and competitions that fit your brand, back them, and get proof of every activation.",
    cta: { label: "Register your brand", href: "/brands/register" }, second: { label: "Browse clubs", href: "/clubs" },
    features: [
      { t: "Search who to back", b: "Search clubs and players by sport, country and level, with ratings from confirmed results." },
      { t: "Offers and agreements", b: "Send offers, agree terms in writing and keep every message in one place." },
      { t: "Campaigns released on proof", b: "Money for a campaign is held and released when the club shows the work was done." },
      { t: "Competition sponsorship", b: "Sponsor a league, cup or tournament and appear across its pages." },
      { t: "Ads and promotions", b: "Promote to fans by country and sport, without tracking them across the web." },
      { t: "Reports", b: "See every activation, what it reached and what your money paid for." },
    ],
    steps: ["Register your brand.", "Search for clubs, players or competitions.", "Send an offer or start a campaign.", "Follow the proof as it comes in."],
    costs: `Registering and searching are free. You pay for the sponsorships and campaigns you agree, and ${BRAND.name}'s share is shown before you pay.`,
  }} />;
}
