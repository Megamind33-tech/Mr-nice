import { cn } from "@/lib/utils";
import { BRAND } from "@/lib/brand";

export function Mark({ className }: { className?: string }) {
  // A passing circle: the "rondo" drill, six players and the ball in the middle.
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden>
      <circle cx="20" cy="20" r="13" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="3 3.6" />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <circle key={a} cx={20 + 13 * Math.cos((a * Math.PI) / 180)} cy={20 + 13 * Math.sin((a * Math.PI) / 180)} r="3" fill="currentColor" />
      ))}
      <circle cx="20" cy="20" r="3.6" fill="#ff2d78" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("display flex items-center gap-2", className)}>
      <span className="flex size-10 items-center justify-center rounded-full bg-[#00ff85] text-[#2a0a33]"><Mark className="size-8" /></span>
      {BRAND.name}
    </span>
  );
}
