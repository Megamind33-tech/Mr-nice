"use server";
import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, schema as S } from "@/db";
import { getUser } from "@/lib/auth";
import { requireAdmin } from "@/lib/admin";
import { clubForUser } from "@/lib/club-studio";
import { parseMajor } from "@/lib/billing/rules";
import { backName, cleanName, designProblem, editable, lineProblem, type Status } from "@/lib/kit/rules";
import { moveOrder, printerByToken } from "@/lib/kit/server";
import type { FormState } from "./auth";

const vals = (fd: FormData) => Object.fromEntries([...fd.entries()].map(([k, v]) => [k, String(v)]));
const isId = (s: string) => /^[0-9a-f-]{36}$/i.test(s);
async function myClub() {
  const user = await getUser();
  if (!user) redirect("/login?next=/dashboard/kit");
  const ctx = await clubForUser(user.id);
  if (!ctx) redirect("/register");
  return { user, club: ctx.club };
}
async function myOrder(orderId: string) {
  const { user, club } = await myClub();
  if (!isId(orderId)) return null;
  const [o] = await (await getDb()).select().from(S.kitOrders).where(and(eq(S.kitOrders.id, orderId), eq(S.kitOrders.clubId, club.id)));
  return o ? { user, club, o } : null;
}
const refresh = (orderId?: string) => { revalidatePath("/dashboard/kit", "layout"); if (orderId) revalidatePath(`/printer`, "layout"); };

/* ------------------------------------------------------------------------------------ designs */

export async function saveDesign(id: string | null, _p: FormState, fd: FormData): Promise<FormState> {
  const { club } = await myClub();
  const values = vals(fd);
  const d = {
    pattern: values.pattern, collar: values.collar, primary: values.primary, secondary: values.secondary, trim: values.trim, textColor: values.textColor,
    sponsorText: (values.sponsorText ?? "").trim().toUpperCase() || null, showCrest: values.showCrest === "on",
  };
  const name = (values.name ?? "").trim().slice(0, 60);
  if (!name) return { error: "Give the design a name, like Home 2027.", values };
  const err = designProblem(d);
  if (err) return { error: err, values };
  const db = await getDb();
  if (id) {
    const done = await db.update(S.kitDesigns).set({ ...d, name, updatedAt: new Date() }).where(and(eq(S.kitDesigns.id, id), eq(S.kitDesigns.clubId, club.id))).returning({ id: S.kitDesigns.id });
    if (!done.length) return { error: "Design not found.", values };
    refresh();
    return { values: { ...values, saved: String(Date.now()) } };
  }
  const [row] = await db.insert(S.kitDesigns).values({ ...d, name, clubId: club.id }).returning({ id: S.kitDesigns.id });
  refresh();
  redirect(`/dashboard/kit/designs/${row.id}?saved=1`);
}

export async function deleteDesign(id: string) {
  const { club } = await myClub();
  await (await getDb()).delete(S.kitDesigns).where(and(eq(S.kitDesigns.id, id), eq(S.kitDesigns.clubId, club.id)));
  refresh();
  redirect("/dashboard/kit");
}

/* ------------------------------------------------------------------------------------- orders */

const orderSchema = z.object({ design: z.string().uuid("Choose a design."), printer: z.string().uuid("Choose a printer."), neededBy: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/).default(""), note: z.string().trim().max(500).default("") });

export async function createOrder(_p: FormState, fd: FormData): Promise<FormState> {
  const { user, club } = await myClub();
  const values = vals(fd);
  const d = orderSchema.safeParse(values);
  if (!d.success) return { error: d.error.issues[0].message, values };
  const db = await getDb();
  const [design] = await db.select({ id: S.kitDesigns.id }).from(S.kitDesigns).where(and(eq(S.kitDesigns.id, d.data.design), eq(S.kitDesigns.clubId, club.id)));
  const [printer] = await db.select({ id: S.kitPrinters.id }).from(S.kitPrinters).where(and(eq(S.kitPrinters.id, d.data.printer), eq(S.kitPrinters.active, true)));
  if (!design || !printer) return { error: "Choose one of your designs and a listed printer.", values };
  const [o] = await db.insert(S.kitOrders).values({ clubId: club.id, designId: design.id, printerId: printer.id, createdBy: user.id, neededBy: d.data.neededBy || null, note: d.data.note || null, currency: club.currency ?? "ZMW" }).returning({ id: S.kitOrders.id });
  await db.insert(S.kitOrderEvents).values({ orderId: o.id, status: "draft", by: "club" });
  refresh();
  redirect(`/dashboard/kit/orders/${o.id}`);
}

