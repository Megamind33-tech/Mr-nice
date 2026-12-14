/** Pure money helpers (no server imports), shared by server pages and the website builder's client preview. */
export const money = (cents: number, currency: string) => {
  try { return new Intl.NumberFormat("en", { style: "currency", currency, minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100); }
  catch { return `${currency} ${(cents / 100).toFixed(2)}`; }
};
export const toCents = (v: string) => Math.round(Number(v.replace(/[^0-9.]/g, "")) * 100);
