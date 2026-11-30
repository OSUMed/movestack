/** Same minimum as the web sign-up form (apps/web/src/app/signup). */
export const MIN_PASSWORD_LENGTH = 6;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A short, specific message for the first problem, or null when valid. */
export function signUpProblem(email: string, password: string): string | null {
  if (!EMAIL.test(email.trim())) return 'Enter a valid email address.';
  if (password.length < MIN_PASSWORD_LENGTH)
    return `Use at least ${MIN_PASSWORD_LENGTH} characters for your password.`;
  return null;
}

/**
 * What a sign-up response means. With email confirmation on, Supabase returns
 * a user but no session; for an address that is already registered it returns
 * a user with no identities (and no error) so accounts can't be probed.
 */
export function signUpOutcome(data: {
  session: unknown;
  user: { identities?: unknown[] | null } | null;
}): 'signed-in' | 'confirm-email' | 'already-registered' {
  if (data.session) return 'signed-in';
  if (data.user && data.user.identities?.length === 0)
    return 'already-registered';
  return 'confirm-email';
}
