import { describe, expect, it } from "vitest";
import { isAwaitingActivation } from "../preparedAccount";

describe("isAwaitingActivation", () => {
  it.each([
    ["an account an admin prepared", null, null, true],
    ["a Google account, which has no password", null, new Date(), false],
    ["a sign-up that has not verified its email", "hash", null, false],
    ["a verified account with a password", "hash", new Date(), false],
  ])("%s", (_case, password, emailVerified, expected) => {
    expect(isAwaitingActivation({ emailVerified, password })).toBe(expected);
  });
});
