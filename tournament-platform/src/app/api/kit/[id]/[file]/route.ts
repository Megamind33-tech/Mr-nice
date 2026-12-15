import { getUser } from "@/lib/auth";
import { clubForUser } from "@/lib/club-studio";
import { crestUrl, orderFull, printerByToken } from "@/lib/kit/server";
import { jerseySvg } from "@/lib/kit/render";
import { zipStore } from "@/lib/kit/zip";
import { Readable } from "node:stream";
import { and, eq } from "drizzle-orm";
import { getDb, schema as S } from "@/db";
import { storage } from "@/lib/storage";

const MAX_PACK = 600 * 1024 * 1024;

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
  if (file === "pack.zip") {
    if (!f.o.printPackKey) return new Response("The club has not attached print files yet.", { status: 404 });
    const opened = await storage.open(f.o.printPackKey);
    if (!opened) return new Response("Not found", { status: 404 });
    return new Response(Readable.toWeb(opened.stream) as ReadableStream, { headers: { ...head("application/zip", `${base}-print-files.zip`), "content-length": String(opened.size) } });
  }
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

/**
 * The club attaches its print pack (the ZIP the Jersey Studio builds) to one of its orders, so the printer can download it with
 * their link. Club owner or admin only, same-origin only, ZIP only, up to 600 MB, and not once the order is ready or closed.
 */
export async function PUT(req: Request, { params }: RouteContext<"/api/kit/[id]/[file]">) {
  const { id, file } = await params;
  const origin = req.headers.get("origin");
  if (file !== "pack.zip" || (origin && origin !== new URL(req.url).origin)) return new Response("Not found", { status: 404 });
  const u = await getUser(); const c = u && await clubForUser(u.id);
  const f = c ? await orderFull(id) : null;
  if (!c || !f || f.o.clubId !== c.club.id) return new Response("Not found", { status: 404 });
  if (!["draft", "submitted", "quoted", "accepted", "printing"].includes(f.o.status)) return new Response("This order is closed.", { status: 409 });
  if (!req.body) return new Response("No file.", { status: 400 });
  const key = `${crypto.randomUUID()}.zip`;
  const w = await storage.create(key);
  let bytes = 0, first = true;
  try {
    const reader = req.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (first) { first = false; if (value[0] !== 0x50 || value[1] !== 0x4b) throw new Error("That is not a ZIP file."); }
      bytes += value.length;
      if (bytes > MAX_PACK) throw new Error("The print files are over 600 MB. Export fewer sizes at once.");
      await w.write(value);
    }
    if (!bytes) throw new Error("No file.");
    await w.end();
  } catch (e) {
    await w.abort();
    return new Response(e instanceof Error ? e.message : "Upload failed", { status: 400 });
  }
  const old = f.o.printPackKey;
  await (await getDb()).update(S.kitOrders).set({ printPackKey: key, printPackBytes: bytes, printPackAt: new Date(), updatedAt: new Date() }).where(and(eq(S.kitOrders.id, id), eq(S.kitOrders.clubId, c.club.id)));
  if (old) await storage.remove(old).catch(() => null);
  return Response.json({ bytes });
}
