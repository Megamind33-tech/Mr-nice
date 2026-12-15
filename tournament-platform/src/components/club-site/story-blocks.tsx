/* eslint-disable @next/next/no-img-element */
import { videoEmbed } from "@/lib/site/spec";
import type { Block } from "@/lib/site/story";
import { D } from "./blocks";
import { img } from "./types";
import type { SkinId } from "./theme";

/** A story's body, drawn in the club's own look. Photos have captions, video plays in place, quotes stand out. */
export function StoryBlocks({ blocks, skin }: { blocks: Block[]; skin: SkinId }) {
  return (
    <div className="mt-8 space-y-6 text-lg leading-relaxed">
      {blocks.map((b) => {
        switch (b.t) {
          case "h2": return <h2 key={b.id} style={D(skin)} className="pt-4 text-3xl leading-tight md:text-4xl">{b.text}</h2>;
          case "h3": return <h3 key={b.id} style={D(skin)} className="pt-2 text-2xl leading-tight">{b.text}</h3>;
          case "p": return b.text.trim() ? <p key={b.id} className="whitespace-pre-line">{b.text}</p> : null;
          case "image": return <figure key={b.id} className="-mx-2 md:-mx-10"><img src={img(b.key, "")} alt={b.caption} loading="lazy" className="w-full object-cover" />{b.caption && <figcaption className="mt-2 px-2 text-sm md:px-10" style={{ color: "var(--muted)" }}>{b.caption}</figcaption>}</figure>;
          case "quote": return b.text.trim() ? <blockquote key={b.id} className="border-l-4 py-1 pl-5 text-2xl italic leading-snug" style={{ borderColor: "var(--hi)" }}>{b.text}{b.by && <footer className="mt-2 text-base not-italic font-semibold" style={{ color: "var(--muted)" }}>{b.by}</footer>}</blockquote> : null;
          case "video": { const v = videoEmbed(b.url); if (!v) return null; return <div key={b.id} className="aspect-video w-full overflow-hidden bg-black">{v.kind === "file" ? <video src={v.src} controls preload="metadata" className="size-full" /> : <iframe src={v.src} title="Video" loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture; fullscreen" allowFullScreen className="size-full border-0" />}</div>; }
          case "list": return <ul key={b.id} className="list-disc space-y-1.5 pl-6">{b.items.filter(Boolean).map((x, i) => <li key={i}>{x}</li>)}</ul>;
          case "hr": return <hr key={b.id} className="my-8" style={{ borderColor: "var(--line)" }} />;
        }
      })}
    </div>
  );
}
