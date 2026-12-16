import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const sendMail = vi.hoisted(() => vi.fn());
vi.mock("@/lib/helpers/sendMail", () => ({ sendMail }));
vi.mock("@/lib/deployment", () => ({
  getApplicationOrigin: () => "https://app.test",
}));

import { deliverTripperInviteEmail } from "../proposal-invite.server";

beforeEach(() => vi.resetAllMocks());

describe("deliverTripperInviteEmail", () => {
  it("sends the Tripper invitation to the invitee with the accept link", async () => {
    sendMail.mockResolvedValueOnce(undefined);
    await deliverTripperInviteEmail("u@x.com", "tok", "en");
    const args = sendMail.mock.calls[0][0];
    expect(args.to).toBe("u@x.com");
    expect(args.content.react.props.inviteUrl).toBe(
      "https://app.test/en/tripper-invite?token=tok",
    );
    expect(args.content.react.props.kind).toBe("TRIPPER");
  });

  it("rejects when delivery fails so the caller can offer a resend", async () => {
    sendMail.mockRejectedValueOnce(new Error("resend down"));
    await expect(
      deliverTripperInviteEmail("u@x.com", "tok", "es"),
    ).rejects.toThrow("resend down");
  });
});

describe("tripper_proposals migration", () => {
  const sql = readFileSync(
    join(
      process.cwd(),
      "prisma/migrations/20261216130000_tripper_proposals/migration.sql",
    ),
    "utf8",
  );

  it("guarantees one pending proposal per user with a partial unique index", () => {
    expect(sql).toMatch(
      /CREATE UNIQUE INDEX "[^"]+" ON "tripper_proposals"\("userId"\) WHERE "status" = 'PENDING'/,
    );
  });
});
