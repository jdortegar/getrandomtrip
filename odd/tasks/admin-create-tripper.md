# Admin creates a Tripper and sends an activation link

Branch `feat/create-tripper`, on top of `feat/tripper-public-page` (#374). Own PR after that one. Delivery: ask-on-risk.
Tests: `npx vitest run <paths>`, `npm run typecheck`, `npm run lint`.

## Specs

- S1 In Users, an admin creates a Tripper with a name and an email. No email is sent then. An email that already has an account is refused.
- S2 The admin prepares the Profile Draft before the person has access.
- S3 The admin sends the activation link from the list, and can send it again when it expires. A new link replaces the previous one.
- S4 The link opens the prepared account: the person chooses a password or uses Google, becomes a Tripper and lands on their profile. No sign-up form.
- S5 Without a valid link (or proof of owning the inbox through Google) nobody can enter or set a password on that account.
- S6 The person stays out of `/trippers` and has no public page until their first profile is approved or published. Existing Trippers do not change.
- S7 Existing invitations (sign-up, existing account, waiting list) work as before.
- S8 All text is in Spanish and English.

## Tasks

- [x] T1 (S1, S3-S7) Backend: column, creation, activation, visibility, email. Inline.
- [x] T2 (S1-S4, S8) Screens: form in Users, activation page. Inline.
- [x] T3 Independent verification (security, stored data).

## Log

- L1 2026-12-31, request: "yest lets implement this", about a proposal where an admin creates the account, prepares the profile and sends a secure link to activate it. Limits: ask before pushing, opening a PR, merging, deploying or running a migration on a shared database; no test emails.
- L2 Nobody has proven the address of a prepared account, so it has neither `password` nor `emailVerified`. That pair means "waiting for activation"; no status column is needed.
- L3 `User.hiddenUntilProfileApproved` is true only on accounts created this way, and the first publication clears it. `isActive` was not reused: it is the Tripper's own visibility switch, so they could show an unapproved page with it.
- L4 The role still arrives with the invitation, as in every other route. Until then the account is a traveler nobody can sign in to.
- L5 2026-12-31, checks: production build in a browser with a throwaway database and a local fake mail server: create, refuse a repeated email, invite, resend, activate with a password on a phone, land signed in on the profile, publish, appear in public. Not checked: a real Google sign-in; the column on the shared database.
- L6 Independent verification: S1-S5, S7 and S8 pass. S6 failed: the sign-up picker named and preselected a Tripper who was not published yet when a visitor came through their link. An unpublished Tripper is now treated like an inactive one there, in sign-up credit and in new trips.
- L7 Known and left: a waiting-list invitation sent to a prepared account activates it without the Tripper role; sending the activation link afterwards fixes it. Accounts made by the seed script have no password and no verified email, so they show as "Sin invitar".
- L8 The native review was offered for this change and declined.
- L9 2026-12-31: column added to the shared nonproduction database with `prisma db execute`, after approval. 30 accounts, none hidden, none without both a password and a verified email.
- L10 2026-12-31, "flow works perfect": the owner activated a prepared account on the local site from a real activation email, following the steps for signing in with Google. This was the only path not tested before. The whole flow (create, prepare, send, activate, submit, publish) also passed in a browser with a throwaway database and a password.
