const RESERVED = new Set(["admin", "api", "app", "www", "login", "register", "dashboard", "clubs", "market", "support", "help", "mail", "static"]);

export function slugify(name: string) {
  const base = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return base || "club";
}

export const isReserved = (slug: string) => RESERVED.has(slug);

export function ageOn(dob: string, today = new Date()) {
  const d = new Date(dob);
  let age = today.getFullYear() - d.getFullYear();
  const m = today.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age--;
  return age;
}
