/**
 * Licensed Unsplash photography used as backdrop when a club, player or sponsor has not uploaded their own.
 * Real uploads always win: these are atmosphere only and never presented as a specific club, player or match.
 * Credits are kept here and shown in docs/evolution/DASHBOARD_REDESIGN.md (Unsplash licence: free use, credit appreciated).
 */
export const SCENES = [
  { src: "/img/scene/match-eswatini.jpg", credit: "proudlyswazi", id: "ANTn7SL3XNA" },
  { src: "/img/scene/goal.jpg", credit: "Alfonso Scarpa", id: "6QtDgNC3J74" },
  { src: "/img/scene/celebrate.jpg", credit: "Alfonso Scarpa", id: "SC8ep12wbcI" },
  { src: "/img/scene/stands.jpg", credit: "Huang Lin", id: "eFM8hvTWfE8" },
  { src: "/img/scene/fan-shirt.jpg", credit: "Emerson Vieira", id: "V6kZMhjWveo" },
  { src: "/img/scene/players.jpg", credit: "Jakob Rosen", id: "pxEutquCoI0" },
] as const;

export type SceneName = "match" | "goal" | "celebrate" | "stands" | "fans" | "players";
const BY_NAME: Record<SceneName, number> = { match: 0, goal: 1, celebrate: 2, stands: 3, fans: 4, players: 5 };

/** The same seed (a club id or name) always gets the same photo, so pages do not flicker between visits. */
export function sceneFor(seed: string): string {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SCENES[h % SCENES.length].src;
}
export const scene = (name: SceneName) => SCENES[BY_NAME[name]].src;

/** An uploaded image (media key) when there is one, otherwise a stock scene. */
export const coverOf = (key: string | null | undefined, seed: string) => (key ? `/media/${key}` : sceneFor(seed));
