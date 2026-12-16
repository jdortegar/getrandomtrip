---
description: >-
  Tokens, typography, cards, tables, buttons. Live UI kit:
  /design-system/components. Brand gallery: /design-system. Apply when
  building UI, or when the user mentions the design-system page or component
  gallery from another component.
alwaysApply: false
paths:
  - "src/components/**"
  - "src/app/**"
---

# Design System

Live UI kit: `/[locale]/design-system/components` (`src/app/[locale]/design-system/components/page.tsx`). Brand Book gallery: `/[locale]/design-system`. When a task refers to the design-system page, use those routes as the visual source of truth and update their demos when shared components change.

## Color Tokens

Brand context (why these colors, logo, voice, photography) lives in `.claude/rules/brand.md`.

### Two tiers

`src/app/globals.css` defines a **palette tier** named after the Brand Book colors, and a **role tier** that points at it. The hex values live only in the palette tier.

| Brand name     | Palette token    | Hex       | Role token  |
| -------------- | ---------------- | --------- | ----------- |
| Deep Teal      | `deep-teal`      | `#0F5C60` | `primary`   |
| Mineral Sage   | `mineral-sage`   | `#A4B4AA` | `secondary` |
| Ochre          | `ochre`          | `#E5A51C` | `feature`   |
| Off White      | `off-white`      | `#F3F2ED` | `ground`    |
| Canyon Clay    | `canyon-clay`    | `#D97E4A` | `xsed`      |
| Deep Teal Dark | `deep-teal-dark` | `#082E30` | —           |
| Sage Dark      | `sage-dark`      | `#4D5E54` | —           |
| Sky Drift      | `sky-drift`      | `#6BAAC9` | —           |
| Ink            | `ink`            | `#383838` | `ink`       |

Call-site rule:

- UI code uses the **role tokens** (`bg-primary`, `text-feature`, …). Never `bg-deep-teal` where `bg-primary` exists — Tailwind generates both, so this rule is the only guard.
- Palette names are allowed directly only for the three roleless colors and inside the design-system Brand part (`src/components/app/design-system/brand/**`).
- `deep-teal-dark` / `sage-dark`: text over light images only. `sky-drift`: no UI role yet — don't use it in UI. `canyon-clay`: XSED-only, through `xsed`.

### Role tokens

Eight canonical role tokens — use nothing outside these, the three roleless palette tokens above, and the Tailwind neutral scale:

| Token        | Hex       | Tailwind               | Usage                                      |
| ------------ | --------- | ---------------------- | ------------------------------------------ |
| Ink          | `#383838` | `bg-ink` / `text-ink`  | Headings, body text                        |
| Deep Teal    | `#0F5C60` | `bg-primary` / `text-primary` | Brand primary — nav, primary buttons, eyebrows, underlines, text links, carousel arrow/dot buttons, switch on-state, focus states |
| Mineral Sage | `#A4B4AA` | `bg-secondary` / `text-secondary` | Brand secondary — sections/containers, icon-puck washes — never text links or switch on-states |
| Ochre        | `#E5A51C` | `bg-feature` / `text-feature` | Brand feature/accent — high-emphasis CTA (`feature`/`pill` Button variants), KPI accent bar |
| XSED Orange  | `#D97E4A` | `bg-xsed` / `text-xsed` / `border-xsed` | XSED sub-brand accent — existing XSED badges/chips, `src/components/app/xsed/**`, and the `tertiary` Button variant; never a general-purpose accent outside the XSED line |
| Surface      | `#FFFFFF` | `white`                | Card and panel backgrounds                 |
| Ground       | `#F3F2ED` | `bg-ground`            | Off-White — page background (`<body>`, full-page wrappers), not card surfaces |
| Border       | `#E5E7EB` | `gray-200`             | Card borders, dividers                     |

