import type { Metadata } from "next";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { PageHead } from "@/components/workspace/ui";
import { Designer } from "@/components/kit/designer";
import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { crestUrl } from "@/lib/kit/server";
import { contrast } from "@/lib/kit/rules";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `New jersey | ${BRAND.name}` };
const hex = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c.toLowerCase() : "#0a7a3b");

export default async function NewDesign() {
  await connection();
  const user = await getUser();
  const ctx = user && await clubForUser(user.id);
  if (!ctx) redirect("/login?next=/dashboard/kit/designs/new");
  const main = hex(ctx.club.accent), text = contrast(main, "#ffffff") >= contrast(main, "#111111") ? "#ffffff" : "#111111";
  return (
    <>
      <PageHead title="New jersey design" crumbs={[["Jerseys", "/dashboard/kit"], ["New design"]]} />
      <Designer id={null} crest={crestUrl(ctx.club.logoKey)} previewName="MWEPU" previewNumber={10}
        init={{ name: "Home", pattern: "plain", primary: main, secondary: "#ffffff", trim: "#111111", textColor: text, collar: "crew", sponsorText: null, showCrest: true }} />
    </>
  );
}
