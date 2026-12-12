import { jerseySvg, type Side } from "@/lib/kit/render";
import type { Design } from "@/lib/kit/rules";

/** A jersey drawing. The SVG comes from jerseySvg, which escapes every piece of text it draws. */
export function Jersey({ design, side = "front", name, number, crest, label, className = "" }: { design: Design; side?: Side; name?: string | null; number?: number | null; crest?: string | null; label: string; className?: string }) {
  return <div className={`[&>svg]:h-full [&>svg]:w-full ${className}`} dangerouslySetInnerHTML={{ __html: jerseySvg(design, { side, name, number, crestUrl: crest, title: label }) }} />;
}
