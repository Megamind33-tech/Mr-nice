import "server-only";
import type { PaymentProvider } from "./types";
import { testProvider } from "./test";

/**
 * Providers that can take payments here. To add a real one, write an adapter next to test.ts that implements
 * PaymentProvider with the provider's API, and list it below when its keys are set (see docs/payments.md).
 */
export function providers(): PaymentProvider[] {
  const list: PaymentProvider[] = [];
  // In production the test provider needs both the switch and its own secret, so a forgotten flag cannot open it.
  if (process.env.NODE_ENV !== "production" || (process.env.PAYMENTS_TEST_MODE === "1" && process.env.PAYMENTS_TEST_SECRET)) list.push(testProvider);
  return list;
}

export const providerById = (id: string) => providers().find((p) => p.id === id) ?? null;

/** Providers that can take this currency from this country. */
export const providersFor = (country: string | null, currency: string) =>
  providers().filter((p) => p.currencies.includes(currency) && (p.countries === "*" || (country !== null && p.countries.includes(country))));
