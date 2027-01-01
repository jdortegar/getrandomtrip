import { act } from "react";
import { signIn } from "next-auth/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDomHarness, type DomHarness } from "@/components/ui/__tests__/test-dom-utils";
import es from "@/dictionaries/es.json";
import TripperInviteClient, { type TripperInviteResolution } from "../TripperInviteClient";

vi.mock("next-auth/react", () => ({ getProviders: vi.fn(async () => ({ google: { id: "google" } })), signIn: vi.fn() }));
vi.mock("@/lib/helpers/tracking/gtm", () => ({ trackCustomEvent: vi.fn() }));

const text = es.tripperInviteAccept;
const prepared = {
  email: "ana@example.com", hasAccount: true, isAwaitingActivation: true, isSignedIn: false, kind: "TRIPPER", name: "Ana $& Pérez", ok: true,
} satisfies TripperInviteResolution;
let dom: DomHarness;
const fetchMock = vi.fn();

async function open(resolution: TripperInviteResolution) {
  dom.render(
    <TripperInviteClient authCopy={es.auth as never} copy={text} locale="es" resolution={resolution} token="a b" />,
  );
  await act(async () => {});
}
async function submit(password: string) {
  const input = dom.container.querySelector<HTMLInputElement>("#activate-password")!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, password);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await act(async () => {
    dom.container.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
}
const alert = () => dom.container.querySelector('[role="alert"]')?.textContent;

beforeEach(() => {
  vi.mocked(signIn).mockReset();
  fetchMock.mockReset().mockResolvedValue(Response.json({ ok: true }));
  vi.stubGlobal("fetch", fetchMock);
  dom = createDomHarness();
});
afterEach(() => {
  dom.unmount();
  vi.unstubAllGlobals();
});

describe("the activation link of a prepared account", () => {
  it("asks for a password instead of a sign-up, and does not use the link up by opening it", async () => {
    await open(prepared);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(dom.container.textContent).toContain(text.activate.title);
    expect(dom.container.textContent).toContain("Ana $& Pérez, tu cuenta");
    expect(dom.container.querySelector("#tripper-invite-name")).toBeNull();
    expect(dom.container.querySelector<HTMLInputElement>("#activate-email")!.readOnly).toBe(true);
  });

  it("activates the account and signs in straight to the profile", async () => {
    await open(prepared);
    await submit("montania2026");
    expect(fetchMock.mock.calls[0][0]).toBe("/api/tripper-invite/accept");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ password: "montania2026", token: "a b" });
    expect(signIn).toHaveBeenCalledWith("credentials", {
      callbackUrl: "/dashboard/tripper/profile", email: "ana@example.com", password: "montania2026",
    });
  });

  it("explains a weak password without calling the server", async () => {
    await open(prepared);
    await submit("corta");
    expect(alert()).toBe(es.auth.passwordPolicyHint);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["expired", text.reasonExpired],
    ["used", text.reasonUsed],
    ["invalid", text.activate.error],
  ])("says what happened when the link is %s, and does not sign in", async (reason, message) => {
    fetchMock.mockResolvedValue(Response.json({ reason }, { status: 400 }));
    await open(prepared);
    await submit("montania2026");
    expect(alert()).toBe(message);
    expect(signIn).not.toHaveBeenCalled();
  });

  it("brings the person back to the link after Google, so the role is granted then", async () => {
    await open(prepared);
    const google = [...dom.container.querySelectorAll("button")].find((b) => b.textContent?.includes(es.auth.continueWithGoogle))!;
    await act(async () => google.click());
    expect(signIn).toHaveBeenCalledWith("google", { callbackUrl: "/tripper-invite?token=a%20b" });
  });
});

describe("an invitation for an account already in use", () => {
  it("is accepted on opening, and leads a signed-in person to their profile", async () => {
    await open({ ...prepared, isAwaitingActivation: false, isSignedIn: true });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ token: "a b" });
    expect(dom.container.textContent).toContain(text.activate.grantedBody);
    expect(dom.container.querySelector("a")!.getAttribute("href")).toBe("/dashboard/tripper/profile");
  });

  it.each([
    ["signed out", "TRIPPER", false, text.grantedBody],
    ["from the waiting list", "SITE_ACCESS", true, text.siteAccess.grantedBody],
  ] as const)("still sends someone %s to sign in", async (_who, kind, isSignedIn, body) => {
    await open({ ...prepared, isAwaitingActivation: false, isSignedIn, kind });
    expect(dom.container.textContent).toContain(body);
    expect(dom.container.querySelector("a")!.getAttribute("href")).toBe("/login");
  });
});
