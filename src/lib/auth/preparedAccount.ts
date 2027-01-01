/**
 * True for an account an admin created that its owner has not opened yet:
 * nobody has proven the address, so it has neither a password nor a verified
 * email. Sign-ups always have a password, and Google accounts are verified.
 */
export function isAwaitingActivation(user: { emailVerified: Date | null; password: string | null }): boolean {
  return !user.password && !user.emailVerified;
}
