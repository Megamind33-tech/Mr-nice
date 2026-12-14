"use client";

import { Eye, EyeOff, GripVertical, Image as ImageIcon, Lock, Trash2, Unlock, Upload as UploadIcon, Wallpaper } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FONTS } from "@/vendor/lumio/design/fonts";
import { mapDesignUploadUrls, type SerializedObject } from "@/vendor/lumio/design/types";
import { Button } from "@/vendor/lumio/ui/button";
import { Input, Spinner } from "@/vendor/lumio/ui/input";
import { ColorPicker } from "./color-picker";
import { useEditor } from "./editor-context";
import { FONT_COMBOS, GRADIENTS, LINES, SHAPES, TEXT_PRESETS } from "./elements";
import { backgroundCss } from "./fabric-setup";
import { ACCEPTED_IMAGE_TYPES, onUploaded, uploadImage, type Upload } from "./uploads";

export const DRAG_MIME = "application/x-lumio-element";

export type DragPayload =
  | { kind: "shape" | "line" | "text"; id: string }
  | { kind: "image"; url: string; name: string }
  // Platform addition: ready-made layers from host panels (ticket fields, QR code, crest).
  | { kind: "objects"; objects: SerializedObject[] };

export function setDrag(e: React.DragEvent, payload: DragPayload) {
  e.dataTransfer.setData(DRAG_MIME, JSON.stringify(payload));
  e.dataTransfer.effectAllowed = "copy";
}

