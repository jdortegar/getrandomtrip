import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  GRT_TRIPPER_FIRST_COOKIE,
  getAttributionSecret,
  verifyAttribution,
} from "@/lib/tripper/attribution";

vi.mock("@/lib/db/tripper-queries", () => ({
  getActiveTripperSlugsAndNames: vi.fn(),
}));

vi.mock("@/lib/tripper/attribution-server", () => ({
  readFirstTripperPointer: vi.fn(),
  resolveFirstTripper: vi.fn(),
}));

import { GET } from "../route";
import { getActiveTripperSlugsAndNames } from "@/lib/db/tripper-queries";
import {
  readFirstTripperPointer,
  resolveFirstTripper,
} from "@/lib/tripper/attribution-server";

const listMock = getActiveTripperSlugsAndNames as ReturnType<typeof vi.fn>;
const readFirstMock = readFirstTripperPointer as ReturnType<typeof vi.fn>;
const resolveFirstMock = resolveFirstTripper as ReturnType<typeof vi.fn>;

describe("GET /api/trippers/active", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXTAUTH_SECRET", "test-secret-for-active-route");
    readFirstMock.mockResolvedValue(null);
  });

  it("returns an empty list and current null when there is no first Tripper", async () => {
    listMock.mockResolvedValue([]);
    resolveFirstMock.mockResolvedValue(null);

    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ trippers: [], current: null });
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it("preselects the first Tripper (not the landing) when it is in the list", async () => {
    listMock.mockResolvedValue([
      { tripperSlug: "juana", name: "Juana" },
      { tripperSlug: "pedro", name: "Pedro" },
    ]);
    readFirstMock.mockResolvedValue("juana");
    resolveFirstMock.mockResolvedValue({
      slug: "juana",
      id: "u-juana",
      name: "Juana",
      source: "first",
    });

    const body = await (await GET()).json();

    expect(body).toEqual({
      trippers: [
        { slug: "juana", name: "Juana" },
        { slug: "pedro", name: "Pedro" },
      ],
      current: "juana",
    });
  });

  it("still preselects a live first Tripper missing from the list by adding it to the options", async () => {
    listMock.mockResolvedValue([{ tripperSlug: "pedro", name: "Pedro" }]);
    readFirstMock.mockResolvedValue("juana");
    resolveFirstMock.mockResolvedValue({
      slug: "juana",
      id: "u-juana",
      name: "Juana",
      source: "first",
    });

    const body = await (await GET()).json();

    expect(body.current).toBe("juana");
    expect(body.trippers).toContainEqual({ slug: "juana", name: "Juana" });
  });

  it("falls back to no preselection when the first Tripper cannot be resolved", async () => {
    listMock.mockResolvedValue([{ tripperSlug: "pedro", name: "Pedro" }]);
    resolveFirstMock.mockResolvedValue(null);

    const body = await (await GET()).json();

    expect(body).toEqual({
      trippers: [{ slug: "pedro", name: "Pedro" }],
      current: null,
    });
  });

  it("when the first Tripper is dead, preselects the newest live link and heals the first cookie to it", async () => {
    listMock.mockResolvedValue([{ tripperSlug: "pedro", name: "Pedro" }]);
    readFirstMock.mockResolvedValue("juana");
    resolveFirstMock.mockResolvedValue({
      slug: "pedro",
      id: "u-pedro",
      name: "Pedro",
      source: "last-seen",
    });

    const response = await GET();
    const body = await response.json();
    const header = response.headers.get("set-cookie") ?? "";
    const value = header.match(new RegExp(`${GRT_TRIPPER_FIRST_COOKIE}=([^;]*)`))?.[1];

    expect(body.current).toBe("pedro");
    expect(await verifyAttribution(value, getAttributionSecret())).toBe("id_u-pedro");
  });

  it("when nobody is live, drops a dead first cookie so the next link becomes the first", async () => {
    listMock.mockResolvedValue([]);
    readFirstMock.mockResolvedValue("juana");
    resolveFirstMock.mockResolvedValue(null);

    const response = await GET();

    expect(response.headers.get("set-cookie") ?? "").toContain(
      `${GRT_TRIPPER_FIRST_COOKIE}=;`,
    );
  });
});
