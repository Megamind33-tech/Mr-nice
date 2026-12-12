import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { asc } from "drizzle-orm";
import { SiteHeader } from "@/components/site-header";
import { ActButton, WsField, WsForm } from "@/components/workspace/forms";
import { Panel } from "@/components/workspace/ui";
import { getDb, schema as S } from "@/db";
import { requireAdmin } from "@/lib/admin";
import { appUrl } from "@/lib/email";
import { addPrinter, setPrinter } from "@/app/actions/kit";

export const metadata: Metadata = { title: "Admin: print shops", robots: { index: false } };

export default function AdminPrinters() {
  return <div className="ws min-h-screen bg-[#f5f6f1] text-black"><SiteHeader /><Suspense fallback={<p className="mx-auto max-w-5xl px-5 py-16 text-black/60">Loading...</p>}><Body /></Suspense></div>;
}

async function Body() {
  await connection();
  if (!(await requireAdmin())) return <main className="mx-auto max-w-3xl px-5 py-16"><h1 className="text-3xl font-semibold">Not available</h1></main>;
  const printers = await (await getDb()).select().from(S.kitPrinters).orderBy(asc(S.kitPrinters.name));
  return (
    <main className="mx-auto max-w-5xl px-5 py-10">
      <p className="text-sm"><Link href="/admin" className="underline">Admin</Link> / Print shops</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight">Print shops</h1>
      <p className="mt-1 text-sm text-black/60">Clubs can send jersey orders to the shops listed here. Each shop works from its private link: send it to them, and make a new one if it leaks.</p>
      <Panel title="Shops" pad={false} className="mt-6">
        {printers.length ? <ul className="divide-y divide-black/5">{printers.map((p) => (
          <li key={p.id} className={`grid gap-2 px-4 py-3 text-sm md:grid-cols-[1fr_auto] ${p.active ? "" : "text-black/45"}`}>
            <div className="min-w-0"><p className="font-semibold">{p.name}{p.city ? `, ${p.city}` : ""} ({p.country}){p.active ? "" : " · off"}</p><p className="text-xs text-black/55">{[p.email, p.phone].filter(Boolean).join(" · ")}</p>
              <input readOnly aria-label={`Private link for ${p.name}`} value={`${appUrl()}/printer/${p.token}`} className="mt-1 w-full min-w-0 rounded border border-black/10 bg-black/[.03] px-2 py-1 font-mono text-xs" /></div>
            <div className="flex flex-wrap items-start gap-2"><ActButton act={setPrinter.bind(null, p.id, p.active ? "off" : "on")}>{p.active ? "Turn off" : "Turn on"}</ActButton>
              <ActButton act={setPrinter.bind(null, p.id, "newlink")} confirm="Make a new link? The old one stops working at once.">New link</ActButton></div>
          </li>))}</ul> : <p className="px-4 py-5 text-sm text-black/55">No print shops yet.</p>}
      </Panel>
      <Panel title="Add a print shop" className="mt-6">
        <WsForm action={addPrinter} submit="Add shop" saved="Shop added. Send them their link." className="grid gap-3 sm:grid-cols-2">
          <WsField label="Name" name="name" required /><WsField label="City" name="city" />
          <WsField label="Country" name="country" defaultValue="ZM" maxLength={2} /><WsField label="Email" name="email" type="email" hint="Gets an email when a club sends, accepts or cancels an order (if email is set up)." />
          <WsField label="Phone" name="phone" type="tel" />
        </WsForm>
      </Panel>
    </main>
  );
}
