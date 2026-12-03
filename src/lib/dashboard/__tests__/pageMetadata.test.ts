import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import { dashboardLayoutMetadata, dashboardPageMetadata } from "../pageMetadata";

const params = (locale: string) => ({ params: Promise.resolve({ locale }) });

describe("dashboardPageMetadata", () => {
  it("uses the tripper heading for the route as the page title", async () => {
    const metadata = await dashboardPageMetadata("/dashboard/tripper/blog")(params("en"));
    expect(metadata).toEqual({
      title: en.tripperDashboard.pageHeadings.blogs.title,
      description: en.tripperDashboard.pageHeadings.blogs.description,
    });
  });

  it("resolves admin and traveler routes with their own headings", async () => {
    const admin = await dashboardPageMetadata("/dashboard/admin/payments")(params("es"));
    const traveler = await dashboardPageMetadata("/dashboard/traveler/trips")(params("es"));
    expect(admin.title).toBe(es.adminDashboard.pageHeadings.payments.title);
    expect(traveler.title).toBe(es.travelerDashboard.pageHeadings.trips.title);
  });

  it("resolves the email campaigns list and contacts routes", async () => {
    const campaigns = await dashboardPageMetadata("/dashboard/admin/email-campaigns")(params("en"));
    const contacts = await dashboardPageMetadata(
      "/dashboard/admin/email-campaigns/contacts",
    )(params("es"));
    expect(campaigns.title).toBe(en.adminDashboard.pageHeadings.emailCampaigns.title);
    expect(contacts.title).toBe(es.adminDashboard.pageHeadings.emailCampaignContacts.title);
  });

  it("resolves the email campaign segments route", async () => {
    const segments = await dashboardPageMetadata(
      "/dashboard/admin/email-campaigns/segments",
    )(params("en"));
    expect(segments.title).toBe(en.adminDashboard.pageHeadings.emailCampaignSegments.title);
  });

  it("resolves the new campaign and campaign detail routes", async () => {
    const created = await dashboardPageMetadata("/dashboard/admin/email-campaigns/new")(
      params("es"),
    );
    const detail = await dashboardPageMetadata("/dashboard/admin/email-campaigns/x")(
      params("en"),
    );
    expect(created.title).toBe(es.adminDashboard.pageHeadings.emailCampaignsNew.title);
    expect(detail.title).toBe(en.adminDashboard.pageHeadings.emailCampaignDetail.title);
  });

  it("gives different routes different titles", async () => {
    const a = await dashboardPageMetadata("/dashboard/tripper/blog")(params("en"));
    const b = await dashboardPageMetadata("/dashboard/tripper/experiences")(params("en"));
    expect(a.title).not.toBe(b.title);
  });

  it("falls back to the default locale for an unknown locale", async () => {
    const metadata = await dashboardPageMetadata("/dashboard/tripper/blog")(params("xx"));
    expect(metadata.title).toBe(es.tripperDashboard.pageHeadings.blogs.title);
  });

  it("gives tripper settings its own title instead of the dashboard home's", async () => {
    const metadata = await dashboardPageMetadata("/dashboard/tripper/settings")(params("en"));
    expect(metadata.title).toBe(en.tripperDashboard.pageHeadings.settings.title);
  });

  it("layout variant renders the full title and passes the template to children", async () => {
    const metadata = await dashboardLayoutMetadata("/dashboard/tripper/blog/x")(params("es"));
    expect(metadata.title).toEqual({
      absolute: `${es.tripperDashboard.pageHeadings.blogs.title} - Randomtrip`,
      template: "%s - Randomtrip",
    });
  });
});
