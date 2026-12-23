import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it.each([
  ["development", true],
  ["production", false],
  ["test", false],
])("with NODE_ENV %s the editor is open: %s", async (env, open) => {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", env);
  const { TRIPPER_PROFILE_EDITOR_OPEN } = await import("../TRIPPER_PROFILE_EDITOR_OPEN");
  expect(TRIPPER_PROFILE_EDITOR_OPEN).toBe(open);
});
