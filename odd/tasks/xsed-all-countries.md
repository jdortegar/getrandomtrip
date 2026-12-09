# XSED in every country

Objective: sell XSED in every country, each visitor's Sunday 18:00–22:00 window in their own timezone, one weekly stock per country. Branch `feat/xsed-all-countries` (from `develop`).
Delivery: `ask-on-risk`, PR into `develop`, then release only when the user asks. Runner: `npx vitest run --dir src`; checks `npx tsc -p tsconfig.json --noEmit`, `npm run lint`. No commits without asking the user first (user rule).

## Specs

- **S1 — Every country is on sale.** "we must support US and Europe" → "the operation part is handled, so we can sell in all countries". No admin on/off list, no "not available in your country" screen.
- **S2 — Window in the visitor's own timezone, one stock per country.** User choice: "Local time, one stock (Recommended)" — "Every visitor's window is Sunday 18:00–22:00 in their own timezone, and the booking check uses that same timezone. The country still shares one weekly stock of 10. Fixes the existing Brazil gap too."
  - The `/xsed` countdown, the drop date and the `/xsed/book` server gate use the same visitor timezone.
  - Server gate: the visitor timezone from Netlify's `x-nf-geo` header when present and valid for the request country; otherwise the country's primary zone. Assumption: `x-nf-geo` carries a `timezone` field (unverified until deployed; the fallback keeps today's behavior).
  - Sold count: any country code is accepted; the stock stays per country.
- **S3 — Complete country ↔ timezone data.** Generated from IANA tzdata `zone.tab` (2026f) plus legacy alias links from `tzdata.zi` (e.g. `Asia/Calcutta`, `Europe/Kiev`), committed as a static table with no runtime dependency.
  - Primary zone per country = first `zone.tab` zone, except hand-picked overrides where that zone isn't the most populated: AU `Australia/Sydney`, BR `America/Sao_Paulo`, CA `America/Toronto`, RU `Europe/Moscow`, UA `Europe/Kyiv`. Existing Latin American primaries are unchanged.
  - Multi-offset countries (23, e.g. US, CA, BR, MX, AU, RU) keep "a valid browser zone inside the country wins" for trip departure time zones (`resolveDepartureTimeZone`).
- **S5 — Drop email for every timezone (derived from S1).** The site promises "Te avisaremos 10 minutos antes de que se abra la venta cada domingo." Every subscriber gets it at about 17:50 their local Sunday, including Europe, Asia, Oceania and half-hour zones (India UTC+5:30, Nepal +5:45, Newfoundland −3:30). Today the cron covers UTC−2 to UTC−8 only.
  - Cron every 5 minutes on Sunday and Monday UTC; each run emails subscribers whose local time (stored signup timezone; null → Buenos Aires as today) is Sunday 17:45–17:55 and who weren't emailed in the last 72 hours.
- **S6 — Sold counter on the visitor's clock (L14).** The automatic increments (+1 per 20 min from 18:00, capped at capacity) follow the visitor's own timezone, so every visitor's bar starts from the real count at their local 18:00. Stock stays one per country. A visitor zone that doesn't belong to the requested country, or is missing/invalid, falls back to the country's primary zone.
- **S4 — Countdown hydration fix (prerequisite, from the post-release QA).** `/xsed` logged React #418: server HTML must not depend on the clock or timezone; placeholders until the first client sync. Spanish "Next drop" label → "Próximo drop".

## Tasks

| ID | Specs | Route | Status | Evidence |
| --- | --- | --- | --- | --- |
| T1 | S4 | inline | done, fa2283d1 | CountDown tests RED→GREEN; 9 browser loads in 3 timezones, 0 hydration errors |
| T2 | S3 | inline | done, feat(xsed) worldwide commit | country-tz tests 25 RED → GREEN; generated table: tzdata 2026f, 247 countries, 253 aliases, 23 multi-offset |
| T3 | S1, S2 | inline | done, feat(xsed) worldwide commit | `visitorTimezoneFromHeaders` RED (missing module) → 11 GREEN; book gate uses it; sold-count US test (7 = 1 real + 6 auto at 20:00 NY) |
| T4 | S2, S3 | inline | done, feat(xsed) worldwide commit | trip-timezone worldwide pins; Latin American primaries pinned unchanged; backfill: España now `ambiguous`/Madrid |
| T6 | S5 | inline | done, feat(xsed) worldwide commit | `isInNotifySendWindow` + route tests RED → GREEN; every country zone reached exactly once per week |
| T7 | S1 | inline | done, feat(xsed) worldwide commit | dead code removed; XSED tests 721 green |
| T8 | S6 | inline | done, feat(xsed) worldwide commit | 6 tests RED → GREEN (unit, API `?tz=`, polling URL); src 754 files / 8627 tests, scripts 145, tsc 0, lint 0 |
| T5 | S1–S5 | verifier | done, feat(xsed) worldwide commit | verifier: S1–S5 PASS, 0 blockers; fixes below; final: src 754 files / 8620 tests, scripts 145, tsc 0, lint 0; browser 10 loads in 5 zones, 0 hydration errors |

- **T1** — Countdown renders the same server HTML regardless of clock/timezone; "Próximo drop".
- **T2** — Generated country↔timezone table + generator script; `countryToTimezone`, `timezoneToCountry`, `isMultiTimezoneCountry` read it; `SUPPORTED_TIMEZONES`/`detectSupportedTimezone` accept any known zone.
- **T3** — Visitor-timezone window: `/xsed/book` gate reads the `x-nf-geo` timezone (validated) with country fallback; countdown for any browser zone; sold-count API and counter for any country.
- **T4** — Regression pins for shared callers: `resolveDepartureTimeZone` (trip reveal timing) for US/EU, Latin American behavior unchanged, campaign week, `useNextXsedDropDay`.
- **T6** — Drop-notify by local time: `isInNotifySendWindow(tz, now)` replaces `getNotifyTargetUtcOffset`; route filter + 72 h dedupe; Netlify schedule `5,20,35,50 * * * 0,1` (see L10).
- **T7** — Remove the unused, Latin-America-only `isWithinServerOuterBoundary` and its constants; drop "LATAM" wording in XSED docs/comments.
- **T8** — `computeDisplayedSold` takes the visitor zone; sold-count API reads `?tz=` (validated against the country); `useXsedSoldCount`/`CountDown` send it.
- **T5** — Independent verifier (Risk items 1, 2, 3, 5: real emails sent by the cron, the booking-window guard, shared trip-timezone code, cron schedule), then full checks and browser QA.

## Log

- **L1 (2026-12-08, user, verbatim):** "we must support US and Europe"
- **L2 (decision):** window rule — "Local time, one stock (Recommended)".
- **L3 (decision):** Europe scope — "EU + UK, CH, NO, IS (Recommended)" (superseded by L5).
- **L4 (user, verbatim):** "why we can not support ? what is the cost ?" — answered: code cost low; each on-sale country commits operations to deliver within 300 km.
- **L5 (user, verbatim):** "the operation part is handled, so we can sell in all countries"
- **L6 (user, verbatim):** "create an ODD for it"
- **L7 (evidence):** today only `/xsed/book` enforces the window server-side (`countryToTimezone(x-country) ?? Buenos Aires`); checkout does not re-check it. `COUNTRY_TZ` also feeds `resolveDepartureTimeZone` (`src/lib/helpers/tripTimeZone.ts`). tzdata 2026f: 247 countries, 418 zones, 253 alias links; 23 countries span several UTC offsets.
- **L8:** Engram mirror pending — no Engram tools in this session.
- **L9 (evidence):** `getNotifyTargetUtcOffset` returns only offsets −1…−12 and the Netlify cron runs `50 0-1,19-23 * * 0,1` (Sun 19:50–Mon 01:50 UTC); signups already store the raw browser timezone (`XsedNotifyForm.tsx:42`), so European/Asian subscribers have usable data. `isWithinServerOuterBoundary` has no callers outside its test.
- **L10 (decision):** cron cadence `5,20,35,50 * * * 0,1` instead of every 5 minutes: every real UTC offset is a multiple of 15 minutes, so each zone's 17:50 falls on UTC :05/:20/:35/:50 (one run per zone), and runs where no zone is due return before touching the DB — keeps Neon compute low (Free-plan CU-hour limit). Formatters are cached per zone.
- **L11 (evidence):** shared-code effects, accepted as fixes: a US/EU origin now departs on its country's zone instead of the browser's or Buenos Aires; Ecuador with a Galápagos browser keeps Galápagos. Bare `npm test` also collects a stale `.claude/worktrees/agent-a228…` checkout (110 failures there, not on this branch); checks use `--dir src` and `--dir scripts`.
- **L12 (verifier):** S1–S5 PASS; only shared-code difference is `isMultiTimezoneCountry("EC")` false→true (accepted, L11). Should-fix: `Etc/GMT+12` subscribers never emailed (no country zone at UTC−12) → pre-check now also covers UTC and Etc/GMT±N (route test RED→GREEN). Nit: signup stored any timezone string → now only Intl-valid names ≤ 64 chars (tests RED→GREEN). Accepted as-is: a run missed by >9 min means no email that week (unchanged from before); headers assumed CDN-set (unchanged trust model).
- **L13 (browser QA):** found `getCountdownTarget` truncating fractional offsets (Kolkata countdown 30 min early; St John's, Kathmandu, Adelaide too) — pre-existing, exposed by worldwide zones. Fixed (ms arithmetic), 5 tests RED→GREEN; Kolkata now exactly 8 h 30 m ahead of Buenos Aires in the browser. `/xsed/book` with spoofed US/JP geo headers renders (200); open-window booking not exercised (today is Tuesday).
- **L14 (2026-12-09, user, verbatim):** "yes, use the visitor's timezone" — answering the finding that the counter runs on the country's primary clock (a Los Angeles visitor opens at 9/10, then 10/10 after 19:00 PT).
- **L15 (browser QA, T8):** browser clock faked to Mon 2026-12-14 02:40 UTC in 6 zones, 0 page/hydration errors. Los Angeles/New York/Tijuana/Mexico City: window open, time to close 3:20/0:20/3:20/1:20, Buy link shown, polls `?country=US&tz=America/Los_Angeles` (and the equivalents) → 200. Buenos Aires (23:40) and Kolkata: closed, no polling; Kolkata next drop 6d 9h50 (half-hour fix holds). The server's clock could not be shifted (blocked by the permission check), so the API answered on the real Wednesday clock (0 increments, 0 local sales); the server's increment math is covered by route tests only.
- **L16 (2026-12-09, user, verbatim):** "yes, commit both" — T1 committed as fa2283d1; T2–T8 in the following feat(xsed) commit.
- Next: push and PR into develop (user decision).
