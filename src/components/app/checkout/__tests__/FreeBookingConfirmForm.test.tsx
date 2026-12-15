import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FreeBookingConfirmForm } from "../FreeBookingConfirmForm";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe("FreeBookingConfirmForm", () => {
  let root: Root;
  let container: HTMLDivElement;
  const onBeforeConfirm = vi.fn();
  const onConfirm = vi.fn();
  const onProcessingChange = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();
    onBeforeConfirm.mockResolvedValue(true);
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    act(() =>
      root.render(
        <FreeBookingConfirmForm
          copy={{ paymentBack: "Back", freeNote: "Nothing to pay", freeConfirm: "Confirm booking", freeProcessing: "Confirming..." }}
          onBeforeConfirm={onBeforeConfirm}
          onCancel={() => {}}
          onConfirm={onConfirm}
          onProcessingChange={onProcessingChange}
        />,
      ),
    );
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const submit = () => act(async () => { container.querySelector("form")!.requestSubmit(); });

  it("offers a Confirm booking button instead of a card form", () => {
    expect(container.textContent).toContain("Nothing to pay");
    expect(container.querySelector("button[type=submit]")?.textContent).toBe("Confirm booking");
  });

  it("books the trip once the checkout requirements pass", async () => {
    onConfirm.mockResolvedValue(null);
    await submit();
    expect(onBeforeConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("does not book while the checkout requirements fail", async () => {
    onBeforeConfirm.mockResolvedValue(false);
    await submit();
    expect(onConfirm).not.toHaveBeenCalled();
    expect(container.querySelector("button[type=submit]")?.hasAttribute("disabled")).toBe(false);
  });

  it("shows the error and unlocks the button when confirmation fails", async () => {
    onConfirm.mockResolvedValue("Could not confirm");
    await submit();
    expect(container.querySelector("[role=alert]")?.textContent).toBe("Could not confirm");
    expect(container.querySelector("button[type=submit]")?.hasAttribute("disabled")).toBe(false);
  });

  it("stays locked after success so a double click cannot book twice", async () => {
    onConfirm.mockResolvedValue(null);
    await submit();
    await submit();
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(container.querySelector("button[type=submit]")?.hasAttribute("disabled")).toBe(true);
  });
});
