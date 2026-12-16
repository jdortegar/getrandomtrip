import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import en from "@/dictionaries/en.json";
import { SlackDeliveryRecoveryForm } from "../SlackDeliveryRecoveryForm";

vi.mock("@/components/ui/FormField", () => ({
  FormField: ({
    label: _label,
    ...props
  }: React.ComponentProps<"input"> & { label: string }) => <input {...props} />,
}));

it("requires confirmation, prevents double-submit, and tells the operator to verify an uncertain delivery in Slack", async () => {
  const copy = en.socialImport.slackRecovery;
  const container = document.createElement("div");
  const root = createRoot(container);
  let finish!: (response: Response) => void;
  const fetcher = vi.fn().mockReturnValue(
    new Promise<Response>((resolve) => {
      finish = resolve;
    }),
  );
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", fetcher);
  try {
    act(() => root.render(<SlackDeliveryRecoveryForm copy={copy} />));
    const form = container.querySelector("form")!;
    container.querySelector<HTMLInputElement>('[name="jobId"]')!.value = "job";
    const send = () =>
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
    act(send);
    expect(fetcher).not.toHaveBeenCalled();
    container.querySelector<HTMLInputElement>('[name="confirm"]')!.checked =
      true;
    act(() => {
      send();
      send();
    });
    expect(fetcher).toHaveBeenCalledExactlyOnceWith(
      "/api/admin/social-approvals/jobs",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          action: "resume_slack_delivery",
          jobId: "job",
          confirmNoExistingSlackReview: true,
        }),
      }),
    );
    expect(container.querySelector("button")?.getAttribute("aria-busy")).toBe(
      "true",
    );
    await act(async () => finish(Response.json({}, { status: 502 })));
    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      copy.unconfirmed,
    );
    expect(container.querySelector("button")?.getAttribute("aria-busy")).toBe(
      "false",
    );
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
