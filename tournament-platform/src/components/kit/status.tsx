import { STATUS, type Status } from "@/lib/kit/rules";

const TONE: Record<string, string> = {
  draft: "bg-black/5 text-black/60", submitted: "bg-sky-100 text-sky-900", quoted: "bg-amber-100 text-amber-900", accepted: "bg-sky-100 text-sky-900",
  printing: "bg-violet-100 text-violet-900", ready: "bg-emerald-100 text-emerald-900", collected: "bg-black/5 text-black/60", cancelled: "bg-black/5 text-black/45", declined: "bg-red-100 text-red-900",
};
export function KitStatus({ status }: { status: string }) {
  return <span className={`inline-flex h-5 items-center whitespace-nowrap rounded-full px-2 text-[11px] font-semibold ${TONE[status] ?? ""}`}>{STATUS[status as Status] ?? status}</span>;
}
