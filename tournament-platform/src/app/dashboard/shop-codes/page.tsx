import type { Metadata } from "next";
import { connection } from "next/server";
import { eq } from "drizzle-orm";
import { payCommission, savePromo, saveReferral, setPromoActive, setReferralActive } from "@/app/actions/shop";
import { CommissionList } from "@/components/workspace/commission-list";
import { ActButton, WsField, WsForm, WsSelect } from "@/components/workspace/forms";
import { Empty, PageHead, Panel } from "@/components/workspace/ui";
import { getDb, schema as S } from "@/db";
import { formatMoney } from "@/lib/billing/rules";
import { requireClub } from "@/lib/guard";
import { REFUND_WINDOW_DAYS } from "@/lib/shop-checkout";
import { commissionsOfClub, promoCodesOf, referralLinksOf } from "@/lib/shop-checkout-data";
import { BRAND } from "@/lib/brand";
import { ProviderPay } from "@/components/workspace/provider-pay";
import { getUser } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { buyerCountry } from "@/lib/billing/server";
import { providersFor } from "@/lib/billing/providers";

export const metadata: Metadata = { title: `Codes and referrals | ${BRAND.name}` };
const APPLIES: Record<string, string> = { all: "Shop and tickets", product: "Shop only", ticket: "Tickets only" };

export default async function ShopCodes() {
  await connection();
  const club = await requireClub();
  const [codes, links, comms, players] = await Promise.all([promoCodesOf(club.id), referralLinksOf(club.id), commissionsOfClub(club.id),
    (await getDb()).select({ id: S.players.id, name: S.players.name }).from(S.players).where(eq(S.players.clubId, club.id)).orderBy(S.players.name)]);
  const user = await getUser();
  const country = await buyerCountry(undefined);
  const providers = await providersFor(country || null, club.currency, { includeSandbox: isAdminEmail(user?.email ?? "") });
  const pay = providers.length ? (id: string) => <ProviderPay action={payCommission.bind(null, id)} providers={providers} country={country} submit="Pay through GSN" /> : undefined;
  return (
    <>
      <PageHead title="Codes and referrals" sub="Discount codes for your shop and tickets, and shop links for your players. Fans can now pay orders online through GSN; codes and links work for orders paid either way, but commissions are only earned on payments GSN confirms." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Promo codes" pad={false}>
          {!codes.length ? <div className="p-4"><Empty title="No codes yet" body="Create one below, for a holiday sale or for your members." /></div> : (
            <ul className="divide-y divide-black/5 text-sm">{codes.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                <span><b className="font-mono">{c.code}</b> · {c.percentOff != null ? `${c.percentOff}% off` : `${formatMoney(c.amountOffMinor!, club.currency)} off`} · {APPLIES[c.appliesTo]}
                  <span className="block text-xs text-black/55">Used {c.used}{c.maxUses ? ` of ${c.maxUses}` : ""}{c.startsOn || c.endsOn ? ` · ${c.startsOn ?? "now"} to ${c.endsOn ?? "no end"}` : ""}{c.active ? "" : " · switched off"}</span></span>
                <ActButton act={setPromoActive.bind(null, c.id, !c.active)}>{c.active ? "Switch off" : "Switch on"}</ActButton>
              </li>))}</ul>)}
          <div className="border-t border-black/10 p-4"><WsForm action={savePromo} submit="Create code" pendingText="Saving..." saved="Code created.">
            <WsField label="Code" name="code" required maxLength={24} placeholder="SUMMER10" hint="Letters, numbers, - and _. Fans type it at checkout." />
            <div className="grid grid-cols-2 gap-3"><WsField label="Percent off" name="percentOff" inputMode="numeric" placeholder="10" /><WsField label={`Or amount off (${club.currency})`} name="amountOff" inputMode="decimal" /></div>
            <WsSelect label="Applies to" name="appliesTo" defaultValue="all" options={Object.entries(APPLIES)} />
            <div className="grid grid-cols-3 gap-3"><WsField label="Use limit" name="maxUses" inputMode="numeric" placeholder="None" /><WsField label="From" name="startsOn" type="date" /><WsField label="Until" name="endsOn" type="date" /></div>
          </WsForm></div>
        </Panel>

        <Panel title="Player shop links" pad={false}>
          {!links.length ? <div className="p-4"><Empty title="No player links yet" body="Give a player a link to share. Fans who buy through it earn the player a commission you set." /></div> : (
            <ul className="divide-y divide-black/5 text-sm">{links.map(({ l, player, orders }) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                <span><b>{player}</b> · {l.commissionBp / 100}% · <span className="font-mono">/r/{l.code}</span>
                  <span className="block text-xs text-black/55">{l.clicks} visit{l.clicks === 1 ? "" : "s"} · {orders} paid order{orders === 1 ? "" : "s"}{l.active ? "" : " · switched off"}</span></span>
                <ActButton act={setReferralActive.bind(null, l.id, !l.active)}>{l.active ? "Switch off" : "Switch on"}</ActButton>
              </li>))}</ul>)}
          <div className="border-t border-black/10 p-4">{players.length ? <WsForm action={saveReferral} submit="Save link" pendingText="Saving...">
            <WsSelect label="Player" name="playerId" options={players.map((p) => [p.id, p.name])} />
            <WsField label="Commission (%)" name="percent" inputMode="decimal" required placeholder="10" hint={`Paid by the club on what the fan paid through GSN, after the ${REFUND_WINDOW_DAYS}-day refund window. Up to 30%.`} />
          </WsForm> : <p className="text-sm text-black/60">Add players to your squad first.</p>}</div>
        </Panel>
      </div>

      <Panel title="Commissions" className="mt-6">
        {!comms.length ? <p className="text-sm text-black/60">None yet. They appear when a fan pays through GSN after arriving through a player&apos;s link.</p> : <CommissionList rows={comms} club pay={pay} />}
        <p className="mt-3 text-xs text-black/55">Once the refund window has passed, pay a commission through GSN (it counts as paid when the provider confirms it), or record that you paid the player another way.</p>
      </Panel>
    </>
  );
}
