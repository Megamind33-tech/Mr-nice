/** Why a portfolio is not public yet, in words the player can act on. */
export function analysisPublicNote(p: { hidden: boolean; analysisPublic: boolean; dateOfBirth: string; guardianConsent: boolean }) {
  if (p.hidden) return "Your profile has been hidden by GSN. Contact support.";
  if (!p.analysisPublic) return "You switched public sharing off on My game data. Turn it on there to share a portfolio.";
  return "You are under 18, so your portfolio stays off until your parent or guardian confirms your profile.";
}
