import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AttributionModeBannerToggle } from "../AttributionModeBannerToggle";


(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

let mockSearch = "";
const refreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: refreshMock }),
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

const fetchMock = vi.fn();

(globalThis as any).fetch = fetchMock;

const COPY = {
  visitRandomtripExperiences: "Ver experiencias Randomtrip",
  bannerTripperModeMessage: "Estás viendo experiencias curadas por {name}",
  bannerRandomtripModeMessage: "Estás viendo las experiencias generales de Randomtrip",
  bannerSwitchToRandomtrip: "Ver experiencias generales",
  bannerSwitchToTripper: "Volver a {name}",
  bannerClose: "Cerrar aviso",
  bannerSwitching: "Cambiando…",
};

let container: HTMLDivElement;
let root: Root;

function render(ui: React.ReactElement) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(ui);
  });
}

beforeEach(() => {
  window.sessionStorage.clear();
  mockSearch = "";
  refreshMock.mockReset();
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({ ok: true });
});

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  container?.remove();
  vi.restoreAllMocks();
});

describe("AttributionModeBannerToggle — initialMode (review finding #4)", () => {
  it("starts in tripper mode when initialMode is 'tripper' (live cookie)", () => {
    render(
      <AttributionModeBannerToggle
        copy={COPY}
        initialMode="tripper"
        tripperName="Maria"
        tripperSlug="maria"
      />,
    );
    expect(container.textContent).toContain("curadas por Maria");
    expect(container.textContent).toContain("Ver experiencias generales");
  });

  it("starts in randomtrip mode with a 'switch back' control when initialMode is 'randomtrip' (last-seen cookie only)", () => {
    render(
      <AttributionModeBannerToggle
        copy={COPY}
        initialMode="randomtrip"
        tripperName="Maria"
        tripperSlug="maria"
      />,
    );
    expect(container.textContent).toContain("experiencias generales de Randomtrip");
    expect(container.textContent).toContain("Volver a Maria");
  });
});

describe("AttributionModeBannerToggle — pending toggle", () => {
  it("shows a spinner and a pending label, and a second click sends nothing", async () => {
    let resolveFetch: (value: { ok: boolean }) => void = () => {};
    fetchMock.mockImplementation(
      () => new Promise((resolve) => (resolveFetch = resolve)),
    );
    render(
      <AttributionModeBannerToggle
        copy={COPY}
        initialMode="tripper"
        tripperName="Maria"
        tripperSlug="maria"
      />,
    );
    const button = container.querySelector("button")!;
    await act(async () => {
      button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(button.querySelector(".animate-spin")).not.toBeNull();
    expect(container.textContent).toContain("Cambiando…");
    await act(async () => {
      resolveFetch({ ok: true });
      await Promise.resolve();
    });
    expect(button.getAttribute("aria-busy")).toBe("false");
  });
});

describe("AttributionModeBannerToggle — router.refresh() after toggle (review finding #5)", () => {
  it("calls router.refresh() after a successful toggle POST", async () => {
    render(
      <AttributionModeBannerToggle
        copy={COPY}
        initialMode="tripper"
        tripperName="Maria"
        tripperSlug="maria"
      />,
    );

    const button = container.querySelector("button")!;
    await act(async () => {
      button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/attribution/mode",
      expect.objectContaining({ method: "POST" }),
    );
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });

  it("does not call router.refresh() when the POST fails", async () => {
    fetchMock.mockResolvedValue({ ok: false });
    render(
      <AttributionModeBannerToggle
        copy={COPY}
        initialMode="tripper"
        tripperName="Maria"
        tripperSlug="maria"
      />,
    );

    const button = container.querySelector("button")!;
    await act(async () => {
      button.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(refreshMock).not.toHaveBeenCalled();
  });
});

describe("AttributionModeBannerToggle — ?catalog=randomtrip consistency (review finding #6)", () => {
  it("shows the randomtrip-mode message and hides the toggle button when catalog=randomtrip is active, even in tripper mode", () => {
    mockSearch = "catalog=randomtrip";
    render(
      <AttributionModeBannerToggle
        copy={COPY}
        initialMode="tripper"
        tripperName="Maria"
        tripperSlug="maria"
      />,
    );

    expect(container.textContent).toContain("experiencias generales de Randomtrip");
    expect(container.textContent).not.toContain("curadas por Maria");
    expect(container.querySelector("button")).toBeNull();
  });

  it("renders normally when catalog is any other value", () => {
    mockSearch = "catalog=something-else";
    render(
      <AttributionModeBannerToggle
        copy={COPY}
        initialMode="tripper"
        tripperName="Maria"
        tripperSlug="maria"
      />,
    );

    expect(container.textContent).toContain("curadas por Maria");
    expect(container.querySelector("button")).not.toBeNull();
  });
});

function renderBanner(slug = "maria", initialMode: "tripper" | "randomtrip" = "tripper") {
  render(
    <AttributionModeBannerToggle
      copy={COPY}
      initialMode={initialMode}
      tripperName={slug}
      tripperSlug={slug}
    />,
  );
}

function clickClose() {
  const close = container.querySelector<HTMLButtonElement>('button[aria-label="Cerrar aviso"]')!;
  act(() => {
    close.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

describe("AttributionModeBannerToggle — closing (display-only)", () => {
  it("hides the banner when the close button is clicked, without any request or cookie change", () => {
    const cookiesBefore = document.cookie;
    renderBanner();
    clickClose();

    expect(container.querySelector('[data-component="AttributionModeBannerToggle"]')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(refreshMock).not.toHaveBeenCalled();
    expect(document.cookie).toBe(cookiesBefore);
  });

  it("stays closed for the same tripper after a remount (reload / navigation)", () => {
    renderBanner("maria");
    clickClose();
    act(() => root.unmount());
    container.remove();

    renderBanner("maria");
    expect(container.querySelector('[data-component="AttributionModeBannerToggle"]')).toBeNull();
  });

  it("shows the banner again for a different tripper", () => {
    renderBanner("maria");
    clickClose();
    act(() => root.unmount());
    container.remove();

    renderBanner("juan");
    expect(container.querySelector('[data-component="AttributionModeBannerToggle"]')).not.toBeNull();
  });

  it("offers no close button in general-catalog mode, so the way back to the tripper is never lost", () => {
    renderBanner("maria", "randomtrip");
    expect(container.querySelector('button[aria-label="Cerrar aviso"]')).toBeNull();
    expect(container.textContent).toContain("Volver a maria");
  });

  it("ignores a stored closed flag in general-catalog mode", () => {
    window.sessionStorage.setItem("grt:attribution-banner-closed:maria", "1");
    renderBanner("maria", "randomtrip");
    expect(container.querySelector('[data-component="AttributionModeBannerToggle"]')).not.toBeNull();
  });

  it("ships a pre-paint script that hides an already-closed banner (no flash on reload)", () => {
    renderBanner("maria");
    const script = container.querySelector("script");
    expect(script?.innerHTML).toContain("grt:attribution-banner-closed:maria");
  });

  it("the toggle still switches modes after the close control was added", async () => {
    renderBanner();
    const toggle = container.querySelector<HTMLButtonElement>("button:not([aria-label])")!;
    await act(async () => {
      toggle.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain("experiencias generales de Randomtrip");
  });
});
