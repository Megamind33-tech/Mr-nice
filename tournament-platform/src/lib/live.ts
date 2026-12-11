/** Turns a pasted YouTube or Facebook video/live link into a safe embed URL. Only these hosts are ever embedded. */
export type Embed = { kind: "youtube" | "facebook"; src: string; link: string };

export function toEmbed(raw: string | null | undefined): Embed | null {
  if (!raw) return null;
  let u: URL;
  try { u = new URL(raw.trim()); } catch { return null; }
  if (u.protocol !== "https:") return null;
  const host = u.hostname.replace(/^www\.|^m\./, "");
  if (host === "youtube.com" || host === "youtu.be") {
    let id: string | null = null;
    if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0];
    else if (u.pathname === "/watch") id = u.searchParams.get("v");
    else { const m = /^\/(?:live|embed|shorts)\/([\w-]{6,20})/.exec(u.pathname); id = m?.[1] ?? null; }
    if (!id || !/^[\w-]{6,20}$/.test(id)) return null;
    return { kind: "youtube", src: `https://www.youtube-nocookie.com/embed/${id}?rel=0`, link: `https://www.youtube.com/watch?v=${id}` };
  }
  if (host === "facebook.com" || host === "fb.watch") {
    return { kind: "facebook", src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u.toString())}&show_text=false&width=734`, link: u.toString() };
  }
  return null;
}
