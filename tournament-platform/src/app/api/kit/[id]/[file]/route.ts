import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { crestUrl, orderFull, printerByToken } from "@/lib/kit/server";
import { jerseySvg } from "@/lib/kit/render";
import { zipStore } from "@/lib/kit/zip";

/**
 * Print files for one order: front.svg, back-<lineId>.svg, backs.zip and sheet.csv.
 * Open to the club's owner or admins, or to the order's printer with ?t=<printer link token>.
 */
export async function GET(req: Request, { params }: RouteContext<"/api/kit/[id]/[file]">) {
  const { id, file } = await params;
  const f = await orderFull(id);
  if (!f) return new Response("Not found", { status: 404 });
  const t = new URL(req.url).searchParams.get("t");
  let ok = false;
  if (t) { const p = await printerByToken(t); ok = Boolean(p && p.id === f.o.printerId && f.o.status !== "draft"); }
  else { const u = await getUser(); const c = u && await clubForUser(u.id); ok = Boolean(c && c.club.id === f.o.clubId); }
  if (!ok) return new Response("Not found", { status: 404 });
  const base = `${f.club.slug}-${f.o.id.slice(0, 8)}`;
  const head = (type: string, name: string) => ({ "content-type": type, "content-disposition": `attachment; filename="${name}"`, "cache-control": "private, no-store", "x-content-type-options": "nosniff" });
  if (file === "sheet.csv") {
    const q = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [["number", "name", "size", "quantity"], ...f.lines.map((l) => [l.number ?? "", l.name ?? "", l.size, l.quantity])];
    return new Response("﻿" + rows.map((r) => r.map(q).join(",")).join("\r\n"), { headers: head("text/csv; charset=utf-8", `${base}-shirts.csv`) });
  }
  // The kit studio reads the order's squad from here: surname, shirt number, size and quantity only (no ids, birth dates or contact details).
  if (file === "lines.json") {
    return new Response(JSON.stringify({ order: f.o.id, designId: f.o.designId, lines: f.lines.map((l) => ({ name: l.name, number: l.number, size: l.size, quantity: l.quantity })) }), { headers: head("application/json; charset=utf-8", `${base}-lines.json`) });
  }
  // Studio designs make their print files in the browser (see StudioPrintButton).
  if (!f.design) return new Response("This design's print files are made on the order page.", { status: 410 });
  const backName = (l: (typeof f.lines)[number], i: number) => `${base}-back-${String(i + 1).padStart(2, "0")}-${l.number ?? "x"}-${(l.name ?? "blank").replace(/[^A-Z0-9]+/g, "_")}-${l.size}.svg`;
  const back = (l: (typeof f.lines)[number]) => jerseySvg(f.design!, { side: "back", name: l.name, number: l.number, print: true });

  if (file === "front.svg") return new Response(jerseySvg(f.design, { side: "front", crestUrl: crestUrl(f.club.logoKey), print: true }), { headers: head("image/svg+xml", `${base}-front.svg`) });
  if (file === "backs.zip") return new Response(zipStore(f.lines.map((l, i) => ({ name: backName(l, i), data: new TextEncoder().encode(back(l)) }))), { headers: head("application/zip", `${base}-backs.zip`) });
  const m = /^back-([0-9a-f-]{36})\.svg$/.exec(file);
  const i = m ? f.lines.findIndex((l) => l.id === m[1]) : -1;
  if (i >= 0) return new Response(back(f.lines[i]), { headers: head("image/svg+xml", backName(f.lines[i], i)) });
  return new Response("Not found", { status: 404 });
}
