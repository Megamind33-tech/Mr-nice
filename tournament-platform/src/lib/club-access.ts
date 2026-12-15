/**
 * Who may use which part of a club's studio. Pure rules shared by the studio layout, the sidebar, every club page
 * and the server actions, and tested in tests/club-access.test.ts.
 *
 * The boundary: a staff member works inside the club's own workspace, and only in the areas their role covers.
 * Anything not named for a role (money, partners, club settings, staff) stays with the owner and club admins.
 */

export const CLUB_AREAS = {
  squad: "Squad and player development",
  matches: "Results and match day live",
  competitions: "Leagues, cups and player registrations",
  media: "Videos and news",
  tickets: "Ticket design and sales",
  gate: "Checking tickets at the gate",
  manage: "Money, partners, website settings and staff",
} as const;
export type ClubArea = keyof typeof CLUB_AREAS;
export const ALL_AREAS = Object.keys(CLUB_AREAS) as ClubArea[];

/** What each staff role opens. Owner and admin open everything; finance works from the treasurer's desk instead. */
export const ROLE_AREAS: Record<string, readonly ClubArea[]> = {
  owner: ALL_AREAS,
  admin: ALL_AREAS,
  coach: ["squad", "matches"],
  team_manager: ["squad", "matches", "competitions", "gate"],
  secretary: ["squad", "competitions", "media", "tickets", "gate"],
  media: ["media", "matches"],
  gate: ["gate"],
  finance: [],
};

/** The areas a person holds through all their roles at one club, in a stable order. */
export function areasFor(roles: readonly string[]): ClubArea[] {
  const set = new Set(roles.flatMap((r) => ROLE_AREAS[r] ?? []));
  return ALL_AREAS.filter((a) => set.has(a));
}

/** Whether these areas give a seat in the studio at all. Gate-only staff use the gate screen, not the studio. */
export const hasStudio = (areas: readonly ClubArea[]) => areas.some((a) => a !== "gate");

/**
 * The area a studio page belongs to. "overview" is the landing page every seat may open. Pages not listed are
 * management pages: an unknown or new page is closed to staff until it is placed in an area here.
 */
export function areaForPath(path: string): ClubArea | "overview" {
  const p = path.replace(/\/+$/, "") || "/";
  const under = (base: string) => p === base || p.startsWith(base + "/");
  if (p === "/dashboard") return "overview";
  if (under("/dashboard/squad") || under("/dashboard/development") || under("/dashboard/analysis")) return "squad";
  if (under("/dashboard/results") || under("/dashboard/site/live")) return "matches";
  if (under("/dashboard/competitions")) return "competitions";
  if (under("/dashboard/videos") || under("/dashboard/site/news") || under("/dashboard/site/events") || under("/dashboard/site/builder") || under("/dashboard/graphics")) return "media";
  if (under("/dashboard/tickets") || under("/dashboard/site/tickets")) return "tickets";
  if (under("/gate")) return "gate";
  return "manage";
}

export const mayOpen = (areas: readonly ClubArea[], path: string) => {
  const a = areaForPath(path);
  return a === "overview" ? hasStudio(areas) : areas.includes(a);
};

/** The role names shown to people, in the words the staff page uses. */
export const ROLE_LABEL: Record<string, string> = {
  owner: "Owner", admin: "Admin", coach: "Coach", team_manager: "Team manager", secretary: "Secretary", media: "Media", gate: "Gate steward", finance: "Treasurer",
};

/** The name of the seat: the most senior role first, then the rest. */
export function seatLabel(roles: readonly string[]) {
  const order = ["owner", "admin", "secretary", "team_manager", "coach", "media", "finance", "gate"];
  const sorted = [...new Set(roles)].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  if (sorted.includes("owner")) return "Owner";
  if (sorted.includes("admin")) return "Admin";
  return sorted.map((r) => ROLE_LABEL[r] ?? r).join(" · ") || "Staff";
}
