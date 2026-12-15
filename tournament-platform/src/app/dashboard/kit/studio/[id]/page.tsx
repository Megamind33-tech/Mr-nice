import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { btnGhost, PageHead } from "@/components/workspace/ui";
import { ActButton } from "@/components/workspace/forms";
import { Studio } from "@/components/kit/studio";
import { deleteDesign } from "@/app/actions/kit";
import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { clubDesign } from "@/lib/kit/server";
import { garmentById, type Neck } from "@/lib/kit/garments";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Kit studio | ${BRAND.name}` };

export default async function EditStudio({ params }: PageProps<"/dashboard/kit/studio/[id]">) {
  await connection();
  const user = await getUser();
  const { id } = await params;
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect(`/login?next=/dashboard/kit/studio/${id}`);
  const d = await clubDesign(ctx.club.id, id);
  if (!d) notFound();
  if (d.engine === "jersey") redirect(`/kit-studio?design=${d.id}`);
  if (d.engine !== "studio" || !d.studio) redirect(`/dashboard/kit/designs/${d.id}`);
  const s = d.studio as { sheet: object; garment: string; neck: Neck; trim: string };
  return (
    <>
      <PageHead title={d.name} crumbs={[["Jerseys", "/dashboard/kit"], [d.name]]}
        actions={<><Link href={`/dashboard/kit/orders/new?design=${d.id}`} className={btnGhost}>Order prints</Link>
          <ActButton act={deleteDesign.bind(null, d.id)} confirm={`Delete "${d.name}"? Orders already sent keep their copy.`}>Delete</ActButton></>} />
      <Studio id={d.id} crestKey={ctx.club.logoKey} init={{ name: d.name, garment: garmentById(s.garment).id, neck: s.neck, trim: s.trim, sheet: s.sheet }} />
    </>
  );
}
