import { Download } from "lucide-react";
import { Jersey } from "./jersey";
import { StudioPrintButton } from "./studio-print-button";
import { garmentById } from "@/lib/kit/garments";
import { COLLARS, PATTERNS, STATUS, type Status, sizeSummary, duplicateNumbers } from "@/lib/kit/rules";
import type { orderFull } from "@/lib/kit/server";

type Full = NonNullable<Awaited<ReturnType<typeof orderFull>>>;

/** What the printer needs: the design, the files, sizes and every shirt. Shown to both sides, and printable. */
export function OrderSheet({ f, files, q = "", crest, actions }: { f: Full; files: string; q?: string; crest: string | null; actions?: (lineId: string) => React.ReactNode }) {
  const s = sizeSummary(f.lines);
  const dupes = duplicateNumbers(f.lines);
  return (
    <div className="grid gap-6">
      {f.studio && <div className="grid gap-4 sm:grid-cols-[minmax(0,14rem)_1fr]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {f.studio.previewKey ? <img src={`/media/${f.studio.previewKey}`} alt="3D preview of the design" className="aspect-square w-full rounded-md border border-black/10 bg-white object-contain" /> : <div className="grid aspect-square place-items-center rounded-md border border-black/10 bg-white text-sm text-black/50">No preview</div>}
        <dl className="grid content-start gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
          <dt className="text-black/55">Garment</dt><dd>{garmentById(f.studio.studio.garment).name}</dd>
          <dt className="text-black/55">Trim</dt><dd className="inline-flex items-center gap-1 font-mono text-xs"><span className="size-3.5 rounded-sm border border-black/20" style={{ background: f.studio.studio.trim }} />{f.studio.studio.trim}</dd>
          <dt className="text-black/55">Print files</dt><dd className="grid gap-2 print:hidden">
            <StudioPrintButton sheet={f.studio.studio.sheet} garment={f.studio.studio.garment} neck={f.studio.studio.neck} trim={f.studio.studio.trim} shirts={f.lines.map((l) => ({ name: l.name, number: l.number, size: l.size, quantity: l.quantity }))} base={`${f.club.slug}-${f.o.id.slice(0, 8)}`} />
            <a href={`${files}/sheet.csv${q}`} className="inline-flex items-center gap-1 underline" download><Download className="size-3.5" aria-hidden />Shirt list (CSV)</a>
            <span className="text-xs text-black/50">Panels at about 100 dpi for a full-size adult shirt. Grade them to each size in your cutting software.</span></dd>
        </dl>
      </div>}
      {f.jersey && <div className="grid gap-4 sm:grid-cols-[minmax(0,14rem)_1fr]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {f.jersey.preview ? <img src={f.jersey.preview} alt="3D preview of the design" className="aspect-square w-full rounded-md border border-black/10 bg-white object-contain" /> : <div className="grid aspect-square place-items-center rounded-md border border-black/10 bg-white text-sm text-black/50">No preview</div>}
        <dl className="grid content-start gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
          <dt className="text-black/55">Design</dt><dd>{f.designName}, Jersey Studio ({f.jersey.doc.neck === "crew" ? "crew neck" : "V-neck"}, {f.jersey.doc.sleeves === "long" ? "long" : "short"} sleeves, {f.jersey.doc.cloth === "untucked" ? "untucked" : "tucked"}, {({ knit: "performance knit", mesh: "mesh", pique: "piqué", satin: "satin", woven: "woven" } as Record<string, string>)[f.jersey.doc.fabric] ?? "performance knit"})</dd>
          <dt className="text-black/55">Colours</dt><dd className="flex flex-wrap gap-2">{[f.jersey.doc.KIT.primary, f.jersey.doc.DS.c2, f.jersey.doc.KIT.trim, f.jersey.doc.KIT.bottom].map((c, i) => <span key={i} className="inline-flex items-center gap-1 font-mono text-xs"><span className="size-3.5 rounded-sm border border-black/20" style={{ background: c }} />{c}</span>)}</dd>
          {f.o.status === "draft" && f.o.designId && actions && <><dt className="text-black/55">Edit</dt><dd className="print:hidden"><a href={`/kit-studio?order=${f.o.id}&design=${f.o.designId}`} className="underline">Open in Jersey Studio</a></dd></>}
          <dt className="text-black/55">Print files</dt><dd className="grid gap-2 print:hidden">
            {f.o.printPackKey && <a href={`${files}/pack.zip${q}`} className="inline-flex items-center gap-1 font-semibold underline" download><Download className="size-3.5" aria-hidden />Print files for every player (ZIP, {((f.o.printPackBytes ?? 0) / 1048576).toFixed(1)} MB)</a>}
            <a href={`${files}/sheet.csv${q}`} className="inline-flex items-center gap-1 underline" download><Download className="size-3.5" aria-hidden />Shirt list (CSV)</a>
            <span className="text-xs text-black/50">{f.o.printPackKey ? `Attached by the club ${f.o.printPackAt?.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}. Panels are at 6000 px per metre, graded per size, one folder per player.` : f.o.status === "draft" || actions ? "Open the Jersey Studio from this order, then use Export > Send print files to this order." : "The club has not attached print files yet. Ask them to send them from the Jersey Studio."}</span></dd>
        </dl>
      </div>}
      {f.design && <div className="grid gap-4 sm:grid-cols-[repeat(2,minmax(0,12rem))_1fr]">
        <Jersey design={f.design} side="front" crest={crest} label="Front" className="aspect-[400/440] rounded-md border border-black/10 bg-white" />
        <Jersey design={f.design} side="back" name={f.lines.find((l) => l.name)?.name ?? null} number={f.lines.find((l) => l.number !== null)?.number ?? null} label="Back" className="aspect-[400/440] rounded-md border border-black/10 bg-white" />
        <dl className="grid content-start gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
          <dt className="text-black/55">Colours</dt><dd className="flex flex-wrap gap-2">{(["primary", "secondary", "trim", "textColor"] as const).map((k) => <span key={k} className="inline-flex items-center gap-1 font-mono text-xs"><span className="size-3.5 rounded-sm border border-black/20" style={{ background: f.design![k] }} />{f.design![k]}</span>)}</dd>
          <dt className="text-black/55">Pattern</dt><dd>{PATTERNS[f.design.pattern]}, {COLLARS[f.design.collar].toLowerCase()}</dd>
          <dt className="text-black/55">Sponsor</dt><dd>{f.design.sponsorText ?? "None"}</dd>
          <dt className="text-black/55">Print files</dt><dd className="flex flex-wrap gap-3 print:hidden">
            <a href={`${files}/front.svg${q}`} className="inline-flex items-center gap-1 underline" download><Download className="size-3.5" aria-hidden />Front</a>
            <a href={`${files}/backs.zip${q}`} className="inline-flex items-center gap-1 underline" download><Download className="size-3.5" aria-hidden />All backs (zip)</a>
            <a href={`${files}/sheet.csv${q}`} className="inline-flex items-center gap-1 underline" download><Download className="size-3.5" aria-hidden />Shirt list (CSV)</a></dd>
        </dl>
      </div>}
      <div>
        <p className="text-sm font-semibold">Sizes: {s.total} shirts</p>
        <ul className="mt-2 flex flex-wrap gap-2">{s.sizes.map(([z, n]) => <li key={z} className="rounded-md border border-black/10 bg-white px-3 py-1 text-sm"><b>{z}</b> × {n}</li>)}</ul>
        {dupes.length > 0 && <p className="mt-2 text-sm text-amber-800">Number {dupes.join(", ")} is on more than one shirt.</p>}
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[420px] text-sm">
        <thead className="border-b border-black/10 text-left text-xs text-black/50"><tr><th scope="col" className="px-3 py-2 font-medium">#</th><th scope="col" className="px-3 py-2 font-medium">Name on back</th><th scope="col" className="px-3 py-2 font-medium">Size</th><th scope="col" className="px-3 py-2 text-right font-medium">Qty</th>{actions && <th scope="col" className="px-3 py-2"><span className="sr-only">Remove</span></th>}</tr></thead>
        <tbody className="divide-y divide-black/5">{f.lines.map((l) => (
          <tr key={l.id}><td className="px-3 py-2 tabular-nums">{l.number ?? "-"}</td><td className="px-3 py-2 font-semibold tracking-wide">{l.name ?? <span className="font-normal text-black/45">No name</span>}</td><td className="px-3 py-2">{l.size}</td><td className="px-3 py-2 text-right tabular-nums">{l.quantity}</td>{actions && <td className="px-3 py-2 text-right">{actions(l.id)}</td>}</tr>))}</tbody>
      </table></div>
    </div>
  );
}

export function Timeline({ events }: { events: Full["events"] }) {
  return <ol className="grid gap-2 text-sm">{events.map((e) => <li key={e.id}><span className="font-semibold">{e.by === "printer" ? "Printer" : "Club"}</span>: {STATUS[e.status as Status] ?? e.status}{e.note ? <> · &ldquo;{e.note}&rdquo;</> : null}<span className="block text-xs text-black/50">{e.createdAt.toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span></li>)}</ol>;
}
