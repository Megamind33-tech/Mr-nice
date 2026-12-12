"use server";
import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/auth";
import { tooMany } from "@/lib/rate";
import { readCode, type GateResult } from "@/lib/tickets";
import { checkIn, gateScopesFor } from "@/lib/tickets-data";

export type GateAnswer = (GateResult & { holder?: string; event?: string; seat?: string; code?: string }) | { ok: false; reason: "signed_out" | "not_staff" | "bad_code" | "slow_down"; code?: string };

/** A steward scanned or typed a ticket code. */
export async function checkTicket(raw: string, scope?: string): Promise<GateAnswer> {
  const user = await getUser();
  if (!user) return { ok: false, reason: "signed_out" };
  const scopes = await gateScopesFor(user.id);
  // The gate the steward chose, which must be one of theirs; else their first.
  const gate = scope ? scopes.find((s) => s.scope === scope) : scopes[0];
  if (!gate) return { ok: false, reason: "not_staff" };
  if (await tooMany(`gate:${user.id}`, 240, 6e4)) return { ok: false, reason: "slow_down" };
  const code = readCode(String(raw).slice(0, 40));
  if (!code) return { ok: false, reason: "bad_code" };
  const r = await checkIn(gate.scope, code, user.id);
  if (r.ok) revalidatePath("/gate");
  return { ...r, code };
}