export async function addLine(orderId: string, _p: FormState, fd: FormData): Promise<FormState> {
  const m = await myOrder(orderId);
  if (!m) return { error: "Order not found." };
  if (!editable(m.o.status)) return { error: "This order was already sent, so its shirts cannot change." };
  const values = vals(fd);
  const num = (values.number ?? "").trim();
  const line = { name: cleanName(values.name ?? "") || null, number: num === "" ? null : /^\d{1,2}$/.test(num) ? Number(num) : -1, size: values.size ?? "", quantity: Number(values.quantity || 1) };
  const err = lineProblem(line);
  if (err) return { error: err, values };
  await (await getDb()).insert(S.kitOrderLines).values({ orderId, ...line });
  refresh(orderId);
  return { values: { size: line.size, saved: String(Date.now()) } };
}

export async function removeLine(orderId: string, lineId: string) {
  const m = await myOrder(orderId);
  if (!m || !editable(m.o.status)) return;
  await (await getDb()).delete(S.kitOrderLines).where(and(eq(S.kitOrderLines.id, lineId), eq(S.kitOrderLines.orderId, orderId)));
  refresh(orderId);
}

/** Add one shirt for every first-team player not on the order yet, with surname and shirt number, in size M. */
export async function addSquad(orderId: string) {
  const m = await myOrder(orderId);
  if (!m || !editable(m.o.status)) return;
  const db = await getDb();
  const [players, lines] = await Promise.all([
    db.select({ name: S.players.name, number: S.players.shirtNumber }).from(S.players).where(and(eq(S.players.clubId, m.club.id), eq(S.players.team, "first"))),
    db.select({ name: S.kitOrderLines.name, number: S.kitOrderLines.number }).from(S.kitOrderLines).where(eq(S.kitOrderLines.orderId, orderId)),
  ]);
  const have = new Set(lines.map((l) => `${l.name}|${l.number}`));
  const add = players.map((p) => ({ orderId, name: backName(p.name) || null, number: p.number !== null && p.number >= 0 && p.number <= 99 ? p.number : null, size: "M", quantity: 1 }))
    .filter((l) => !have.has(`${l.name}|${l.number}`));
  if (add.length) await db.insert(S.kitOrderLines).values(add);
  refresh(orderId);
}

export async function setLineSize(orderId: string, lineId: string, size: string) {
  const m = await myOrder(orderId);
  if (!m || !editable(m.o.status) || lineProblem({ name: null, number: null, size, quantity: 1 })) return;
  await (await getDb()).update(S.kitOrderLines).set({ size }).where(and(eq(S.kitOrderLines.id, lineId), eq(S.kitOrderLines.orderId, orderId)));
  refresh(orderId);
}

export async function clubMove(orderId: string, to: Status): Promise<FormState> {
  const m = await myOrder(orderId);
  if (!m) return { error: "Order not found." };
  const err = await moveOrder(orderId, "club", to);
  refresh(orderId);
  return err ? { error: err } : {};
}

/* ------------------------------------------------------------------------------------ printer */

export async function printerMove(token: string, orderId: string, to: Status, _p: FormState, fd: FormData): Promise<FormState> {
  const p = await printerByToken(token);
  if (!p) return { error: "This link is not active." };
  const [o] = isId(orderId) ? await (await getDb()).select({ id: S.kitOrders.id, currency: S.kitOrders.currency }).from(S.kitOrders).where(and(eq(S.kitOrders.id, orderId), eq(S.kitOrders.printerId, p.id))) : [];
  if (!o) return { error: "Order not found." };
  const note = String(fd.get("note") ?? "").trim().slice(0, 500) || null;
  let quoteMinor: number | undefined;
  if (to === "quoted") {
    const q = parseMajor(String(fd.get("quote") ?? "").trim(), o.currency);
    if (!q || q <= 0) return { error: "Enter the total price for the whole order, like 4500 or 4500.00." };
    quoteMinor = q;
  }
  const err = await moveOrder(orderId, "printer", to, { note, quoteMinor });
  refresh(orderId);
  return err ? { error: err } : { values: { saved: String(Date.now()) } };
}

