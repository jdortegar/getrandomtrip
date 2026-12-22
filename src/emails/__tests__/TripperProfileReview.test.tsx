import { render } from "@react-email/render";
import { describe, expect, it } from "vitest";
import TripperProfileApproved from "../TripperProfileApproved";
import TripperProfileChangesRequested from "../TripperProfileChangesRequested";
import TripperProfileSubmitted from "../TripperProfileSubmitted";

const BASE = "https://getrandomtrip.com";

describe("Tripper profile review emails", () => {
  it.each([
    ["es", "ana", `${BASE}/trippers/ana`, "Felicitaciones"],
    ["en", "ana", `${BASE}/en/trippers/ana`, "Congratulations"],
    ["es", null, `${BASE}/dashboard/tripper/profile`, "Felicitaciones"],
  ] as const)("approved, %s with URL %j", async (locale, slug, href, text) => {
    const html = await render(<TripperProfileApproved locale={locale} slug={slug} tripperName="Ana" />);
    expect(html).toContain(`href="${href}"`);
    expect(html).toContain(text);
  });

  it.each([
    ["es", `${BASE}/dashboard/tripper/profile`, "Nota del revisor"],
    ["en", `${BASE}/en/dashboard/tripper/profile`, "Reviewer note"],
  ] as const)("changes requested, %s, shows the comment as text", async (locale, href, label) => {
    const html = await render(
      <TripperProfileChangesRequested locale={locale} reviewNote="Otra foto <b>" tripperName="Ana" />,
    );
    expect(html).toContain(`href="${href}"`);
    expect(html).toContain(label);
    expect(html).toContain("Otra foto &lt;b&gt;");
  });

  it("submitted links the admin to that version", async () => {
    const html = await render(<TripperProfileSubmitted tripperName="Ana" versionId="v1" />);
    expect(html).toContain(`href="${BASE}/dashboard/admin/tripper-profiles/v1"`);
  });
});
