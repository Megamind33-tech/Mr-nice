import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { WsArea, WsField, WsForm } from "@/components/workspace/forms";
import { requestBooking } from "@/app/actions/experiences";
import { getUser } from "@/lib/auth";
import { bookableOffer } from "@/lib/experiences-data";
import { earliestSlot, EXPERIENCE_KINDS, type ExperienceKind } from "@/lib/experiences";
import { formatMoney } from "@/lib/billing/rules";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Book an experience | ${BRAND.name}` };

export default function Experience({ params }: PageProps<"/experiences/[id]">) {
  return (
    <div className="min-h-screen bg-[#f4f5ef] text-black"><SiteHeader />
      <main className="mx-auto max-w-2xl px-4 py-10"><Suspense fallback={<p className="text-black/60">Loading...</p>}><Body params={params} /></Suspense></main>
    </div>
  );
}

async function Body({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const r = await bookableOffer(id);
  if (!r) notFound();
  const user = await getUser();
  const kind = EXPERIENCE_KINDS[r.o.kind as ExperienceKind];
  const min = earliestSlot();
  return (
    <>
      <Link href={`/players/${r.o.playerId}`} className="text-sm text-black/60 underline">{r.player}, {r.club}</Link>
      <p className="mt-4 text-sm font-semibold text-black/55">{kind.label}{r.o.durationMinutes ? ` · ${r.o.durationMinutes} minutes` : ""}</p>
      <h1 className="text-3xl font-bold tracking-tight">{r.o.title}</h1>
      <p className="mt-2 text-2xl font-semibold">{formatMoney(r.o.priceMinor, r.o.currency)}</p>
      <p className="mt-4 whitespace-pre-line text-black/75">{r.o.description}</p>
      {r.o.place && <p className="mt-3 text-sm"><b>Where:</b> {r.o.place}</p>}
      <div className="mt-6 flex gap-3 rounded-lg border border-black/10 bg-white p-4 text-sm text-black/70"><ShieldCheck className="size-5 shrink-0 text-emerald-700" />
        <p>You ask first and pay only once {r.player.split(" ")[0]} accepts. Payment goes through GSN, and you can ask for a refund if the booking does not happen. Meet-and-greets and coaching take place at the club&apos;s ground or another public place.</p></div>
      <section className="mt-8 rounded-lg border border-black/10 bg-white p-5">
        <h2 className="mb-4 font-semibold">Ask to book</h2>
        {!user ? <p className="text-sm"><Link href={`/login?next=/experiences/${id}`} className="font-semibold underline">Sign in</Link> or <Link href={`/signup?next=/experiences/${id}`} className="font-semibold underline">create a free account</Link> to book.</p>
          : user.id === r.playerUser ? <p className="text-sm text-black/60">This is your own experience. Manage it in <Link href="/player/experiences" className="underline">Experiences</Link>.</p>
          : <WsForm action={requestBooking.bind(null, id)} submit="Send request" pendingText="Sending...">
            {kind.timed ? <WsField label="When would suit you?" name="preferred" type="datetime-local" min={min} required hint="The player confirms the exact time when they accept." />
              : <WsField label="Where should it go?" name="delivery" required placeholder="Postal address, or collect at the club" />}
            <WsArea label="Message (optional)" name="message" rows={3} hint="Who it is for, what you would like signed or practised." />
            <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="adult" required className="accent-black" />I am 18 or over</label>
          </WsForm>}
      </section>
    </>
  );
}
