import Link from "next/link";
import { Lock } from "lucide-react";
import { btnLime } from "./ui";

/** Shown in place of a Player Pro feature. Says plainly what it is, with no pressure. */
export function ProLock({ what, plan = "player_pro" }: { what: string; plan?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-md border border-dashed border-black/15 px-4 py-8 text-center">
      <Lock className="size-5 text-black/40" aria-hidden />
      <p className="text-sm font-semibold">{what} is part of {plan === "club_premium" ? "Club Premium" : "Player Pro"}</p>
      <Link href={`/billing/checkout?plan=${plan}`} className={btnLime}>See the price</Link>
    </div>
  );
}