`--color-secondary` (Mineral Sage, `#A4B4AA`) and `--color-feature` (Ochre, `#E5A51C`) are the source of truth in `src/app/globals.css`, each with a full `50`–`950` scale for future use — but every call site uses the bare token (`secondary`/`bg-secondary`/`text-secondary`, `feature`/`bg-feature`/`text-feature`), never a numbered shade. This is a deliberate choice: the bare tints are lighter than ideal text contrast on white (~2.2:1, below WCAG AA), but the numbered shades were dropped in favor of a single predictable token everywhere, matching how `primary` already works. Don't reintroduce a `-700`/`-800` suffix at a call site — if contrast needs fixing, fix the base variable itself. `--color-feature` also replaces Tailwind's default `yellow-400`/`-500`/`-600` wherever those were used as the brand accent (Button's `feature`/`pill` variants, KPI accent bars, star ratings) — the unrelated warning-badge yellows (`yellow-50/100/200/300/800/900`, e.g. `RemovableTag`'s `warning` variant, preview-mode banners) are untouched and stay generic Tailwind yellow.

### Color balance — per the brand book, not a suggestion

The brand book specifies a usage ratio, and **Deep Teal is the one most often gotten wrong**: it reads as a strong, saturated color, so it's tempting to reach for it as a full-bleed background (nav bar, footer, hero bands, section fills). Don't — the book explicitly caps it at **5–10%** of any view, reserved for **text, headings, navigation labels, icons, borders, and focus/hover states** — never as the dominant fill of a large area.

| Color | Share | Role |
| --- | --- | --- |
| Ground (Off-White) | 60% | The main canvas — page background, together with photography |
| Secondary (Mineral Sage) | 30% | Sections, containers, subtle/layered backgrounds |
| Primary (Deep Teal) | 5–10% | Text, headings, navigation, icons, borders, focus states — **not** a big-area fill |
| Feature (Ochre) | 0–5% | CTAs, highlights, moments that need attention — used even more sparingly than primary |

Concretely: `bg-primary` on a `<header>`/`<footer>`/full-width `<section>` is a violation. Use `bg-ground` (or `bg-secondary` for a "some areas, sections, containers" moment) for that large surface, and reserve `text-primary`/`border-primary`/`hover:bg-secondary` for the text, icons, and interactive accents living on top of it. `Navbar.tsx`'s solid-scroll state and `Footer.tsx` were both fixed to this rule — treat them as the reference implementation.

No dark mode. `<body>` is locked to `bg-ground text-ink`. Never add `dark:` variants.

---

## Typography

| Role            | Classes                                                                       |
| --------------- | ----------------------------------------------------------------------------- |
| Section heading | `font-barlow-condensed text-3xl font-bold uppercase leading-none text-ink` |
| KPI value       | `font-barlow-condensed text-5xl font-bold leading-[.9] text-ink`   |
| Price cell      | `font-barlow-condensed text-lg font-bold leading-none text-ink`          |
| Eyebrow         | `text-xs font-semibold uppercase tracking-[0.18em] text-primary`          |
| Table header    | `text-[11px] font-semibold uppercase tracking-wider text-neutral-500`         |
| Panel heading   | `text-xl font-semibold text-ink`                                      |
| Body / cell     | `text-sm text-neutral-700`                                                    |
| Caption / sub   | `text-xs text-neutral-500`                                                    |
| Label           | `text-sm font-medium text-neutral-500`                                        |

Use `font-barlow-condensed` for numeric KPI values, section headings, and price cells only. Everything else uses the default body font.

The Brand Book specifies the editorial voice as Barlow Condensed **Bold (700)** — use `font-bold`, never `font-extrabold`. See `.claude/rules/brand.md` for the three type voices.

---

## Section Header Pattern

Every dashboard section opens with this exact pattern. No plain `<h2>` without the eyebrow above it.

```tsx
{/* Header-only */}
<div>
  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
    {copy.eyebrow}
  </p>
  <h2 className="mt-1.5 font-barlow-condensed text-3xl font-bold uppercase leading-none text-ink">
    {copy.heading}
  </h2>
</div>

{/* Header + primary CTA (same row) */}
<div className="flex items-end justify-between gap-4">
  <div>
    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
      {copy.eyebrow}
    </p>
    <h2 className="mt-1.5 font-barlow-condensed text-3xl font-bold uppercase leading-none text-ink">
      {copy.heading}
    </h2>
  </div>
  <Link href={copy.ctaHref}>
    <Button className="h-11 rounded-sm border-2 border-primary bg-primary px-6 text-sm font-semibold uppercase tracking-[1.5px] text-white">
      {copy.ctaLabel}
    </Button>
  </Link>
</div>
```

