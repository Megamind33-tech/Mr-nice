"use client";

import { ArrowLeft, Check, CircleAlert, CloudUpload, Download, Keyboard, Layers, PaintBucket, Redo2, Scaling, Shapes, Type, Undo2, Upload as UploadIcon, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { DesignDoc } from "@/vendor/lumio/design/types";
import { Button, IconButton } from "@/vendor/lumio/ui/button";
import { Spinner } from "@/vendor/lumio/ui/input";
import { ContextToolbar } from "./context-toolbar";
import { DownloadDialog, ResizeDialog, ShortcutsDialog } from "./dialogs";
import { EditorContext, type EditorContextValue } from "./editor-context";
import { LINES, SHAPES, TEXT_PRESETS } from "./elements";
import { EditorEngine, type EngineState } from "./engine";
import { BackgroundPanel, DRAG_MIME, ElementsPanel, LayersPanel, TextPanel, UploadsPanel, type DragPayload } from "./panels";
import { PageStrip } from "./page-strip";
import { useShortcuts } from "./use-shortcuts";
import { uploadImage } from "./uploads";
import { text as textBuilder } from "@/vendor/lumio/design/builders";

/*
 * Adapted from Lumio's editor for the platform: the host supplies how a design is saved, which side panels appear
 * (its own next to Lumio's), header actions and the sizes offered when resizing. Lumio's account features that
 * live on its own server (presence, version history, share links, brand kit, AI studio, bulk create) are not part
 * of this fork.
 */

export type EditorDesign = { id: string; title: string; doc: DesignDoc };
export type SaveResult = { ok: true } | { ok?: false; error: string };
export type EditorPanel = { id: string; label: string; icon: LucideIcon; render: () => ReactNode };
export type HeaderTools = { saveNow: () => Promise<boolean>; status: SaveStatus; engine: EditorEngine | null; ctx: EditorContextValue | null };

/** Lumio's own panels, for hosts to place among theirs. */
export const LUMIO_PANELS: Record<"elements" | "text" | "uploads" | "background" | "layers", EditorPanel> = {
  elements: { id: "elements", label: "Elements", icon: Shapes, render: () => <ElementsPanel /> },
  text: { id: "text", label: "Text", icon: Type, render: () => <TextPanel /> },
  uploads: { id: "uploads", label: "Uploads", icon: UploadIcon, render: () => <UploadsPanel /> },
  background: { id: "background", label: "Background", icon: PaintBucket, render: () => <BackgroundPanel /> },
  layers: { id: "layers", label: "Layers", icon: Layers, render: () => <LayersPanel /> },
};

export type SaveStatus = "saved" | "saving" | "unsaved" | "error";
type Toast = { id: number; message: string; tone: "info" | "error" };

const CLIPBOARD_MARKER = "lumio-clipboard:";

const EMPTY_STATE: EngineState = {
  ready: false,
  width: 1,
  height: 1,
  zoom: 1,
  activePage: 0,
  pages: [],
  selection: null,
  layers: [],
  canUndo: false,
  canRedo: false,
  revision: 0,
};

export function Editor({ design, onSave, panels, initialPanel, back, subtitle, headerActions, sizes }: {
  design: EditorDesign;
  onSave: (doc: DesignDoc) => Promise<SaveResult>;
  panels: EditorPanel[];
  initialPanel?: string;
  back: { href: string; label: string };
  subtitle?: ReactNode;
  headerActions?: (tools: HeaderTools) => ReactNode;
  sizes?: { id: string; name: string; width: number; height: number }[];
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [engine, setEngine] = useState<EditorEngine | null>(null);
  const title = design.title;
  const [panel, setPanel] = useState<string | null>(initialPanel ?? panels[0]?.id ?? null);
  const [dialog, setDialog] = useState<"download" | "resize" | "shortcuts" | null>(null);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [panning, setPanning] = useState(false);
  const [dropActive, setDropActive] = useState(false);

  const notify = useCallback((message: string, tone: "info" | "error" = "info") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, message, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === "error" ? 6000 : 3000);
  }, []);

  // ------------------------------------------------------------ autosave
  const save = useRef({
    dirty: false,
    saving: false,
    failures: 0,
    timer: 0 as unknown as ReturnType<typeof setTimeout>,
  });
  const engineRef = useRef<EditorEngine | null>(null);
  const saveNowRef = useRef<() => Promise<boolean>>(async () => false);

  const saveNow = useCallback(async (): Promise<boolean> => {
    const s = save.current;
    const eng = engineRef.current;
    clearTimeout(s.timer);
    if (!eng) return false;
    if (s.saving) {
      // A save is in flight; the finally-block reschedules if more changes arrived.
      return new Promise((resolve) => setTimeout(() => resolve(saveNowRef.current()), 300));
    }
    if (!s.dirty) return true;
    s.saving = true;
    s.dirty = false;
    setStatus("saving");
    try {
      const res = await onSave(eng.toDoc());
      if (!res.ok) throw new Error(res.error);
      s.failures = 0;
      setStatus(s.dirty ? "unsaved" : "saved");
      return true;
    } catch (err) {
      s.dirty = true;
      s.failures++;
      setStatus("error");
      if (s.failures === 1) notify(err instanceof Error ? `Couldn't save: ${err.message}` : "Couldn't save", "error");
      return false;
    } finally {
      s.saving = false;
      // Back off while the server is unreachable.
      if (s.dirty) s.timer = setTimeout(() => void saveNowRef.current(), s.failures ? Math.min(30_000, 2000 * 2 ** s.failures) : 1500);
    }
  }, [onSave, notify]);

  useEffect(() => {
    saveNowRef.current = saveNow;
  }, [saveNow]);

  const onDocChange = useCallback(() => {
    const s = save.current;
    s.dirty = true;
    setStatus((st) => (st === "saving" ? st : "unsaved"));
    clearTimeout(s.timer);
    s.timer = setTimeout(() => void saveNow(), 1200);
  }, [saveNow]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (save.current.dirty || save.current.saving) e.preventDefault();
    };
    const onHide = () => {
      if (document.visibilityState === "hidden" && save.current.dirty) void saveNow();
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [saveNow]);

  // ------------------------------------------------------------ engine lifecycle
  // While true, the page refits whenever the workspace changes size; any manual zoom turns it off.
  const autoFit = useRef(true);
  const fit = useCallback((eng: EditorEngine | null = engineRef.current) => {
    const el = scrollRef.current;
    if (!eng || !el) return;
    autoFit.current = true;
    const inner = el.firstElementChild as HTMLElement | null;
    const pad = inner ? parseFloat(getComputedStyle(inner).paddingLeft) || 0 : 0;
    eng.setZoom(eng.fitZoom(el.clientWidth, el.clientHeight, pad + 8));
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      if (autoFit.current) fit();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const el = document.createElement("canvas");
    host.appendChild(el);
    const eng = new EditorEngine(el, design.doc, () => onDocChange());
    engineRef.current = eng;
    (window as unknown as { __ticketStudio?: EditorEngine }).__ticketStudio = eng;
    fit(eng);
    let cancelled = false;
    eng.init().then(() => {
      if (!cancelled) setEngine(eng);
    });
    return () => {
      cancelled = true;
      engineRef.current = null;
      eng.dispose();
      host.replaceChildren();
    };
    // The editor mounts once per design; later doc changes flow through the engine.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [design.id]);

  const subscribe = useCallback((cb: () => void) => (engine ? engine.subscribe(cb) : () => undefined), [engine]);
  const state = useSyncExternalStore(subscribe, () => engine?.getState() ?? EMPTY_STATE, () => EMPTY_STATE);

  // Refit when the design is resized.
  const lastSize = useRef(`${design.doc.width}x${design.doc.height}`);
  useEffect(() => {
    const key = `${state.width}x${state.height}`;
    if (state.ready && key !== lastSize.current) {
      lastSize.current = key;
      fit();
    }
  }, [state.width, state.height, state.ready, fit]);

  // ------------------------------------------------------------ zoom & pan
  const zoomAround = useCallback((nextZoom: number, clientX: number, clientY: number) => {
    const eng = engineRef.current;
    const scroller = scrollRef.current;
    const host = hostRef.current;
    if (!eng || !scroller || !host) return;
    autoFit.current = false;
    const before = host.getBoundingClientRect();
    const z = eng.getZoom();
    const sx = (clientX - before.left) / z;
    const sy = (clientY - before.top) / z;
    eng.setZoom(nextZoom);
    requestAnimationFrame(() => {
      const after = host.getBoundingClientRect();
      const nz = eng.getZoom();
      scroller.scrollLeft += after.left - (clientX - sx * nz);
      scroller.scrollTop += after.top - (clientY - sy * nz);
    });
  }, []);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      const eng = engineRef.current;
      if (!eng) return;
      zoomAround(eng.getZoom() * Math.exp(-e.deltaY * 0.0025), e.clientX, e.clientY);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAround]);

  const panStart = useRef<{ x: number; y: number; left: number; top: number } | null>(null);

  // ------------------------------------------------------------ adding content
  const addImageFiles = useCallback(
    async (files: File[], at?: { x: number; y: number }) => {
      const eng = engineRef.current;
      if (!eng) return;
      for (const file of files) {
        try {
          if (file.type === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg")) {
            const { importSvg } = await import("./svg-import");
            await eng.addSerialized(await importSvg(file, eng.size, at));
            notify("SVG imported as editable layers");
            continue;
          }
          const upload = await uploadImage(file);
          await eng.addImage(upload.url, upload.name, at);
        } catch (err) {
          notify(err instanceof Error ? err.message : "Upload failed", "error");
        }
      }
    },
    [notify],
  );

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDropActive(false);
    const eng = engineRef.current;
    if (!eng) return;
    const at = eng.clientToScene(e.clientX, e.clientY);
    const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith("image/") || f.name.toLowerCase().endsWith(".svg"));
    if (files.length) {
      void addImageFiles(files, at);
      return;
    }
    const raw = e.dataTransfer.getData(DRAG_MIME);
    if (!raw) return;
    const payload = JSON.parse(raw) as DragPayload;
    const { width, height } = eng.size;
    if (payload.kind === "image") {
      void eng.addImage(payload.url, payload.name, at).catch(() => notify("Could not add image", "error"));
      return;
    }
    if (payload.kind === "objects") {
      void eng.addSerialized(payload.objects, at).catch((err: unknown) => notify(err instanceof Error ? err.message : "Could not add", "error"));
      return;
    }
    const source = payload.kind === "shape" ? SHAPES : payload.kind === "line" ? LINES : TEXT_PRESETS;
    const item = source.find((s) => s.id === payload.id);
    if (item) void eng.addSerialized([item.build(width, height)], at);
  }

  // System clipboard: our own copies carry a marker; images upload; plain text becomes a text box.
  useEffect(() => {
    const isFormField = (t: EventTarget | null) =>
      t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "SELECT"].includes(t.tagName) || (t.tagName === "TEXTAREA" && !t.closest(".canvas-container")));
    const onCopy = (e: ClipboardEvent) => {
      const eng = engineRef.current;
      if (!eng || isFormField(e.target) || eng.isEditingText()) return;
      if (eng.copy()) {
        e.preventDefault();
        e.clipboardData?.setData("text/plain", CLIPBOARD_MARKER + Date.now());
        if (e.type === "cut") eng.deleteSelection();
      }
    };
    const onPaste = (e: ClipboardEvent) => {
      const eng = engineRef.current;
      if (!eng || isFormField(e.target) || eng.isEditingText()) return;
      const data = e.clipboardData;
      if (!data) return;
      const files = Array.from(data.files).filter((f) => f.type.startsWith("image/"));
      const txt = data.getData("text/plain");
      e.preventDefault();
      if (files.length) void addImageFiles(files);
      else if (txt.startsWith(CLIPBOARD_MARKER) || (!txt && eng.hasClipboard())) void eng.paste();
      else if (txt.trim()) {
        const { width, height } = eng.size;
        const fs = Math.max(12, Math.round(Math.min(width, height) * 0.04));
        void eng.addSerialized([textBuilder(width * 0.15, height / 2 - fs / 2, width * 0.7, txt.slice(0, 5000), { fontSize: fs, align: "center" })]);
      }
    };
    document.addEventListener("copy", onCopy);
    document.addEventListener("cut", onCopy);
    document.addEventListener("paste", onPaste);
    return () => {
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("cut", onCopy);
      document.removeEventListener("paste", onPaste);
    };
  }, [addImageFiles]);

  useShortcuts(engine, {
    save: () => void saveNow(),
    fit: () => fit(),
    zoom: (factor) => {
      const el = scrollRef.current;
      const eng = engineRef.current;
      if (!el || !eng) return;
      const r = el.getBoundingClientRect();
      zoomAround(eng.getZoom() * factor, r.left + r.width / 2, r.top + r.height / 2);
    },
    showShortcuts: () => setDialog("shortcuts"),
    setPanning,
  });

  const ctx = useMemo<EditorContextValue | null>(() => (engine ? { engine, state, designId: design.id, notify } : null), [engine, state, design.id, notify]);

  const statusView = {
    saved: { icon: <Check size={14} />, text: "Saved" },
    saving: { icon: <Spinner size={12} />, text: "Saving…" },
    unsaved: { icon: <CloudUpload size={14} />, text: "Unsaved changes" },
    error: { icon: <CircleAlert size={14} />, text: "Not saved — retrying" },
  }[status];

  return (
    <div className="lumio-editor fixed inset-0 z-50 flex flex-col overflow-hidden bg-ink-100 text-ink-900">
      {/* Top bar */}
      <header className="flex h-14 shrink-0 items-center gap-2 bg-ink-950 px-2 text-white sm:px-3">
        <Link href={back.href} className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-white/85 hover:bg-white/10" aria-label={back.label}>
          <ArrowLeft size={16} /> <span className="hidden sm:inline">{back.label}</span>
        </Link>
        <span className="mx-1 hidden h-6 w-px bg-white/15 sm:block" aria-hidden="true" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{title}</p>
          {subtitle && <div className="truncate text-xs text-white/60">{subtitle}</div>}
        </div>
        <span className="ml-2 hidden items-center gap-1.5 text-xs text-white/75 md:flex" role="status" aria-live="polite">
          {statusView.icon} {statusView.text}
        </span>
        <div className="ml-auto flex items-center gap-1">
          <IconButton label="Undo (Ctrl+Z)" className="text-white hover:bg-white/15 disabled:text-white/40" disabled={!state.canUndo} onClick={() => engine?.undo()}>
            <Undo2 size={17} />
          </IconButton>
          <IconButton label="Redo (Ctrl+Shift+Z)" className="text-white hover:bg-white/15 disabled:text-white/40" disabled={!state.canRedo} onClick={() => engine?.redo()}>
            <Redo2 size={17} />
          </IconButton>
          <IconButton label="Resize design" className="text-white hover:bg-white/15 max-sm:!hidden" onClick={() => setDialog("resize")} disabled={!engine}>
            <Scaling size={17} />
          </IconButton>
          <IconButton label="Keyboard shortcuts (?)" className="text-white hover:bg-white/15 max-sm:!hidden" onClick={() => setDialog("shortcuts")}>
            <Keyboard size={17} />
          </IconButton>
          <Button size="sm" variant="glass" className="ml-1" onClick={() => setDialog("download")} disabled={!engine}>
            <Download size={15} /> <span className="hidden sm:inline">Download</span>
          </Button>
          {headerActions?.({ saveNow, status, engine, ctx })}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col-reverse md:flex-row">
        {/* Left rail */}
        <nav className="flex shrink-0 overflow-x-auto border-t border-ink-200 bg-white md:w-[76px] md:flex-col md:overflow-visible md:border-r md:border-t-0 md:py-2" aria-label="Editor panels">
          {panels.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setPanel((p) => (p === id ? null : id))}
              aria-pressed={panel === id}
              className={`flex min-h-12 min-w-[40px] flex-1 flex-col items-center justify-center gap-1 px-0.5 py-2 text-[10px] font-medium md:min-w-[68px] md:flex-none md:px-1 md:text-[11px] md:mx-1.5 md:rounded-lg ${panel === id ? "text-brand-700 md:bg-brand-50" : "text-ink-500 hover:text-ink-900"}`}
            >
              <Icon size={20} />
              <span className="max-sm:sr-only">{label}</span>
            </button>
          ))}
        </nav>

        {/* Side panel */}
        {panel && (
          <aside className="relative max-h-[32dvh] w-full shrink-0 overflow-y-auto border-t border-ink-200 bg-white p-3 md:p-4 md:max-h-none md:w-[320px] md:border-r md:border-t-0" aria-label={`${panels.find((p) => p.id === panel)?.label} panel`}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold text-ink-900">{panels.find((p) => p.id === panel)?.label}</h2>
              <IconButton label="Close panel" onClick={() => setPanel(null)}>
                <X size={16} />
              </IconButton>
            </div>
            {ctx ? (
              <EditorContext value={ctx}>
                {panels.find((p) => p.id === panel)?.render()}
              </EditorContext>
            ) : (
              <div className="flex justify-center py-8 text-brand-600">
                <Spinner size={22} />
              </div>
            )}
          </aside>
        )}

        {/* Workspace */}
        <main className="flex min-h-[36dvh] min-w-0 flex-1 flex-col md:min-h-0">
          <div className="shrink-0 border-b border-ink-200 bg-white">
            {ctx ? (
              <EditorContext value={ctx}>
                <ContextToolbar onOpenBackground={() => setPanel("background")} />
              </EditorContext>
            ) : (
              <div className="h-12" />
            )}
          </div>
          <div
            ref={scrollRef}
            className={`canvas-checker relative min-h-0 flex-1 overflow-auto ${dropActive ? "ring-4 ring-inset ring-brand-500/50" : ""}`}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes(DRAG_MIME) || e.dataTransfer.types.includes("Files")) {
                e.preventDefault();
                setDropActive(true);
              }
            }}
            onDragLeave={(e) => {
              if (e.currentTarget === e.target) setDropActive(false);
            }}
            onDrop={onDrop}
            onPointerDown={(e) => {
              // Clicking the grey area around the page clears the selection.
              if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.workspace) engine?.deselect();
            }}
          >
            <div data-workspace="1" className="flex min-h-full min-w-full w-max items-center justify-center p-3 sm:p-12">
              <div ref={hostRef} className="shrink-0 bg-white shadow-[0_2px_12px_rgba(15,13,26,0.12)]" />
            </div>
            {panning && (
              <div
                className="absolute inset-0 z-10 cursor-grab active:cursor-grabbing"
                onPointerDown={(e) => {
                  const el = scrollRef.current;
                  if (!el) return;
                  (e.target as HTMLElement).setPointerCapture(e.pointerId);
                  panStart.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop };
                }}
                onPointerMove={(e) => {
                  const el = scrollRef.current;
                  const start = panStart.current;
                  if (!el || !start) return;
                  el.scrollLeft = start.left - (e.clientX - start.x);
                  el.scrollTop = start.top - (e.clientY - start.y);
                }}
                onPointerUp={() => (panStart.current = null)}
              />
            )}
            {!engine && (
              <div className="absolute inset-0 flex items-center justify-center text-brand-600">
                <Spinner size={28} />
              </div>
            )}
          </div>
          {ctx && (
            <EditorContext value={ctx}>
              <PageStrip onFit={() => fit()} onManualZoom={() => (autoFit.current = false)} />
            </EditorContext>
          )}
        </main>
      </div>

      {ctx && (
        <EditorContext value={ctx}>
          <DownloadDialog open={dialog === "download"} onClose={() => setDialog(null)} title={title} />
          <ResizeDialog open={dialog === "resize"} onClose={() => setDialog(null)} presets={sizes} />
        </EditorContext>
      )}
      <ShortcutsDialog open={dialog === "shortcuts"} onClose={() => setDialog(null)} />

      <div className="pointer-events-none fixed bottom-28 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} role={t.tone === "error" ? "alert" : "status"} className={`pointer-events-auto rounded-lg px-4 py-2 text-sm shadow-pop ${t.tone === "error" ? "bg-danger-600 text-white" : "bg-ink-900 text-white"}`}>
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}
