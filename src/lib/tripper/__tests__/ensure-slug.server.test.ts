import { beforeEach, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: { user: { findUnique: vi.fn(), updateMany: vi.fn() } },
}));
vi.mock("@/lib/db/tripper-queries", () => ({ generateUniqueTripperSlug: vi.fn() }));

import { generateUniqueTripperSlug } from "@/lib/db/tripper-queries";
import { prisma } from "@/lib/prisma";
import { ensureTripperSlug } from "../ensure-slug.server";

const findUnique = vi.mocked(prisma.user.findUnique);
const updateMany = vi.mocked(prisma.user.updateMany);
const generate = vi.mocked(generateUniqueTripperSlug);

beforeEach(() => {
  vi.resetAllMocks();
  findUnique.mockResolvedValue({ name: "Ana", tripperSlug: null } as never);
  updateMany.mockResolvedValue({ count: 1 });
  generate.mockResolvedValue("ana");
});

it("assigns a generated URL only while there is none", async () => {
  await ensureTripperSlug("u1");
  expect(updateMany).toHaveBeenCalledWith({
    where: { id: "u1", tripperSlug: null },
    data: { tripperSlug: "ana" },
  });
});

it("keeps the URL an admin preset", async () => {
  findUnique.mockResolvedValue({ name: "Ana", tripperSlug: "preset" } as never);
  await ensureTripperSlug("u1");
  expect(updateMany).not.toHaveBeenCalled();
});

it("tries another URL when someone takes the first one meanwhile", async () => {
  generate.mockResolvedValueOnce("ana").mockResolvedValueOnce("ana-2");
  updateMany.mockRejectedValueOnce({ code: "P2002" });
  await ensureTripperSlug("u1");
  expect(updateMany).toHaveBeenLastCalledWith(
    expect.objectContaining({ data: { tripperSlug: "ana-2" } }),
  );
});

it("never throws, so it cannot fail a signup", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  updateMany.mockRejectedValue(new Error("db down"));
  await expect(ensureTripperSlug("u1")).resolves.toBeUndefined();
  expect(updateMany).toHaveBeenCalledTimes(1);
});
