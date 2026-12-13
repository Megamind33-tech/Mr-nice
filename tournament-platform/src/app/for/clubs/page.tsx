import type { Metadata } from "next";
import { AudiencePage } from "@/components/for/audience";
import { BRAND } from "@/lib/brand";
import img from "../../../../public/img/team.jpg";

export const metadata: Metadata = { title: `For clubs | ${BRAND.name}`, description: "A free website, shop, tickets, memberships, live streams and payouts for clubs in every sport." };

export default function ForClubs() {
  return <AudiencePage a={{
    title: "Run your club. Get it paid for.", img, imgAlt: "A team on its pitch",
    lead: `Football, netball, basketball, rugby, volleyball or futsal: register your club and its website is live the same day, with everything it needs to earn from fans and sponsors.`,
    cta: { label: "Register your club, free", href: "/register" }, second: { label: "See club websites", href: "/clubs" },
    features: [
      { t: "Your club website", b: "Squad, fixtures, results, news and your colours, on your own GSN address. Premium adds your own domain." },
      { t: "Shop and replica kits", b: "Sell shirts and merchandise, design kits in the kit studio, and give players their own shirt with a share of sales." },
      { t: "Tickets with QR codes", b: "Sell match-day tickets online and scan them at the gate from a phone." },
      { t: "The Stand: memberships", b: "Fans join as numbered members, the first ones are honoured as founders, and members vote on what fans decide." },
      { t: "Live matches", b: "Stream on YouTube or Facebook, with your score, timeline and a match lounge for fans." },
      { t: "Squad and staff", b: "Teams for each age group and gender, player registrations, staff roles and a treasurer for the money." },
      { t: "Sponsors and campaigns", b: "Get found by brands, run funding campaigns where money is released on proof, and report back to sponsors." },
      { t: "Payouts", b: "Money from sales and support is tracked per sale and paid out to your club's account." },
      { t: "Competitions", b: "Enter your association's leagues and cups, and every confirmed result feeds your club and player ratings." },
    ],
    steps: ["Register your club with its name, sport and colours.", "Add your squad, crest and first fixtures.", "Open your shop and tickets, and share your website with fans.", "Add a payout account so sales reach your club."],
    costs: `Starting is free: the website, shop, tickets, memberships and live matches. ${BRAND.name} keeps a published share of each sale, shown before you sell. Club Premium adds your own web address and a featured spot when sponsors search.`,
  }} />;
}
