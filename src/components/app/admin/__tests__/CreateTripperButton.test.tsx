import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDomHarness, type DomHarness } from "@/components/ui/__tests__/test-dom-utils";
import es from "@/dictionaries/es.json";
import { CreateTripperButton } from "../CreateTripperButton";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const copy = es.adminUsers.createTripper;
const fetchMock = vi.fn();
let dom: DomHarness;

function type(id: string, value: string) {
  const input = document.querySelector<HTMLInputElement>(`#${id}`)!;
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
async function submit(name: string, email: string) {
  type("create-tripper-name", name);
  type("create-tripper-email", email);
  await act(async () => {
    document.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
}

beforeEach(() => {
  push.mockReset();
  fetchMock.mockReset().mockResolvedValue(Response.json({ user: { id: "new" } }, { status: 201 }));
  vi.stubGlobal("fetch", fetchMock);
  dom = createDomHarness();
  dom.render(<CreateTripperButton copy={copy} locale="es" />);
  dom.click(dom.container.querySelector("button")!);
});
afterEach(() => {
  dom.unmount();
  vi.unstubAllGlobals();
});

describe("CreateTripperButton", () => {
  it("creates the account and opens its profile", async () => {
    await submit("Ana", "ana@example.com");
    expect(fetchMock.mock.calls[0][0]).toBe("/api/admin/users");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ email: "ana@example.com", name: "Ana" });
    expect(push).toHaveBeenCalledWith("/es/dashboard/admin/tripper-profiles/new");
  });

  it.each([
    [" ", "ana@example.com", copy.errors.invalid_name],
    ["Ana", "ana", copy.errors.invalid_email],
  ])("asks for what is missing before calling the server (%j, %j)", async (name, email, message) => {
    await submit(name, email);
    expect(document.querySelector('[role="alert"]')!.textContent).toBe(message);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["user_exists", copy.errors.user_exists],
    ["Internal server error", copy.errors.generic],
  ])("explains the answer %j and stays on the form", async (error, message) => {
    fetchMock.mockResolvedValue(Response.json({ error }, { status: 409 }));
    await submit("Ana", "ana@example.com");
    expect(document.querySelector('[role="alert"]')!.textContent).toBe(message);
    expect(push).not.toHaveBeenCalled();
  });
});
