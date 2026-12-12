import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { btnGhost, Empty, PageHead, Panel } from "@/components/workspace/ui";
import { getUser } from "@/lib/auth";
import { formatMoney } from "@/lib/billing/rules";
import { showCode } from "@/lib/tickets";
import { myOrgTickets } from "@/lib/tickets-data";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `My tickets | ${BRAND.name}` };
const when = (d: Date) => d.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const usedAt = (d: Date | null) => d ? d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "";

export default async function MyTickets() {
  await connection();
  const user = await getUser();
  if (!user) redirect("/login?next=/me/tickets");
  const rows = await myOrgTickets(user.id);
  return (
    <>
      <PageHead title="My tickets" sub="Tickets you bought for league, cup and tournament events. Show the QR code at the gate. Club tickets are in Tickets and orders." />
      {rows.length ? <div className="grid gap-6">{rows.map((r) => (
        <Panel key={r.o.id} title={r.e.title}>
          <p className="text-sm text-black/65">{r.org} · {when(r.e.startsAt)} · {r.e.venue}</p>
          <p className="mt-1 text-sm text-black/65">{r.o.quantity} × {formatMoney(r.e.priceMinor, r.e.currency)}{r.o.status === "refunded" ? " · refunded, tickets cancelled" : ""}</p>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">{r.tickets.map((t) => (
            <li key={t.id} className="rounded-lg border border-black/10 p-4 text-center">
              <p className="text-xs font-semibold text-black/55">Ticket {t.seq} of {r.o.quantity}</p>
              {t.qr ? <div className="mx-auto mt-2 w-48 max-w-full [&_svg]:h-auto [&_svg]:w-full" role="img" aria-label={`QR code for ticket ${t.seq}`} dangerouslySetInnerHTML={{ __html: t.qr }} />
                : <p className="my-6 font-semibold text-black/60">{t.status === "used" ? `Used at ${usedAt(t.usedAt)}` : "Cancelled"}</p>}
              <p className="mt-2 font-mono text-sm tracking-wider">{showCode(t.code)}</p>
            </li>))}</ul>
        </Panel>))}</div>
        : <Panel><Empty title="No tickets yet" body="Associations and tournament organisers sell tickets for match days and finals on their competition pages." action={<Link href="/tournaments" className={btnGhost}>Browse tournaments</Link>} /></Panel>}
    </>
  );
}
