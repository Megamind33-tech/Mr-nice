import Link from "next/link";
import { Panel } from "@/components/workspace/ui";
import { formatMoney } from "@/lib/billing/rules";
import { feeRate } from "@/lib/sponsorship-data";
import { DEFAULT_MEDIA_BP, keepPercent } from "@/lib/media-earnings";
import { mediaEarnings } from "@/lib/media-data";

/** Fan support, with every deduction shown: what fans gave, the provider's fee, GSN's share, and what is owed to you. */
export async function MediaEarningsPanel({ type, id }: { type: "club" | "player"; id: string }) {
  const [e, bp] = await Promise.all([mediaEarnings(type, id), feeRate("media")]);
  const keep = keepPercent(bp ?? DEFAULT_MEDIA_BP);
  return (
    <Panel title="Fan support" className="mt-6" pad={false}>
      <p className="px-4 pt-4 text-sm text-black/65">Fans support {type === "club" ? "your match videos" : "your channel"} directly. You keep {keep}% of every payment, less only the payment provider&apos;s fee. For comparison, YouTube pays creators 55% of ad money on long videos. Payouts go out once a live payment provider settles to GSN.</p>
      {e.byCurrency.length ? <>
        <dl className="grid grid-cols-2 gap-3 p-4 lg:grid-cols-4">{e.byCurrency.flatMap((t) => ([
          ["Fans gave", formatMoney(t.grossMinor, t.currency), `${t.gifts} payment${t.gifts === 1 ? "" : "s"}`],
          ["Payment provider fees", formatMoney(t.providerFeeMinor, t.currency), ""],
          [`GSN share (${100 - keep}%)`, formatMoney(t.commissionMinor, t.currency), ""],
          ["Owed to you", formatMoney(t.beneficiaryMinor, t.currency), ""],
        ] as const).map(([k, v, h]) => (
          <div key={`${t.currency}${k}`} className="rounded-lg border border-black/10 p-3"><dt className="text-xs text-black/55">{k}</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{v}</dd>{h && <dd className="text-xs text-black/55">{h}</dd>}</div>)))}</dl>
        {type === "club" && <table className="w-full text-sm"><caption className="sr-only">Fan support by video</caption>
          <thead className="border-y border-black/10 text-left text-xs text-black/55"><tr><th className="px-4 py-2 font-medium">Video</th><th className="px-4 py-2 text-right font-medium">Payments</th><th className="px-4 py-2 text-right font-medium">Fans gave</th><th className="px-4 py-2 text-right font-medium">Owed to you</th></tr></thead>
          <tbody className="divide-y divide-black/5">{e.bySource.map((r) => (
            <tr key={r.key}><td className="px-4 py-2">{r.videoId ? <Link href={`/watch/${r.videoId}`} className="underline">{r.title || "Match video"}</Link> : "Video removed"}</td>
              <td className="px-4 py-2 text-right tabular-nums">{r.gifts}</td><td className="px-4 py-2 text-right tabular-nums">{formatMoney(r.grossMinor, r.currency)}</td><td className="px-4 py-2 text-right font-semibold tabular-nums">{formatMoney(r.beneficiaryMinor, r.currency)}</td></tr>))}</tbody>
        </table>}
      </> : <p className="p-4 text-sm text-black/60">No fan support yet. A &ldquo;Support&rdquo; box shows {type === "club" ? "under each of your match videos" : "on your channel"}.</p>}
    </Panel>
  );
}
