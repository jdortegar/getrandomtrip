// @vitest-environment node
import { expect, it } from "vitest";
import { prepareHtmlDocument } from "../html/prepareHtmlDocument";
import {
  activityFixture,
  dinnerFixture,
  hotelFixture,
} from "./referenceFixtures";

/** Without a locality or region the country is the voucher's only location. */
const fixtures = {
  hotel: () => {
    const input = structuredClone(hotelFixture);
    Object.assign(input.data.property, { locality: "", region: "" });
    return input;
  },
  activity: () => {
    const input = structuredClone(activityFixture);
    Object.assign(input.data.provider, { locality: "", region: "" });
    return input;
  },
  dinner: () => {
    const input = structuredClone(dinnerFixture);
    Object.assign(input.data.restaurant, { locality: "", region: "" });
    return input;
  },
};

for (const [name, build] of Object.entries(fixtures))
  it.each([
    ["es", "Nueva Zelanda"],
    ["en", "New Zealand"],
  ] as const)(
    `prints the country name, not its code, in a %s ${name} voucher`,
    async (locale, country) => {
      const { html } = await prepareHtmlDocument({
        ...build(),
        country: "NZ",
        locale,
      });
      const body = html.slice(html.indexOf("<body"));
      // Subtitle, contact details and footer.
      expect(body.split(country)).toHaveLength(4);
      expect(body).not.toMatch(/(>|· )NZ</);
    },
  );
