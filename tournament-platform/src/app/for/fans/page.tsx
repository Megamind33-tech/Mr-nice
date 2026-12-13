import type { Metadata } from "next";
import { AudiencePage } from "@/components/for/audience";
import { BRAND } from "@/lib/brand";
import img from "../../../../public/img/crowd-10463656.jpg";

export const metadata: Metadata = { title: `For fans | ${BRAND.name}`, description: "Watch, belong and have a say in the clubs you support, in every sport." };

export default function ForFans() {
  return <AudiencePage a={{
    title: "Don't just watch. Belong.", img, imgAlt: "A crowd in a stadium", imgPos: "50% 60%",
    lead: "Follow your clubs and players in every sport, watch them live, wear their shirt and have a real say in your club.",
    cta: { label: "Join as a fan, free", href: "/signup?next=/me" }, second: { label: "Watch live", href: "/live" },
    features: [
      { t: "Watch every match in full", b: "Live matches, highlights and clips. Visitors get a short preview, members watch the whole game." },
      { t: "Join your club's Stand", b: "Get a member number that's yours for good. The first members are listed as founders." },
      { t: "Vote and decide", b: "Vote on kits, songs and club projects, and nominate and vote in the GSN Awards." },
      { t: "Official shirts and tickets", b: "Buy replica kits and match tickets straight from the club." },
      { t: "Match lounges", b: "Talk about the game with other fans while it's on." },
      { t: "Grands", b: "Top up once, then pay for passes, clips and support with no payment fee and 5% off." },
    ],
    steps: ["Create your free account.", "Follow your clubs and players.", "Join your club's Stand.", "Watch, vote and back them."],
    costs: "Joining is free. Fan plans add supporter badges and members-only lounges. You only pay for what you choose, such as tickets, shirts or memberships.",
  }} />;
}
