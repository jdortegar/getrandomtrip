import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import { TRIPPER_PROFILE_FIELD_IDS } from "@/lib/constants/TRIPPER_PROFILE_FIELD_IDS";
import { completeContent } from "@/lib/tripper-profile/__tests__/fixture";
import { buildEmptyProfileContent } from "@/lib/tripper-profile/content";
import type { TripperProfileDraftResponse } from "@/types/tripperProfile";

const toast = vi.hoisted(() => ({ error: vi.fn(), info: vi.fn(), success: vi.fn(), warning: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import { TripperProfileEditorShell } from "../TripperProfileEditorShell";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const copy = en.tripperProfileEditor;
const fetchMock = vi.fn();
let container: HTMLDivElement;
let root: Root;

async function render(initial: Partial<TripperProfileDraftResponse> = {}) {
  await act(async () =>
    root.render(
      <TripperProfileEditorShell
        copy={copy}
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
}

beforeEach(() => {
  vi.clearAllMocks();
  fetchMock.mockReset();
  // The city search and the map ask for data on their own time: only the profile's requests are counted.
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

const field = (id: string) => document.getElementById(id) as HTMLInputElement;
const button = (label: string) =>
  [...document.querySelectorAll("button")].find((item) => item.textContent?.trim().startsWith(label))!;
/** The page and the dialog both have a "submit" button. */
const dialogButton = (label: string) =>
  [...document.querySelectorAll<HTMLButtonElement>("[role=dialog] button")].find((item) => item.textContent?.trim() === label)!;
const click = (element: HTMLElement) => act(async () => element.click());
async function type(id: string, value: string) {
  const input = field(id);
  const proto = input.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
it("says when the profile will be public", async () => {
  await render();
  expect(container.textContent).toContain(copy.launchNotice);
});

it("stops saying the draft matches the approved profile once it has changes", async () => {
  await render({ status: "APPROVED" });
  expect(container.textContent).toContain(copy.status.descriptions.APPROVED);
  await type("profile-name", "Ana M.");
  expect(container.textContent).not.toContain(copy.status.descriptions.APPROVED);
  expect(container.textContent).toContain("changes that aren't approved yet");
});

const answer = (status: number, body: unknown = { revision: 4 }) =>
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
const sent = (index: number) => {
  const [url, init] = fetchMock.mock.calls[index];
  return { body: JSON.parse(init.body), method: init.method, url };
};

describe("TripperProfileEditorShell saving", () => {
  beforeEach(async () => {
    await render();
    await type("profile-name", "Ana M.");
  });

  it("sends what is on screen with its revision, and the new revision next time", async () => {
    answer(200);
    await click(button(copy.status.saveDraft));
    expect(sent(0)).toMatchObject({
      body: { content: { name: "Ana M." }, revision: 3 },
      method: "PUT",
      url: "/api/tripper-profiles/owner_1",
    });
    expect(toast.success).toHaveBeenCalledWith(copy.toasts.draftSaved);

    await type("profile-name", "Ana Mar");
    answer(200, { revision: 5 });
    await click(button(copy.status.saveDraft));
    expect(sent(1).body.revision).toBe(4);
  });

  it("warns when someone else saved a newer version, and keeps the change unsaved", async () => {
    answer(409);
    await click(button(copy.status.saveDraft));
    expect(toast.warning.mock.calls[0][0]).toBe(copy.toasts.saveConflict);
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
    expect(container.textContent).toContain(copy.status.unsaved);
  });

  it("reports any other failure", async () => {
    answer(500);
    await click(button(copy.status.saveDraft));
    expect(toast.error).toHaveBeenCalledWith(copy.toasts.saveFailed);
    expect(container.textContent).toContain(copy.status.unsaved);
  });

  it("lists the fields the server refused and opens the one that is clicked", async () => {
    answer(422, { issues: [{ code: "invalid", path: "mediaItems" }] });
    await click(button(copy.status.saveDraft));
    expect(container.textContent).toContain(copy.issues.saveTitle);
    await click(button(copy.issues.fields.mediaItems));
    expect(document.activeElement?.id).toBe(TRIPPER_PROFILE_FIELD_IDS.mediaItems);
  });
});

describe("TripperProfileEditorShell changing step", () => {
  const next = () => button("Next:");
  const stepButton = (title: string) =>
    [...container.querySelectorAll<HTMLButtonElement>("[data-component=ProfileEditorStepNav] button")].find((item) =>
      item.textContent?.includes(title),
    )!;

  beforeEach(() => render());

  it.each([
    ["the next button", () => next()],
    ["the step list", () => stepButton(copy.nav.steps.stories.title)],
  ])("saves the changes with %s, without a message", async (_name, trigger) => {
    await type("profile-name", "Ana M.");
    answer(200);
    await click(trigger());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sent(0)).toMatchObject({ body: { content: { name: "Ana M." }, revision: 3 }, method: "PUT" });
    expect(field("profile-name")).toBeNull();
    expect(button(copy.status.saveDraft).disabled).toBe(true);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("sends nothing when nothing changed", async () => {
    await click(next());
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("waits for a save in progress, then sends the newer text with the new revision", async () => {
    let finish!: (response: Response) => void;
    fetchMock.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    await type("profile-name", "Ana M.");
    await click(button(copy.status.saveDraft));
    await type("profile-name", "Ana Mar");
    await click(next());
    expect(fetchMock).toHaveBeenCalledTimes(1);

    answer(200, { revision: 5 });
    await act(async () => finish(new Response(JSON.stringify({ revision: 4 }))));
    expect(sent(1).body).toMatchObject({ content: { name: "Ana Mar" }, revision: 4 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("tries again on the next change after a failure, but not with content the server refused", async () => {
    await type("profile-name", "Ana M.");
    answer(500);
    await click(next());
    expect(toast.error).toHaveBeenCalledWith(copy.toasts.saveFailed);
    expect(container.textContent).toContain(copy.status.unsaved);

    answer(422, { issues: [{ code: "invalid", path: "mediaItems" }] });
    await click(next());
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await click(next());
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain(copy.issues.saveTitle);
  });

  it("keeps a link that was typed but not saved, without making it public", async () => {
    await type("profile-slug", "ana-mar");
    await click(next());
    await click(stepButton(copy.nav.steps.identity.title));
    expect(field("profile-slug").value).toBe("ana-mar");
    expect(button(copy.identity.slug.save)).toBeDefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("TripperProfileEditorShell submitting", () => {
  it("says what is missing instead of submitting", async () => {
    await render({ content: buildEmptyProfileContent("en") });
    await click(button(copy.header.submitCta));
    expect(container.textContent).toContain(copy.issues.submitTitle);
    expect(container.textContent).toContain(copy.issues.fields.bioBody);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("stores the latest changes first and submits that revision", async () => {
    await render();
    await type("profile-name", "Ana M.");
    await click(button(copy.header.submitCta));
    await click(field("profile-submit-rights"));
    answer(200, { revision: 9 });
    answer(200, {});
    await click(dialogButton(copy.submitModal.submit));
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await act(async () => {});
    expect(sent(0)).toMatchObject({ body: { revision: 3 }, method: "PUT" });
    expect(sent(1)).toEqual({
      body: { revision: 9 },
      method: "POST",
      url: "/api/tripper-profiles/owner_1/submit",
    });
    expect(toast.success).toHaveBeenCalledWith(copy.toasts.submitted);
    expect(button(copy.header.submittedCta).disabled).toBe(true);
  });

  it("submits the newest text even if a save was still running", async () => {
    await render();
    let finish!: (response: Response) => void;
    fetchMock.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    await type("profile-name", "Ana M.");
    await click(button(copy.status.saveDraft));
    await click(button(copy.header.submitCta));
    await click(field("profile-submit-rights"));
    await click(dialogButton(copy.submitModal.submit));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    answer(200, {});
    await act(async () => finish(new Response(JSON.stringify({ revision: 4 }))));
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await act(async () => {});
    expect(sent(1)).toMatchObject({ body: { revision: 4 }, url: "/api/tripper-profiles/owner_1/submit" });
  });

  it("does not submit when the save fails", async () => {
    await render();
    await type("profile-name", "Ana M.");
    await click(button(copy.header.submitCta));
    await click(field("profile-submit-rights"));
    answer(409);
    await click(dialogButton(copy.submitModal.submit));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("shows the team's note", async () => {
    await render({ reviewNote: "Una foto más clara, por favor.", status: "CHANGES_REQUESTED" });
    expect(container.textContent).toContain("Una foto más clara, por favor.");
  });
});

describe("TripperProfileEditorShell while the profile waits for review", () => {
  const initial = { revision: 3, savedAt: "2026-12-22T10:00:00.000Z", status: "PENDING_REVIEW" } as const;
  const isLocked = () => field("profile-name").matches(":disabled") || !!field("profile-name").closest("fieldset[disabled]");

  it("cannot be edited or submitted again, but every step can be read", async () => {
    await render(initial);
    expect(container.textContent).toContain(copy.review.lockedTitle);
    expect(isLocked()).toBe(true);
    expect(button(copy.header.submittedCta).disabled).toBe(true);
    await click(button("Next:"));
    expect(container.textContent).toContain(copy.travelerTypes.title);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("goes back to editing with the latest draft, including an admin's corrections", async () => {
    await render(initial);
    answer(200, {
      content: { ...completeContent(), name: "Ana Corrected" }, hasUnsubmittedChanges: false, publishedAt: null, reviewNote: null,
      revision: 6, savedAt: "2026-12-23T10:00:00.000Z", savedBy: "randomtrip", status: "DRAFT", waitingVersionId: null,
    });
    await click(button(copy.review.withdraw));
    expect(fetchMock.mock.calls[0]).toMatchObject(["/api/tripper-profiles/owner_1/submit", { method: "DELETE" }]);
    expect(isLocked()).toBe(false);
    expect(field("profile-name").value).toBe("Ana Corrected");
    expect(container.textContent).toContain(copy.status.savedByRandomtrip.split("{{")[0]);

    await type("profile-name", "Ana M.");
    answer(200, { revision: 7 });
    await click(button(copy.status.saveDraft));
    expect(sent(1).body.revision).toBe(6);
    expect(container.textContent).not.toContain(copy.status.savedByRandomtrip.split("{{")[0]);
  });

  it("stays locked when the submission could not be withdrawn", async () => {
    await render(initial);
    answer(500);
    await click(button(copy.review.withdraw));
    expect(toast.error).toHaveBeenCalledWith(copy.toasts.withdrawFailed);
    expect(isLocked()).toBe(true);
  });

  it("explains a save refused because the profile was submitted in another tab", async () => {
    await render();
    await type("profile-name", "Ana M.");
    answer(423, { error: "profile_in_review" });
    await click(button(copy.status.saveDraft));
    expect(toast.warning.mock.calls[0][0]).toBe(copy.toasts.saveLocked);
  });
});

describe("TripperProfileEditorShell texts and address", () => {
  it("translates what is missing, shows it and leaves the original alone", async () => {
    await render();
    fetchMock.mockImplementation(async (_url, init) => {
      const { pieces } = JSON.parse(init.body);
      return new Response(JSON.stringify({ texts: pieces.map(({ text }: { text: string }) => `EN ${text}`) }));
    });
    await click(button(copy.language.translate));
    expect(field("profile-headline").value).toBe("EN Creo en los caminos secundarios.");
    await click(button("Spanish · original"));
    expect(field("profile-headline").value).toBe("Creo en los caminos secundarios.");
    fetchMock.mockReset();
  });

  it("changes the public URL at once, apart from the draft", async () => {
    await render();
    await type("profile-slug", "Ana Mar");
    expect(field("profile-slug").value).toBe("ana-mar");
    answer(409, { error: "tripper_slug_taken" });
    await click(button(copy.identity.slug.save));
    expect(container.textContent).toContain(copy.identity.slug.taken);
    answer(200, { slug: "ana-mar" });
    await click(button(copy.identity.slug.save));
    expect(sent(1)).toEqual({
      body: { slug: "ana-mar" },
      method: "PUT",
      url: "/api/tripper-profiles/owner_1/url",
    });
    expect(container.textContent).not.toContain(copy.status.unsaved);
  });
});
