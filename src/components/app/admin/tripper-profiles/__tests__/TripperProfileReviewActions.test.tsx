import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
const toast = vi.hoisted(() => ({ success: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import { TripperProfileReviewActions } from "../TripperProfileReviewActions";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const copy = en.tripperProfileReview;
const fetchMock = vi.fn();
let container: HTMLDivElement;
let root: Root;

const dialog = () => document.querySelector('[role="dialog"]')!;
function button(scope: ParentNode, name: string): HTMLButtonElement {
  const found = [...scope.querySelectorAll("button")].find((item) => item.textContent === name);
  if (!found) throw new Error(`No button "${name}"`);
  return found;
}
const click = (scope: ParentNode, name: string) =>
  act(async () => button(scope, name).click());

beforeEach(async () => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root.render(<TripperProfileReviewActions copy={copy} queueHref="/queue" versionId="v1" />),
  );
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe("TripperProfileReviewActions", () => {
  it("publishes only after confirming, then goes back to the queue", async () => {
    await click(container, copy.actions.approve);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(dialog().textContent).toContain(copy.actions.confirmApproveBody);

    await click(dialog(), copy.actions.approve);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/admin/tripper-profiles/versions/v1/approve");
    expect(toast.success).toHaveBeenCalledWith(copy.toasts.approved);
    expect(router.push).toHaveBeenCalledWith("/queue");
  });

  it("needs a comment to ask for changes", async () => {
    await click(container, copy.actions.requestChanges);
    expect(button(dialog(), copy.actions.send).disabled).toBe(true);

    const note = dialog().querySelector("textarea")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(
        note,
        "Another photo",
      );
      note.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await click(dialog(), copy.actions.send);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/admin/tripper-profiles/versions/v1/request-changes");
    expect(JSON.parse(init.body)).toEqual({ note: "Another photo" });
    expect(toast.success).toHaveBeenCalledWith(copy.toasts.changesRequested);
  });

  it.each([
    [409, copy.errors.notWaiting],
    [500, copy.errors.failed],
  ])("explains a %i answer and stays on the page", async (status, message) => {
    fetchMock.mockResolvedValue(new Response("{}", { status }));
    await click(container, copy.actions.approve);
    await click(dialog(), copy.actions.approve);
    expect(dialog().querySelector('[role="alert"]')?.textContent).toBe(message);
    expect(router.push).not.toHaveBeenCalled();
  });
});
