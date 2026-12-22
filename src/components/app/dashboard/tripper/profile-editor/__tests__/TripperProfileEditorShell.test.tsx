import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import { tripperProfileDraftFromExtras } from "@/lib/helpers/tripperProfileDraftFromExtras";
import { saveTripperProfileDraft } from "@/lib/tripper-profile/client";
import { completeContent } from "@/lib/tripper-profile/__tests__/fixture";

const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), warning: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import { TripperProfileEditorShell } from "../TripperProfileEditorShell";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const copy = en.tripperProfileEditor;
const fetchMock = vi.fn();
let container: HTMLDivElement;
let root: Root;

beforeEach(async () => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () =>
    root.render(
      <TripperProfileEditorShell
        blogHref="/blog"
        copy={copy}
        initialDraft={tripperProfileDraftFromExtras({ avatarUrl: null, extras: null, name: "Ana" })}
        initialStatus="DRAFT"
        locale="en"
        onSaveDraft={async () => {
          await saveTripperProfileDraft("owner_1", completeContent(), 3);
        }}
        previewHref={null}
        stories={[]}
      />,
    ),
  );
  // Edit something so there is a change to save.
  const input = container.querySelector<HTMLInputElement>('input[type="text"], input:not([type])')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "Ana M.");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

async function save(status: number) {
  fetchMock.mockResolvedValue(new Response(JSON.stringify({ revision: 4 }), { status }));
  const button = [...container.querySelectorAll("button")].find((item) =>
    item.textContent?.includes(copy.status.saveDraft),
  )!;
  await act(async () => button.click());
}

describe("TripperProfileEditorShell saving", () => {
  it("sends the revision it started from and confirms the save", async () => {
    await save(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect([url, init.method]).toEqual(["/api/tripper-profiles/owner_1", "PUT"]);
    expect(JSON.parse(init.body)).toMatchObject({ content: { name: "Ana" }, revision: 3 });
    expect(toast.success).toHaveBeenCalledWith(copy.toasts.draftSaved);
  });

  it("warns when someone else saved a newer version, and keeps the change unsaved", async () => {
    await save(409);
    expect(toast.warning.mock.calls[0][0]).toBe(copy.toasts.saveConflict);
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
    expect(container.textContent).toContain(copy.status.unsaved);
  });

  it("reports any other failure as before", async () => {
    await save(500);
    expect(toast.error).toHaveBeenCalledWith(copy.toasts.saveFailed);
    expect(toast.warning).not.toHaveBeenCalled();
  });
});