Rules:
- Eyebrow describes context ("This month", "Your catalog"), not the section title.
- CTA button is ink-fill, near-square corners (`rounded-sm`), ALLCAPS — same flex row as heading, right-aligned.
- Never put the CTA below the heading.

---

## Card Styles

**KPI stat card** (large value + icon puck):

```tsx
<div className="flex flex-col gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-200">
  {/* Top: label left, icon puck right */}
  <div className="flex items-center justify-between">
    <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-500">
      {copy.label}
    </span>
    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary/10 text-secondary">
      <Icon className="h-4 w-4" />
    </span>
  </div>
  {/* Bottom: ochre accent bar + Barlow Condensed value */}
  <div className="flex items-stretch gap-3">
    <div className="w-1 shrink-0 self-stretch rounded-full bg-feature" />
    <span className="font-barlow-condensed text-5xl font-bold leading-[.9] text-ink">
      {value}
    </span>
  </div>
</div>
```

Icon puck colors: sage (`bg-secondary/10 text-secondary`) for most stats; ochre (`bg-feature/15 text-feature`) for rating only.

**Supporting strip** (secondary metrics row below KPI cards):

```tsx
<div className="flex rounded-2xl bg-white shadow-sm ring-1 ring-gray-200 overflow-hidden">
  {metrics.map((m, i) => (
    <div key={i} className="flex flex-1 items-center justify-between px-6 py-4 border-l border-gray-200 first:border-l-0">
      <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-500">{m.label}</span>
      <span className="font-barlow-condensed text-3xl font-bold text-ink">{m.value}</span>
    </div>
  ))}
</div>
```

**Panel card** (table / list section):

```tsx
<div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
```

Do NOT use `GlassCard` for dashboard pages — it belongs to marketing/public pages only.

---

## Table Anatomy

```tsx
<div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
  <div className="overflow-x-auto">
    <table className="w-full text-left">
      <thead>
        <tr className="bg-gray-50 border-b border-gray-200">
          <th className="px-5 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            {copy.column}
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-50">
        <tr className="hover:bg-gray-50 transition-colors">
          <td className="px-5 py-4 text-sm text-neutral-700">…</td>
        </tr>
      </tbody>
    </table>
  </div>
</div>
```

Column rules:
- **All columns left-aligned** — no center, no right-align on data columns.
- **Title cell**: `font-semibold text-sm text-ink` + subtitle below in `text-xs text-neutral-500 mt-0.5`.
- **Price cell**: `font-barlow-condensed text-lg font-bold leading-none text-ink`.
- **Date cell**: `text-sm text-neutral-500`, format as "Jun 18, 2026".
- Always `overflow-hidden` on the wrapper and `overflow-x-auto` on the inner container.

---

## Filter Row

```tsx
<div className="flex items-center justify-between gap-3 flex-wrap">
  <div className="flex items-center gap-2 flex-wrap">
    <Select className="h-11 rounded-lg border border-gray-200 shadow-sm text-sm" />
    <Select className="h-11 rounded-lg border border-gray-200 shadow-sm text-sm" />
    {hasActiveFilters && (
      <Button variant="ghost" className="h-11 rounded-sm border border-gray-200 px-4 text-[13px] font-medium text-neutral-600">
        ✕ {copy.clearFilters}
      </Button>
    )}
  </div>
  <span className="text-[13px] text-neutral-400">
    {filtered} {copy.of} {total} {copy.count}
  </span>
</div>
```

Count format: `{filtered} of {total} {localized-noun}` — both keys must exist in both locales.

---

## Badges, Chips & Tags — Four Roles, Not One Shape

