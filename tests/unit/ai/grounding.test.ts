import { describe, expect, it } from "vitest";
import { ground, stripUrls } from "@/lib/ai/grounding";
import type { RetrievedResource } from "@/lib/ai/retrieve";

const res = (id: string): RetrievedResource => ({
  id,
  title: `T${id}`,
  url: `https://example.org/${id}`,
  description: "",
  learning_outcome: "",
  resource_type: "tutorial",
  skill_level: "beginner",
});

describe("grounding filter (T069)", () => {
  it("drops resource ids that were not retrieved and deduplicates", () => {
    const g = ground({ answer: "ok", resource_ids: ["b", "evil", "a", "b"] }, [res("a"), res("b")]);
    expect(g.linked_resource_ids).toEqual(["b", "a"]);
    expect(g.resources.map((r) => r.url)).toEqual([
      "https://example.org/b",
      "https://example.org/a",
    ]);
  });

  it("removes raw and markdown URLs from the answer", () => {
    expect(
      stripUrls(
        "See https://evil.example/x and [this](http://evil.example) or www.evil.example now",
      ),
    ).toBe("See and this or now");
    expect(
      ground({ answer: "Go to https://evil.example", resource_ids: [] }, []).response_text,
    ).not.toContain("evil");
  });
});
