import Link from "next/link";
import { EXPERIENCE_KINDS, type ExperienceKind } from "@/lib/experiences";
import { formatMoney } from "@/lib/billing/rules";
import { offersOf } from "@/lib/experiences-data";

/** "Book a meet-and-greet" on a player's channel. Nothing shows for players under 18 or without offers. */
export async function ExperienceOffers({ playerId, firstName }: { playerId: string; firstName: string }) {
  const offers = await offersOf(playerId);
  if (!offers.length) return null;
  return (
    <section aria-label="Experiences" className="mx-auto max-w-6xl px-5 pt-12">
      <h2 className="mk-h text-4xl">Book time with {firstName}</h2>
      <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{offers.map((o) => (
        <li key={o.id}><Link href={`/experiences/${o.id}`} className="flex h-full flex-col border border-black/10 bg-white p-5 transition hover:border-black">
          <span className="text-xs font-semibold text-black/55">{EXPERIENCE_KINDS[o.kind as ExperienceKind].label}{o.durationMinutes ? ` · ${o.durationMinutes} min` : ""}</span>
          <span className="mt-1 text-lg font-semibold">{o.title}</span>
          <span className="mt-1 line-clamp-2 text-sm text-black/65">{o.description}</span>
          <span className="mt-auto pt-4 font-semibold">{formatMoney(o.priceMinor, o.currency)}</span></Link></li>))}</ul>
    </section>
  );
}
