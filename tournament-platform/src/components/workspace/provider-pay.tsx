import type { FormState } from "@/app/actions/auth";
import { WsForm } from "./forms";

type Prov = { id: string; name: string; methods: string[]; testMode?: boolean; mode?: string; title?: string; sub?: string; checked?: boolean };
const METHOD: Record<string, string> = { card: "Card", mobile_money: "Mobile money" };

/** A payment form: optional extra fields, then the providers that serve this currency in the payer's country. */
export function ProviderPay({ action, providers, country, submit, children }: { action: (p: FormState, fd: FormData) => Promise<FormState>; providers: Prov[]; country: string; submit: string; children?: React.ReactNode }) {
  return (
    <WsForm action={action} submit={submit} pendingText="Starting payment...">
      <input type="hidden" name="country" value={country} />
      {children}
      <fieldset className="grid gap-2"><legend className="mb-1 text-[13px] font-semibold text-black/75">Pay with</legend>{providers.map((p, i) => (
        <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-md border border-black/15 bg-white p-3 text-sm has-[:checked]:border-[#14160f]">
          <input type="radio" name="provider" value={p.id} defaultChecked={p.checked ?? i === 0} className="accent-black" />
          <span className="flex-1"><b className="font-semibold">{p.title ?? p.methods.map((x) => METHOD[x] ?? x).join(" or ")}</b><span className="block text-xs text-black/55">{p.sub ?? `Processed by ${p.name}.`}</span></span>
          {p.testMode && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">{p.mode === "sandbox" ? "Sandbox" : "Test mode"}</span>}</label>))}</fieldset>
    </WsForm>
  );
}
