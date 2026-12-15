import { render } from "@react-email/render";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    tripRequest: { findUnique: vi.fn() },
    payment: { findUnique: vi.fn() },
  },
}));

vi.mock("@/lib/helpers/sendMail", () => ({ sendMail: vi.fn() }));

vi.mock("@/lib/email/getAdminRecipients", () => ({
  getAdminEmails: vi.fn().mockResolvedValue(["admin@example.test"]),
}));

import { sendMail } from "@/lib/helpers/sendMail";
import { COMPLIMENTARY_PROVIDER } from "@/lib/payments/complimentary";
import { prisma } from "@/lib/prisma";
import { sendAdminNewBooking } from "../index";

const mockFn = (fn: unknown) => fn as ReturnType<typeof vi.fn>;

async function sentHtml(payment: Record<string, unknown>): Promise<string> {
  mockFn(prisma.user.findUnique).mockResolvedValue({
    email: "ana@example.test",
    name: "Ana",
  });
  mockFn(prisma.tripRequest.findUnique).mockResolvedValue({
    type: "solo",
    level: "essenza",
    nights: 2,
    startDate: null,
    originCity: "Bogotá",
    originCountry: "Colombia",
  });
  mockFn(prisma.payment.findUnique).mockResolvedValue(payment);

  sendAdminNewBooking("trip_123", "user_1");
  await vi.waitFor(() => expect(sendMail).toHaveBeenCalled());

  const { content } = mockFn(sendMail).mock.calls[0][0];
  return render(content.react);
}

describe("sendAdminNewBooking", () => {
  beforeEach(() => vi.clearAllMocks());

  it("flags a complimentary payment with its promo code and trip ID", async () => {
    const html = await sentHtml({
      amount: 0,
      currency: "USD",
      provider: COMPLIMENTARY_PROVIDER,
      promoCode: "FREE100",
    });

    expect(html).toContain("Complimentary");
    expect(html).toContain("FREE100");
    expect(html).toContain("trip_123");
  });

  it("leaves a paid payment unflagged", async () => {
    const html = await sentHtml({
      amount: 315,
      currency: "USD",
      provider: "stripe",
      promoCode: null,
    });

    expect(html).not.toContain("Complimentary");
    expect(html).toContain("USD 315");
  });
});
