"use client";
import { useActionState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { placeOrder } from "@/app/actions/site";

const input = "h-12 w-full border px-4 outline-none focus:ring-2";
const style = { background: "var(--card)", color: "var(--card-ink)", borderColor: "var(--line)" } as const;

export function CheckoutForm({ clubId, slug, kind, itemId, sizes = [], quantity = false, amount = false, submit }: {
  clubId: string; slug: string; kind: "product" | "ticket" | "donation"; itemId: string; sizes?: string[]; quantity?: boolean; amount?: boolean; submit: string;
}) {
  const [state, dispatch, pending] = useActionState(placeOrder.bind(null, clubId, kind, itemId), undefined);
  const [, start] = useTransition();
  const router = useRouter();
  const orderId = state?.values?.orderId;
  useEffect(() => { if (orderId) router.push(`/clubs/${slug}/order/${orderId}`); }, [orderId, router, slug]);
  const v = state?.values ?? {};
  return (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); start(() => dispatch(fd)); }}>
      {sizes.length > 0 && <label className="grid gap-1.5 text-sm font-semibold">Size<select name="size" required defaultValue={v.size ?? ""} className={input} style={style}><option value="" disabled>Choose size</option>{sizes.map((s) => <option key={s}>{s}</option>)}</select></label>}
      {quantity && <label className="grid gap-1.5 text-sm font-semibold">Quantity<input name="quantity" type="number" min={1} max={20} defaultValue={v.quantity ?? "1"} className={input} style={style} /></label>}
      {amount && <label className="grid gap-1.5 text-sm font-semibold">Amount<input name="amount" inputMode="decimal" required defaultValue={v.amount ?? ""} placeholder="10" className={input} style={style} /></label>}
      <label className="grid gap-1.5 text-sm font-semibold">Full name<input name="name" required autoComplete="name" defaultValue={v.name ?? ""} className={input} style={style} /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-semibold">Email<input name="email" type="email" required autoComplete="email" defaultValue={v.email ?? ""} className={input} style={style} /></label>
        <label className="grid gap-1.5 text-sm font-semibold">Phone / WhatsApp<input name="phone" autoComplete="tel" defaultValue={v.phone ?? ""} className={input} style={style} /></label>
      </div>
      {kind !== "donation" && <label className="grid gap-1.5 text-sm font-semibold">Promo code (optional)<input name="promo" autoComplete="off" defaultValue={v.promo ?? ""} className={input} style={style} /></label>}
      <label className="grid gap-1.5 text-sm font-semibold">Note to the club (optional)<input name="note" defaultValue={v.note ?? ""} className={input} style={style} /></label>
      {state?.error && <p role="alert" className="border-l-4 border-red-500 bg-red-500/10 px-4 py-3 text-sm">{state.error}</p>}
      <button disabled={pending || !!orderId} className="h-14 px-8 text-lg font-extrabold uppercase tracking-wider transition hover:brightness-110 disabled:opacity-60" style={{ background: "var(--accent)", color: "var(--on-accent)", fontFamily: "var(--font-display)" }}>{pending ? "Sending..." : submit}</button>
      <p className="text-xs" style={{ color: "var(--muted)" }}>Next you can pay online through GSN, or pay the club directly with its instructions.</p>
    </form>
  );
}
