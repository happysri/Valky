/**
 * How a drive was checked before it was marked Verified. The admin must pick one when
 * approving, and students see it next to the date, so "Verified" always says by what means.
 */
export const VERIFY_METHODS = [
  { key: "careers_page", label: "Official careers page" },
  { key: "hr_call", label: "Phone call to company HR" },
  { key: "company_email", label: "Email from the company's address" },
  { key: "at_venue", label: "Seen at the venue" },
] as const;

export type VerifyMethod = (typeof VERIFY_METHODS)[number]["key"];
export const VERIFY_KEYS = VERIFY_METHODS.map((m) => m.key) as [VerifyMethod, ...VerifyMethod[]];
export const verifyLabel = (key: string | null | undefined) => VERIFY_METHODS.find((m) => m.key === key)?.label ?? null;
