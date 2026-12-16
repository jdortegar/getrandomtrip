import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import { ReferredTravelersList } from "../ReferredTravelersList";

const noop = () => {};
const base = { loading: false, onPropose: noop, onRetry: noop, travelers: [] };

describe.each([
  ["es", es.tripperProposals.tripper],
  ["en", en.tripperProposals.tripper],
])("ReferredTravelersList (%s)", (_l, copy) => {
  it("shows the loading state", () => {
    const html = renderToStaticMarkup(
      <ReferredTravelersList {...base} copy={copy} loading />,
    );
    expect(html).toContain(copy.loading);
  });

  it("shows the empty state", () => {
    const html = renderToStaticMarkup(
      <ReferredTravelersList {...base} copy={copy} />,
    );
    expect(html).toContain(copy.empty);
  });

  it("shows the error state with a retry", () => {
    const html = renderToStaticMarkup(
      <ReferredTravelersList {...base} copy={copy} loadError />,
    );
    expect(html).toContain(copy.error.replace("'", "&#x27;"));
    expect(html).toContain(copy.retry);
  });

  it("shows the name and state of each traveler, and a button only where proposing is possible", () => {
    const html = renderToStaticMarkup(
      <ReferredTravelersList
        {...base}
        copy={copy}
        travelers={[
          { id: "a", name: "Ana", state: "available" },
          { id: "b", name: "Beto", state: "pending" },
          { id: "c", name: "Cami", state: "approved" },
          { id: "d", name: "Dani", state: "rejected" },
        ]}
      />,
    );
    for (const name of ["Ana", "Beto", "Cami", "Dani"]) {
      expect(html).toContain(name);
    }
    for (const label of Object.values(copy.states)) {
      expect(html).toContain(label);
    }
    // available + rejected can be proposed; pending + approved cannot
    expect(html.split(`>${copy.propose}<`).length - 1).toBe(2);
  });

  it("falls back to a placeholder for a traveler without a name", () => {
    const html = renderToStaticMarkup(
      <ReferredTravelersList
        {...base}
        copy={copy}
        travelers={[{ id: "a", name: null, state: "available" }]}
      />,
    );
    expect(html).toContain(copy.unnamed);
  });
});
