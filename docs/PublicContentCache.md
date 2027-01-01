# Public content cache

Public pages read the same data for every visitor. Those reads are cached so
page views and crawlers do not wake the Neon database, which bills the time it
is awake and sleeps after 5 idle minutes.

The code is in `src/lib/cache/publicContent.ts`:

- `cachePublicRead(key, read)` caches a read for up to 24 hours.
- `refreshPublicContent()` makes the next visit read the database again.

## Rules

1. **After a write to users, experiences, blog posts, reviews, site settings or
   published Tripper profiles, call `refreshPublicContent()`** once the write has committed. Skip it only
   when no public page shows the data (passwords, travel documents, profile drafts).
2. **Never cache** sessions, bookings, checkout prices or live availability.
   `/xsed/book` and `/api/xsed/drops/[slug]/sold-count` read the database.
3. Let the cached read throw. Errors are not cached, but a fallback such as `[]`
   would be, so catch outside the cached function.

4. **Do not cache by a value a visitor can invent** (a slug, a filter): each new
   value would be a query and a stored entry. Check it against a cached list of
   known values, like `findPublishedBySlug`, or filter a cached list, like
   `listPublished`.

`contentWrites.test.ts` fails when a file writes that content without refreshing.
Add the call, or add the file to its exceptions with the reason.

## Good to know

- Only the running production server caches. Development, builds, tests and scripts
  read fresh data.
- Every refresh replaces a random id that is part of each cache key. A read that
  overlaps a write is stored under the old id, so it cannot bring old data back.
- Edits made with SQL or a script do not refresh the cache. They show within 24
  hours, or as soon as someone saves any public content in the app. Until then, a
  slug added that way answers 404.
- XSED testimonials come from completed trips, so a new one can take 24 hours.
