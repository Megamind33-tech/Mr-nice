/* Brand name. Change it here and the whole site follows.
   The domain is a placeholder: availability and trademarks have NOT been checked. */
export const BRAND = {
  name: "GSN",
  fullName: "Global Sports Network",
  /** The live matches and highlights side of the platform. */
  video: "SportsTube",
  tagline: "Live matches, highlights and player connections",
  domain: "gsn.example",
};

/**
 * The company behind GSN, as shown on the Terms and Privacy pages. Fill these in once the company is registered;
 * until then the pages say so plainly rather than show invented details. Have a lawyer review both pages before launch.
 */
export const LEGAL = {
  entity: "Global Sports Network",
  /** Registered company number and address, for example "Company no. 123456, Plot 1, Cairo Road, Lusaka, Zambia". */
  registration: null as string | null,
  /** The country whose law governs the Terms, for example "Zambia". */
  governingLaw: null as string | null,
  contactEmail: `support@${BRAND.domain}`,
  privacyEmail: `privacy@${BRAND.domain}`,
  /** Where clubs, leagues, federations and sponsors reach the partnerships team. The mailbox must exist on the domain. */
  partnershipsEmail: `partnerships@${BRAND.domain}`,
  updated: "13 December 2026",
};
