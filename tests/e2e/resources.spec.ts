import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yIssues } from "./a11y";
import { topicId } from "./helpers";

test.describe("US2 resources per topic (T047)", () => {
  test("a seeded topic lists at least 3 free resources that open in a new tab", async ({
    page,
    request,
  }) => {
    await page.goto(`/topics/${await topicId(request, "Cross-site Scripting")}`);
    await expect(
      page.getByRole("heading", { level: 1, name: "Cross-site Scripting" }),
    ).toBeVisible();
    const cards = page.locator("article");
    expect(await cards.count()).toBeGreaterThanOrEqual(3);
    const link = cards.first().getByRole("link").first();
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", /noopener/);
    await expect(cards.first()).toContainText("Verified by a maintainer on");
    await expectNoSeriousA11yIssues(page);
  });

  test("shows the FR-006 warning when the last link check failed", async ({ page, request }) => {
    await page.goto(`/topics/${await topicId(request, "Cryptography Fundamentals")}`);
    const card = page.locator("article", { hasText: "Cryptopals" });
    await expect(card.getByRole("status")).toContainText("couldn't reach this link");
  });

  test("a topic with no resources shows the empty state with a submit link (FR-020)", async ({
    page,
    request,
  }) => {
    await page.goto(`/topics/${await topicId(request, "Wireless Security")}`);
    await expect(page.getByText("No verified resources yet.")).toBeVisible();
    await expect(page.getByRole("link", { name: "Submit a resource" }).last()).toHaveAttribute(
      "href",
      /\/submit\?topic_id=/,
    );
  });

  test("filters narrow the list and live in the URL", async ({ page, request }) => {
    await page.goto(`/topics/${await topicId(request, "Cross-site Scripting")}`);
    await page.getByLabel("Skill level").selectOption("intermediate");
    await expect(page).toHaveURL(/skill_level=intermediate/);
    await expect(page.locator("article")).toHaveCount(1);
  });

  test("topics and resources open directly by URL (FR-014)", async ({ page, request }) => {
    await page.goto(`/topics/${await topicId(request, "TLS")}`);
    await page.locator("article").first().getByRole("link", { name: "Details" }).click();
    await expect(page).toHaveURL(/\/resources\/[0-9a-f-]{36}$/);
    await page.reload();
    await expect(page.locator("article")).toHaveCount(1);
  });

  test("type-ahead search finds the XSS topic from 'xs' by keyboard", async ({ page }) => {
    await page.goto("/");
    const box = page.getByRole("combobox", { name: "Search CyberMap" });
    await box.fill("xs");
    const option = page.getByRole("option", { name: /Cross-site Scripting/ });
    await expect(option).toBeVisible();
    await box.press("ArrowDown");
    // Walk to the topic option and open it with Enter.
    const options = page.getByRole("option");
    const n = await options.count();
    for (let i = 0; i < n; i++) {
      if (
        (await options.nth(i).getAttribute("aria-selected")) === "true" &&
        (await options.nth(i).textContent())?.includes("Cross-site Scripting")
      )
        break;
      await box.press("ArrowDown");
    }
    await box.press("Enter");
    await expect(page).toHaveURL(/\/topics\//);
  });

  test("the map links a topic to its resource page", async ({ page }) => {
    await page.goto("/map");
    await page.getByRole("button", { name: /^domain Cryptography/ }).click();
    await page.getByRole("button", { name: /^topic TLS/ }).click();
    await page.getByRole("link", { name: "View resources" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "TLS" })).toBeVisible();
  });
});
