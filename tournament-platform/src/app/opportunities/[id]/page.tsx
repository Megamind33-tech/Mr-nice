import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { MkHeader, MkFooter } from "@/components/marketing";
import { BRAND } from "@/lib/brand";
import { opportunityById } from "@/lib/recruitment-data";
import { OPP_KINDS } from "@/lib/recruitment";

export const metadata: Metadata = { title: `Opportunity | ${BRAND.name}` };
export const instant = false;

export default async function PublicOpportunity({ params }: PageProps<"/opportunities/[id]">) {
  await connection();
  const { id } = await params;
  const r = /^[0-9a-f-]{36}$/.test(id) ? await opportunityById(id) : null;
  // Same rule as the directory: open, team not suspended, and for adults only.
  if (!r || r.suspended || r.o.status !== "open" || (r.o.ageMin ?? 0) < 18) notFound();
  const o = r.o;
  return (
    <main className="mk bg-white text-black">
      <MkHeader />
      <article className="mx-auto max-w-2xl px-5 py-12">
        <p className="text-xs">{OPP_KINDS[o.kind as keyof typeof OPP_KINDS]} · {r.club} · {r.verified ? "Verified by GSN" : "Not verified yet"}</p>
        <h1 className="mk-h mt-2 break-words text-4xl md:text-5xl">{o.title}</h1>
        <p className="mt-5 whitespace-pre-wrap break-words">{o.description}</p>
        {o.requirements && <p className="mt-4 whitespace-pre-wrap break-words text-black/75">{o.requirements}</p>}
        <p className="mt-4 text-sm text-black/60">{[o.city, o.country].filter(Boolean).join(", ")}{o.eventDate ? ` · ${o.eventDate}` : ""}{o.deadline ? ` · apply by ${o.deadline}` : ""}</p>
        {!r.verified && <p className="mt-4 bg-amber-50 p-3 text-sm">GSN has not verified this team yet. Never pay anyone to be seen, tried out or signed.</p>}
        <Link href={`/player/find-team/${o.id}`} className="mt-6 inline-flex h-12 items-center bg-[#c9f53b] px-6 font-bold uppercase text-black">Apply free</Link>
      </article>
      <MkFooter />
    </main>
  );
}
