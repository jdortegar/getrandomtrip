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

- [x] T1 (S1, S2, S4, S6, S7) Data for the page: published content or the account, cards, ratings, stories. Inline.
- [x] T2 (S3, S5) Components: hide empty sections and their links, sign Randomtrip cards. Inline.
- [x] T3 (S1, S6-S10, S12) The page and the preview use it. Inline.
- [x] T4 (S11) Launch texts. Inline.
- [x] T5 (S8) Delete the components nothing uses. Inline.

## Log

- L1 2026-12-30, request: "merge it, close related isssues and continue with tripper page implementation". Limits from the first request still apply: ask before pushing, opening a PR, merging, deploying or migrating a shared database.
- L2 Design for S2: no data migration. Until a Tripper has a published profile, the page is built from their account (name, bio, photo, cover, location, destinations), in the new design. Copying the account into approved versions would point them at the account photo, whose file is deleted when the avatar changes, and Trippers added later would still need a page. The account data is already public today, so nothing new is shown. Replaces the acceptance criterion about checking a migration.
- L3 Every card links to `/experiences/by-type/<type>?tripper=<slug>`. That page already uses base prices for a type or level without an active experience, and keeps the Tripper's credit.
- L4 A travel type without an active experience is signed "By Randomtrip". All cards lead to the Tripper's landing. When no type is selected, "available" means the types the site lists publicly (production: solo, couple, group). A type the Tripper selected always shows, also family, honeymoon and pets, which the rest of the production site still marks as coming soon.
- L5 A profile without featured stories shows Randomtrip's editorial picks, as the editor promises: recent posts by different authors, signed by them. A page built from the account shows the Tripper's latest posts, as before.
- L6 An account without a cover shows a Randomtrip photo. The old page's planner, featured trips, benefits section and blog list are gone; their components, texts and query are deleted.
- L7 The listing at `/trippers`, the "by Tripper" page and the banner still use the account's name, photo and bio, not the published profile.
- L8 2026-12-30, checks. Full suite, lint, types and production build clean. In a browser with a throwaway local database: published, account-only, empty, inactive and unknown Trippers at 1440 and 360 px, no sideways scrolling or script errors, draft text never in the page. From the cards: own price on an offered type, base price on the others, and draft bookings saved with that Tripper's credit in the three cases. Emails previewed, none sent.
- L9 Not checked: real data on the shared develop database. Risk: none of the high-risk items (pricing and attribution code did not change).
- L10 2026-12-30, requested while testing: "i like that this section become in a carousel instead of a grid when there are more than 3 travel types" and "use the approved carousel design". The cards use the shared `EmblaCarousel` (round teal arrows and dots) above three types, and keep the grid up to three.
- L11 2026-12-30, "much better now check other sections and replace it": videos and stories use `EmblaCarousel` too, and the profile's own two carousels are deleted. The shared carousel gained localized button labels, `onSlideChange` (stops a playing video) and `staticAlign`.
- L12 2026-12-30, "every item in the social networks section must open in a modal ... instagram, tiktok, youtube must show content": each card opens its own modal (`TripperProfileMediaModal` + `TripperProfileMediaPlayer`), uploads included. TikTok moved from `embed/v2` to `player/v1`, the player its oEmbed returns. The in-card player and `EmblaCarousel.onSlideChange` are gone. Open: from the development network TikTok's player shows its own "Watch this video on TikTok" screen (`rate_limited`, HTTP 429), also when opened directly on tiktok.com in a regular browser; check from another network.
- L13 2026-12-30, "leave it active and remove the button" (map movement): the map always moves by dragging. So it doesn't trap the scroll, zoom needs pinch or ctrl/cmd + wheel, and on touch vertical swipes scroll the page until the map is zoomed in.
- L14 2026-12-30, "use the dropdown layout in this sidebar and remove the toggle and list main view": the atlas has only the map; its side panel lists the countries as dropdowns, one open at a time and in step with the map. The chips, the all-places list, `TripperProfileAtlasList` and `TripperProfileSegmented` are gone.
- L15 2026-12-30, "is the blog section wired with blog ?" / "yes but my user has posts": the stories step now says when there is nothing to pick and links to the blog. Open: posts an admin creates belong to the Randomtrip author (`createdById` keeps the person), so an admin who is also a Tripper has no posts of their own to feature.
- L16 2026-12-30, "create a post with mock data so we can test blog section": one published post tagged "Prueba" exists on the nonproduction database, id `cd84cb5cd89a0c153039a8248`; delete it after testing. Found on the way: that database still has the NOT NULL `blog_posts.title` column, so creating posts in the app fails there until `prisma/rollouts/blog-post-translations-contract.sql` is approved and applied. Whether production has the same state is unchecked.
- L17 2026-12-30, "yes" (check the nonproduction database and apply the blog contract rollout there): every old value was present in the translation rows (56 posts, 77 rows; the 32 changed slugs are in the slug history), so the rollout was applied and creating a post works again. Production untouched and unverified.
- L18 2026-12-30, "map section in prototype also is related with blogs" and "yes, it a post with location exists, add it to the map with a link "Read article"": brought forward from #379. Posts store `destinations` (`blog_posts.destinations`, migration `20261230120000_blog_post_destinations`), edited in the "Destinos" field of the blog editor, up to 10. Every published post with a destination is on its author's map, featured in "Tus historias" or not, and adds its place when "Tu recorrido" does not have it. Changing only the destinations of a published post needs no new review. The new layout of the blog editor stays in #379. Column applied to the nonproduction database; production gets it with the release.
- L19 2026-12-31, independent QA of the preview, fixes approved by "yes". (a) Five links led to `#undefined` and the "Mi mirada" section had no id: the ids were a constant exported from a "use client" file, which server components receive as undefined. Unit tests have no such boundary; `clientBoundary.test.ts` now forbids plain values in those files. (b) "Buenos Aires, Argentina, Argentina": the account's location carries the country; it is split when a draft starts and, for profiles already saved, when shown. (c) Replaces part of L4: types the home marks as coming soon (family, honeymoon, pets) show "Próximamente" and no link. Left as they are: the attribution bar on the home (product decision) and texts without a translation.
- L20 2026-12-31, "why we have this map [...] if all code is in english and anchors must use same convention ?": the map of Spanish ids is gone; the ids are the section names (`about`, `atlas`, `journeys`, `stories`). Found on the way: the phone menu pushed the page down, so choosing a section left its title out of view; it now opens over the page.
- L21 2026-12-31, checks. Unit tests, lint, types and production build clean. On the built page at 1440 and 375 px every in-page link lands on its section, phone menu included. Risk: none.
