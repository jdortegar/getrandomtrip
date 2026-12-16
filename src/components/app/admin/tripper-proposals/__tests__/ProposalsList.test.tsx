import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import en from "@/dictionaries/en.json";
import es from "@/dictionaries/es.json";
import { ProposalsList } from "../ProposalsList";

const noop = () => {};
const base = {
  loading: false,
  onApprove: noop,
  onReject: noop,
  onResend: noop,
  onRetry: noop,
  proposals: [],
};

describe.each([
  ["es", es.tripperProposals.admin],
  ["en", en.tripperProposals.admin],
])("ProposalsList (%s)", (_l, copy) => {
  it("shows loading, empty and error states", () => {
    expect(
      renderToStaticMarkup(<ProposalsList {...base} copy={copy} loading />),
    ).toContain(copy.loading);
    expect(
      renderToStaticMarkup(<ProposalsList {...base} copy={copy} />),
    ).toContain(copy.empty);
    const err = renderToStaticMarkup(
      <ProposalsList {...base} copy={copy} loadError />,
    );
    expect(err).toContain(copy.error.replace("'", "&#x27;"));
    expect(err).toContain(copy.retry);
  });

  it("shows who proposed whom, with approve and reject for pending ones", () => {
    const html = renderToStaticMarkup(
      <ProposalsList
        {...base}
        copy={copy}
        proposals={[
          {
            id: "p1",
            status: "PENDING",
            createdAt: "2026-12-01T00:00:00.000Z",
            user: { id: "u1", name: "Ana", email: "ana@x.com" },
            proposer: { id: "t1", name: "Tito" },
          },
        ]}
      />,
    );
    expect(html).toContain("Ana");
    expect(html).toContain(copy.proposedBy.replace("{name}", "Tito"));
    expect(html).toContain(`>${copy.approve}<`);
    expect(html).toContain(`>${copy.reject}<`);
    expect(html).not.toContain(`>${copy.resend}<`);
  });

  it("offers a resend, and no approve or reject, for an approved proposal whose email failed", () => {
    const html = renderToStaticMarkup(
      <ProposalsList
        {...base}
        copy={copy}
        proposals={[
          {
            id: "p2",
            status: "APPROVED",
            createdAt: "2026-12-01T00:00:00.000Z",
            user: { id: "u2", name: "Beto", email: "b@x.com" },
            proposer: null,
          },
        ]}
      />,
    );
    expect(html).toContain(copy.inviteFailed);
    expect(html).toContain(`>${copy.resend}<`);
    expect(html).not.toContain(`>${copy.approve}<`);
    expect(html).toContain(copy.unknownProposer);
  });
});
