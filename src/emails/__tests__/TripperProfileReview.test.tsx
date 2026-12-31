import { render } from "@react-email/render";
import { describe, expect, it } from "vitest";
import TripperProfileApproved from "../TripperProfileApproved";
import TripperProfileChangesRequested from "../TripperProfileChangesRequested";
import TripperProfileSubmitted from "../TripperProfileSubmitted";

const BASE = "https://getrandomtrip.com";

describe("Tripper profile review emails", () => {
  it.each([
    ["es", "ana", `${BASE}/trippers/ana`, "los viajeros ven desde ahora"],
    ["en", "ana", `${BASE}/en/trippers/ana`, "travelers see on Randomtrip from now on"],
    ["es", null, `${BASE}/dashboard/tripper/profile`, "los viajeros ven desde ahora"],
  ] as const)("approved, %s with URL %j, says it is public and links to it", async (locale, slug, href, text) => {
    const html = await render(<TripperProfileApproved isUpdatedByRandomtrip={false} locale={locale} note={null} slug={slug} tripperName="Ana" />);
    expect(html).toContain(`href="${href}"`);
    expect(html).toContain(text);
  });

  it.each([
    ["es", "actualizó tu perfil", "Nota del equipo"],
    ["en", "updated your Tripper profile", "Note from the team"],
  ] as const)("published by an admin, %s, says so and shows the note only if there is one", async (locale, text, label) => {
    const email = (note: string | null) =>
      render(<TripperProfileApproved isUpdatedByRandomtrip locale={locale} note={note} slug="ana" tripperName="Ana" />);
    const html = await email("Nueva <b>");
    expect(html).toContain(text);
    expect(html).toContain(label);
    expect(html).toContain("Nueva &lt;b&gt;");
    expect(await email(null)).not.toContain(label);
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

  it("submitted links the admin to that person's profile", async () => {
    const html = await render(<TripperProfileSubmitted tripperName="Ana" userId="u1" />);
    expect(html).toContain(`href="${BASE}/dashboard/admin/tripper-profiles/u1"`);
  });
});
