import { cachePublicRead } from "@/lib/cache/publicContent";
import { listPublished } from "@/lib/blog/blogRepository";
import { isContentLocale } from "@/lib/blog/locales";
import { isPublicXsedExperience, PUBLIC_XSED_EXPERIENCE_WHERE } from "@/lib/xsed/publication";
import { XSED_EXPERIENCE_WHERE } from "@/lib/experiences/xsedExperience";
import type { Prisma, TripRequestStatus } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import type { DropEntry } from "@/types/core";
import type { PublicBlogSummary } from "@/types/blog";

const SOLD_TRIP_REQUEST_STATUSES: TripRequestStatus[] = [
  "SAVED",
  "PENDING_PAYMENT",
  "COLLECTING",
  "CONFIRMED",
  "REVEALED",
  "COMPLETED",
];

const xsedListSelect = {
  type: true,
  level: true,
  status: true,
  isActive: true,
  isReviewCopy: true,
  destinationCity: true,
  destinationCountry: true,
  heroImage: true,
  id: true,
  maxSpots: true,
  revealAt: true,
  slug: true,
  titleInternal: true,
  teaser: true,
  tripDate: true,
  _count: {
    select: {
      tripRequests: {
        where: { status: { in: SOLD_TRIP_REQUEST_STATUSES } },
      },
    },
  },
} as const;

export type XsedListRow = Prisma.ExperienceGetPayload<{
  select: typeof xsedListSelect;
}>;

export async function findUpcomingActiveXsedExperiences(
  now: Date = new Date(),
): Promise<XsedListRow[]> {
  const rows = await prisma.experience.findMany({
    where: {
      AND: [PUBLIC_XSED_EXPERIENCE_WHERE, { tripDate: { gte: now } }],
    },
    orderBy: [{ tripDate: "asc" }, { createdAt: "desc" }],
    select: xsedListSelect,
  });
  return rows.filter(isPublicXsedExperience);
}

export async function findLatestActiveXsedExperience(): Promise<XsedListRow | null> {
  return (await findPublicXsedExperiences())[0] ?? null;
}

export async function findPublicXsedExperiences(): Promise<XsedListRow[]> {
  const rows = await prisma.experience.findMany({
    where: PUBLIC_XSED_EXPERIENCE_WHERE,
    orderBy: [{ tripDate: "desc" }, { createdAt: "desc" }],
    select: xsedListSelect,
  });
  return rows.filter(isPublicXsedExperience);
}

/**
 * Completed trip requests with feedback across ALL XSED drops (not one
 * specific experience) — used for the general /xsed landing pages.
 */
export async function findAllCompletedXsedTripRequestsForTestimonials() {
  return prisma.tripRequest.findMany({
    where: {
      status: "COMPLETED",
      customerFeedback: { not: null },
      experience: XSED_EXPERIENCE_WHERE,
    },
    orderBy: { completedAt: "desc" },
    take: 24,
    include: {
      user: { select: { name: true, avatarUrl: true } },
    },
  });
}