There are four distinct semantic roles for a small rounded label. Each has exactly one canonical treatment. **Do not invent a fifth role or a second treatment for an existing role** — that's how this app ended up with 4 duplicate status-badge components and 3 overlapping generic pill primitives before this rule existed. Pick the role by what the label *does*, then use its canonical component:

| Role | Question to ask | Shape | Canonical component |
| --- | --- | --- | --- |
| Status indicator | Is this reporting a system-owned state the viewer can't act on directly? | `rounded-[6px]` + dot | `ExperienceStatusBadge` / `StatusBadge` (see below) |
| Category / type label | Is this describing what something *is*, not what state it's in? | `rounded-[6px]`, no dot | `ExperienceTypePills` / the manual chip style below |
| Toggleable filter chip | Can the viewer click this to turn it on/off? | `rounded-full` | `components/Chip.tsx` |
| Removable tag | Did the viewer type or pick this, with an ✕ to take it back out? | `rounded-full` | `components/RemovableTag.tsx` |

`rounded-[6px]` is for **read-only** roles (status, type) that live in dense tables and cards. `rounded-full` is for roles the viewer **interacts with** (toggle, remove) — they need the larger touch target a pill gives. Don't collapse the two shapes into one: a toggleable chip forced into `rounded-[6px]` loses its obvious "this is clickable" affordance.

### Status indicator (read-only)

Use `<ExperienceStatusBadge>` from `@/components/common/ExperienceStatusBadge`, `<StatusBadge>` from `@/components/app/admin/StatusBadge`, `<BlogStatusBadge>`, `<EarningStatusBadge>`, or `<TravelerStatusBadge>` — whichever matches the domain. Never write inline badge styles for a status, and never add a 6th status-badge component: all five above render through the shared `<StatusIndicatorBadge>` (`@/components/common/StatusIndicatorBadge`), which owns the actual markup. If a new domain needs a status badge, give it its own color map and fallback logic, then render through `StatusIndicatorBadge` — don't copy/paste the JSX again.

```tsx
<ExperienceStatusBadge
  status={item.status}
  label={copy.status[item.status as keyof typeof copy.status] ?? item.status}
/>
```

Shape: `rounded-[6px]` with a colored dot — never `rounded-full`. Dict keys must match Prisma enum exactly (SCREAMING_SNAKE_CASE).

Every family maps its statuses onto **one brand-aligned tone set**, `BADGE_TONES` in `src/components/ui/badgeTones.ts`, shared by `StatusIndicatorBadge` and `Badge` (plus `category` for type and level labels). Never add a tone with a generic Tailwind hue (sky, purple, blue, amber, gray) — a test fails if one appears.

| Tone | Meaning | Wash / border | Text | Dot | Examples |
| --- | --- | --- | --- | --- | --- |
| `success` | live / done well | green-50 / green-200 | green-800 | green-500 | `ACTIVE`, `PUBLISHED`, payment `APPROVED`, email `DELIVERED` |
| `danger` | problem | red-50 / red-200 | red-800 | red-500 | `INACTIVE`, `CANCELLED`, `FAILED`, `BOUNCED` |
| `ochre` | needs attention / pending; the reveal | `feature/15` / `feature/50` | `ink` | `feature` | `DRAFT`, `PENDING_PAYMENT`, payment `PENDING`, trip `REVEALED` |
| `sage` | in progress / booked | `secondary/35` / `secondary` | `primary` | `primary/50` | trip `CONFIRMED`, `PENDING_REVIEW`, `SENDING`, `INVITED` |
| `teal` | finished / with the tripper | `primary/10` / `primary/25` | `primary` | `primary` | trip `COMPLETED`, `PENDING_TRIPPER_REVIEW`, role `ADMIN` |
| `ground` | inactive / other | `ground` / gray-200 | neutral-600 | neutral-400 | `ARCHIVED`, `SAVED`, `QUEUED`, `REFUNDED`, unknown |

Trip statuses read the same in traveler and admin views (`TRIP_LIFECYCLE`); the traveler view only calms `COLLECTING` to `ground` since the traveler isn't asked to act. Sage and Ochre never carry badge text (below AA on white); they tint the wash and dot only. All text is ≥ 6:1 on its wash.

