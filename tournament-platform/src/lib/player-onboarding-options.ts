// Pure lists shared by the server rules and the client form. No Node imports here.
export const POSITIONS = ["Goalkeeper", "Defender", "Midfielder", "Forward"] as const;
export const FEET = { right: "Right", left: "Left", both: "Both" } as const;
export const GENDERS = { men: "Men's football", women: "Women's football", other: "Prefer not to say" } as const;
/** What the player is today. "Unattached" needs no club at all. */
export const STATUSES = { unattached: "Unattached (no team right now)", community: "Community team", academy: "Academy", amateur: "Amateur", semi_pro: "Semi-professional", professional: "Professional" } as const;
/** The level they play at, or want to play at. */
export const LEVELS = { community: "Community / local", amateur: "Amateur league", academy: "Academy", semi_pro: "Semi-professional", professional: "Professional" } as const;
export const AVAILABILITY = {
  looking: "Looking for a team", trials: "Open to trials", transfer: "Open to a transfer", higher_level: "Seeking higher-level competition",
  free_agent: "Available as a free agent", academy: "Looking for an academy placement", unavailable: "Not currently available",
} as const;
export type Availability = keyof typeof AVAILABILITY;
export const VISIBILITY = { public: "Anyone can see it", verified: "Verified teams only", private: "Only me" } as const;
export type Visibility = keyof typeof VISIBILITY;

export const AVAILABILITY_NOTE = " You choose later who can see that you are available.";

export const ageFrom = (dob: string, today = new Date()) => { const d = new Date(dob); let a = today.getFullYear() - d.getFullYear(); const m = today.getMonth() - d.getMonth(); if (m < 0 || (m === 0 && today.getDate() < d.getDate())) a--; return a; };
