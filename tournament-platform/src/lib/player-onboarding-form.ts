import { onboardingSchema } from "./player-onboarding.ts";

const s = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** Reads the onboarding form (also used to edit the profile later) into the shape the schema checks. */
export function readOnboarding(fd: FormData) {
  const names = fd.getAll("prevName").map(String), froms = fd.getAll("prevFrom").map(String), tos = fd.getAll("prevTo").map(String);
  return onboardingSchema.safeParse({
    name: s(fd, "name"), dateOfBirth: s(fd, "dateOfBirth"), gender: s(fd, "gender"), nationality: s(fd, "nationality") || undefined,
    locationCity: s(fd, "locationCity"), locationCountry: s(fd, "locationCountry"), position: s(fd, "position"),
    altPositions: fd.getAll("altPositions").map(String).filter((x) => x !== s(fd, "position")), preferredFoot: s(fd, "preferredFoot"), heightCm: s(fd, "heightCm"),
    playingStatus: s(fd, "playingStatus"), playingLevel: s(fd, "playingLevel"), currentTeamName: s(fd, "currentTeamName") || undefined,
    previousTeams: names.map((n, i) => ({ name: n, from: froms[i] ?? "", to: tos[i] ?? "" })).filter((t) => t.name.trim()),
    experienceYears: s(fd, "experienceYears"), achievements: s(fd, "achievements") || undefined, aspirations: s(fd, "aspirations") || undefined,
    contactInApp: fd.get("contactInApp") === "on", contactEmail: fd.get("contactEmail") === "on",
    guardianName: s(fd, "guardianName") || undefined, guardianEmail: s(fd, "guardianEmail"),
  });
}

