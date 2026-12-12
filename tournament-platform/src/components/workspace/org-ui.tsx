import { LABELS } from "@/components/org-bits";

const TONE: Record<string, string> = {
  pending: "bg-amber-100 text-amber-900", registration: "bg-sky-100 text-sky-900", planning: "bg-black/5 text-black/70", draft: "bg-black/5 text-black/70",
  approved: "bg-emerald-100 text-emerald-900", accepted: "bg-emerald-100 text-emerald-900", active: "bg-[#c9f53b] text-black", in_progress: "bg-[#c9f53b] text-black", scheduled: "bg-sky-100 text-sky-900",
  rejected: "bg-red-100 text-red-900", suspended: "bg-red-100 text-red-900", cancelled: "bg-red-100 text-red-900",
};

/** A status as a small coloured tag, in the console's words. */
export function StatusTag({ status }: { status: string }) {
  return <span className={`inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[11px] font-semibold ${TONE[status] ?? "bg-black/5 text-black/60"}`}>{LABELS[status] ?? status}</span>;
}

