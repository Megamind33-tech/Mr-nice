import Link from "next/link";
import { Mark } from "@/components/brand";
import { BRAND } from "@/lib/brand";

export function PoweredBy({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`inline-flex items-center gap-2 text-xs opacity-70 transition hover:opacity-100 ${className}`}>
      Powered by <Mark className="size-5" /> <b className="tracking-wide">{BRAND.name}</b>
    </Link>
  );
}
