# Save, submit and review Tripper profiles (#371)

Branch `feat/tripper-profile-backend` from `develop`; one PR into `develop`, one commit per task. Delivery: ask-on-risk. Decisions live in #370, terms in `GLOSSARY.md`.
Tests: `npx vitest run <paths>`, `npm run typecheck`, `npm run lint`. Never run the migration on a shared database without approval.

## Specs

- S1 "A draft is stored in Spanish and English and is still there after reloading".
- S2 "Images and videos are uploaded and validated by the server".
- S3 "Text limits and required fields are enforced by the server". Limits apply on every save; required fields on submit, in the language the Tripper writes in.
- S4 "Submitting stores a fixed copy; later edits do not change what the admin reviews".
- S5 "Submitting again replaces the version waiting for review".
- S6 "An admin can approve the version or ask for changes with a comment".
- S7 "The Tripper gets a notification and an email in both cases".
- S8 "The last published version stays public until a new one is published".
- S9 "Saving over a newer change by someone else shows a warning instead of overwriting it".
- S10 "Changing the public URL still applies immediately, without review".
- S11 "Only the Tripper and admins can read or change a draft".
- S12 "`/dashboard/tripper/profile` is not reachable by Trippers until the public profile is live".
- S13 The stored shape already holds an archetype, custom affinities and six travel types, so #372 needs no second migration. The editor UI changes belong to #372.

## Tasks

- [x] T1 (S1, S3, S13) Tables, stored shape and validation. Inline. High risk: migration.
- [x] T2 (S1, S9, S10, S11) Read and save a draft; change the public URL. Inline. High risk: permissions, concurrency.
- [x] T3 (S2, S11) Media uploads in parts, videos served by range. Inline. High risk: permissions.
- [x] T4 (S3-S8) Submit, approve, ask for changes, read the published version, notifications and emails. Inline. High risk: concurrency.
- [x] T5 (S6) Admin review pages. Inline.
- [x] T6 (S9, S12) Close the editor page, warn on a save conflict. Inline.

## Log

- L1 2026-12-22, request: start with #371 only (save, submit and review Tripper profiles), tests first, work-unit commits, local work only; "Design the stored shape for those now, so #372 needs no second migration"; "Do not send test emails; preview them instead"; report and stop when finished and verified.
- L2 Design. `TripperProfile` holds one draft per user as JSON plus a revision number; `TripperProfileVersion` holds each submitted copy. The published version is the latest approved one, so nothing has to be kept in sync. Text is `{ es, en }` next to its item, so reordering a list never separates a text from its translation.
- L3 Not stored, because #370, #372 or #379 drop them: cover note, cover description, travel-type text, the post linked from a place, the public URL.
- L4 Netlify limits a binary request to about 4.5 MB and a response to 20 MB (docs.netlify.com/build/functions/configuration). Files go up in 4 MB parts and the server checks the assembled file; videos are answered by range.
- L5 Required fields follow the prototype's own checks (name, country, city, 15-character headline, portrait and cover, one travel type, bio title, 80-character bio, one to three affinities) plus the archetype, which `GLOSSARY.md` says each profile has.
- L6 An independent check found three defects, fixed before closing: an account photo used as portrait was deleted when the Tripper changed their avatar; HEIC, M4A and damaged files passed as videos; an external or never uploaded image could enter a submitted copy. Now a profile only accepts files its own upload endpoint stored, each new one is looked up on save, and a video needs a real video track. Cost: a first draft no longer starts with the account's avatar and hero photo.
- L7 The editor stays closed through `TRIPPER_PROFILE_EDITOR_OPEN`. #372 opens it and connects `saveTripperProfileDraft` (`src/lib/tripper-profile/client.ts`), the submit route and the upload route. Until then the review emails and notifications would link to a closed page, and only the API can submit.
- L8 Commits: T1 67144450, T2 de33e965, T3 b622824a, T4 bd85783d, T5 4ef4f9e8, T6 d10537d5. The migration and the whole flow ran on an in-memory PostgreSQL (draft kept, conflict, fixed copy, replacement, one waiting version, last published kept). It has a single session, so real parallel requests are reasoned from the row lock and the unique index, not executed.
- L9 Before merging: apply the migration to the develop database, with approval. The admin home counts waiting profiles, so it fails without the tables.
