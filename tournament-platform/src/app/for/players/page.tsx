import type { Metadata } from "next";
import { AudiencePage } from "@/components/for/audience";
import { BRAND } from "@/lib/brand";
import img from "../../../../public/img/girl-ball.jpg";

export const metadata: Metadata = { title: `For players | ${BRAND.name}`, description: "Get seen, get signed and get paid, with a profile backed by confirmed results and video." };

export default function ForPlayers() {
  return <AudiencePage a={{
    title: "Get seen. Get signed. Get paid.", img, imgAlt: "A young player", imgPos: "50% 30%",
    lead: "Claim your profile, post your clips and let confirmed results do the talking. Clubs, agents and sponsors can find you.",
    cta: { label: "Join as a player, free", href: "/signup?next=/player" }, second: { label: "See top players", href: "/players" },
    features: [
      { t: "Your profile and channel", b: "Photo, position, club and clips, ranked by results confirmed by match officials." },
      { t: "Found by clubs", b: "Free agents are listed in the transfer market, and clubs approach you only with your consent." },
      { t: "Your own shirt", b: "Clubs can sell your shirt, with your share paid to you." },
      { t: "Fan support and bonuses", b: "Fans can back you directly, and club bonuses are paid out to you." },
      { t: "Sponsorship offers", b: "Brands can find you and send offers you accept or decline." },
      { t: "Protected under 18", b: "Nothing goes public without a parent or guardian's consent, and fans can't message you." },
    ],
    steps: ["Create your free account.", "Claim your profile or ask your club to add you.", "Post your first clips.", "Keep playing: confirmed results build your ranking."],
    costs: `Your profile and channel are free. Player plans add analytics, pinned clips and a featured spot when sponsors search. Players who can't pay can ask the Player Access Fund.`,
  }} />;
}
