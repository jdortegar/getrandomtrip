import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FormField, FormSelectField } from "../FormField";
import { TextAreaInput } from "../TextAreaInput";
import { createDomHarness, type DomHarness } from "./test-dom-utils";

let harness: DomHarness;
beforeEach(() => {
  harness = createDomHarness();
});
afterEach(() => harness.unmount());

const fields = {
  input: (size?: "default" | "sm") => <FormField id="f" label="Name" size={size} />,
  select: (size?: "default" | "sm") => (
    <FormSelectField id="f" label="Name" size={size}>
      <option>One</option>
    </FormSelectField>
  ),
  textarea: (size?: "default" | "sm") => <TextAreaInput id="f" label="Name" size={size} />,
};

function classes(kind: keyof typeof fields, size?: "default" | "sm") {
  harness.render(fields[kind](size));
  const control = document.getElementById("f")!;
  expect(control.hasAttribute("size")).toBe(false);
  return { control: [...control.classList], label: [...document.querySelector("label")!.classList] };
}

describe.each(["input", "select", "textarea"] as const)("%s size", (kind) => {
  it("keeps the public size unless asked", () => {
    const { control, label } = classes(kind);
    expect(control).toEqual(expect.arrayContaining(["py-4", "rounded-xl", "text-base"]));
    expect(label).toEqual(expect.arrayContaining(["font-normal", "text-base", "text-gray-600"]));
    expect(classes(kind, "default")).toEqual({ control, label });
  });

  it("is smaller with sm, and still 16px on phones so iOS does not zoom", () => {
    const { control, label } = classes(kind, "sm");
    expect(control).toEqual(expect.arrayContaining([kind === "textarea" ? "min-h-[120px]" : "min-h-11", "rounded-lg", "text-base", "sm:text-[15px]"]));
    expect(control).not.toContain("py-4");
    expect(control).not.toContain("rounded-xl");
    expect(label).toEqual(expect.arrayContaining(["font-semibold", "text-ink", "text-sm"]));
    expect(label).not.toContain("text-base");
  });
});
