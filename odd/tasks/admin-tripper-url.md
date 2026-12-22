# Admin-editable tripper URL

Branch `feat/admin-tripper-url` from `develop`; one PR into `develop`, one commit per task. Tests: `npx vitest run <paths>`, `npm run typecheck`, `npm run lint`.

## Specs

- S1 Admins set `User.tripperSlug` on the user edit page, for any user (also before they are a Tripper). Table column stays read-only. Trippers keep editing theirs ("both can edit it"); last save wins.
- S2 Same format rules for both. A taken URL gives a clear localized error. A Tripper's URL can change but not be blank; a non-Tripper's preset can be cleared.
- S3 Changing an existing URL shows a warning to both. No redirects ("old links wont work and that is ok"), no email to the Tripper.
- S4 A Tripper saving other settings never sends or changes the URL.
- S5 A new Tripper from an invitation (accept, register, Google) keeps the preset URL, or gets one generated from their name.
- S6 Attribution cookies store the Tripper ID, resolved to the current slug when read. Slug cookies stay readable; the landing cookie is upgraded while browsing. A failed lookup falls back to the slug.

## Tasks

- [x] T1 (S1-S4) Admin URL field and tripper settings fixes. Inline.
- [ ] T2 (S5) Automatic URL on invitation. Inline.
- [ ] T3 (S6) Tripper ID in cookies. Inline. High risk: commission attribution.

## Log

- L1 2026-12-22: "on tripper admin, tripper url is selected by them, i need a way to set the predefined url from main admin maybe in the users table /grill-me". Later: "both can edit it"; "could we link functionality to trippers ID instead the link, so we dont have to do redirects, old links wont work and that is ok"; "could we use tripper ID in the cookie instead ?"; "same PR this goes to develop".
