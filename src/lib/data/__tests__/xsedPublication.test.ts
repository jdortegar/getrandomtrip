import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  findPublicXsedExperiences,
  getCachedCurrentXsedDrop,
  getCurrentXsedDrop,
} from "../xsed";
import { PUBLIC_XSED_EXPERIENCE_WHERE } from "@/lib/xsed/publication";

vi.mock("@/lib/prisma", () => ({
  prisma: { experience: { findMany: vi.fn(), findFirst: vi.fn() } },
}));
const legacy = {
  id: "legacy",
  type: ["XSED"],
  level: null,
  status: "ACTIVE",
  isActive: true,
  isReviewCopy: false,
  titleInternal: "Drop",
  slug: "7",
  tripDate: new Date("2030-10-10"),
  destinationCity: "Mendoza",
  destinationCountry: "Argentina",
  maxSpots: 10,
  _count: { tripRequests: 2 },
};
const canonical = {
  ...legacy,
  id: "canonical",
  type: ["couple", "family"],
  level: "xsed",
  slug: "8",
};
const hidden = [
  { ...canonical, id: "draft", status: "DRAFT", tripDate: null, slug: null },
  { ...canonical, id: "review", isReviewCopy: true },
  { ...canonical, id: "pending", status: "PENDING_REVIEW" },
  { ...canonical, id: "inactive", isActive: false },
  { ...canonical, id: "missing-date", tripDate: null },
  { ...canonical, id: "blank-slug", slug: " " },
  { ...canonical, id: "no-title", titleInternal: null },
  { ...legacy, id: "legacy-draft", status: "DRAFT" },
];
beforeEach(() => vi.resetAllMocks());

describe("public XSED publication boundary", () => {
  it("never selects incomplete generic drafts or review copies over a real legacy drop", async () => {
    vi.mocked(prisma.experience.findMany).mockResolvedValue([
      ...hidden,
      legacy,
    ] as never);
    expect(await getCurrentXsedDrop()).toMatchObject({
      id: "legacy",
      number: 7,
      slug: "7",
    });
    expect(prisma.experience.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: PUBLIC_XSED_EXPERIENCE_WHERE }),
    );
  });
  it("can select an eligible canonical drop", async () => {
    vi.mocked(prisma.experience.findMany).mockResolvedValue([
      ...hidden,
      canonical,
      legacy,
    ] as never);
    expect(await getCurrentXsedDrop()).toMatchObject({
      id: "canonical",
      number: 8,
      slug: "8",
    });
  });
  it("keeps eligible latest fallback when no upcoming drop exists", async () => {
    const past = { ...legacy, id: "past", tripDate: new Date("2020-01-01") };
    const older = { ...legacy, id: "older", tripDate: new Date("2019-01-01") };
    vi.mocked(prisma.experience.findMany).mockResolvedValue([
      ...hidden,
      older,
      past,
    ] as never);
    expect(await getCurrentXsedDrop()).toMatchObject({ id: "past" });
  });
  it("lists only eligible canonical and legacy drops", async () => {
    vi.mocked(prisma.experience.findMany).mockResolvedValue([
      ...hidden,
      legacy,
      canonical,
    ] as never);
    expect((await findPublicXsedExperiences()).map(({ id }) => id)).toEqual([
      "legacy",
      "canonical",
    ]);
    expect(prisma.experience.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: PUBLIC_XSED_EXPERIENCE_WHERE }),
    );
  });
  it("returns no current drop when every record is unpublished/incomplete", async () => {
    vi.mocked(prisma.experience.findMany).mockResolvedValue(hidden as never);
    expect(await getCurrentXsedDrop()).toBeNull();
  });
  it("picks the same drop for the booking and landing pages, whatever the row order", async () => {
    const later = { ...canonical, id: "later", tripDate: new Date("2030-12-10") };
    const past = { ...legacy, id: "past", tripDate: new Date("2029-01-01") };
    const sameDay = { ...legacy, id: "same-day-older" };
    for (const rows of [
      [later, legacy, sameDay, past],
      [past, legacy, sameDay, later],
    ]) {
      vi.mocked(prisma.experience.findMany).mockResolvedValue([...hidden, ...rows] as never);
      for (const [now, id] of [
        ["2030-01-01", "legacy"],
        ["2030-11-01", "later"],
        ["2031-01-01", "later"],
      ]) {
        expect((await getCurrentXsedDrop(new Date(now)))?.id).toBe(id);
        expect((await getCachedCurrentXsedDrop(new Date(now)))?.id).toBe(id);
      }
    }
  });
});
