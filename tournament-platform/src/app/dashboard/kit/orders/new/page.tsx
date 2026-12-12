import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { WsArea, WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { createOrder } from "@/app/actions/kit";
import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { activePrinters, clubDesigns } from "@/lib/kit/server";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `New print order | ${BRAND.name}` };

export default async function NewOrder({ searchParams }: PageProps<"/dashboard/kit/orders/new">) {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login?next=/dashboard/kit/orders/new");
  const [designs, printers, sp] = await Promise.all([clubDesigns(ctx.club.id), activePrinters(), searchParams]);
  const pick = typeof sp.design === "string" ? sp.design : designs[0]?.id;
  return (
    <>
      <PageHead title="New print order" crumbs={[["Jerseys", "/dashboard/kit"], ["New print order"]]} />
      <Panel className="max-w-xl">
        {!designs.length ? <Empty title="Design a jersey first" action={<Link href="/dashboard/kit/designs/new" className="underline">New design</Link>} />
          : !printers.length ? <Empty title="No print shops yet" body="We are signing up local printers. Your designs are saved; you can order as soon as one is listed." />
          : <WsForm action={createOrder} submit="Create order" pendingText="Creating...">
            <WsSelect label="Design" name="design" defaultValue={pick} options={designs.map((d) => [d.id, d.name])} />
            <WsSelect label="Print shop" name="printer" options={printers.map((p) => [p.id, p.city ? `${p.name}, ${p.city}` : p.name])} />
            <WsField label="Needed by (optional)" name="neededBy" type="date" />
            <WsArea label="Note for the printer (optional)" name="note" rows={3} maxLength={500} hint="Fabric, sleeve length, delivery or collection, and anything else." />
          </WsForm>}
        <p className="mt-4 text-xs text-black/55">Next you add the shirts: names, numbers and sizes. Nothing is sent until you press Send to printer. You pay the printer directly once you accept their price.</p>
      </Panel>
    </>
  );
}
