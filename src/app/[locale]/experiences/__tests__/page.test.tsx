import { expect, it, vi, beforeEach } from "vitest";
vi.mock("@/lib/tripper/attribution-server", () => ({
  readAttributionSlug: vi.fn(),
  resolveLiveAttribution: vi.fn(),
}));
vi.mock("../ExperiencesPageClient", () => ({ default: () => null }));
import {
  readAttributionSlug,
  resolveLiveAttribution,
} from "@/lib/tripper/attribution-server";
import { Children, isValidElement, type ReactElement, type ReactNode } from "react";
import Page from "../page";

/** The page renders JSON-LD next to the client planner; return the planner's props. */
async function plannerProps(searchParams: Record<string, string>) {
  const page = (await Page({
    params: Promise.resolve({ locale: "en" }),
    searchParams: Promise.resolve(searchParams),
  })) as ReactElement<{ children: ReactNode }>;
  const planner = Children.toArray(page.props.children).find(
    (child) => isValidElement(child) && "tripperContext" in (child.props as object),
  ) as ReactElement<{ tripperContext: unknown }>;
  return planner.props as { tripperContext: { priceOverrides: { couple: { essenza: number } } } | null };
}
beforeEach(() => vi.resetAllMocks());
it("loads current validated attribution into the root planner", async () => {
  vi.mocked(readAttributionSlug).mockResolvedValue("expert");
  vi.mocked(resolveLiveAttribution).mockResolvedValue({
    priceOverrides: { couple: { essenza: 1000 } },
  } as never);
  const props = await plannerProps({});
  expect(props.tripperContext?.priceOverrides.couple.essenza).toBe(1000);
  expect(resolveLiveAttribution).toHaveBeenCalledWith("expert");
});
it("keeps explicit Randomtrip catalog mode and does not read attribution", async () => {
  const props = await plannerProps({ catalog: "randomtrip" });
  expect(props.tripperContext).toBeNull();
  expect(readAttributionSlug).not.toHaveBeenCalled();
});

it("emits a CollectionPage listing the public traveler types", async () => {
  const page = (await Page({
    params: Promise.resolve({ locale: "en" }),
    searchParams: Promise.resolve({ catalog: "randomtrip" }),
  })) as ReactElement<{ children: ReactNode }>;
  const jsonLd = Children.toArray(page.props.children).find(
    (child) => isValidElement(child) && "schema" in (child.props as object),
  ) as ReactElement<{ schema: Record<string, unknown> }>;
  expect(jsonLd.props.schema).toMatchObject({
    "@type": "CollectionPage",
    mainEntity: { "@type": "ItemList" },
    url: "https://getrandomtrip.com/en/experiences",
  });
});
