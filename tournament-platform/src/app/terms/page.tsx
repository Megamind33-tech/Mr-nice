import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Sec } from "@/components/legal/legal-page";
import { BRAND, LEGAL } from "@/lib/brand";
import { REFUND_WINDOW_DAYS } from "@/lib/shop-checkout";

export const metadata: Metadata = { title: `Terms of service | ${BRAND.name}`, description: `The rules for using ${BRAND.fullName}.` };

const S = [
  { id: "who", t: "Who we are" }, { id: "accounts", t: "Your account" }, { id: "young", t: "Players under 18" },
  { id: "organisations", t: "Clubs, organisers and brands" }, { id: "content", t: "What you post" }, { id: "conduct", t: "Fair play" },
  { id: "payments", t: "Payments and plans" }, { id: "grands", t: "Grands" }, { id: "shops", t: "Shops, tickets and refunds" },
  { id: "market", t: "Marketplace and transfer market" }, { id: "live", t: "Live matches and video" }, { id: "awards", t: "Votes and awards" },
  { id: "ending", t: "Suspending or closing accounts" }, { id: "liability", t: "Our responsibility" }, { id: "changes", t: "Changes and law" },
];

export default function Terms() {
  return (
    <LegalPage title="Terms of service" sections={S} intro={<p>These terms are the agreement between you and {LEGAL.entity} (&ldquo;{BRAND.name}&rdquo;, &ldquo;we&rdquo;) when you use the {BRAND.name} website and apps. By creating an account or using {BRAND.name} you agree to them. Please read them with our <Link href="/privacy" className="underline">Privacy policy</Link>.</p>}>
      <Sec id="who" n={1} t="Who we are">
        <p>{BRAND.fullName} is a network for sport in every code we support: clubs, leagues and associations, their players and fans, and the brands that back them.</p>
        <p>{LEGAL.registration ?? "Our company registration number and registered address will be published here once registration is complete."}</p>
      </Sec>
      <Sec id="accounts" n={2} t="Your account">
        <ul><li>Give true details and keep your password private. You are responsible for what happens under your account.</li>
          <li>One person, one personal account. Clubs, organisers and brands are run from organisation spaces that people join with their own accounts.</li>
          <li>Tell us straight away at <a href={`mailto:${LEGAL.contactEmail}`} className="underline">{LEGAL.contactEmail}</a> if you think someone else is using your account.</li></ul>
      </Sec>
      <Sec id="young" n={3} t="Players under 18">
        <ul><li>A player under 18 needs a parent or guardian&apos;s consent before their profile, photo or video is shown publicly.</li>
          <li>Players under 18 cannot make payments. A parent or guardian pays, for example by topping up Grands for them.</li>
          <li>Fans cannot send private messages to players under 18.</li></ul>
      </Sec>
      <Sec id="organisations" n={4} t="Clubs, organisers and brands">
        <ul><li>If you register a club, league, association or brand, you confirm you are allowed to act for it.</li>
          <li>Organisations are responsible for the accuracy of their results, squads, prices, tickets, products and the promises they make to fans and sponsors.</li>
          <li>Money owed to an organisation is paid out to the payout account it registers, after any hold period shown in its dashboard.</li></ul>
      </Sec>
      <Sec id="content" n={5} t="What you post">
        <p>You keep ownership of the photos, videos, text and logos you upload. You give {BRAND.name} a worldwide, non-exclusive, royalty-free licence to host, show, stream and promote that content on {BRAND.name} for as long as it stays on the service. Only upload content you own or have permission to use, including permission from the people who appear in it.</p>
      </Sec>
      <Sec id="conduct" n={6} t="Fair play">
        <ul><li>No abuse, harassment, hate, threats or sexual content, and nothing that puts a child at risk.</li>
          <li>No impersonation, fake results, fake accounts or attempts to manipulate votes, rankings or awards.</li>
          <li>No betting, gambling or selling of match outcomes through {BRAND.name}.</li>
          <li>Use the report button on any page to tell us about a problem. We review reports and may remove content or suspend accounts.</li></ul>
      </Sec>
      <Sec id="payments" n={7} t="Payments and plans">
        <ul><li>Payments are processed by our payment providers. A purchase is complete only when the provider confirms the payment to us.</li>
          <li>Prices are shown before you pay, including any tax the provider charges.</li>
          <li>Paid plans are paid up front for the period you choose and do not renew by themselves. We remind you before a plan ends.</li>
          <li>A plan never guarantees selection, a contract, a sponsorship or any result.</li>
          <li>{BRAND.name} keeps a published service fee on sales made through it. Each organisation&apos;s dashboard shows the fee before it sells.</li></ul>
      </Sec>
      <Sec id="grands" n={8} t="Grands">
        <ul><li>Grands are prepaid credit for paying on {BRAND.name}. They have a fixed price, cannot be traded, sold or transferred between people, and are not money or an investment.</li>
          <li>Bonus Grands are added by {BRAND.name} to some bundles. If a top-up is refunded, its bonus Grands are removed with it.</li>
          <li>Unspent Grands can be refunded under the refund rules shown in your wallet. Purchases paid with Grands are refunded back to your wallet.</li></ul>
      </Sec>
      <Sec id="shops" n={9} t="Shops, tickets and refunds">
        <ul><li>Products and tickets are sold by the club or organiser named on the page. They are responsible for delivering them.</li>
          <li>You can ask for a refund within {REFUND_WINDOW_DAYS} days of paying, from your orders page. Some items, such as tickets for a match already played, cannot be refunded.</li>
          <li>Nothing in these terms takes away rights you have under consumer law where you live.</li></ul>
      </Sec>
      <Sec id="market" n={10} t="Marketplace and transfer market">
        <ul><li>The marketplace and transfer market are for signed-in members only.</li>
          <li>Marketplace listings are made by members. Unless a listing is bought through {BRAND.name} checkout, the deal is between the buyer and seller, and we are not a party to it.</li>
          <li>On the transfer market, no move goes ahead without the player&apos;s consent, and the consent of a parent or guardian for a player under 18.</li></ul>
      </Sec>
      <Sec id="live" n={11} t="Live matches and video">
        <ul><li>Visitors without an account can watch a free preview of each live match. Members can watch in full.</li>
          <li>Some streams are hosted by YouTube or Facebook, whose own terms also apply when you watch them.</li>
          <li>Pay-per-view and season passes give access for the period shown when you buy.</li></ul>
      </Sec>
      <Sec id="awards" n={12} t="Votes and awards">
        <p>Voting and nominating in the {BRAND.name} Awards and club polls is open to members who meet the rules shown on each page. Each account votes once. We may remove votes or nominations that break these terms. Results combine the fans&apos; votes and the jury&apos;s score in the share published for that edition.</p>
      </Sec>
      <Sec id="ending" n={13} t="Suspending or closing accounts">
        <p>You can stop using {BRAND.name} at any time. We may suspend or close an account that breaks these terms, puts others at risk or is needed to comply with the law. Where we can, we tell you why and give you a chance to respond. Money owed to you at that point is still paid, unless the law or a fraud investigation prevents it.</p>
      </Sec>
      <Sec id="liability" n={14} t="Our responsibility">
        <p>We work to keep {BRAND.name} available and accurate, but we provide it as it is and cannot promise it will always be uninterrupted or error-free. We are not responsible for what clubs, organisers, brands or members say, sell or do. To the extent the law allows, we are not liable for indirect losses. Nothing here limits liability that cannot be limited by law.</p>
      </Sec>
      <Sec id="changes" n={15} t="Changes and law">
        <p>We may update these terms. If a change matters, we tell you before it applies. {LEGAL.governingLaw ? `These terms are governed by the law of ${LEGAL.governingLaw}.` : "The law that governs these terms will be stated here once our company registration is complete."}</p>
      </Sec>
    </LegalPage>
  );
}
