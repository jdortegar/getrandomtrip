import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProfilePreviewPanel } from "@/components/app/dashboard/tripper/profile-editor/ProfilePreviewPanel";
import { tripperProfileContentFixture } from "@/components/app/design-system/fixtures/tripperProfileEditorFixture";
import { createDomHarness, type DomHarness } from "@/components/ui/__tests__/test-dom-utils";
import es from "@/dictionaries/es.json";

const copy = es.tripperProfileEditor.preview;
let dom: DomHarness;

function render() {
  const onExpand = vi.fn();
  dom = createDomHarness();
  dom.render(
    <ProfilePreviewPanel
      content={tripperProfileContentFixture("es")}
      copy={copy}
      editorialStories={[]}
      locale="es"
      onExpand={onExpand}
      slug="nico"
      step="atlas"
      stepTitle="Tu recorrido"
      stories={[]}
    />,
  );
  return onExpand;
}

afterEach(() => {
  dom.unmount();
  vi.unstubAllGlobals();
});

describe("ProfilePreviewPanel", () => {
  it("names the step and opens the full preview from the picture or the button", () => {
    const onExpand = render();
    for (const text of [copy.heading, copy.badge, "/trippers/nico", "Tu recorrido"]) {
      expect(dom.container.textContent).toContain(text);
    }
    const buttons = [...dom.container.querySelectorAll("button")];
    expect(buttons.map((button) => button.getAttribute("aria-label") ?? button.textContent)).toEqual([
      copy.open,
      copy.expand,
    ]);
    buttons.forEach((button) => dom.click(button));
    expect(onExpand).toHaveBeenCalledTimes(2);
  });

  it("gives the picture the styles the page adds later", async () => {
    // happy-dom can garbage-collect a live observer, so the page's changes are announced by hand.
    let announce: (() => void) | undefined;
    vi.stubGlobal(
      "MutationObserver",
      class {
        constructor(private readonly callback: () => void) {}
        disconnect() {}
        observe(target: Node) {
          if (target === document.head) announce = this.callback;
        }
      },
    );
    render();
    // The frame prepares itself again on load; only what comes after that is "later".
    await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 50))));
    const head = () => dom.container.querySelector("iframe")!.contentDocument!.head.innerHTML;
    const style = document.createElement("style");
    style.textContent = ".late { color: red }";
    document.head.append(style);
    expect(head()).not.toContain(".late");
    act(() => announce?.());
    expect(head()).toContain(".late");
    style.remove();
  });
});
