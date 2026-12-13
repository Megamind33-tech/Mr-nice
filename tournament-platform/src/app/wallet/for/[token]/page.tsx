import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { eq } from "drizzle-orm";
import { declineForChild, payForChild, tokenHash } from "@/app/actions/wallet";
import { WsForm } from "@/components/workspace/forms";
import { Empty } from "@/components/workspace/ui";
import { getDb, schema as S } from "@/db";
import { isAdminEmail } from "@/lib/admin";
import { getUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { buyerCountry } from "@/lib/billing/server";
import { providersFor } from "@/lib/billing/providers";
import { formatMoney } from "@/lib/billing/rules";
import { bonusGrands, grandsToMinor } from "@/lib/wallet";
import { walletRate } from "@/lib/wallet-server";

export const metadata: Metadata = { title: `Top up a child's GSN Wallet | ${BRAND.name}`, robots: { index: false } };
const METHOD = { card: "Card", mobile_money: "Mobile money" } as const;

export default async function GuardianTopUp({ params }: PageProps<"/wallet/for/[token]">) {
  await connection();
  const { token } = await params;
  const user = await getUser();
  const db = await getDb();
  const [req] = await db.select({ r: S.walletTopupRequests, child: S.users.displayName }).from(S.walletTopupRequests)
    .innerJoin(S.users, eq(S.users.id, S.walletTopupRequests.childUserId)).where(eq(S.walletTopupRequests.tokenHash, await tokenHash(token)));
  const open = req && req.r.status === "open" && req.r.expiresAt > new Date();
  const rate = open ? await walletRate(req.r.currency) : null;
  const country = await buyerCountry(undefined);
  const providers = user && rate ? await providersFor(country || null, req!.r.currency, { includeSandbox: isAdminEmail(user.email) }) : [];
  return (
    <main className="mx-auto max-w-xl px-5 py-10">
      <h1 className="mk-h text-4xl">Top up a child&apos;s GSN Wallet</h1>
      {!req || !open || !rate ? <div className="mt-6"><Empty title="This request is no longer open" body={req?.r.status === "paid" ? "It has been paid. Thank you." : "It was answered, cancelled or has expired. The child can make a new one from their wallet."} /></div> : (
        <section className="mt-6 grid gap-4">
          <div className="rounded-2xl bg-[#14160f] p-5 text-white">
            <p className="text-sm text-white/65">{req.child ?? "Your child"} asks for</p>
            <p className="mk-h mt-1 text-5xl tabular-nums">G{req.r.grands.toLocaleString("en-US")}{bonusGrands(req.r.grands) > 0 && <span className="text-2xl"> +G{bonusGrands(req.r.grands)} bonus</span>}</p>
            <p className="mt-1 text-sm text-white/65">{formatMoney(grandsToMinor(req.r.grands, rate), req.r.currency)}{req.r.note ? ` · "${req.r.note}"` : ""}</p>
          </div>
          <p className="text-sm text-black/65">Grands pay for clips, passes and support on GSN. They can&apos;t be cashed out or sent on. You can ask GSN to refund unspent Grands. The child can set a monthly spending limit in their wallet.</p>
          {!user ? <Link href={`/login?next=/wallet/for/${token}`} className="rounded-md bg-[#14160f] px-4 py-3 text-center font-semibold text-white">Sign in to pay</Link>
            : !providers.length ? <p className="text-sm">Payments in {req.r.currency} aren&apos;t open in your country yet.</p> : <>
            <WsForm action={payForChild} submit="Pay and add the Grands" pendingText="Starting payment...">
              <input type="hidden" name="token" value={token} />
              <input type="hidden" name="country" value={country} />
              <fieldset className="grid gap-2"><legend className="mb-1 text-[13px] font-semibold text-black/75">Pay with</legend>{providers.map((p, i) => (
                <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-md border border-black/15 bg-white p-3 has-[:checked]:border-[#14160f]">
                  <input type="radio" name="provider" value={p.id} defaultChecked={i === 0} className="accent-black" />
                  <span className="flex-1 text-sm"><b className="font-semibold">{p.methods.map((m) => METHOD[m]).join(" or ")}</b><span className="block text-xs text-black/55">Processed securely by {p.name}.</span></span>
                  {p.testMode && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">{p.mode === "sandbox" ? "Sandbox: admins only" : "Test mode"}</span>}</label>))}</fieldset>
              <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="adult" required className="accent-black" />I am this child&apos;s parent or guardian, and 18 or over</label>
              <p className="text-xs text-black/55">The payment provider&apos;s fee comes out of the top-up. The Grands are added only when the provider confirms your payment.</p>
            </WsForm>
            <WsForm action={declineForChild} submit="Decline this request" pendingText="Declining..." saved="Declined. The child sees it in their wallet.">
              <input type="hidden" name="token" value={token} />
            </WsForm></>}
        </section>)}
    </main>
  );
}
