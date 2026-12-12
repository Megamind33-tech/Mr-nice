import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { setListingStatus } from "@/app/actions/talent";
import { listingPrice } from "@/components/talent-bits";
import { ActButton } from "@/components/workspace/forms";
import { btnLime, Empty, PageHead } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { listingEnquiries, myListings } from "@/lib/talent-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `My listings | ${BRAND.name}` };

export default async function MyListings() {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/me/listings");
  const rows = await myListings(user.id);
  const msgs = await Promise.all(rows.map(({ l }) => listingEnquiries(l.id)));
  return (
    <>
      <PageHead title="My listings" sub="Services and gear you listed in the marketplace, and messages from buyers. Reply by email." actions={<Link href="/market/new" className={btnLime}>List something</Link>} />
      {!rows.length ? <Empty title="Nothing listed" body="Offer a service or sell gear you no longer use." action={<Link href="/market/new" className="text-sm underline">List something</Link>} /> : (
        <ul className="grid gap-4">{rows.map(({ l }, i) => (
          <li key={l.id} className="rounded-lg border border-black/10 bg-white p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2"><Link href={`/market/${l.id}`} className="font-semibold hover:underline">{l.title}</Link><span className="text-black/60">{listingPrice(l)} · {l.status}{l.hidden ? " · hidden by moderators" : ""}</span></div>
            <div className="mt-3 flex flex-wrap gap-2">
              {l.status !== "active" && <ActButton act={setListingStatus.bind(null, l.id, "active")}>Make active</ActButton>}
              {l.status === "active" && <ActButton act={setListingStatus.bind(null, l.id, "paused")}>Pause</ActButton>}
              {l.status !== "sold" && <ActButton act={setListingStatus.bind(null, l.id, "sold")}>Mark sold</ActButton>}
            </div>
            {msgs[i].length > 0 && <ul className="mt-3 grid gap-2 border-t border-black/5 pt-3">{msgs[i].map(({ e, email }) => (
              <li key={e.id}><a href={`mailto:${email}?subject=${encodeURIComponent(l.title)}`} className="font-semibold underline">{email}</a> <span className="text-xs text-black/50">{e.createdAt.toISOString().slice(0, 10)}</span><p className="whitespace-pre-line text-black/75">{e.message}</p></li>))}</ul>}
          </li>))}</ul>)}
    </>
  );
}
