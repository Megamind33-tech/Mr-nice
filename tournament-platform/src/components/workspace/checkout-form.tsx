"use client";
import { useState } from "react";
import { checkout } from "@/app/actions/billing";
import { WsField, WsForm } from "./forms";

type Price = { id: string; label: string; amount: string; note: string };
type Provider = { id: string; name: string; methods: string; test: boolean; mode?: string; sub?: string; checked?: boolean };

export function CheckoutForm({ plan, country, prices, providers, askAdult }: { plan: string; country: string; prices: Price[]; providers: Provider[]; askAdult?: boolean }) {
  const [price, setPrice] = useState(prices[0]?.id ?? "");
  const chosen = prices.find((p) => p.id === price);
  return (
    <WsForm action={checkout} submit={chosen ? `Continue to pay ${chosen.amount}` : "Continue"} pendingText="Starting payment...">
      <input type="hidden" name="plan" value={plan} /><input type="hidden" name="country" value={country} />
      <fieldset className="grid gap-2"><legend className="mb-1 text-[13px] font-semibold text-black/75">How often you pay</legend>
        {prices.map((p) => (
          <label key={p.id} className={`flex cursor-pointer items-center gap-3 rounded-md border p-3 text-sm ${price === p.id ? "border-[#14160f] bg-[#c9f53b]/15" : "border-black/15 bg-white"}`}>
            <input type="radio" name="price" value={p.id} checked={price === p.id} onChange={() => setPrice(p.id)} className="accent-black" />
            <span className="flex-1"><b className="font-semibold">{p.label}</b>{p.note && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">{p.note}</span>}</span>
            <span className="font-semibold tabular-nums">{p.amount}</span></label>))}
      </fieldset>
      <fieldset className="grid gap-2"><legend className="mb-1 text-[13px] font-semibold text-black/75">Pay with</legend>
        {providers.map((p, i) => (
          <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-md border border-black/15 bg-white p-3 text-sm has-[:checked]:border-[#14160f]">
            <input type="radio" name="provider" value={p.id} defaultChecked={p.checked ?? i === 0} className="accent-black" />
            <span className="flex-1"><b className="font-semibold">{p.methods}</b><span className="block text-xs text-black/55">{p.sub ?? `Processed securely by ${p.name}.`}</span></span>
            {p.test && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">{p.mode === "sandbox" ? "Sandbox: admins only" : "Test mode"}</span>}</label>))}
      </fieldset>
      {askAdult && <label className="flex items-center gap-3 text-sm"><input type="checkbox" name="adult" required className="accent-black" />I am 18 or over</label>}
      <WsField label="Discount code (optional)" name="voucher" autoComplete="off" className="max-w-xs" />
    </WsForm>
  );
}
