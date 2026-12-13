import Link from "next/link";
import { Check } from "lucide-react";
import { ACTIVATION_DAYS, dayOf, nextSteps, pipeline, progress, STEPS, type Facts } from "@/lib/activation";

/** The first-weeks checklist: where the club is, what to do next, and what has come in. No promises of deals. */
export function ActivationPanel({ facts, createdAt, now }: { facts: Facts; createdAt: Date; now: Date }) {
  const day = dayOf(createdAt, now), p = progress(facts), next = nextSteps(facts), pipe = pipeline(facts);
  return (
    <section aria-labelledby="act-h" className="rounded-lg bg-white p-5 ring-1 ring-black/10 md:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="act-h" className="font-[family-name:var(--font-display)] text-2xl font-bold">{day <= ACTIVATION_DAYS ? `Day ${day} of your first ${ACTIVATION_DAYS}` : "Finish setting up"}</h2>
        <p className="text-sm text-black/60">{p.done} of {p.total} steps done</p>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-black/10" role="progressbar" aria-valuenow={p.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Setup progress"><div className="h-full bg-[#7aa300]" style={{ width: `${p.percent}%` }} /></div>
      <div className="mt-5 grid gap-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div>
          <h3 className="text-sm font-semibold">Do next</h3>
          <ol className="mt-2 grid gap-2">{next.map((s) => (
            <li key={s.key}><Link href={s.href} className="block rounded-md px-3 py-2 ring-1 ring-black/10 hover:ring-black/40">
              <span className="font-medium">{s.title}</span>{s.optional && <span className="text-black/50"> (optional)</span>}{day > s.day && !s.optional && <span className="ml-2 text-xs text-amber-800">suggested by day {s.day}</span>}
              <span className="block text-sm text-black/60">{s.why}</span></Link></li>))}</ol>
          <details className="mt-3 text-sm"><summary className="cursor-pointer text-black/65">All steps</summary>
            <ul className="mt-2 grid gap-1">{STEPS.map((s) => <li key={s.key} className="flex items-center gap-2">{s.done(facts) ? <Check className="size-4 text-[#5b7a00]" aria-label="Done" /> : <span className="size-4 rounded-full ring-1 ring-black/25" aria-label="Not done" />}<Link href={s.href} className="hover:underline">{s.title}</Link><span className="text-black/45">day {s.day}{s.optional ? ", optional" : ""}</span></li>)}</ul></details>
        </div>
        <div>
          <h3 className="text-sm font-semibold">What has come in</h3>
          <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-black/60">Sponsor offers</dt><dd className="text-right tabular-nums">{facts.offersReceived}</dd>
            <dt className="text-black/60">Supplier prices</dt><dd className="text-right tabular-nums">{facts.quotesReceived}</dd>
            <dt className="text-black/60">Campaign invitations</dt><dd className="text-right tabular-nums">{facts.campaignInvites}</dd>
            <dt className="text-black/60">Payments from fans</dt><dd className="text-right tabular-nums">{facts.paidByFans}</dd>
            <dt className="text-black/60">Deals agreed</dt><dd className="text-right tabular-nums">{facts.dealsAccepted}</dd>
          </dl>
          <p className="mt-3 text-xs text-black/55">Offers and prices are opportunities, not deals. {pipe.activated ? "Your club can be paid and has opportunities coming in." : facts.payoutAccount ? "Publish a package and post needs so sponsors and suppliers can reach you." : "Add where you get paid so money can reach the club."}</p>
          <Link href="/dashboard/opportunities" className="mt-3 inline-block text-sm font-semibold underline">Open your opportunities</Link>
        </div>
      </div>
    </section>
  );
}
