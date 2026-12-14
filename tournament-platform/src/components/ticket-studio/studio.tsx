"use client";

import "@/vendor/lumio/canvas-fonts";
import { CalendarDays, Check, CircleAlert, Eye, ExternalLink, LayoutTemplate, Palette, Save, ShieldCheck, Ticket } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { loadClubDesign, previewTicketDesign, publishTicketEvent, saveClubDesign, saveTicketDesign, unpublishTicketEvent, updateTicketEvent } from "@/app/actions/ticket-studio";
import type { FormState } from "@/app/actions/auth";
import { Editor, LUMIO_PANELS, type EditorPanel, type HeaderTools } from "@/vendor/lumio/editor/editor";
import { useEditor } from "@/vendor/lumio/editor/editor-context";
import { setDrag } from "@/vendor/lumio/editor/panels";
import { circle, rect, text as textBuilder } from "@/vendor/lumio/design/builders";
import type { DesignDoc, SerializedObject } from "@/vendor/lumio/design/types";
import { Button } from "@/vendor/lumio/ui/button";
import { Dialog } from "@/vendor/lumio/ui/dialog";
import { Input, Spinner } from "@/vendor/lumio/ui/input";
import {
  CREST_INITIALS_NAME, CREST_NAME, FIELDS, initials, placeCrest, publishProblem, QR_NAME, QR_SAMPLE, QR_SAMPLE_PX, TICKET_SIZES, type FieldKey,
} from "@/lib/ticket-studio-design";
import { shade, TEMPLATE_CATEGORIES, TICKET_TEMPLATES, templateDoc } from "@/lib/ticket-studio-design/templates";

/**
 * The ticket studio: the Lumio editor (forked into src/vendor/lumio) with the platform's ticket panels around it.
 * Clubs start from event-ready templates, drop in live ticket fields and the QR code, and publish to their website
 * and the public ticket marketplace.
 */

export type StudioEvent = {
  id: string; title: string; opponent: string; startsAt: string; venue: string; price: string; capacity: string;
  status: "draft" | "published"; sold: number; priceLabel: string; currency: string;
};
export type StudioClub = { name: string; slug: string; accent: string; logoUrl: string | null };

function imageSize(src: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error("Could not load the club logo"));
    img.src = src;
  });
}

/** A template or saved design in this club's colours, with its logo in the crest when the club has one. */
async function withLogo(doc: DesignDoc, club: StudioClub): Promise<DesignDoc> {
  if (!club.logoUrl) return doc;
  try {
    const size = await imageSize(club.logoUrl);
    return { ...doc, pages: doc.pages.map((p, i) => (i === 0 ? placeCrest(p, { src: club.logoUrl!, ...size }) : p)) };
  } catch {
    return doc;
  }
}