/* -------------------------------------------------------------------------------------- admin */

const printerSchema = z.object({
  name: z.string().trim().min(2, "Enter the print shop's name.").max(80), city: z.string().trim().max(60).default(""),
  country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "Use a 2-letter country code.").default("ZM"),
  email: z.union([z.literal(""), z.string().trim().email("Check the email.")]).default(""), phone: z.string().trim().max(30).default(""),
});

export async function addPrinter(_p: FormState, fd: FormData): Promise<FormState> {
  if (!(await requireAdmin())) return { error: "Only platform admins can do this." };
  const values = vals(fd);
  const d = printerSchema.safeParse(values);
  if (!d.success) return { error: d.error.issues[0].message, values };
  await (await getDb()).insert(S.kitPrinters).values({ ...d.data, city: d.data.city || null, email: d.data.email || null, phone: d.data.phone || null, token: randomBytes(24).toString("base64url") });
  revalidatePath("/admin/printers");
  return { values: { saved: String(Date.now()) } };
}

export async function setPrinter(id: string, change: "on" | "off" | "newlink") {
  if (!(await requireAdmin())) return;
  const db = await getDb();
  await db.update(S.kitPrinters).set(change === "newlink" ? { token: randomBytes(24).toString("base64url") } : { active: change === "on" }).where(eq(S.kitPrinters.id, id));
  revalidatePath("/admin/printers");
}

/* -------------------------------------------------------------------------------------- studio */

/** Objects a studio sheet may hold. Images must be this site's own uploads, so nothing is hot-linked. */
function studioProblem(o: unknown, depth = 0): string | null {
  if (depth > 6) return "The design is nested too deeply.";
  if (!o || typeof o !== "object") return "The design is damaged.";
  const x = o as { type?: unknown; src?: unknown; objects?: unknown };
  if (typeof x.src === "string" && !/^\/media\/[A-Za-z0-9._-]+$/.test(x.src.replace(/^https?:\/\/[^/]+/, ""))) return "Images must be uploaded here.";
  if (Array.isArray(x.objects)) { if (x.objects.length > 2500) return "The design has too many shapes."; for (const c of x.objects) { const e = studioProblem(c, depth + 1); if (e) return e; } }
  return null;
}

export async function saveStudio(id: string | null, input: { name: string; json: string; garment: string; neck: string; trim: string; previewKey: string | null }): Promise<{ id?: string; error?: string }> {
  const { club } = await myClub();
  const { garmentById, GARMENTS } = await import("@/lib/kit/garments");
  const name = input.name.trim().slice(0, 60);
  if (!name) return { error: "Give the design a name, like Home 2027." };
  if (input.json.length > 1_900_000) return { error: "The design is too large to save. Remove some shapes or images." };
  if (!GARMENTS.some((g) => g.id === input.garment)) return { error: "Choose a garment." };
  const g = garmentById(input.garment);
  if (!g.necks.includes(input.neck as never)) return { error: "Choose a neckline." };
  if (!/^#[0-9a-f]{6}$/i.test(input.trim)) return { error: "Trim colour must be like #112233." };
  if (input.previewKey && !/^[0-9a-f-]{36}\.(png|jpg|webp)$/.test(input.previewKey)) return { error: "Preview image is not valid." };
  let doc: unknown;
  try { doc = JSON.parse(input.json); } catch { return { error: "The design is damaged." }; }
  const bad = studioProblem(doc);
  if (bad) return { error: bad };
  const studio = { sheet: doc, garment: g.id, neck: input.neck, trim: input.trim };
  const db = await getDb();
  // The classic fields stay filled so older pages and the order sheet still work.
  const row = { name, engine: "studio", studio, garment: g.id, previewKey: input.previewKey, trim: input.trim, updatedAt: new Date() };
  if (id) {
    const done = await db.update(S.kitDesigns).set(row).where(and(eq(S.kitDesigns.id, id), eq(S.kitDesigns.clubId, club.id))).returning({ id: S.kitDesigns.id });
    if (!done.length) return { error: "Design not found." };
    refresh();
    return { id };
  }
  const [r] = await db.insert(S.kitDesigns).values({ ...row, clubId: club.id, primary: "#ffffff", secondary: "#ffffff", textColor: "#111111" }).returning({ id: S.kitDesigns.id });
  refresh();
  return { id: r.id };
}
