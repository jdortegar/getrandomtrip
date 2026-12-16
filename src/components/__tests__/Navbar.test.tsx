import { act } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Navbar from "../Navbar";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";
import {
  createDomHarness,
  type DomHarness,
} from "../ui/__tests__/test-dom-utils";

const navigation = vi.hoisted(() => ({ path: "/es/blog/post", push: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.path,
  useRouter: () => ({ push: navigation.push }),
}));
const dict = en as unknown as Dictionary;
let harness: DomHarness;
beforeEach(() => {
  navigation.path = "/es/blog/post";
  navigation.push.mockReset();
  harness = createDomHarness();
});
afterEach(() => {
  harness.unmount();
  vi.restoreAllMocks();
  document.cookie = "NEXT_LOCALE=; path=/; max-age=0";
  vi.unstubAllEnvs();
});
function render(locale: Locale = "es") {
  harness.render(<Navbar backgroundPrimary dict={dict} locale={locale} />);
}
function languageTrigger() {
  return harness.container.querySelector<HTMLButtonElement>(
    'button[aria-haspopup="menu"]',
  )!;
}
function localeOption(label: string) {
  return [...harness.container.querySelectorAll('[role="menuitemradio"]')].find(
    (option) => option.textContent === label,
  )!;
}

it.each([
  { locale: "en", copy: en, prefix: "/en" },
  { locale: "es", copy: es, prefix: "" },
] as const)("includes About Us in desktop and mobile navigation in $locale", ({ locale, copy, prefix }) => {
  vi.stubEnv("NEXT_PUBLIC_RT_DEPLOY_ENV", "nonproduction");
  const localizedDict = copy as unknown as Dictionary;
  harness.render(<Navbar backgroundPrimary dict={localizedDict} locale={locale} />);
  const expectedLinks = ["/trippers", "/experiences", "/xsed", "/blog", "/about-us", "/contact"].map(
    (path) => `${prefix}${path}`,
  );
  const desktopLinks = harness.container.querySelectorAll('header a[href^="/"]');
  expect([...desktopLinks].slice(1).map((link) => link.getAttribute("href"))).toEqual(expectedLinks);

  harness.click(
    harness.container.querySelector(`button[aria-label="${localizedDict.nav.openMenu}"]`)!,
  );
  const mobileLinks = harness.container.querySelectorAll('[role="dialog"] a[href^="/"]');
  expect([...mobileLinks].map((link) => link.getAttribute("href"))).toEqual(expectedLinks);
  const aboutLinks = harness.container.querySelectorAll(`a[href="${prefix}/about-us"]`);
  expect(aboutLinks).toHaveLength(2);
  for (const link of aboutLinks) {
    expect(link.textContent).toBe(localizedDict.nav.labelNosotros);
    expect(link.getAttribute("aria-label")).toBe(localizedDict.nav.ariaLabelNosotros);
  }
});

it("hides the Trippers link on desktop and mobile in production", () => {
  vi.stubEnv("NEXT_PUBLIC_RT_DEPLOY_ENV", "production");
  render("es");
  expect(harness.container.querySelector('a[href="/trippers"]')).toBeNull();
  harness.click(harness.container.querySelector<HTMLButtonElement>(`button[aria-label="${dict.nav.openMenu}"]`)!);
  expect(harness.container.querySelector('a[href="/trippers"]')).toBeNull();
  expect(harness.container.querySelector('[role="dialog"] a[href="/experiences"]')).not.toBeNull();
});

it.each(["XSED", "TGIS"])("keeps %s as plain navigation text on desktop and mobile", (label) => {
  harness.render(
    <Navbar backgroundPrimary dict={{ ...dict, nav: { ...dict.nav, labelXsed: label } }} locale="es" />,
  );
  const desktop = harness.container.querySelector('a[href="/xsed"]')!;
  expect(desktop.textContent).toBe(label);
  expect(desktop.querySelector(".bg-xsed, .text-xsed, span")).toBeNull();
  harness.click(harness.container.querySelector<HTMLButtonElement>(`button[aria-label="${dict.nav.openMenu}"]`)!);
  const mobile = harness.container.querySelector('[role="dialog"] a[href="/xsed"]')!;
  expect(mobile.textContent).toBe(label);
  expect(mobile.querySelector(".bg-xsed, .text-xsed, span")).toBeNull();
});