function PanelHeading({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-2 mt-5 text-xs font-semibold uppercase tracking-wider text-ink-500 first:mt-0">{children}</h3>;
}

export function ElementsPanel() {
  const { engine, state } = useEditor();
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const shapes = SHAPES.filter((s) => !query || s.label.toLowerCase().includes(query));
  const lines = LINES.filter((s) => !query || s.label.toLowerCase().includes(query));
  return (
    <div>
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search elements" aria-label="Search elements" />
      <PanelHeading>Shapes</PanelHeading>
      <div className="grid grid-cols-4 gap-2">
        {shapes.map((s) => (
          <button
            key={s.id}
            type="button"
            draggable
            onDragStart={(e) => setDrag(e, { kind: "shape", id: s.id })}
            onClick={() => engine.addSerialized([s.build(state.width, state.height)])}
            className="flex aspect-square items-center justify-center rounded-lg bg-ink-50 p-3 hover:bg-ink-100"
            aria-label={`Add ${s.label}`}
            title={s.label}
          >
            <svg viewBox="0 0 100 100" className="h-full w-full fill-ink-700" aria-hidden="true">
              <path d={s.preview} />
            </svg>
          </button>
        ))}
      </div>
      <PanelHeading>Lines</PanelHeading>
      <div className="grid grid-cols-4 gap-2">
        {lines.map((s) => (
          <button
            key={s.id}
            type="button"
            draggable
            onDragStart={(e) => setDrag(e, { kind: "line", id: s.id })}
            onClick={() => engine.addSerialized([s.build(state.width, state.height)])}
            className="flex aspect-square items-center justify-center rounded-lg bg-ink-50 p-3 hover:bg-ink-100"
            aria-label={`Add ${s.label}`}
            title={s.label}
          >
            <svg viewBox="0 0 100 100" className="h-full w-full stroke-ink-700" aria-hidden="true">
              <path d={s.preview} strokeWidth="6" strokeLinecap="round" strokeDasharray={s.id === "dashed" ? "14 10" : undefined} />
            </svg>
          </button>
        ))}
      </div>
    </div>
  );
}

export function TextPanel() {
  const { engine, state } = useEditor();
  return (
    <div>
      <div className="space-y-2">
        {TEXT_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            draggable
            onDragStart={(e) => setDrag(e, { kind: "text", id: p.id })}
            onClick={() => engine.addSerialized([p.build(state.width, state.height)])}
            className={`block w-full rounded-lg bg-ink-50 px-4 py-3 text-left text-ink-900 hover:bg-ink-100 ${p.className}`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <PanelHeading>Font combinations</PanelHeading>
      <div className="grid grid-cols-2 gap-2">
        {FONT_COMBOS.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => engine.addSerialized(c.build(state.width, state.height))}
            className="rounded-lg bg-ink-50 px-3 py-4 text-center hover:bg-ink-100"
            title={c.label}
          >
            <span className="block truncate text-xl font-bold" style={{ fontFamily: `"${c.heading}"` }}>
              Big idea
            </span>
            <span className="block truncate text-xs text-ink-500" style={{ fontFamily: `"${c.body}"` }}>
              Supporting line
            </span>
          </button>
        ))}
      </div>
      <PanelHeading>Fonts</PanelHeading>
      <ul className="space-y-1 text-sm text-ink-700">
        {FONTS.map((f) => (
          <li key={f.family} className="flex justify-between rounded px-2 py-1" style={{ fontFamily: `"${f.family}"` }}>
            {f.family}
            <span className="font-sans text-xs text-ink-400">{f.category}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function UploadsPanel() {
  const { engine, notify } = useEditor();
  // Adapted: start from the images already used in this design; new uploads join the list as they finish.
  const [uploads, setUploads] = useState<Upload[] | null>(() => {
    const seen = new Map<string, Upload>();
    mapDesignUploadUrls(engine.toDoc(), (url) => {
      if (!seen.has(url)) seen.set(url, { id: url.slice(7), name: "Image in this design", mime: "", size: 0, width: null, height: null, url, createdAt: 0 });
      return url;
    });
    return [...seen.values()];
  });
  const [busy, setBusy] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return onUploaded((u) => setUploads((list) => (list && !list.some((x) => x.id === u.id) ? [u, ...list] : list)));
  }, [engine]);

  async function handleFiles(files: FileList | null) {
    if (!files) return;
    for (const file of Array.from(files)) {
      setBusy((b) => b + 1);
      try {
        if (file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg")) {
          const { importSvg } = await import("./svg-import");
          await engine.addSerialized(await importSvg(file, engine.size));
          notify("SVG imported as editable layers");
        } else {
          await uploadImage(file);
        }
      } catch (err) {
        notify(err instanceof Error ? err.message : "Upload failed", "error");
      } finally {
        setBusy((b) => b - 1);
      }
    }
  }

  return (
    <div>
      <input ref={input} type="file" accept={[...ACCEPTED_IMAGE_TYPES, "image/svg+xml", ".svg"].join(",")} multiple hidden onChange={(e) => { void handleFiles(e.target.files); e.target.value = ""; }} />
      <Button className="w-full" onClick={() => input.current?.click()} disabled={busy > 0}>
        {busy > 0 ? <Spinner /> : <UploadIcon size={16} />} {busy > 0 ? "Uploading…" : "Upload images"}
      </Button>
      <p className="mt-2 text-xs text-ink-500">PNG, JPEG or WebP up to 6 MB. Plain SVG up to 2 MB imports directly as editable shape and text layers. You can also drop files onto the canvas.</p>
      {uploads === null ? (
        <div className="mt-6 flex justify-center text-brand-600">
          <Spinner size={22} />
        </div>
      ) : uploads.length === 0 ? (
        <div className="mt-8 text-center text-sm text-ink-500">
          <ImageIcon className="mx-auto mb-2 text-ink-300" size={32} />
          No uploads yet
        </div>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-2">
          {uploads.map((u) => (
            <li key={u.id} className="group relative">
              <button
                type="button"
                draggable
                onDragStart={(e) => setDrag(e, { kind: "image", url: u.url, name: u.name })}
                onClick={() => engine.addImage(u.url, u.name).catch(() => notify("Could not add image", "error"))}
                className="block aspect-square w-full overflow-hidden rounded-lg bg-ink-100"
                title={`Add ${u.name}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- user upload served by the API */}
                <img src={u.url} alt={u.name} className="h-full w-full object-cover" loading="lazy" />
              </button>
              <div className="absolute right-1 top-1 flex gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                <button
                  type="button"
                  title="Set as background"
                  aria-label={`Set ${u.name} as background`}
                  onClick={() => engine.setBackgroundImage(u.url).catch(() => notify("Could not set background", "error"))}
                  className="rounded-md bg-white/90 p-1 text-ink-700 shadow hover:bg-white"
                >
                  <Wallpaper size={14} />
                </button>
                <button
                  type="button"
                  title="Remove from this list"
                  aria-label={`Remove ${u.name} from this list`}
                  onClick={() => setUploads((l) => l?.filter((x) => x.id !== u.id) ?? null)}
                  className="rounded-md bg-white/90 p-1 text-danger-600 shadow hover:bg-white"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function BackgroundPanel() {
  const { engine, state } = useEditor();
  const bg = state.pages[state.activePage]?.background ?? "#ffffff";
  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <span className="h-10 w-10 rounded-lg ring-1 ring-ink-200" style={{ background: backgroundCss(bg) }} />
        <span className="text-sm text-ink-700">Page {state.activePage + 1} background</span>
      </div>
      <PanelHeading>Solid colors</PanelHeading>
      <ColorPicker value={typeof bg === "string" ? bg : null} onChange={(c) => engine.setBackground(c)} />
      <PanelHeading>Gradients</PanelHeading>
      <div className="grid grid-cols-4 gap-2">
        {GRADIENTS.map((g, i) => {
          const value = { type: "linear" as const, angle: g.angle, stops: g.stops.map((color, j) => ({ offset: j / (g.stops.length - 1), color })) };
          return (
            <button
              key={i}
              type="button"
              aria-label={`Gradient ${g.stops.join(" to ")}`}
              onClick={() => engine.setBackground(value)}
              className="aspect-square rounded-lg ring-1 ring-inset ring-black/10"
              style={{ background: backgroundCss(value) }}
            />
          );
        })}
      </div>
      <p className="mt-4 text-xs text-ink-500">To use a photo as the background, open Uploads and choose “Set as background”.</p>
    </div>
  );
}

export function LayersPanel() {
  const { engine, state } = useEditor();
  const [editing, setEditing] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  if (!state.layers.length) return <p className="mt-8 text-center text-sm text-ink-500">This page has no elements yet.</p>;
  return (
    <ul className="space-y-1" aria-label="Layers, top first">
      {state.layers.map((layer, index) => (
        <li
          key={layer.id}
          draggable={editing !== layer.id}
          onDragStart={(e) => {
            setDragId(layer.id);
            e.dataTransfer.effectAllowed = "move";
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (dragId && dragId !== layer.id) engine.moveLayer(dragId, index);
            setDragId(null);
          }}
          className={`group flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-sm ${layer.selected ? "bg-brand-50 ring-1 ring-brand-200" : "hover:bg-ink-50"} ${dragId === layer.id ? "opacity-50" : ""}`}
        >
          <GripVertical size={14} className="shrink-0 cursor-grab text-ink-300" aria-hidden="true" />
          {editing === layer.id ? (
            <input
              autoFocus
              defaultValue={layer.name}
              aria-label="Layer name"
              className="h-7 min-w-0 flex-1 rounded border border-brand-500 px-1.5 text-sm"
              onBlur={(e) => {
                engine.renameLayer(layer.id, e.target.value);
                setEditing(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                if (e.key === "Escape") setEditing(null);
              }}
            />
          ) : (
            <button
              type="button"
              className={`min-w-0 flex-1 truncate py-1 text-left ${layer.visible ? "text-ink-800" : "text-ink-400"}`}
              onClick={(e) => engine.selectLayer(layer.id, e.shiftKey || e.metaKey || e.ctrlKey)}
              onDoubleClick={() => setEditing(layer.id)}
              title="Click to select, double-click to rename, drag to reorder"
            >
              {layer.name}
              <span className="ml-1.5 text-xs text-ink-400">{layer.type}</span>
            </button>
          )}
          <button type="button" onClick={() => engine.toggleLayerLock(layer.id)} aria-label={layer.locked ? "Unlock layer" : "Lock layer"} title={layer.locked ? "Unlock" : "Lock"} className={`rounded p-1 hover:bg-ink-100 ${layer.locked ? "text-brand-700" : "text-ink-400 opacity-0 group-hover:opacity-100 focus:opacity-100"}`}>
            {layer.locked ? <Lock size={14} /> : <Unlock size={14} />}
          </button>
          <button type="button" onClick={() => engine.toggleLayerVisibility(layer.id)} aria-label={layer.visible ? "Hide layer" : "Show layer"} title={layer.visible ? "Hide" : "Show"} className={`rounded p-1 hover:bg-ink-100 ${layer.visible ? "text-ink-400 opacity-0 group-hover:opacity-100 focus:opacity-100" : "text-ink-700"}`}>
            {layer.visible ? <Eye size={14} /> : <EyeOff size={14} />}
          </button>
        </li>
      ))}
    </ul>
  );
}
