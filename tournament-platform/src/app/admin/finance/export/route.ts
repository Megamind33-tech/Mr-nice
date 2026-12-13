import { requireAdmin } from "@/lib/admin";
import { minorPerMajor } from "@/lib/billing/rules";
import { minorToPlain, parseRange, toCsv } from "@/lib/reports";
import { confirmedPayments } from "@/lib/reports-data";


/** One line per confirmed payment in the period, for accountants. Admin only. */
export async function GET(req: Request) {
  if (!(await requireAdmin())) return new Response("Not found", { status: 404 });
  const u = new URL(req.url);
  const r = parseRange(u.searchParams.get("from"), u.searchParams.get("to"));
  const rows = await confirmedPayments(r);
  const m = (n: number | null, c: string) => n == null ? null : minorToPlain(n, minorPerMajor(c) === 1 ? 0 : 2);
  const csv = toCsv([
    ["confirmed_at", "reference", "receipt", "purpose", "status", "currency", "amount", "provider_fee", "gsn_commission", "beneficiary_type", "beneficiary_share", "refunded", "provider", "description"],
    ...rows.map(({ p, row }) => [p.confirmedAt?.toISOString() ?? null, p.reference, p.receiptNo, p.purpose, p.status, p.currency, m(p.amountMinor, p.currency), m(p.providerFeeMinor, p.currency), m(p.commissionMinor, p.currency), p.beneficiaryType, m(p.beneficiaryMinor, p.currency), m(row.refundedMinor, p.currency), p.provider, p.description]),
  ]);
  return new Response(csv, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="gsn-payments-${r.from}-to-${r.to}.csv"`, "cache-control": "no-store" } });
}
