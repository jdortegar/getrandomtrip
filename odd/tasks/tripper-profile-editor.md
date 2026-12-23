# Update the Tripper profile editor to the new design (#372)

Branch `feat/tripper-profile-editor` from `develop`; one PR into `develop`, one commit per task. Delivery: ask-on-risk. Decisions live in #370, terms in `GLOSSARY.md`, stored shape and API in `odd/tasks/tripper-profile-backend.md`.
Tests: `npx vitest run <paths>`, `npm run typecheck`, `npm run lint`.

## Specs

- S1 "Steps follow the new order: identity, travel types, about you, places, media, stories".
- S2 "Titles, hints and labels match the prototype", in the neutral Spanish the site already uses.
- S3 "A live preview shows beside the form on desktop".
- S4 "Portrait and cover can be framed by dragging or with the keyboard".
- S5 "The Tripper picks one archetype from three suggested by keywords in the bio"; "The archetype list is fixed and translated". No AI (#370).
- S6 "The Tripper can add their own affinities, up to three in total".
- S7 "All six travel types can be selected, each with its own photo".
- S8 "The travel-type text and the accessible cover description are no longer asked for; the description is generated".
- S9 "LinkedIn and website links are kept".
- S10 "The Tripper can translate their text with AI and edit the result".
- S11 "The layout works from 360px wide".
- S12 "All text is in Spanish and English".
- S13 "The existing six-step editor matches the new prototype and works with the saved draft": it loads, saves, uploads, submits and shows the review state through the #371 API. The public URL applies at once, outside the review (#370).

## Tasks

- [x] T1 (S5, S6, S10, S13) Rules without UI: suggestions, progress and problems per step, translation, one-language view. Inline.
- [x] T2 (S13) Browser calls to submit, upload in parts and change the public URL. Inline.
- [x] T3 (S7, S8) Public profile components read the new view. Inline.
- [x] T4 (S1, S2, S4-S9, S12) The six steps edit the stored content. Inline.
- [x] T5 (S3, S10, S11, S13) Live preview, translation, saving and submitting; page connected. Inline.

## Log

- L1 2026-12-22, request: "yes" to "Want me to start #372 on a new branch from `develop`, working locally only?"; later "work in the main checkout". Limits from the first request still apply: ask before pushing, opening a PR, merging, deploying or migrating a shared database; report and stop when finished.
- L2 Design. The editor's state is the stored `TripperProfileContent`. Public components read `TripperProfileView`, the same content in one language, built by one function that the preview uses now and the public page will use in #374.
- L3 The page stays closed (`TRIPPER_PROFILE_EDITOR_OPEN`) until #374 publishes the profile, as #371 asks. Replaced by L12.
- L4 Kept although the prototype's editor lacks them, because #372 does not list them as removed: the photo gallery of the media step and the "I know this place up close" mark.
- L5 Dropped from the places step: linking a post to a place. #370 makes a post's destinations decide that.
- L6 Places are stored without coordinates. The existing city search uses Mapbox's temporary geocoding, which is not meant for storing results; the source of the pins is decided with the public map.
- L7 Commits: T1 `acdc7ae6`, T2 `a66a2d99`, T3-T5 `bcb17456` (one commit, because the steps, the public components and the preview share the new content type), visual fixes `dc677e17`.
- L8 2026-12-23, checks on `dc677e17`: full suite 9,848 passed; typecheck, lint and production build clean. In a browser: six steps at 360, 1280 and 1440 px without sideways scrolling or console errors; framing by drag and arrow keys; problem list focuses the field. With a throwaway local database and file store, page flag on: upload, save, URL change, submit (replaces the waiting version), and a second tab refused with its text kept.
- L9 Not checked: translation against the real AI service (tests use a fake reply).
- L10 Native assessment against `origin/develop`: medium, review not due (`under_budget`). Risk: none of the high-risk items.
- L11 2026-12-23, request: "im getting a 404 for /dashboard/tripper/profile", then "yes" to opening the page on local dev servers only. It stays closed in every production build. Open question: own page linked from settings, or inside Tripper settings.
- L12 2026-12-23, request: "how the public profile will be live to enable this page if this page has the content that the public profile needs ? I think the logic is inversed", then "Mi perfil tab needs to appear in the dashboard only if user has a tripper rol". The editor opens before the public page (#374): the switch is gone, a "Mi Perfil" tab sits next to settings in the Tripper dashboard, and that dashboard already requires the Tripper role from the database (admins without it are sent away). The editor, the approval email and the notification say the profile shows when the new page launches.
- L13 For #374: remove `ProfileLaunchNotice` and its text, restore the "public now" texts and the public link in the approval email, and skip profiles that already exist when copying current Trippers over.
- L14 2026-12-23, request: "i love A lets implement in the same input component using a size attribute" (A: same look, smaller, 44px). `FormField`, `FormSelectField` and `TextAreaInput` take `size="sm"`; the default is unchanged, so public pages and the other dashboard forms look the same. Used in every field of My Profile.
- L15 2026-12-23, request: "About this "Hasta entonces, los viajeros siguen viendo los datos de tu Configuración." this page will replace the current configuration". The notice no longer mentions settings. Replacing `/dashboard/tripper/settings` (what moves, and when) is waiting for an answer.
- L16 2026-12-23, request: "leave for now, but marked as deprecated so we dont add changes there". Tripper settings keeps working and is marked `@deprecated` in code and in `AGENTS.md`. When it is removed (with or after #374): move the visibility switch, tier and commission to My Profile, drop the totals, keep private account data in traveler settings, remove the tab and redirect the old address.
- L17 2026-12-23, request: "and remove all references to it". Nothing links to Tripper settings now: no dashboard tab, no sidebar entries, and traveler settings shows Trippers only their private account. The page still opens by its address. The editor eyebrow says "Perfil público" instead of "Configuración de cuenta".
- L18 2026-12-23, requests: "configuration page has to be visible since we have the settings for travelers there", then "i mean leave the UI but dont included in the changes". Everything in L17 is undone: the settings page, its tab, its toggle and the design system example are as they were before this branch. Only the `@deprecated` notes and `AGENTS.md` remain.
- L19 2026-12-23, requests: "profile tabs and steps must have the same fields as the prototype, i see some fields missing or in a different position, check it", "'como viajas' section should have same layout as the proto", "review font sizes as well". Compared step by step in a browser. Identity: the link sits between the city and the intro line, with the domain inside the box. Travel types: one row per type, photo on the left. About you: the count is above the chips. Places: typed country, countries as chips, cities in groups that open; the "I know this place up close" mark is gone (`isLocalExpert` stays in the stored shape, always false). Media: the photo gallery is gone from the step (its component and stored field stay), poster beside its button. Stories: chosen ones ordered in the same card. Font sizes follow the prototype, never under 11px. Kept on purpose: LinkedIn and website (S9), the language bar (S10), 15px inputs (option A), a save button for the link (it applies at once), cities typed by hand (the prototype has only a sample catalog). Not added: choosing stories per place, because #370 says a post's destinations decide its place on the map.
- L20 2026-12-23, requests: "use proper dropdown here" (profile language), "for the first section, proto doesnt have arrows in the buttons or links and this section looks different" (strip under the hero), "image section is also unaligned". The language uses the shared dropdown. The public hero, top bar and mobile buttons have no arrows; the strip shows formats, support and map with icons and titles, also on phones. Portrait and cover share one height through 4fr/9fr columns, uncropped (the prototype crops both to 200px).
- L21 2026-12-23, request: "change the cover text to match the proto, it uses the \"Tu frase de presentación \"". Checked by editing the prototype: that phrase fills the text beside the button; the cover shows the archetype. The cover now has only the archetype, in two lines; logo, payoff, city and map label removed.
- L22 2026-12-23, request: "update this section with prototype layout" (travel-type cards of the public profile). New heading with the Tripper's name; each card shows product, author with portrait, type, description and a button. The four trust points are gone (not in the prototype). `ratings` is optional and not passed yet: #374 allows only averages of real reviews, and today's site values are placeholders.
- L23 2026-12-23, request: "on every step change data must be saved". Any change of step stores the draft without blocking or a success message; failures show the usual message. Saves run one at a time (two at once would look like a conflict), and submit waits for them. Content the server refused is not resent until it changes. The public link is not saved this way: it applies at once and old links stop working, so the typed value is kept and still needs its button.
- L24 2026-12-23, request: match the headings of the remaining public sections to the prototype "exacalty also update this UI section" (about). About: landscape portrait with the affinities over it, bio beside it; notebook frame and number removed. Headings: no section numbers, prototype texts and sizes. The stories section keeps its cards; the prototype puts its heading beside a carousel.
- L25 2026-12-23, request: "yes" to the three remaining differences on the public profile. Stories: heading beside a carousel of photo cards. Map: no "up close" filter or labels (the stored field stays, always false for new places). Arrows removed from buttons and links; carousels say previous/next.
- L26 2026-12-23, request: "yes" to bringing the photo gallery back to "Fotos y canales", because the public profile shows a gallery and nothing else fills it. The prototype has no such field.
- L27 2026-12-23, request: "for contry selector like in Tu recorrido or where I live use the selector used in the Journey with autocomple, same for city". Both steps share ProfilePlaceFields over the Journey pickers. Choosing another country clears the city; a city missing from the search can be typed. Coordinates are still not stored (L6).
