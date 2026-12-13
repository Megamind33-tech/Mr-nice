import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Sec } from "@/components/legal/legal-page";
import { BRAND, LEGAL } from "@/lib/brand";

export const metadata: Metadata = { title: `Privacy policy | ${BRAND.name}`, description: `What ${BRAND.fullName} collects, why, and the choices you have.` };

const S = [
  { id: "collect", t: "What we collect" }, { id: "why", t: "Why we use it" }, { id: "ids", t: "Identity documents" },
  { id: "young", t: "Children and young players" }, { id: "public", t: "What others can see" }, { id: "share", t: "Who we share it with" },
  { id: "cookies", t: "Cookies and storage" }, { id: "keep", t: "How long we keep it" }, { id: "security", t: "Security" },
  { id: "rights", t: "Your rights" }, { id: "changes", t: "Changes" },
];

export default function Privacy() {
  return (
    <LegalPage title="Privacy policy" sections={S} intro={<p>This policy explains what {LEGAL.entity} collects when you use {BRAND.name}, why, who it is shared with and the choices you have. We collect only what the service needs, we never sell personal data, and we do not show third-party advertising based on your activity.</p>}>
      <Sec id="collect" n={1} t="What we collect">
        <ul><li><b>Account details:</b> email address, password (stored only as a secure hash) and the display name you choose.</li>
          <li><b>Profile details you add:</b> for example a player&apos;s name, photo, position, date of birth, club and video clips, or a club&apos;s name, crest, squad and results.</li>
          <li><b>Payments:</b> what you bought, the amount, currency and status. Card and mobile-money details are entered with our payment providers and are not stored by us.</li>
          <li><b>Activity:</b> follows, likes, comments, votes, lounge messages, orders, tickets and reports.</li>
          <li><b>Technical data:</b> the session cookie that keeps you signed in, and basic request data such as IP address, used for security and to stop abuse.</li></ul>
      </Sec>
      <Sec id="why" n={2} t="Why we use it">
        <ul><li>To run your account and the features you use, such as club websites, shops, tickets, live matches, awards and payouts.</li>
          <li>To process payments, refunds and payouts, and to keep the financial records the law requires.</li>
          <li>To keep {BRAND.name} safe: preventing fraud, fake votes and abuse, and protecting young players.</li>
          <li>To send emails you need, such as receipts, sign-in links and reminders before a plan ends.</li></ul>
        <p>We rely on our agreement with you, our legal obligations, and our legitimate interest in running a safe service. Where we need your consent, we ask for it, and you can withdraw it.</p>
      </Sec>
      <Sec id="ids" n={3} t="Identity documents">
        <p>When a club, agent or association checks a player&apos;s identity, we never store the full ID or passport number. We keep a one-way protected fingerprint of it, used only to stop the same player being registered twice, and the last four characters so people can recognise it.</p>
      </Sec>
      <Sec id="young" n={4} t="Children and young players">
        <ul><li>A player under 18 is shown publicly only after a parent or guardian consents.</li>
          <li>Players under 18 cannot make payments, and fans cannot send them private messages.</li>
          <li>A parent or guardian can ask us to see, correct or remove a young player&apos;s data at any time.</li></ul>
      </Sec>
      <Sec id="public" n={5} t="What others can see">
        <p>Club websites, public player profiles, results, clips you publish and your display name on comments and in lounges are public. Your email address, payments, wallet and orders are private. You can change what your profile shows from your settings.</p>
      </Sec>
      <Sec id="share" n={6} t="Who we share it with">
        <ul><li><b>Payment providers</b>, such as PayPal and Lenco, to take payments and pay out.</li>
          <li><b>Email delivery</b> providers, to send account and receipt emails.</li>
          <li><b>Hosting and storage</b> providers that run our servers.</li>
          <li><b>The club or organiser you buy from</b>, which receives what it needs to deliver your order or ticket, such as your name and the items bought.</li>
          <li><b>Video platforms:</b> when you play a stream hosted on YouTube or Facebook, that platform receives data under its own privacy policy.</li>
          <li><b>Authorities</b>, only where the law requires it.</li></ul>
        <p>These providers may process data outside your country. Where they do, we use providers bound by contract to protect it.</p>
      </Sec>
      <Sec id="cookies" n={7} t="Cookies and storage">
        <p>We use one essential cookie to keep you signed in, for up to 30 days. Your browser also stores small settings on your device, such as your country and how much of a live match preview you have watched. We do not use advertising or cross-site tracking cookies.</p>
      </Sec>
      <Sec id="keep" n={8} t="How long we keep it">
        <p>We keep account data while your account is open. When you close it, we delete or anonymise your personal data, except payment and tax records, which the law requires us to keep for a set period, and records needed to deal with an open report, dispute or investigation.</p>
      </Sec>
      <Sec id="security" n={9} t="Security">
        <p>Passwords are hashed, payment-provider keys are encrypted, and connections use HTTPS. No system is perfectly secure. If a breach affects you, we will tell you and the relevant authority as the law requires.</p>
      </Sec>
      <Sec id="rights" n={10} t="Your rights">
        <p>You can ask to see, correct, download or delete your data, or object to how we use it. Write to <a href={`mailto:${LEGAL.privacyEmail}`} className="underline">{LEGAL.privacyEmail}</a>. We reply within 30 days. You can also complain to the data protection authority in your country.</p>
      </Sec>
      <Sec id="changes" n={11} t="Changes">
        <p>If we change this policy in a way that matters, we tell you before it applies. See also our <Link href="/terms" className="underline">Terms of service</Link>.</p>
      </Sec>
    </LegalPage>
  );
}
