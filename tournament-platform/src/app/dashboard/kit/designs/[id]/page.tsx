import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { btnPrimary, PageHead } from "@/components/workspace/ui";
import { ActButton } from "@/components/workspace/forms";
import { Designer } from "@/components/kit/designer";
import { deleteDesign } from "@/app/actions/kit";
import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { clubDesign, crestUrl, toDesign } from "@/lib/kit/server";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Jersey design | ${BRAND.name}` };

export default async function EditDesign({ params, searchParams }: PageProps<"/dashboard/kit/designs/[id]">) {
  await connection();
  const user = await getUser();
  const { id } = await params;
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect(`/login?next=/dashboard/kit/designs/${id}`);
  const d = await clubDesign(ctx.club.id, id);
  if (!d) notFound();
  if (d.engine === "jersey") redirect(`/kit-studio?design=${d.id}`);
  const sp = await searchParams;
  return (
    <>
      <PageHead title={d.name} crumbs={[["Jerseys", "/dashboard/kit"], [d.name]]}
        actions={<><Link href={`/dashboard/kit/orders/new?design=${d.id}`} className={btnPrimary}>Order prints</Link>
          <ActButton act={deleteDesign.bind(null, d.id)} confirm={`Delete the design "${d.name}"? Orders already sent keep their copy.`}>Delete</ActButton></>} />
      {sp.saved && <p role="status" className="mb-4 rounded-md bg-[#c9f53b]/25 px-3 py-2 text-sm">Design created. Change anything and save, or order prints.</p>}
      <Designer id={d.id} crest={crestUrl(ctx.club.logoKey)} previewName="MWEPU" previewNumber={10} init={{ ...toDesign(d), name: d.name }} />
      <p className="mt-4 text-xs text-black/50">The printer gets print-ready files at full shirt size. <Link href="/dashboard/kit" className="underline">Back to jerseys</Link></p>
    </>
  );
}
