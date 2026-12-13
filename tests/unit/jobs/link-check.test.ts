import { describe, expect, it } from "vitest";
import { nextCheckState } from "@/lib/jobs/link-check";

describe("link-check state transitions (T085)", () => {
  it("a fail increments the count and records the result", () => {
    expect(nextCheckState({ status: "published", consecutive_check_failures: 0 }, false)).toEqual({
      status: "published",
      consecutive_check_failures: 1,
      last_check_result: "fail",
      flag: false,
    });
  });

  it("the 3rd consecutive fail flags a published item", () => {
    expect(
      nextCheckState({ status: "published", consecutive_check_failures: 2 }, false),
    ).toMatchObject({ status: "flagged", flag: true });
  });

  it("a pass resets the count without changing status", () => {
    expect(nextCheckState({ status: "published", consecutive_check_failures: 2 }, true)).toEqual({
      status: "published",
      consecutive_check_failures: 0,
      last_check_result: "pass",
      flag: false,
    });
  });

  it("does not re-flag an already flagged item", () => {
    expect(
      nextCheckState({ status: "flagged", consecutive_check_failures: 5 }, false),
    ).toMatchObject({ status: "flagged", flag: false });
  });
});
