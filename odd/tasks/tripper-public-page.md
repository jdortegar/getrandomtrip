# Launch the new public Tripper profile (#374)

Branch `feat/tripper-public-page` from `develop`; one PR into `develop`, one commit per task. Delivery: ask-on-risk. Decisions live in #370, terms in `GLOSSARY.md`, the editor and its stored content in `odd/tasks/tripper-profile-editor.md`.
Tests: `npx vitest run <paths>`, `npm run typecheck`, `npm run lint`.

## Specs

- S1 "`/trippers/[slug]` shows the new design for every Tripper, using their published profile"; "The page shows only the published version".
- S2 "Current Trippers move over with their bio, photo and cover already published".
- S3 "Sections without content are hidden", and so are the links to them.
- S4 "Every selected travel type appears, with or without an active experience"; "If the Tripper selected no travel types, all available types appear, so the page always offers a way to book".
- S5 "A type without an active experience is shown as Randomtrip, at Randomtrip base prices".
- S6 "Each travel-type card starts the journey on that Tripper's landing"; "A booking started from any of these cards stays attributed to that Tripper"; "Commission attribution from Tripper links still works".
- S7 "Testimonials stay on the page"; "Ratings appear only when there are real reviews".
- S8 "The planner and featured trips are replaced by the travel-type cards".
- S9 "Page metadata, structured data and the unavailable notice still work".
- S10 "All text is in Spanish and English".
- S11 The editor, the approval email and the notification stop saying the page is not live yet (L13 of the editor document).
- S12 The editor's preview shows the same page: same cards, same editorial stories.

## Tasks

- [ ] T1 (S1, S2, S4, S6, S7) Data for the page: published content or the account, cards, ratings, stories. Inline.
- [ ] T2 (S3, S5) Components: hide empty sections and their links, sign Randomtrip cards. Inline.
- [ ] T3 (S1, S6-S10, S12) The page and the preview use it. Inline.
- [ ] T4 (S11) Launch texts. Inline.
- [ ] T5 (S8) Delete the components nothing uses. Inline.

## Log

- L1 2026-12-30, request: "merge it, close related isssues and continue with tripper page implementation". Limits from the first request still apply: ask before pushing, opening a PR, merging, deploying or migrating a shared database.
- L2 Design for S2: no data migration. Until a Tripper has a published profile, the page is built from their account (name, bio, photo, cover, location, destinations), in the new design. Copying the account into approved versions would point them at the account photo, whose file is deleted when the avatar changes, and Trippers added later would still need a page. The account data is already public today, so nothing new is shown. Replaces the acceptance criterion about checking a migration.
- L3 Every card links to `/experiences/by-type/<type>?tripper=<slug>`. That page already uses base prices for a type or level without an active experience, and keeps the Tripper's credit.
