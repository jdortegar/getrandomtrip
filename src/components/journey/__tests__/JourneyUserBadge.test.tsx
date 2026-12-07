import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JourneyUserBadge } from "@/components/journey/JourneyUserBadge";
import es from "@/dictionaries/es.json";

const auth = vi.hoisted(() => ({ session: null as null | { user: { name: string; email: string } } }));
vi.mock("next-auth/react", () => ({ useSession: () => ({ data: auth.session }) }));
vi.mock("@/store/slices/userStore", () => ({ useUserStore: () => ({ user: null }) }));
vi.mock("@/components/ui/UserAvatar", () => ({ UserAvatar: () => <span>avatar</span> }));
vi.mock("@/lib/utils/trips", () => ({ getTrips: () => Promise.resolve([]) }));
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

const labels = es.journey.userBadge;
let container: HTMLDivElement;
let root: Root;
beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("JourneyUserBadge", () => {
  it("renders nothing for a guest", () => {
    auth.session = null;
    act(() => root.render(<JourneyUserBadge labels={labels} />));
    expect(container.querySelector('[data-component="JourneyUserBadge"]')).toBeNull();
    expect(container.textContent).not.toContain(labels.levels.beginner);
  });

  it("shows the name and level for a signed-in traveler", async () => {
    auth.session = { user: { name: "Ana", email: "ana@example.com" } };
    await act(async () => root.render(<JourneyUserBadge labels={labels} />));
    expect(container.textContent).toContain("Ana");
    expect(container.textContent).toContain(labels.levels.beginner);
  });
});
