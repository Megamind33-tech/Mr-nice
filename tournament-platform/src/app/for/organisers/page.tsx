import type { Metadata } from "next";
import { AudiencePage } from "@/components/for/audience";
import { BRAND } from "@/lib/brand";
import img from "../../../../public/img/scene/stands.jpg";

export const metadata: Metadata = { title: `For leagues and associations | ${BRAND.name}`, description: "Seasons, leagues and cups in any sport, with fixtures, officials, official results, tickets and sponsors." };

export default function ForOrganisers() {
  return <AudiencePage a={{
    title: "Run your league or association.", img, imgAlt: "Fans in the stands",
    lead: "Seasons, leagues and cups for football, futsal, netball, basketball, rugby and volleyball, with each sport's own rules, run from one place.",
    cta: { label: "Register as an organiser", href: "/organisers/register" }, second: { label: "See tournaments", href: "/tournaments" },
    features: [
      { t: "Seasons and competitions", b: "Leagues, cups and tournaments, with each sport's periods, points and squad limits built in." },
      { t: "Club affiliation and entries", b: "Clubs affiliate and enter their teams, and you approve player registrations." },
      { t: "Fixtures and officials", b: "Build the fixture list, appoint officials, and let them run the match from a phone." },
      { t: "Official results", b: "Results confirmed by your officials become the record, and feed club and player rankings." },
      { t: "Tickets", b: "Sell tickets for match days, finals and tournaments, with QR codes scanned at the gate." },
      { t: "Sponsors", b: "Sell sponsorship of a competition and show sponsors exactly what they got." },
    ],
    steps: ["Register your league or association.", "Create a season and its competitions.", "Invite clubs to affiliate and enter teams.", "Publish fixtures and appoint officials."],
    costs: `Setting up seasons, competitions, fixtures and results is free. ${BRAND.name} keeps a published share of ticket and sponsorship sales, shown before you sell.`,
  }} />;
}
