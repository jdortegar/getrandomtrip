import { describe, expect, it } from "vitest";
import { resolveAdminPageHeading } from "@/components/app/dashboard/config/adminHeadings";
import type { AdminDashboardDict } from "@/lib/types/dictionary";

const headings: AdminDashboardDict["pageHeadings"] = {
  home: { title: "Home", description: "Home desc" },
  tripRequests: { title: "Trip Requests", description: "TR desc" },
  settings: { title: "Settings", description: "Settings desc" },
  experiences: { title: "Experiences", description: "Exp desc" },
  experiencesNew: { title: "New Experience", description: "New exp desc" },
  experiencesDetail: { title: "Experience Detail", description: "Detail desc" },
  payments: { title: "Payments", description: "Payments desc" },
  reviews: { title: "Reviews", description: "Reviews desc" },
  xsedNew: { title: "New Drop", description: "New drop desc" },
  notifications: { title: "Notifications", description: "Notifications desc" },
  blog: { title: "Blog", description: "Blog desc" },
  blogDetail: { title: "Post Review", description: "Post review desc" },
  blogNew: { title: "New Post", description: "New post desc" },
  emailCampaigns: { title: "Email campaigns", description: "Campaigns desc" },
  emailCampaignContacts: { title: "Contacts", description: "Contacts desc" },
  emailCampaignSegments: { title: "Segments", description: "Segments desc" },
  emailCampaignsNew: { title: "New campaign", description: "New campaign desc" },
  emailCampaignDetail: { title: "Campaign", description: "Campaign desc" },
  packages: { title: "Packages", description: "Packages desc" },
  tripperProfiles: { title: "Tripper profiles", description: "Profiles desc" },
  socialApprovals: { title: "Social posts", description: "Social desc" },
};

describe("resolveAdminPageHeading", () => {
  it("resolves packages and social approvals to their own headings, not home", () => {
    expect(resolveAdminPageHeading("/dashboard/admin/packages", headings)).toEqual(
      headings.packages,
    );
    expect(
      resolveAdminPageHeading("/dashboard/admin/social-approvals", headings),
    ).toEqual(headings.socialApprovals);
  });

  it("resolves the Tripper profile queue and one review to the same heading", () => {
    for (const path of ["", "/version_1"]) {
      expect(
        resolveAdminPageHeading(`/dashboard/admin/tripper-profiles${path}`, headings),
      ).toEqual(headings.tripperProfiles);
    }
  });

  it("resolves the home heading at the root path", () => {
    expect(resolveAdminPageHeading("/dashboard/admin", headings)).toEqual(
      headings.home,
    );
  });

  it("resolves trip-requests", () => {
    expect(
      resolveAdminPageHeading("/dashboard/admin/trip-requests", headings),
    ).toEqual(headings.tripRequests);
  });

  it("resolves settings", () => {
    expect(
      resolveAdminPageHeading("/dashboard/admin/settings", headings),
    ).toEqual(headings.settings);
  });

  it("resolves the experiences list but not the review detail", () => {
    expect(
      resolveAdminPageHeading("/dashboard/admin/experiences", headings),
    ).toEqual(headings.experiences);
  });

  it("resolves the experience review detail heading for a nested id", () => {
    expect(
      resolveAdminPageHeading("/dashboard/admin/experiences/abc123", headings),
    ).toEqual(headings.experiencesDetail);
  });

  it("resolves the New Experience heading, distinct from the review detail heading", () => {
    expect(
      resolveAdminPageHeading("/dashboard/admin/experiences/new", headings),
    ).toEqual(headings.experiencesNew);
  });

  it("resolves payments and reviews", () => {
    expect(resolveAdminPageHeading("/dashboard/admin/payments", headings)).toEqual(
      headings.payments,
    );
    expect(resolveAdminPageHeading("/dashboard/admin/reviews", headings)).toEqual(
      headings.reviews,
    );
  });

  it("resolves the xsed wizard routes to xsedNew", () => {
    expect(
      resolveAdminPageHeading("/dashboard/admin/xsed/new", headings),
    ).toEqual(headings.xsedNew);
    expect(
      resolveAdminPageHeading("/dashboard/admin/xsed/abc123/edit", headings),
    ).toEqual(headings.xsedNew);
  });

  it("resolves the personal notifications inbox, distinct from xsed-notifications", () => {
    expect(
      resolveAdminPageHeading("/dashboard/admin/notifications", headings),
    ).toEqual(headings.notifications);
  });

  it("falls back to home for unknown paths", () => {
    expect(
      resolveAdminPageHeading("/dashboard/admin/does-not-exist", headings),
    ).toEqual(headings.home);
  });

  it("resolves the blog list but not the review detail", () => {
    expect(
      resolveAdminPageHeading("/dashboard/admin/blog", headings),
    ).toEqual(headings.blog);
  });

  it("resolves the blog review detail heading for a nested id", () => {
    expect(
      resolveAdminPageHeading("/dashboard/admin/blog/abc123", headings),
    ).toEqual(headings.blogDetail);
  });

  it("resolves the New Post heading, distinct from the review detail heading", () => {
    expect(
      resolveAdminPageHeading("/dashboard/admin/blog/new", headings),
    ).toEqual(headings.blogNew);
  });

  it("resolves the email campaigns list", () => {
    expect(
      resolveAdminPageHeading("/dashboard/admin/email-campaigns", headings),
    ).toEqual(headings.emailCampaigns);
  });

  it("resolves the new campaign page to its own heading", () => {
    expect(
      resolveAdminPageHeading("/dashboard/admin/email-campaigns/new", headings),
    ).toEqual(headings.emailCampaignsNew);
  });

  it("resolves a campaign detail page to its own heading", () => {
    expect(
      resolveAdminPageHeading("/dashboard/admin/email-campaigns/abc123", headings),
    ).toEqual(headings.emailCampaignDetail);
  });

  it("resolves the email campaign contacts page to its own heading", () => {
    expect(
      resolveAdminPageHeading(
        "/dashboard/admin/email-campaigns/contacts",
        headings,
      ),
    ).toEqual(headings.emailCampaignContacts);
  });

  it("resolves the email campaign segments page to its own heading", () => {
    expect(
      resolveAdminPageHeading(
        "/dashboard/admin/email-campaigns/segments",
        headings,
      ),
    ).toEqual(headings.emailCampaignSegments);
  });
});
