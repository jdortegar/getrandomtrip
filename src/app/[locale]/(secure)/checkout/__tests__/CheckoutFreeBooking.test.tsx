import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import type { CheckoutTripFromApi } from "@/types/Checkout";
import CheckoutPage from "../page";

interface Contact {
  freeBooking?: { onConfirm: () => Promise<string | null> };
}
const view = vi.hoisted(() => ({ contact: null as Contact | null }));
const router = vi.hoisted(() => ({ replace: vi.fn(), back: vi.fn() }));
const session = vi.hoisted(() => ({
  data: { user: { email: "buyer@example.com" } },
  status: "authenticated",
}));
vi.mock("next/navigation", () => ({
  useParams: () => ({ locale: "en" }),
  useRouter: () => router,
  useSearchParams: () => new URLSearchParams("tripId=trip"),
}));
vi.mock("next-auth/react", () => ({ useSession: () => session }));
vi.mock("@/store/slices/userStore", () => ({ useUserStore: () => ({ isAuthed: true }) }));
vi.mock("@/lib/i18n/dictionaries", () => ({ getDictionary: async (locale: string) => (locale === "en" ? en : es) }));
vi.mock("@/components/journey/HeaderHero", () => ({ default: () => null }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));
vi.mock("@/components/app/checkout/CheckoutTravelDetailsCard", () => ({
  CheckoutTravelDetailsCard: () => <section />,
}));
vi.mock("@/components/app/checkout/CheckoutContactCard", () => ({
  CheckoutContactCard: (props: Contact) => {
    view.contact = props;
    return <section data-checkout-block="contact-payment" />;
  },
}));
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe("checkout free booking refusal", () => {
  let container: HTMLDivElement;
  let root: Root;
  const fetchMock = vi.fn();
  const trip = {
    id: "trip",
    type: "couple",
    level: "essenza",
    pax: 2,
    paxDetails: { adults: 2, minors: 0, rooms: 1 },
    status: "SAVED",
    updatedAt: "2026-10-26",
    basePriceUsd: 1000,
    originCountry: "Argentina",
    originCity: "Buenos Aires",
    startDate: null,
    endDate: null,
    nights: 3,
    transport: "plane",
    climate: "any",
    maxTravelTime: "no-limit",
    departPref: "any",
    arrivePref: "any",
    accommodationType: "any",
    avoidDestinations: [],
    addons: [],
  } as unknown as CheckoutTripFromApi;
  const totals = { addonsPerPax: 0, basePerPax: 1000, cancelInsurancePerPax: 0, filtersPerPax: 0, totalPerPax: 1000, totalTrip: 2000 };
  const quoteCalls = () => fetchMock.mock.calls.filter(([url]) => url === "/api/stripe/payment-intent").length;
  let quotes: Array<Record<string, unknown>>;

  beforeEach(() => {
    view.contact = null;
    quotes = [
      { clientSecret: null, paymentIntentId: null, code: "GIFT", discountAmount: 2000, total: 0, newTotal: 0, originalTotal: 2000, tripTotal: 0, paymentMode: "TOTAL" },
      { clientSecret: "secret", paymentIntentId: "pi_1", code: "GIFT", discountAmount: 1000, total: 1000, newTotal: 1000, originalTotal: 2000, tripTotal: 1000, paymentMode: "TOTAL" },
    ];
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (url: string) => {
      if (url === "/api/trips") return Response.json({ trips: [trip] });
      if (url === "/api/stripe/payment-intent") {
        return Response.json({ ...(quotes.shift() ?? quotes[0]), paxDetails: trip.paxDetails, level: "essenza", totals });
      }
      if (url === "/api/stripe/confirm-free") {
        return Response.json({ error: "Trip total is not zero", errorCode: "TOTAL_NOT_ZERO" }, { status: 409 });
      }
      throw new Error(`Unexpected request: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("re-quotes after the server refuses to confirm, so the stale USD 0 confirmation disappears", async () => {
    await act(async () => root.render(<CheckoutPage />));
    expect(view.contact!.freeBooking).toBeDefined();
    const before = quoteCalls();
    await act(async () => {
      await view.contact!.freeBooking!.onConfirm();
    });
    expect(quoteCalls()).toBe(before + 1);
    expect(view.contact!.freeBooking).toBeUndefined();
  });
});