`<StatusBadge>` (`variant="trip" | "payment" | "role"`) renders through `StatusIndicatorBadge`. Always pass a translated `label`; never render the raw enum `status` as text.

Category/type labels (`Badge kind="category"`, non-XSED `product`) use the sage wash (`secondary/20` / `secondary/60`) with Deep Teal text, never a status hue.

### Category / type label (read-only)

Use `<ExperienceTypePills>` from `@/components/common/ExperienceTypePills`. Never write inline chip styles.

```tsx
<ExperienceTypePills types={exp.type} level={exp.level} locale={locale} />
```

Manual chip style when needed outside the component:

```tsx
<span className="rounded-[6px] border border-secondary/60 bg-secondary/20 px-2 py-0.5 text-[11px] font-medium text-primary">
  {label}
</span>
```

Level: `<Badge kind="level">` in the same row and the same `category` tone as the type chips. Types and level share one color — don't give the level or each type its own.

Existing XSED category badges/chips use `<ProductBadge value={label} />`. It uppercases only the exact product marker and uses `bg-xsed` with `text-white`, as explicitly requested. White text on the existing orange does not meet WCAG AA for small text. This is a **badge-only** treatment: never wrap navigation, headings, tabs, prose, or plain summary/level text. Keep translated TGIS labels and free-form content unchanged. Do not use the legacy red `xsed-50`–`xsed-800` scale for orange branding.

### Toggleable filter chip (viewer clicks to select/deselect)

Use `Chip` from `@/components/Chip` for any single- or multi-select toggle — traveler-type pickers, addon selectors, segmented filters. Its `active` boolean is the on/off state; don't hand-roll `active ? "border-primary bg-primary text-white" : "border-gray-200 bg-white text-neutral-500"` inline at a new call site.

```tsx
<Chip active={isSelected} onClick={() => toggle(key)}>
  {label}
</Chip>
```

Never reduce an unselected chip's opacity (e.g. `opacity-40`) to signal "not selected" in a read-only display — that reads as a broken/loading state, not a deliberate off-state. Use the border/fill contrast instead (see Traveler Types example in the tripper settings page).

### Removable tag (viewer-entered value, has a functional ✕)

Use `RemovableTag` (default export) from `@/components/RemovableTag` for anything the viewer added and can remove — destinations, selected addons, uploaded document tags.

```tsx
<RemovableTag item={{ key, value, onRemove: () => remove(key) }} color="secondary" />
```

The ✕ only renders when `onRemove` is passed. **Never render a bare `✕`/`X` icon next to a label to *imply* removability on a read-only review/summary screen** (e.g. an order-confirmation step) — if the viewer can't actually remove it there, don't show the affordance.

---

## Table Action Buttons

Use `<TableIconButton>` / `<TableIconLink>` from `@/components/ui/TableIconButton` for icon-only row actions in tables. These include a tooltip — never use the browser `title` attribute alone.

```tsx
import { TableIconButton, TableIconLink } from "@/components/ui/TableIconButton";

<TableIconLink href={`/path/${id}`} title={copy.edit}>
  <Pencil className="h-4 w-4" />
</TableIconLink>

<TableIconButton title={copy.delete} danger onClick={() => handleDelete(id)}>
  <Trash2 className="h-4 w-4" />
</TableIconButton>
```

Size: `34×34px`, `rounded-[6px]`, `border border-gray-200`. Danger hover: red border + red-50 background.

Use `<RowActions>` from `@/components/common/RowActions` only for simple edit/delete pairs outside tables where a tooltip is not needed.

---

## Icons

- Stat card icon puck: `h-4 w-4` inside a `h-9 w-9 rounded-full` puck
- Inline action icons: `h-4 w-4`
- All icons from `lucide-react`

---

## Buttons / Links