function PanelHeading({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wider text-ink-500 first:mt-0">{children}</h3>;
}

/* ------------------------------------------------------------------ templates */

function TemplatesPanel({ club, clubDesigns }: { club: StudioClub; clubDesigns: { id: string; name: string }[] }) {
  const { engine, state, notify } = useEditor();
  const [cat, setCat] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const list = TICKET_TEMPLATES.filter((t) => !cat || t.category === cat);
  const hasContent = state.layers.length > 0;

  async function apply(key: string, label: string, load: () => Promise<DesignDoc>) {
    if (hasContent && !confirm(`Start from “${label}”? It replaces the current ticket. You can undo.`)) return;
    setBusy(key);
    try {
      await engine.replaceDoc(await withLogo(await load(), club));
      notify(`Started from “${label}”`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not apply the template", "error");
    } finally {
      setBusy(null);
    }
  }

  const art = (id: string) => `/ticket-art/template/${id}?w=560&accent=${encodeURIComponent(club.accent)}&club=${encodeURIComponent(club.name)}`;
  return (
    <div>
      <p className="text-xs text-ink-500">Event-ready designs in your club colours. Every line, shape and photo stays editable, and the ticket details fill in by themselves.</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {[null, ...TEMPLATE_CATEGORIES].map((c) => (
          <button key={c ?? "all"} type="button" aria-pressed={cat === c} onClick={() => setCat(c)}
            className={`rounded-full px-2.5 py-1 text-xs ${cat === c ? "bg-ink-900 text-white" : "bg-ink-100 text-ink-700 hover:bg-ink-200"}`}>
            {c ?? "All"}
          </button>
        ))}
      </div>
      {clubDesigns.length > 0 && !cat && (
        <>
          <PanelHeading>Your club templates</PanelHeading>
          <ul className="grid gap-3">
            {clubDesigns.map((d) => (
              <li key={d.id}>
                <button type="button" disabled={!!busy} className="group block w-full text-left" onClick={() => apply(d.id, d.name, async () => {
                  const r = await loadClubDesign(d.id);
                  if (!r.ok) throw new Error(r.error);
                  return r.doc;
                })}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- server-rendered ticket preview */}
                  <img src={`/ticket-art/design/${d.id}?w=560`} alt="" loading="lazy" className="w-full rounded-lg bg-ink-100 ring-1 ring-ink-100 group-hover:ring-2 group-hover:ring-brand-500" />
                  <span className="mt-1 flex items-center gap-1.5 truncate text-xs text-ink-700">{busy === d.id && <Spinner size={12} />}{d.name}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <PanelHeading>Ticket templates</PanelHeading>
      <ul className="grid gap-3">
        {list.map((t) => (
          <li key={t.id}>
            <button type="button" disabled={!!busy} className="group block w-full text-left" onClick={() => apply(t.id, t.name, async () => templateDoc(t.id, { accent: club.accent, club: club.name }))}>
              {/* eslint-disable-next-line @next/next/no-img-element -- server-rendered ticket preview */}
              <img src={art(t.id)} alt="" loading="lazy" style={{ aspectRatio: `${t.width} / ${t.height}` }} className="w-full rounded-lg bg-ink-100 object-cover ring-1 ring-ink-100 group-hover:ring-2 group-hover:ring-brand-500" />
              <span className="mt-1 flex items-center justify-between gap-2 text-xs text-ink-700">
                <span className="flex items-center gap-1.5 truncate">{busy === t.id && <Spinner size={12} />}{t.name}</span>
                <span className="shrink-0 text-ink-400">{t.category}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ ticket details: fields, QR, crest, checks */

const FIELD_HINTS: Record<FieldKey, string> = {
  event: "The event name you entered", fixture: "Your club v the opponent", opponent: "The opponent", club: "Your club's name",
  date: "Sat, 14 Mar 2027", time: "15:00", venue: "Where it is played", price: "The ticket price",
  holder: "The buyer's name", seat: "Ticket 2 of 4", code: "Each ticket's own code",
};

function fieldLayer(key: FieldKey, w: number, h: number, fill = "#111111"): SerializedObject {
  const fs = Math.max(18, Math.round(Math.min(w, h) * (key === "event" || key === "fixture" ? 0.09 : 0.05)));
  const bw = Math.min(w * 0.6, fs * 14);
  return textBuilder(w / 2 - bw / 2, h / 2 - fs / 2, bw, `{{${key}}}`, { fontSize: fs, fontFamily: key === "event" || key === "fixture" ? "Bebas Neue" : "Inter", fontWeight: "bold", fill, name: FIELDS[key] });
}

function qrLayers(w: number, h: number): SerializedObject[] {
  const size = Math.round(Math.min(w, h) * 0.4), pad = Math.round(size * 0.06), s = size / QR_SAMPLE_PX;
  return [
    rect(w / 2 - size / 2 - pad, h / 2 - size / 2 - pad, size + pad * 2, size + pad * 2, "#ffffff", { radius: 16, name: "QR plate" }),
    { type: "Image", src: QR_SAMPLE, left: w / 2, top: h / 2, width: QR_SAMPLE_PX, height: QR_SAMPLE_PX, scaleX: s, scaleY: s, cropX: 0, cropY: 0, name: QR_NAME },
  ];
}

function crestLayers(w: number, h: number, club: StudioClub): SerializedObject[] {
  const r = Math.round(Math.min(w, h) * 0.1), fs = Math.round(r * 0.78);
  return [
    circle(w / 2, h / 2, r, club.accent, { name: CREST_NAME }),
    textBuilder(w / 2 - r, h / 2 - fs * 0.6, r * 2, initials(club.name), { fontSize: fs, fontFamily: "Oswald", fontWeight: "bold", fill: "#111111", align: "center", name: CREST_INITIALS_NAME }),
  ];
}

function DetailsPanel({ club }: { club: StudioClub }) {
  const { engine, state, notify } = useEditor();
  const doc = useMemo(() => engine.toDoc(), [engine, state.revision]); // eslint-disable-line react-hooks/exhaustive-deps
  const onFirstPage = state.activePage === 0;
  const problem = publishProblem({ engine: "lumio", doc });
  const hasQr = doc.pages[0].objects.some((o) => o.name === QR_NAME);
  const active = engine.canvas.getActiveObject();
  const selectedField = state.selection?.text && active && "text" in active && /\{\{\s*[a-z]+\s*\}\}/.test(String(active.text)) ? active : null;
  const lines = Number(selectedField?.maxLines ?? 1) || 1;

  // New fields take the colour most text on this ticket already uses, so they show on dark and light designs alike.
  const ink = () => {
    const n = new Map<string, number>();
    for (const o of engine.canvas.getObjects()) if ("text" in o && typeof o.fill === "string" && o.name !== QR_NAME) n.set(o.fill, (n.get(o.fill) ?? 0) + 1);
    return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "#111111";
  };
  const add = (objects: SerializedObject[]) => engine.addSerialized(objects).catch((err: unknown) => notify(err instanceof Error ? err.message : "Could not add", "error"));

  return (
    <div className="text-sm text-ink-700">
      <p className="text-xs text-ink-500">Drag a field onto the ticket, or click to add it. Fields show as <code className="rounded bg-ink-100 px-1">{"{{field}}"}</code> here and fill in with the real details on every ticket. Type them into any text, too.</p>
      <PanelHeading>Event details</PanelHeading>
      <div className="grid grid-cols-2 gap-2">
        {(Object.keys(FIELDS) as FieldKey[]).filter((k) => !["holder", "seat", "code"].includes(k)).map((k) => (
          <button key={k} type="button" draggable onDragStart={(e) => setDrag(e, { kind: "objects", objects: [fieldLayer(k, state.width, state.height, ink())] })}
            onClick={() => add([fieldLayer(k, state.width, state.height, ink())])} title={FIELD_HINTS[k]}
            className="rounded-lg bg-ink-50 px-3 py-2 text-left hover:bg-ink-100">
            <span className="block text-xs font-semibold text-ink-900">{FIELDS[k]}</span>
            <span className="block truncate text-[11px] text-ink-500">{FIELD_HINTS[k]}</span>
          </button>
        ))}
      </div>
      <PanelHeading>On each ticket</PanelHeading>
      <div className="grid grid-cols-2 gap-2">
        {(["holder", "seat", "code"] as FieldKey[]).map((k) => (
          <button key={k} type="button" draggable onDragStart={(e) => setDrag(e, { kind: "objects", objects: [fieldLayer(k, state.width, state.height, ink())] })}
            onClick={() => add([fieldLayer(k, state.width, state.height, ink())])} title={FIELD_HINTS[k]}
            className="rounded-lg bg-ink-50 px-3 py-2 text-left hover:bg-ink-100">
            <span className="block text-xs font-semibold text-ink-900">{FIELDS[k]}</span>
            <span className="block truncate text-[11px] text-ink-500">{FIELD_HINTS[k]}</span>
          </button>
        ))}
        {hasQr ? (
          <button type="button" onClick={() => { const qr = engine.canvas.getObjects().find((o) => o.name === QR_NAME); if (qr?.id) engine.selectLayer(qr.id, false); }}
            className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-left text-emerald-800 hover:bg-emerald-100" disabled={!onFirstPage}>
            <Check size={16} /><span><span className="block text-xs font-semibold">QR code</span><span className="block text-[11px]">On the ticket · select</span></span>
          </button>
        ) : (
          <button type="button" draggable onDragStart={(e) => setDrag(e, { kind: "objects", objects: qrLayers(state.width, state.height) })}
            onClick={() => add(qrLayers(state.width, state.height))} disabled={!onFirstPage}
            className="rounded-lg bg-brand-50 px-3 py-2 text-left text-brand-700 ring-1 ring-brand-200 hover:bg-brand-100">
            <span className="block text-xs font-semibold">Add QR code</span><span className="block text-[11px]">Scanned at the gate</span>
          </button>
        )}
      </div>
      <p className="mt-2 text-[11px] text-ink-500">The QR shows a sample here. Each ticket a fan receives carries a QR of its own code, which gets in once.</p>

      {selectedField && (
        <>
          <PanelHeading>Selected field</PanelHeading>
          <p className="text-xs text-ink-500">Long names step down in size to stay in the box. Let this text wrap onto more lines first:</p>
          <div className="mt-2 flex gap-1.5" role="group" aria-label="Lines before shrinking">
            {[1, 2, 3].map((n) => (
              <button key={n} type="button" aria-pressed={lines === n}
                onClick={() => { selectedField.set({ maxLines: n }); engine.commit(); }}
                className={`h-8 flex-1 rounded-md text-xs ${lines === n ? "bg-ink-900 text-white" : "bg-ink-100 hover:bg-ink-200"}`}>
                {n} {n === 1 ? "line" : "lines"}
              </button>
            ))}
          </div>
        </>
      )}

      <PanelHeading>Club crest</PanelHeading>
      <button type="button" draggable onDragStart={(e) => setDrag(e, club.logoUrl ? { kind: "image", url: club.logoUrl, name: CREST_NAME } : { kind: "objects", objects: crestLayers(state.width, state.height, club) })}
        onClick={() => (club.logoUrl ? engine.addImage(club.logoUrl, CREST_NAME).catch(() => notify("Could not add the logo", "error")) : add(crestLayers(state.width, state.height, club)))}
        className="flex w-full items-center gap-3 rounded-lg bg-ink-50 px-3 py-2 text-left hover:bg-ink-100">
        {club.logoUrl
          // eslint-disable-next-line @next/next/no-img-element -- club logo from the image store
          ? <img src={club.logoUrl} alt="" className="h-9 w-9 rounded-full bg-white object-contain" />
          : <span className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold" style={{ background: club.accent }}>{initials(club.name)}</span>}
        <span><span className="block text-xs font-semibold text-ink-900">{club.logoUrl ? "Add your logo" : "Add crest"}</span>
          <span className="block text-[11px] text-ink-500">{club.logoUrl ? "From your club profile" : "Your initials until you upload a logo in Branding"}</span></span>
      </button>

      <PanelHeading>Ready to sell?</PanelHeading>
      {!onFirstPage && <p className="mb-2 text-xs text-ink-500">Fans receive page 1. Other pages are for your own prints.</p>}
      {problem ? (
        <p className="flex gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-900"><CircleAlert size={16} className="shrink-0" />{problem}</p>
      ) : (
        <p className="flex gap-2 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-900"><ShieldCheck size={16} className="shrink-0" />The ticket has a scannable QR code. It can go on sale.</p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ club colours and logo */

function ClubPanel({ club }: { club: StudioClub }) {
  const { engine, state } = useEditor();
  const swatches = [club.accent, shade(club.accent, -0.35), shade(club.accent, -0.7), shade(club.accent, 0.55), "#0b0d12", "#ffffff", "#d9b45a", "#c62828"];
  const apply = (c: string) => (state.selection ? engine.updateSelection({ fill: c }) : engine.setBackground(c));
  return (
    <div className="text-sm text-ink-700">
      <p className="text-xs text-ink-500">Your club colours. With something selected they colour it; with nothing selected they colour the ticket background.</p>
      <PanelHeading>Colours</PanelHeading>
      <div className="grid grid-cols-4 gap-2">
        {swatches.map((c, i) => (
          <button key={`${c}-${i}`} type="button" onClick={() => apply(c)} aria-label={`Use ${c}`} title={c}
            className="aspect-square rounded-lg ring-1 ring-inset ring-black/10" style={{ background: c }} />
        ))}
      </div>
      <PanelHeading>Logo</PanelHeading>
      {club.logoUrl ? (
        <button type="button" draggable onDragStart={(e) => setDrag(e, { kind: "image", url: club.logoUrl!, name: CREST_NAME })} onClick={() => engine.addImage(club.logoUrl!, CREST_NAME)}
          className="flex w-full items-center justify-center rounded-lg bg-ink-50 p-4 hover:bg-ink-100">
          {/* eslint-disable-next-line @next/next/no-img-element -- club logo from the image store */}
          <img src={club.logoUrl} alt={`${club.name} logo`} className="max-h-24" />
        </button>
      ) : (
        <p className="text-xs text-ink-500">Upload your club logo under <Link href="/dashboard/site/branding" className="font-semibold text-brand-700 underline">Website, Branding</Link>. Templates then show it in the crest.</p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ event details */

function EventPanel({ event }: { event: StudioEvent }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<FormState, FormData>(updateTicketEvent.bind(null, event.id), {});
  const { notify } = useEditor();
  useEffect(() => {
    if (state?.values?.saved) { notify("Event details saved"); router.refresh(); }
    if (state?.error) notify(state?.error, "error");
  }, [state, notify, router]);
  const field = (label: string, name: keyof StudioEvent, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block text-xs font-medium text-ink-700">
      {label}
      <Input name={name} defaultValue={String(state?.values?.[name] ?? event[name])} className="mt-1" {...props} />
    </label>
  );
  return (
    <form action={action} className="space-y-3">
      <p className="text-xs text-ink-500">What the ticket fields show. Changes apply to every ticket, including ones already issued; their codes stay the same.</p>
      {field("Match or event", "title", { required: true, maxLength: 120 })}
      {field("Opponent", "opponent", { maxLength: 80 })}
      {field("Date and kick-off", "startsAt", { type: "datetime-local", required: true })}
      {field("Venue", "venue", { maxLength: 120 })}
      <div className="grid grid-cols-2 gap-2">
        {field(`Price (${event.currency})`, "price", { required: true, inputMode: "decimal" })}
        {field("Capacity", "capacity", { inputMode: "numeric", placeholder: "No limit" })}
      </div>
      <Button type="submit" className="w-full" disabled={pending}>{pending && <Spinner />} Save details</Button>
    </form>
  );
}

/* ------------------------------------------------------------------ header: preview, template, publish */

function StudioActions({ tools, event, club }: { tools: HeaderTools; event: StudioEvent; club: StudioClub }) {
  const router = useRouter();
  const [status, setStatus] = useState(event.status);
  const [dialog, setDialog] = useState<"preview" | "template" | null>(null);
  const [preview, setPreview] = useState<{ src?: string; error?: string } | null>(null);
  const [name, setName] = useState("");
  const [pending, start] = useTransition();
  const notify = useCallback((m: string, tone?: "info" | "error") => tools.ctx?.notify(m, tone), [tools.ctx]);
  const design = () => ({ engine: "lumio" as const, doc: tools.engine!.toDoc() });

  function openPreview() {
    setDialog("preview");
    setPreview(null);
    start(async () => {
      const r = await previewTicketDesign(event.id, design());
      setPreview(r.ok ? { src: r.src } : { error: r.error });
    });
  }

  function publish() {
    start(async () => {
      if (!(await tools.saveNow())) { notify("Save the design first. Check your connection and try again.", "error"); return; }
      const r = await publishTicketEvent(event.id);
      if (!r.ok) { notify(r.error, "error"); return; }
      setStatus("published");
      notify("Published: on sale on your website and the ticket marketplace");
      router.refresh();
    });
  }

  function unpublish() {
    if (!confirm("Take this ticket off sale? Tickets already issued stay valid at the gate.")) return;
    start(async () => {
      const r = await unpublishTicketEvent(event.id);
      if (!r.ok) { notify(r.error, "error"); return; }
      setStatus("draft");
      notify("Taken off sale");
      router.refresh();
    });
  }

  function keepTemplate() {
    start(async () => {
      const r = await saveClubDesign(name, design());
      if (!r.ok) { notify(r.error, "error"); return; }
      setDialog(null);
      setName("");
      notify("Saved to your club templates");
      router.refresh();
    });
  }

  const disabled = !tools.engine || pending;
  return (
    <>
      <span className={`ml-1 hidden rounded-full px-2.5 py-1 text-xs font-semibold lg:inline ${status === "published" ? "bg-emerald-400/20 text-emerald-200" : "bg-white/10 text-white/80"}`}>
        {status === "published" ? "On sale" : "Draft"}
      </span>
      <Button size="sm" variant="glass" className="ml-1" onClick={() => setDialog("template")} disabled={disabled} title="Save as a club template">
        <Save size={15} /> <span className="hidden xl:inline">Save as template</span>
      </Button>
      <Button size="sm" variant="glass" onClick={openPreview} disabled={disabled}>
        <Eye size={15} /> <span className="hidden sm:inline">Preview</span>
      </Button>
      {status === "published" ? (
        <>
          <Link href={`/clubs/${club.slug}/tickets/${event.id}`} target="_blank" className="hidden h-8 items-center gap-1.5 rounded-lg bg-white/15 px-3 text-sm text-white hover:bg-white/25 md:inline-flex">
            <ExternalLink size={15} /> On your site
          </Link>
          <Button size="sm" variant="light" onClick={unpublish} disabled={disabled}>Take off sale</Button>
        </>
      ) : (
        <Button size="sm" variant="light" onClick={publish} disabled={disabled}>
          {pending ? <Spinner /> : <Ticket size={15} className="max-sm:hidden" />} Publish
        </Button>
      )}
      <Dialog open={dialog === "preview"} onClose={() => setDialog(null)} title="Preview" width="max-w-4xl">
        <p className="text-sm text-ink-500">How fans receive this ticket, with your event&apos;s details. Each issued ticket shows the buyer&apos;s name, its number and its own QR code.</p>
        <div className="mt-4 flex min-h-40 items-center justify-center rounded-xl bg-ink-100 p-3">
          {preview?.src
            // eslint-disable-next-line @next/next/no-img-element -- server-rendered preview
            ? <img src={preview.src} alt="Ticket preview" className="max-h-[70vh] w-auto rounded-lg shadow-panel" />
            : preview?.error ? <p role="alert" className="text-sm text-danger-600">{preview.error}</p> : <Spinner size={24} className="text-brand-600" />}
        </div>
      </Dialog>
      <Dialog open={dialog === "template"} onClose={() => setDialog(null)} title="Save as a club template">
        <p className="text-sm text-ink-500">Start future tickets from this design. It keeps the fields, so each event fills in its own details.</p>
        <form onSubmit={(e) => { e.preventDefault(); keepTemplate(); }} className="mt-4 flex gap-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Home league match" aria-label="Template name" maxLength={60} required minLength={2} />
          <Button type="submit" disabled={pending || name.trim().length < 2}>{pending && <Spinner />} Save</Button>
        </form>
      </Dialog>
    </>
  );
}

/* ------------------------------------------------------------------ the studio */

export default function TicketStudio({ event, club, doc, clubDesigns }: { event: StudioEvent; club: StudioClub; doc: DesignDoc; clubDesigns: { id: string; name: string }[] }) {
  const save = useCallback(async (next: DesignDoc) => {
    const r = await saveTicketDesign(event.id, { engine: "lumio", doc: next });
    return r.ok ? { ok: true as const } : { error: r.error };
  }, [event.id]);

  const panels: EditorPanel[] = useMemo(() => [
    { id: "templates", label: "Templates", icon: LayoutTemplate, render: () => <TemplatesPanel club={club} clubDesigns={clubDesigns} /> },
    { id: "details", label: "Ticket details", icon: Ticket, render: () => <DetailsPanel club={club} /> },
    LUMIO_PANELS.elements,
    LUMIO_PANELS.text,
    LUMIO_PANELS.uploads,
    { id: "club", label: "Club", icon: Palette, render: () => <ClubPanel club={club} /> },
    LUMIO_PANELS.background,
    LUMIO_PANELS.layers,
    { id: "event", label: "Event", icon: CalendarDays, render: () => <EventPanel event={event} /> },
  ], [club, clubDesigns, event]);

  return (
    <Editor
      design={{ id: event.id, title: event.title, doc }}
      onSave={save}
      panels={panels}
      initialPanel="templates"
      back={{ href: `/dashboard/tickets/${event.id}`, label: "Done" }}
      subtitle={`${event.priceLabel} · ${event.sold} sold${event.capacity ? ` of ${event.capacity}` : ""}`}
      sizes={TICKET_SIZES.map((s) => ({ id: s.id, name: s.name, width: s.width, height: s.height }))}
      headerActions={(tools) => <StudioActions tools={tools} event={event} club={club} />}
    />
  );
}
