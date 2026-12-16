import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import { RoleAccessPanel } from "../RoleAccessPanel";

const noop = () => {};
const render = (tripper: boolean, locale: typeof en, error = false) =>
  renderToStaticMarkup(
    <RoleAccessPanel
      admin={false}
      commissionError={false}
      commissionPct="15"
      copy={locale.adminUsers.editPage.rolesPanel}
      onAdminChange={noop}
      onCommissionChange={noop}
      onReferralCommissionChange={noop}
      onTripperChange={noop}
      referralCommissionError={error}
      referralCommissionPct="5"
      tripper={tripper}
    />,
  );

it("shows the referral commission field, with its hint, only for a Tripper, in both languages", () => {
  for (const locale of [en, es]) {
    const rp = locale.adminUsers.editPage.rolesPanel;
    const html = render(true, locale);
    expect(html).toContain(rp.referralCommissionLabel);
    expect(html).toContain(rp.referralCommissionHint);
    expect(render(false, locale)).not.toContain(rp.referralCommissionLabel);
  }
});

it("shows the commission error under the referral field when it is invalid", () => {
  expect(render(true, en, true)).toContain(en.adminUsers.editPage.rolesPanel.commissionError);
});
