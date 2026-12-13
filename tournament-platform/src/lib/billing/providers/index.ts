import "server-only";
import { eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { open } from "@/lib/payments/secrets";
import { flutterwave } from "./flutterwave";
import { lenco } from "./lenco";
import { testProvider } from "./test";
import { walletProvider } from "./wallet";
import { WALLET_PROVIDER } from "@/lib/wallet";
import type { AdapterDef, PaymentProvider, ProviderMode } from "./types";

/**
 * Every adapter GSN has code for. Adding one is a new file here; switching it on is an administrator's setting at
 * /admin/payments, never a code change. See docs/payments.md.
 */
export const ADAPTERS: AdapterDef[] = [flutterwave, lenco];
export const adapterById = (id: string) => ADAPTERS.find((a) => a.id === id) ?? null;

export type ActiveProvider = PaymentProvider & { mode: ProviderMode };

/** The built-in test provider: on in development; in production only with both the switch and its own secret. */
const testAllowed = () => process.env.NODE_ENV !== "production" || (process.env.PAYMENTS_TEST_MODE === "1" && Boolean(process.env.PAYMENTS_TEST_SECRET));

/**
 * Providers that can take payments now. A configured provider counts only when an administrator has switched it on,
 * its credentials decrypt, and its last connection check passed. With `includeSandbox` false (customers), providers
 * in sandbox mode are left out, so nobody is sent to a test checkout by accident.
 */
export async function providers(opts: { includeSandbox?: boolean } = {}): Promise<ActiveProvider[]> {
  const list: ActiveProvider[] = [];
  if (testAllowed()) list.push({ ...testProvider, mode: "test" });
  const rows = await (await getDb()).select().from(S.paymentProviders).where(eq(S.paymentProviders.enabled, true));
  for (const r of rows) {
    const a = adapterById(r.id);
    const creds = open(r.credentialsEnc);
    if (!a || !creds || r.checkStatus !== "verified") continue;
    if (r.mode === "sandbox" && !opts.includeSandbox) continue;
    const allowed = { currencies: r.currencies, countries: r.countries, methods: r.methods.filter((m): m is "card" | "mobile_money" => m === "card" || m === "mobile_money") };
    list.push({ ...a.build(creds, r.mode as "sandbox" | "live", allowed), mode: r.mode as ProviderMode });
  }
  return list;
}

/**
 * A provider by id for confirming, refunding or receiving webhooks. Unlike checkout this includes sandbox providers
 * and providers switched off since the payment began (an existing payment must still be verifiable and refundable).
 */
export async function providerById(id: string): Promise<ActiveProvider | null> {
  if (id === WALLET_PROVIDER) return walletOption();
  if (id === "test") return testAllowed() ? { ...testProvider, mode: "test" } : null;
  const a = adapterById(id);
  if (!a) return null;
  const [r] = await (await getDb()).select().from(S.paymentProviders).where(eq(S.paymentProviders.id, id));
  const creds = r ? open(r.credentialsEnc) : null;
  if (!r || !creds) return null;
  const allowed = { currencies: r.currencies, countries: r.countries, methods: r.methods.filter((m): m is "card" | "mobile_money" => m === "card" || m === "mobile_money") };
  return { ...a.build(creds, r.mode as "sandbox" | "live", allowed), mode: r.mode as ProviderMode };
}

/** Providers that can take this currency from this country, for a checkout. */
export async function providersFor(country: string | null, currency: string, opts: { includeSandbox?: boolean } = {}) {
  return (await providers(opts)).filter((p) => p.currencies.includes(currency) && (p.countries === "*" || (country !== null && p.countries.includes(country))));
}

/** GSN Grands, in every currency that has a published Grand price. */
export async function walletOption(): Promise<ActiveProvider> {
  const rates = await (await getDb()).select({ c: S.walletRates.currency }).from(S.walletRates);
  return { ...walletProvider(rates.map((r) => r.c)), mode: "live" };
}

/** A checkout's providers with GSN Grands first, where Grands can pay. Used where pay-with-Grands is switched on. */
export async function providersWithWallet(country: string | null, currency: string, opts: { includeSandbox?: boolean } = {}) {
  const w = await walletOption();
  return [...(w.currencies.includes(currency) ? [w] : []), ...await providersFor(country, currency, opts)];
}
