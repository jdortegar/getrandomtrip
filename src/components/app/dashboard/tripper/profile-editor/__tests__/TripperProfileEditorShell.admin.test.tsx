import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import { completeContent } from "@/lib/tripper-profile/__tests__/fixture";
import { buildEmptyProfileContent } from "@/lib/tripper-profile/content";
import type { TripperProfileDraftResponse } from "@/types/tripperProfile";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useParams: () => ({ locale: "en" }), useRouter: () => router }));
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), warning: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import { TripperProfileEditorShell } from "../TripperProfileEditorShell";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const editor = en.tripperProfileEditor;
const copy = en.tripperProfileReview;
const fetchMock = vi.fn();
let container: HTMLDivElement;
let root: Root;

const WAITING = { status: "PENDING_REVIEW", waitingVersionId: "v1" } as const;

const render = (initial: Partial<TripperProfileDraftResponse> = {}, isTripper = true) =>
  act(async () =>
    root.render(
      <TripperProfileEditorShell
        admin={{ backHref: "/back", copy, isTripper, name: "Ana" }}
        copy={editor}
        editorialStories={[]}
        initial={{
          content: completeContent(),
          hasUnsubmittedChanges: false,
          publishedAt: null,
          reviewNote: null,
          revision: 3,
          savedAt: null,
          savedBy: null,
          status: "DRAFT",
          waitingVersionId: null,
          ...initial,
        }}
        locale="en"
        slug="ana"
        stories={[]}
        userId="owner_1"
      />,
    ),
  );

const dialog = () => document.querySelector<HTMLElement>("[role=dialog]");
const button = (scope: ParentNode, label: string) =>
  [...scope.querySelectorAll("button")].find((item) => item.textContent?.trim() === label);
const click = (scope: ParentNode, label: string) => act(async () => button(scope, label)!.click());
async function type(id: string, value: string) {
  const input = document.getElementById(id) as HTMLInputElement;
  const proto = input.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const confirmRights = () => act(async () => document.getElementById("profile-publish-rights")!.click());
const answer = (status: number, body: unknown = { revision: 4 }) =>
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
const calls = () => fetchMock.mock.calls.map(([url, init]) => ({ body: JSON.parse(init.body), url }));

beforeEach(() => {
  vi.clearAllMocks();
  fetchMock.mockReset();
  vi.stubGlobal("fetch", (url: string, init?: RequestInit) =>
    /^\/(api\/geo|maps)\//.test(url) ? Promise.resolve(new Response(null, { status: 503 })) : fetchMock(url, init),
  );
  Element.prototype.scrollIntoView = vi.fn();
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe("TripperProfileEditorShell for an admin", () => {
  it("stays editable while the profile waits, and publishes the correction it just saved", async () => {
    await render(WAITING);
    expect((document.getElementById("profile-name") as HTMLInputElement).matches(":disabled")).toBe(false);
    expect(container.textContent).not.toContain(editor.review.withdraw);
    expect(container.textContent).not.toContain(editor.launchNotice);

    await type("profile-name", "Ana M.");
    await click(container, copy.publish.cta);
    expect(button(dialog()!, copy.publish.confirm)!.disabled).toBe(true);
    await confirmRights();
    await type("profile-decision-note", " New cover ");
    answer(200);
    answer(200, { ok: true });
    await click(dialog()!, copy.publish.confirm);

    expect(calls()).toEqual([
      { body: expect.objectContaining({ content: expect.objectContaining({ name: "Ana M." }), revision: 3 }), url: "/api/tripper-profiles/owner_1" },
      { body: { note: "New cover", revision: 4, waitingVersionId: "v1" }, url: "/api/admin/tripper-profiles/owner_1/publish" },
    ]);
    expect(toast.success).toHaveBeenCalledWith(copy.publish.done);
    expect(router.push).toHaveBeenCalledWith("/back");
  });

  it("asks for changes only while the profile waits", async () => {
    await render();
    expect(button(container, copy.requestChanges.cta)).toBeUndefined();
  });

  it("sends the comment about the version in review", async () => {
    await render(WAITING);
    await click(container, copy.requestChanges.cta);
    expect(button(dialog()!, copy.requestChanges.confirm)!.disabled).toBe(true);
    await type("profile-decision-note", "Another photo");
    answer(200, { ok: true });
    await click(dialog()!, copy.requestChanges.confirm);
    expect(calls()).toEqual([
      { body: { note: "Another photo" }, url: "/api/admin/tripper-profiles/versions/v1/request-changes" },
    ]);
  });

  it.each([
    ["a Tripper's draft they did not submit", {}, true, true],
    ["a submitted profile", WAITING, true, false],
    ["a profile nobody has started", { revision: 0 }, true, false],
    ["someone who is not a Tripper", {}, false, false],
  ] as const)("warns about unsent changes only when it applies: %s", async (_case, initial, isTripper, isWarned) => {
    await render(initial, isTripper);
    await click(container, copy.publish.cta);
    expect(dialog()!.textContent!.includes("didn't submit this version")).toBe(isWarned);
    expect(dialog()!.textContent!.includes("The profile will show once they are")).toBe(!isTripper);
  });

  it("does not open the confirmation while required fields are missing", async () => {
    await render({ content: buildEmptyProfileContent("en") });
    await click(container, copy.publish.cta);
    expect(dialog()).toBeNull();
    expect(container.textContent).toContain(editor.issues.submitTitle);
  });

  it.each([
    [409, copy.errors.changed],
    [500, copy.errors.failed],
  ])("keeps the dialog open and explains a %i", async (status, message) => {
    await render(WAITING);
    await click(container, copy.publish.cta);
    await confirmRights();
    answer(status, { error: "x" });
    await click(dialog()!, copy.publish.confirm);
    expect(dialog()!.textContent).toContain(message);
    expect(router.push).not.toHaveBeenCalled();
  });

  it("says who saved last and who is not a Tripper yet", async () => {
    await render({ savedAt: "2026-12-29T10:00:00.000Z", savedBy: "owner" }, false);
    expect(container.textContent).toContain("Ana saved changes");
    expect(container.textContent).toContain("Ana is not a Tripper yet");
  });
});