- Primary CTA (ink): `h-11 rounded-sm border-2 border-primary bg-primary px-6 text-sm font-semibold uppercase tracking-[1.5px] text-white`
- Navigation action: `<Button asChild variant="ghost">` wrapping `<Link>`
- Panel CTA: `<Button asChild size="sm">`
- Never use raw styled `<a>` or `<Link>` for actions — always go through `Button`
- Editorial surfaces styled after the reveal prototype ("Tablero v2" — the revealed trip page) use `ButtonV2` (`@/components/ui/ButtonV2`) instead: near-square corners (`rounded-sm`), sentence case, regular weight, icon pushed to the end, 2px lift on hover (none with reduced motion). Variants: `primary` (Deep Teal), `light` (Off White → Ochre on hover; on photos and teal bands), `outline`; sizes `default` / `sm` / `icon`. `Button` stays the default everywhere else.
- Text links (inline links, "View all →", receipt/support/privacy links) are Deep Teal: `text-primary underline transition-colors hover:text-primary/80` (or `hover:underline` when not underlined at rest). Never `text-secondary` — Mineral Sage on white is ~2.2:1, below WCAG AA for text.

### Async action feedback

- Every button that starts async work must show a visible pending state until it settles; `disabled` alone is insufficient.
- Use a `Loader2` spinner (`aria-hidden`, `animate-spin h-4 w-4`) plus a localized progress label from the dictionary (for example, `Saving…` / `Guardando…`). Set `aria-busy` on the button.
- Disable the action while pending and guard the handler against rapid duplicate submissions. Reset pending state in `finally`, preserve actionable error feedback, and allow retry after failure.
- Test with a deferred promise: pending spinner/label and busy state, duplicate protection, and recovery after both success and rejection.

---

## Page Header

Dashboard pages use `<HeaderHero>` (not `<Hero>`):

```tsx
<HeaderHero
  title={copy.header.title}
  description={copy.header.description}
  videoSrc="/videos/hero-video-1.mp4"
  fallbackImage="/images/bg-playa-mexico.jpg"
/>
```

---

## Layout

**Standard section page:**

```tsx
<Section>
  <div className="rt-container text-left">  {/* text-left is REQUIRED — Section adds text-center */}
    <div className="space-y-10 py-10">
      {/* Section header */}
      {/* KPI grid: grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 */}
      {/* Supporting strip */}
      {/* Panel card (table / list) */}
    </div>
  </div>
</Section>
```

**Multi-step form page (New Experience / multi-step flows):**

```tsx
<div className="min-h-screen bg-gray-50">
  <JourneyContentNavigation … />
  <div className="rt-container py-4 sm:py-8">
    <div className="flex flex-col lg:flex-row gap-8">
      <JourneyProgressSidebar className="hidden lg:block" />  {/* sticky sidebar */}
      <div className="flex-1 min-w-0">                       {/* main content */}
        …
      </div>
    </div>
  </div>
</div>
```

**Critical**: `Section` component (`src/components/layout/Section.tsx` line 63) applies `text-center` to its inner wrapper. Always add `text-left` to the `rt-container` div — otherwise all content inherits centered alignment.

---

## Emails

Templates in `src/emails/` are built from the shared parts in `src/emails/components/`. Never hand-roll heading, button or panel styles in a template.

- `EmailLayout` — Off White canvas, colour logo header, white card, and `EmailFooter` (the app footer, read from `dict.footer`). Content is left-aligned.
- `EmailHeading` (optional `eyebrow`), `EmailText` (`body` | `note`), `EmailDetailList` (key/value rows), `EmailPanel` (Off White block with a label).
- `EmailButton` — ButtonV2 shape, `sm` size by default (44px; `size="default"` for 58px). `primary` (Teal) by default; `feature` (Ochre) only for moment emails (reveal, trip start, trip completed); `xsed` (Canyon Clay) only for XSED. `align="center"` only inside centred marketing blocks.
- Colours and fonts come from `src/emails/components/tokens.ts`. Images are PNG (no SVG) served from `EMAIL_ASSET_ORIGIN`.
- Editorial weight is 700; `emailBrandRules.test.ts` fails on 800 or a template without the shared footer.
