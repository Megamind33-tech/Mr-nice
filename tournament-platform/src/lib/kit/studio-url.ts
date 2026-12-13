import "server-only";

/**
 * Where the GSN Sportswear Studio runs: the Okarin Kit Editor fork (github.com/Megamind33-tech/sportswear-studio),
 * a separate GPL-3.0 app. GSN links to it and frames it; none of its code is copied into this app.
 * Unset means the studio isn't connected on this server.
 */
export function kitStudioUrl(): string | null {
  const u = process.env.KIT_STUDIO_URL?.trim().replace(/\/+$/, "");
  return u && /^https?:\/\//.test(u) ? u : null;
}

/** Real garment photos the studio serves, used as thumbnails on GSN. */
export const STUDIO_GARMENTS = [
  { id: "shirt", label: "Crew-neck shirt", photo: "/mockup/shirt-front-photo.jpg" },
  { id: "vneck", label: "V-neck shirt", photo: "/mockup/vneck-front-photo.jpg" },
  { id: "long", label: "Long-sleeve shirt", photo: "/mockup/long-front-photo.jpg" },
  { id: "shorts", label: "Shorts", photo: "/mockup/shorts-photo.jpg" },
  { id: "socks", label: "Socks", photo: "/mockup/socks-photo.jpg" },
] as const;