it.each([
  {
    locale: "es",
    path: "/es/blog/post",
    next: "en",
    label: "English",
    to: "/en/blog/post",
  },
  {
    locale: "en",
    path: "/en/experiences/drop",
    next: "es",
    label: "Español",
    to: "/experiences/drop",
  },
] as const)(
  "switches $locale to $next without losing the deep route",
  (test) => {
    navigation.path = test.path;
    const cookie = vi.spyOn(document, "cookie", "set");
    render(test.locale);
    harness.click(languageTrigger());
    expect(languageTrigger().getAttribute("aria-expanded")).toBe("true");
    expect(localeOption(test.label).getAttribute("aria-checked")).toBe("false");
    harness.click(localeOption(test.label));
    expect(cookie).toHaveBeenCalledExactlyOnceWith(
      `NEXT_LOCALE=${test.next}; path=/; max-age=31536000; sameSite=lax`,
    );
    expect(navigation.push).toHaveBeenCalledExactlyOnceWith(test.to);
    expect(cookie.mock.invocationCallOrder[0]).toBeLessThan(
      navigation.push.mock.invocationCallOrder[0],
    );
    expect(languageTrigger().getAttribute("aria-expanded")).toBe("false");
    expect(harness.container.querySelector('[role="menu"]')).toBeNull();
  },
);

it.each(["outside click", "Escape"])(
  "closes the language menu on %s",
  (action) => {
    render();
    harness.click(languageTrigger());
    expect(
      harness.container.querySelectorAll('[role="menuitemradio"]'),
    ).toHaveLength(2);
    if (action === "outside click") harness.click(document.body);
    else
      act(() =>
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })),
      );
    expect(languageTrigger().getAttribute("aria-expanded")).toBe("false");
    expect(harness.container.querySelector('[role="menu"]')).toBeNull();
    expect(navigation.push).not.toHaveBeenCalled();
  },
);

it("uses the current route and locale after rerender, without persisting during render", () => {
  vi.stubEnv("NEXT_PUBLIC_RT_DEPLOY_ENV", "nonproduction");
  const cookie = vi.spyOn(document, "cookie", "set");
  render();
  navigation.path = "/en/trippers/alex";
  render("en");
  expect(cookie).not.toHaveBeenCalled();
  expect(navigation.push).not.toHaveBeenCalled();
  harness.click(languageTrigger());
  expect(localeOption("English").getAttribute("aria-checked")).toBe("true");
  expect(
    harness.container
      .querySelector('a[aria-current="page"]')
      ?.getAttribute("href"),
  ).toBe("/en/trippers");
  harness.click(localeOption("Español"));
  expect(navigation.push).toHaveBeenCalledExactlyOnceWith("/trippers/alex");
});

it.each([
  { locale: "es", next: "EN", path: "/contact", to: "/en/contact" },
  { locale: "en", next: "ES", path: "/en", to: "/" },
] as const)(
  "keeps the mobile drawer open when switching from $locale",
  (test) => {
    navigation.path = test.path;
    render(test.locale);
    const trigger = harness.container.querySelector<HTMLButtonElement>(
      `button[aria-label="${dict.nav.openMenu}"]`,
    )!;
    harness.click(trigger);
    const dialog = harness.container.querySelector('[role="dialog"]')!;
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const option = [...dialog.querySelectorAll("button")].find(
      (button) => button.textContent === test.next,
    )!;
    harness.click(option);
    expect(navigation.push).toHaveBeenCalledExactlyOnceWith(test.to);
    expect(dialog.getAttribute("aria-hidden")).toBe("false");
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    harness.click(
      dialog.querySelector(`button[aria-label="${dict.nav.closeMenu}"]`)!,
    );
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
  },
);

it("keeps the query string when switching language", () => {
  window.history.replaceState(null, "", "/reset-password?token=abc");
  try {
    navigation.path = "/reset-password";
    render("es");
    harness.click(languageTrigger());
    harness.click(localeOption("English"));
    expect(navigation.push).toHaveBeenCalledExactlyOnceWith(
      "/en/reset-password?token=abc",
    );
  } finally {
    window.history.replaceState(null, "", "/");
  }
});
