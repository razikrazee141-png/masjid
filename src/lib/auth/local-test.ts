import "server-only";

/**
 * A Supabase test number that may sign in without typing its code, for working on this computer.
 * Off in every production build, and `npm run dev` only answers this computer.
 */
export function getLocalTestAccount(): { phone: string; code: string } | null {
  if (process.env.NODE_ENV !== "development") return null;
  const phone = process.env.TEST_SIGN_IN_PHONE;
  const code = process.env.TEST_SIGN_IN_CODE;
  return phone && code ? { phone, code } : null;
}
