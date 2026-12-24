/**
 * What a person signs in with: an email address or an Indian mobile number.
 *
 * Accounts are keyed by one lower-case string. An email is used as it is; a mobile
 * number is kept in a reserved, undeliverable form so it can never collide with a real
 * address. The number is not verified by SMS: it is a sign-in name, protected by the password.
 */

const PHONE_DOMAIN = "phone.valky.invalid";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type Identity = { kind: "email"; key: string } | { kind: "phone"; key: string; phone: string };

export function parseIdentity(input: string): Identity | null {
  const text = input.trim();
  if (text.includes("@")) {
    const key = text.toLowerCase();
    // The reserved form cannot be typed in directly.
    return EMAIL.test(key) && key.length <= 200 && !key.endsWith(`@${PHONE_DOMAIN}`) ? { kind: "email", key } : null;
  }
  // +91 98765 43210, 098765-43210 and 9876543210 are the same number.
  let digits = text.replace(/[\s\-().]/g, "");
  if (!/^\+?\d+$/.test(digits)) return null;
  digits = digits.replace(/^\+/, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (!/^[6-9]\d{9}$/.test(digits)) return null;
  return { kind: "phone", key: `91${digits}@${PHONE_DOMAIN}`, phone: `+91${digits}` };
}

/** How an account's sign-in name is shown to its owner. */
export function displayIdentity(key: string) {
  const m = new RegExp(`^91(\\d{5})(\\d{5})@${PHONE_DOMAIN.replace(/\./g, "\\.")}$`).exec(key);
  return m ? `+91 ${m[1]} ${m[2]}` : key;
}

export const isPhoneIdentity = (key: string) => key.endsWith(`@${PHONE_DOMAIN}`);
