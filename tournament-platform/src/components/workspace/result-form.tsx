"use client";
import type { FormState } from "@/app/actions/auth";
import { WsField, WsForm, WsSelect } from "./forms";

/** Score entry for one fixture. A cup game that ends level asks who went through. */
export function ResultForm({ action, home, away, homeId, awayId, knockout, v }: {
  action: (p: FormState, fd: FormData) => Promise<FormState>; home: string; away: string; homeId: string; awayId: string; knockout: boolean;
  v?: { home?: number | null; away?: number | null; winner?: string | null };
}) {
  return (
    <WsForm action={action} submit="Make official" pendingText="Saving..." saved="Result saved and the table updated." className="grid gap-3">
      <div className="grid grid-cols-2 gap-3">
        <WsField label={home} name="home" type="number" min={0} max={99} required inputMode="numeric" defaultValue={v?.home ?? ""} />
        <WsField label={away} name="away" type="number" min={0} max={99} required inputMode="numeric" defaultValue={v?.away ?? ""} />
      </div>
      {knockout && <WsSelect label="If level, who went through" name="winner" defaultValue={v?.winner ?? ""} options={[["", "Not level"], [homeId, home], [awayId, away]]} />}
    </WsForm>
  );
}
