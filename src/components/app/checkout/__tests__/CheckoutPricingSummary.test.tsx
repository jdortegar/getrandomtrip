import { act, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import { CheckoutPricingSummary } from "../CheckoutPricingSummary";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

vi.mock("@/components/providers/CurrencyProvider", () => ({
  useDisplayCurrency: () => ({ formatApprox: () => null }),
}));
vi.mock("@/components/common/LocalPriceApprox", () => ({
  LocalPriceApprox: () => null,
}));

type Props = ComponentProps<typeof CheckoutPricingSummary>;

describe("CheckoutPricingSummary promo code", () => {
  let container: HTMLDivElement;
  let root: Root;

  const baseProps = (copy: Props["checkoutCopy"]): Props => ({
    addonsPerPaxCombined: 0,
    appliedPromocode: null,
    basePerPax: 390,
    checkoutCopy: copy,
    filterFeeDescription: "",
    filterFeePaxLine: "",
    filtersPerPax: 60,
    onApplyPromocode: vi.fn(),
    onPromocodeChange: vi.fn(),
    onRemovePromocode: vi.fn(),
    onTogglePromocodeInput: vi.fn(),
    promoDiscount: 0,
    promoError: null,
    promoLoading: false,
    promocode: "",
    showPromocodeInput: false,
    totalPerPax: 450,
    totalTrip: 450,
    usd: (n: number) => `USD ${n}`,
  });

  const render = (props: Props) => {
    act(() => root.render(<CheckoutPricingSummary {...props} />));
  };
  const button = (name: string) =>
    [...container.querySelectorAll("button")].find((b) =>
      b.textContent?.includes(name),
    );

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it.each([
    ["es", es.journey.checkout, "¿Tienes un código promocional?"],
    ["en", en.journey.checkout, "Have a promo code?"],
  ])("offers the promo code in the %s locale and opens it on click", (_, copy, title) => {
    const props = baseProps(copy);
    render(props);

    expect(container.textContent).toContain(title);
    expect(container.textContent).not.toContain("Add promocode");
    act(() => button(title)!.click());
    expect(props.onTogglePromocodeInput).toHaveBeenCalledTimes(1);
  });

  it("shows a rejected code as an error on the open field, not as applied", () => {
    const copy = es.journey.checkout;
    render({
      ...baseProps(copy),
      promoError: "Este código no es válido.",
      promocode: "MARU-GIFT",
      showPromocodeInput: true,
    });

    const input = container.querySelector("input")!;
    expect(input.placeholder).toBe(copy.promoPlaceholder);
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "Este código no es válido.",
    );
    expect(button(copy.promoApply)).toBeDefined();
    expect(button(copy.promoRemove)).toBeUndefined();
  });

  it("applies with the button and closes with the close action", () => {
    const copy = en.journey.checkout;
    const props = { ...baseProps(copy), promocode: "FRIENDS", showPromocodeInput: true };
    render(props);

    expect(document.activeElement).toBe(container.querySelector("input"));
    act(() => button(copy.promoApply)!.click());
    act(() => button(copy.promoClose)!.click());
    expect(props.onApplyPromocode).toHaveBeenCalledTimes(1);
    expect(props.onTogglePromocodeInput).toHaveBeenCalledTimes(1);
  });

  it("marks the apply button busy while the code is being checked", () => {
    const copy = en.journey.checkout;
    render({ ...baseProps(copy), promocode: "FRIENDS", promoLoading: true, showPromocodeInput: true });

    const apply = container.querySelector('button[aria-busy="true"]') as HTMLButtonElement;
    expect(apply).not.toBeNull();
    expect(apply.disabled).toBe(true);
  });

  it("shows an applied code with its discount, the new total and a remove action", () => {
    const copy = es.journey.checkout;
    const props = { ...baseProps(copy), appliedPromocode: "FRIENDS", promoDiscount: 90 };
    render(props);

    expect(container.textContent).toContain("FRIENDS");
    expect(container.textContent).toContain("- USD 90");
    expect(container.textContent).toContain("USD 360");
    expect(container.querySelector(".line-through")?.textContent).toBe("USD 450");
    expect(container.textContent).not.toContain(copy.promoTriggerTitle);
    act(() => button(copy.promoRemove)!.click());
    expect(props.onRemovePromocode).toHaveBeenCalledTimes(1);
  });
});
