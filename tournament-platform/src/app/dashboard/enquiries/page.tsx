import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Empty, PageHead } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { getInbox } from "@/lib/data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Transfer enquiries | ${BRAND.name}` };

export default async function Enquiries() {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login");
  const inbox = await getInbox(ctx.club.id);
  return (
    <>
      <PageHead title="Transfer enquiries" sub="Other clubs asking about players you listed as open to offers. Reply to them by email." />
      {!inbox.length ? <Empty title="No enquiries yet" body="Mark players as open to offers on the Squad page to list them in the transfer market." action={<Link href="/dashboard/squad" className="text-sm underline">Go to squad</Link>} /> : (
        <ul className="grid gap-3">{inbox.map((i) => (
          <li key={i.id} className="rounded-lg border border-black/10 bg-white p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2"><p className="text-sm"><Link href={`/clubs/${i.fromSlug}`} className="font-semibold hover:underline">{i.fromName}</Link> <span className="text-black/60">asked about</span> <b>{i.playerName}</b></p>
              <span className="text-xs text-black/50">{i.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span></div>
            <p className="mt-2 whitespace-pre-line text-sm text-black/80">{i.message}</p>
            <a href={`mailto:${i.fromEmail}?subject=${encodeURIComponent(`About ${i.playerName}`)}`} className="mt-3 inline-flex h-8 items-center rounded-md bg-[#14160f] px-3 text-xs font-semibold text-white hover:bg-black">Reply by email</a>
          </li>))}</ul>
      )}
    </>
  );
}
