/** Built-in photos a club can use before it has its own. Stored in a site as "stock:<id>", never as a path, so a document can only point at files listed here. */
export const STOCK_LIST: { id: string; label: string; url: string }[] = [
  { id: "team", label: "Team photo", url: "/img/team.jpg" },
  { id: "striker", label: "Striker", url: "/img/hero-striker.jpg" },
  { id: "pitch", label: "Dust pitch", url: "/img/dust-pitch.jpg" },
  { id: "training", label: "Training", url: "/img/training.jpg" },
  { id: "women", label: "Women's match", url: "/img/womens-match.jpg" },
  { id: "girl", label: "Girl with ball", url: "/img/girl-ball.jpg" },
  { id: "player", label: "Player", url: "/img/player-ghana.jpg" },
  { id: "crowd", label: "Crowd", url: "/img/crowd-10463656.jpg" },
  { id: "celebrate", label: "Celebration", url: "/img/scene/celebrate.jpg" },
  { id: "fanshirt", label: "Fan in shirt", url: "/img/scene/fan-shirt.jpg" },
  { id: "goal", label: "Goal", url: "/img/scene/goal.jpg" },
  { id: "matchday", label: "Match day", url: "/img/scene/match-eswatini.jpg" },
  { id: "stands", label: "Stands", url: "/img/scene/stands.jpg" },
  { id: "basketball", label: "Basketball", url: "/img/sports/basketball.jpg" },
  { id: "netball", label: "Netball", url: "/img/sports/netball.jpg" },
  { id: "rugby", label: "Rugby", url: "/img/sports/rugby.jpg" },
  { id: "volleyball", label: "Volleyball", url: "/img/sports/volleyball.jpg" },
];
const BY_ID = new Map(STOCK_LIST.map((s) => [s.id, s.url]));
export const isStockKey = (k: string) => k.startsWith("stock:") && BY_ID.has(k.slice(6));
/** The public URL of a built-in photo key, or null if it is not one. */
export const stockUrl = (k: string) => (k.startsWith("stock:") ? BY_ID.get(k.slice(6)) ?? null : null);
/** The URL to show for a photo key: a built-in photo, or the club's own upload. */
export const photoUrl = (k: string) => stockUrl(k) ?? `/media/${k}`;
