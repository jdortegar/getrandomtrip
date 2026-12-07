import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import TransportSelector from "@/components/journey/TransportSelector";
import es from "@/dictionaries/es.json";

describe("TransportSelector ranking note", () => {
  it("starts with the asterisk the closed Transport summary shows", () => {
    const html = renderToStaticMarkup(
      <TransportSelector
        labels={es.journey.detailsStep.transportSelector}
        onChange={() => {}}
        value={["bus", "plane", "ship", "train"]}
      />,
    );
    expect(html).toContain("* No es una sola opción: ordena del 1 al 4");
  });
});
