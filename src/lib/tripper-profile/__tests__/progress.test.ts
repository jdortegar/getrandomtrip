import { describe, expect, it } from "vitest";
import { buildEmptyProfileContent, findMissingProfileFields } from "@/lib/tripper-profile/content";
import { getProfileProgress, issueField, issueStep } from "@/lib/tripper-profile/progress";
import { completeContent } from "./fixture";

const progressOf = (content = completeContent(), reviewed: never[] | string[] = []) =>
  getProfileProgress(content, findMissingProfileFields(content), new Set(reviewed as never[]));

describe("getProfileProgress", () => {
  it("follows the new step order", () => {
    expect(progressOf().map((step) => step.id)).toEqual([
      "identity",
      "travelerTypes",
      "perspective",
      "atlas",
      "media",
      "stories",
    ]);
  });

  it("completes the required steps once nothing is missing in them", () => {
    const done = (content = completeContent()) =>
      progressOf(content).filter((step) => step.complete).map((step) => step.id);
    expect(done()).toEqual(["identity", "travelerTypes", "perspective"]);
    expect(done(buildEmptyProfileContent("es"))).toEqual([]);
  });

  it("completes an optional step with content, or once the Tripper went past it", () => {
    const content = completeContent();
    content.places = [
      { city: "", coordinates: null, countryCode: "AR", id: "p1", isLocalExpert: false },
    ];
    const done = progressOf(content, ["media"]).filter((step) => !step.essential && step.complete);
    expect(done.map((step) => step.id)).toEqual(["atlas", "media"]);
  });

  it("does not complete an optional step that has a problem", () => {
    const content = completeContent();
    content.mediaItems = [
      { id: "m1", isVisible: true, posterUrl: "", provider: "youtube", title: { en: "", es: "" }, url: "" },
    ];
    expect(progressOf(content, ["media"]).find((step) => step.id === "media")?.complete).toBe(false);
  });
});

describe("issues", () => {
  it("sends each problem to the step and the field that fixes it", () => {
    const at = (path: string) => {
      const issue = { code: "required", path } as const;
      return [issueStep(issue), issueField(issue)];
    };
    expect(at("cover.url")).toEqual(["identity", "cover"]);
    expect(at("archetype")).toEqual(["identity", "archetype"]);
    expect(at("travelTypes")).toEqual(["travelerTypes", "travelTypes"]);
    expect(at("bio.body.es")).toEqual(["perspective", "bioBody"]);
    expect(at("affinities.0.label.es")).toEqual(["perspective", "affinities"]);
    expect(at("places.2.city")).toEqual(["atlas", "places"]);
    expect(at("linkedinUrl")).toEqual(["media", "linkedinUrl"]);
    expect(at("mediaItems.1.url")).toEqual(["media", "mediaItems"]);
    expect(at("featuredStoryIds")).toEqual(["stories", "featuredStoryIds"]);
  });
});
