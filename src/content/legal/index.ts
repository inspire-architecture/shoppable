/** The legal documents, in the order they are listed in the footer. */
export const legalDocSlugs = [
  "privacy",
  "terms",
  "affiliate-disclosure",
  "imprint",
] as const;

export type LegalDocSlug = (typeof legalDocSlugs)[number];

export function isLegalDocSlug(value: string): value is LegalDocSlug {
  return (legalDocSlugs as readonly string[]).includes(value);
}
