import { afterEach, expect, it, vi } from "vitest";
import type { TripperAttributionDict } from "@/lib/types/dictionary";
import { AttributionModeBanner } from "../AttributionModeBanner";

const server = vi.hoisted(() => ({
  readAttributionSlug: vi.fn(),
  readLastSeenTripperSlug: vi.fn(),
  resolveLiveAttribution: vi.fn(),
}));
vi.mock("@/lib/tripper/attribution-server", () => server);

const copy = {} as TripperAttributionDict;

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

it.each(["production", "nonproduction"])(
  "shows the landing's Tripper in %s",
  async (deployEnv) => {
    vi.stubEnv("NEXT_PUBLIC_RT_DEPLOY_ENV", deployEnv);
    server.readAttributionSlug.mockResolvedValue("alex");
    server.resolveLiveAttribution.mockResolvedValue({ name: "Alex" });

    const banner = await AttributionModeBanner({ copy });
    expect(banner).not.toBeNull();
    expect(server.resolveLiveAttribution).toHaveBeenCalledWith("alex");
  },
);

it("renders nothing for a visitor who never opened a Tripper link", async () => {
  server.readAttributionSlug.mockResolvedValue(null);
  server.readLastSeenTripperSlug.mockResolvedValue(null);

  expect(await AttributionModeBanner({ copy })).toBeNull();
});
