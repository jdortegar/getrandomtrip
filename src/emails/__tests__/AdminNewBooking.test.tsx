import { render } from "@react-email/render";
import { describe, expect, it } from "vitest";
import AdminNewBooking from "../AdminNewBooking";

const renderEmail = (extra: Record<string, unknown> = {}) =>
  render(
    <AdminNewBooking
      clientName="Ana"
      clientEmail="ana@example.test"
      tripRequestId="trip_123"
      tripType="solo"
      nights={2}
      originCity="Bogotá"
      originCountry="Colombia"
      level="essenza"
      amount={315}
      currency="USD"
      {...extra}
    />,
  );

describe("AdminNewBooking", () => {
  it("links the CTA to the booked trip request, not the list", async () => {
    const html = await renderEmail();

    expect(html).toContain(
      'href="https://getrandomtrip.com/es/dashboard/admin/trip-requests/trip_123"',
    );
    expect(html).not.toContain(
      'href="https://getrandomtrip.com/es/dashboard/admin/trip-requests"',
    );
  });

  it("renders the client email as a teal mailto link", async () => {
    const html = (await renderEmail()).toLowerCase();

    expect(html).toMatch(
      /<a[^>]*href="mailto:ana@example.test"[^>]*color:#0f5c60/,
    );
  });

  it("flags a complimentary booking with the promo code and trip ID", async () => {
    const html = await renderEmail({
      amount: 0,
      complimentary: true,
      promoCode: "FREE100",
    });

    expect(html).toContain("Complimentary");
    expect(html).toContain("FREE100");
    expect(html).toContain("trip_123");
  });

  it("renders a paid booking without any complimentary marker", async () => {
    const html = await renderEmail();

    expect(html).not.toContain("Complimentary");
    expect(html).toContain("Total pagado");
    expect(html).toContain("USD 315");
  });
});