function parseDropNumber(slug: string | null): number {
  if (!slug) return 0;
  const parsed = Number.parseInt(slug, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatDropGridDate(date: Date | null, locale: string): string {
  if (!date) return "";
  const tag = locale === "en" ? "en-US" : "es-AR";
  return date
    .toLocaleDateString(tag, { day: "numeric", month: "long", year: "numeric" })
    .toUpperCase();
}

function getPassDate(
  drop: Pick<XsedListRow, "revealAt" | "tripDate">,
): Date | null {
  return drop.revealAt ?? drop.tripDate;
}

function hasDropPassed(
  drop: Pick<XsedListRow, "revealAt" | "tripDate">,
  now: Date,
): boolean {
  const passDate = getPassDate(drop);
  return passDate != null && passDate.getTime() < now.getTime();
}

function toDropEntry(drop: XsedListRow, locale: string): DropEntry {
  const soldCount = drop._count.tripRequests;
  const maxSpots = drop.maxSpots;
  const isCapacitySoldOut =
    maxSpots != null && maxSpots > 0 && soldCount >= maxSpots;

  return {
    date: formatDropGridDate(drop.tripDate, locale),
    image: drop.heroImage ?? "/images/drops/drops-mendoza.jpg",
    number: parseDropNumber(drop.slug),
    slug: drop.slug ?? "",
    soldOut: isCapacitySoldOut,
    // titleInternal is the primary source going forward — the admin XSED
    // authoring form no longer has a `teaser` field. teaser is kept as a
    // fallback only for drops authored before this migration.
    title: drop.titleInternal || drop.teaser || "",
  };
}

const readPublicXsedExperiences = cachePublicRead(
  "xsed-experiences",
  findPublicXsedExperiences,
);

export interface CurrentXsedDrop {
  id: string;
  number: number;
  slug: string;
  soldCount: number;
  totalSlots: number;
}

function toCurrentXsedDrop(current: XsedListRow | null): CurrentXsedDrop | null {
  if (!current) return null;

  return {
    id: current.id,
    number: parseDropNumber(current.slug),
    slug: current.slug ?? "",
    soldCount: current._count.tripRequests,
    totalSlots: current.maxSpots ?? 10,
  };
}

/** Live read. The booking page uses it, so it must not be cached. */
export async function getCurrentXsedDrop(): Promise<CurrentXsedDrop | null> {
  const upcoming = await findUpcomingActiveXsedExperiences();
  return toCurrentXsedDrop(
    upcoming[0] ?? (await findLatestActiveXsedExperience()),
  );
}

/**
 * Same drop for the XSED landing pages, from the public cache. `soldCount` can
 * lag behind bookings there: live inventory comes from the sold-count API.
 */
export async function getCachedCurrentXsedDrop(
  now = new Date(),
): Promise<CurrentXsedDrop | null> {
  // Latest trip first. The date check stays outside the cache so a drop stops
  // being current as soon as its trip date passes.
  const drops = await readPublicXsedExperiences();
  const upcoming = drops.findLast((drop) => drop.tripDate && drop.tripDate >= now);
  return toCurrentXsedDrop(upcoming ?? drops[0] ?? null);
}

export async function getXsedDropsForGrid(
  currentDropId: string | null,
  locale: string,
): Promise<DropEntry[]> {
  const now = new Date();
  const experiences = await findPublicXsedExperiences();

  const visible = experiences.filter((drop) => {
    if (currentDropId && drop.id === currentDropId) {
      return hasDropPassed(drop, now);
    }
    return true;
  });

  return visible.map((drop) => toDropEntry(drop, locale));
}

export async function getPublicDropEntries(
  locale: string,
  offset: number = 0,
  limit: number = 6,
  excludeId?: string,
): Promise<{ drops: DropEntry[]; hasMore: boolean }> {
  const experiences = await findPublicXsedExperiences();
  const filtered = excludeId
    ? experiences.filter((e) => e.id !== excludeId)
    : experiences;
  const drops = filtered
    .slice(offset, offset + limit)
    .map((drop) => toDropEntry(drop, locale));
  return { drops, hasMore: offset + limit < filtered.length };
}

type XsedBlogPostRow = Pick<
  PublicBlogSummary,
  "id" | "slug" | "title" | "label" | "coverUrl" | "publishedAt" | "createdAt"
>;

/**
 * XSED grid entries sourced from BlogPost (tagged via `level: "xsed"`,
 * stamped automatically when a level="xsed" experience's "create blog post"
 * checkbox is used). This is a purely editorial/archive listing — no
 * booking flow or live capacity of its own, so soldOut never applies here.
 * `number` is a display-only ordinal (newest = highest), not a stored drop
 * number.
 */
function toXsedBlogDropEntry(
  blog: XsedBlogPostRow,
  position: number,
  total: number,
  locale: string,
): DropEntry {
  return {
    date: formatDropGridDate(blog.publishedAt ?? blog.createdAt, locale),
    image: blog.coverUrl || "/images/drops/drops-mendoza.jpg",
    number: total - position,
    label: blog.label ?? undefined,
    slug: blog.slug,
    title: blog.title,
  };
}

/** XSED-level posts public in `locale` (complete translation), newest created first. */
async function findPublicXsedBlogPosts(locale: string): Promise<XsedBlogPostRow[]> {
  return listPublished(isContentLocale(locale) ? locale : "es", {
    level: "xsed",
    orderBy: "createdAt",
  });
}

export async function getXsedBlogDropsForGrid(locale: string): Promise<DropEntry[]> {
  const posts = await findPublicXsedBlogPosts(locale);
  return posts.map((post, i) => toXsedBlogDropEntry(post, i, posts.length, locale));
}

export async function getPublicXsedBlogDropEntries(
  locale: string,
  offset: number = 0,
  limit: number = 6,
): Promise<{ drops: DropEntry[]; hasMore: boolean }> {
  const posts = await findPublicXsedBlogPosts(locale);
  const page = posts.slice(offset, offset + limit);
  const drops = page.map((post, i) =>
    toXsedBlogDropEntry(post, offset + i, posts.length, locale),
  );
  return { drops, hasMore: offset + limit < posts.length };
}
