import { CURRENCIES, countryFrom } from "@/lib/locale";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { asc, eq, notInArray, and } from "drizzle-orm";
import { createOrgEvent, setOrgEventSale } from "@/app/actions/org-tickets";
import { ActButton, WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { btnGhost, Empty, PageHead, Panel } from "@/components/workspace/ui";
import { getDb, schema as S } from "@/db";
import { orgFor } from "@/lib/org-data";
import { orgEvents } from "@/lib/tickets-data";
import { formatMoney } from "@/lib/billing/rules";
import { feeRate } from "@/lib/sponsorship-data";
import { percentLabel } from "@/lib/sponsor";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `Tickets | ${BRAND.name}` };
const when = (d: Date) => d.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default async function OrgTickets({ params }: PageProps<"/org/[slug]/tickets">) {
  await connection();
  const { slug } = await params;
  const ctx = await orgFor(slug, "view");
  if (!ctx) notFound();
  const can = ctx.can("manage_competitions");
  const db = await getDb();
  const [events, editions, bp] = await Promise.all([orgEvents(ctx.org.id),
    db.select({ id: S.competitionSeasons.id, name: S.competitions.name, season: S.seasons.name }).from(S.competitionSeasons)
      .innerJoin(S.competitions, eq(S.competitions.id, S.competitionSeasons.competitionId)).innerJoin(S.seasons, eq(S.seasons.id, S.competitionSeasons.seasonId))
      .where(and(eq(S.competitions.organizationId, ctx.org.id), notInArray(S.competitionSeasons.status, ["completed", "cancelled"]))).orderBy(asc(S.competitions.name)),
    feeRate("tickets")]);
  const min = new Date(Date.now() + 36e5).toISOString().slice(0, 16);
  return (
    <>
      <PageHead title="Tickets" sub={`Sell tickets for match days, finals and tournaments. Fans pay online through GSN and get a QR ticket. GSN keeps ${percentLabel(bp ?? 0)} of each sale; the rest is owed to ${ctx.org.name}, less the payment provider's fee.`}
        actions={<Link href={`/gate?at=${encodeURIComponent(`org:${ctx.org.id}`)}`} className={btnGhost}>Check tickets at the gate</Link>} />
      {can && <Panel title="Add an event" className="mb-6">
        <WsForm action={createOrgEvent.bind(null, slug)} submit="Put tickets on sale" pendingText="Saving..." saved="On sale.">
          <div className="grid gap-4 sm:grid-cols-2">
            <WsField label="Event" name="title" required maxLength={120} placeholder="Cup final" />
            <WsField label="Where" name="venue" required maxLength={160} placeholder="City Stadium" />
            <WsField label="Starts" name="startsAt" type="datetime-local" required min={min} />
            <WsField label="Price per ticket" name="price" inputMode="decimal" required placeholder="50" />
            <WsSelect label="Currency" name="currency" defaultValue={countryFrom(ctx.org.country)?.currency ?? "USD"} options={CURRENCIES.map((c) => [c, c])} />
            <WsField label="Seats" name="capacity" type="number" min={1} max={200000} required placeholder="2000" />
            {editions.length > 0 && <WsSelect label="League or cup (optional)" name="edition" options={[["", "None"], ...editions.map((e) => [e.id, `${e.name}, ${e.season}`] as [string, string])]} />}
          </div>
        </WsForm>
      </Panel>}
      <Panel title={`Events (${events.length})`} pad={false}>
        {events.length ? <ul className="divide-y divide-black/5">{events.map(({ e, edition, sold, admitted }) => (
          <li key={e.id} className="grid gap-1.5 px-4 py-4 text-sm">
            <div className="flex flex-wrap items-center gap-2"><Link href={`/tickets/${e.id}`} className="min-w-0 flex-1 font-semibold underline">{e.title}</Link>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${e.onSale ? "bg-emerald-100 text-emerald-900" : "bg-black/5 text-black/60"}`}>{e.onSale ? "On sale" : "Not on sale"}</span></div>
            <p className="text-black/65">{when(e.startsAt)} · {e.venue}{edition ? ` · ${edition}` : ""}</p>
            <p className="tabular-nums text-black/70">{formatMoney(e.priceMinor, e.currency)} · {sold} of {e.capacity} sold · {admitted} let in</p>
            {can && <div>{e.onSale ? <ActButton act={setOrgEventSale.bind(null, slug, e.id, false)} confirm="Stop selling tickets? Tickets already sold still work.">Stop sales</ActButton>
              : <ActButton act={setOrgEventSale.bind(null, slug, e.id, true)}>Put back on sale</ActButton>}</div>}
          </li>))}</ul> : <div className="p-4"><Empty title="No ticketed events yet" body={can ? "Add a match day, final or tournament above." : "Staff who run competitions can add events."} /></div>}
      </Panel>
    </>
  );
}
