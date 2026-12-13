import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yIssues } from "./a11y";

test.describe("US4 assistant panel (T072)", () => {
  test("blocks an empty question without sending it", async ({ page }) => {
    let sent = false;
    page.on("request", (r) => {
      if (r.url().includes("/api/ai-query")) sent = true;
    });
    await page.goto("/");
    await page.getByRole("button", { name: "Ask the assistant" }).click();
    await page.getByLabel("Your question").fill("   ");
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    await expect(page.getByRole("dialog").getByRole("alert")).toHaveText("Type a question first.");
    expect(sent).toBe(false);
    await expectNoSeriousA11yIssues(page);
  });

  test("shows the unavailable state with a way back to the catalog, and the site keeps working", async ({
    page,
  }) => {
    // Fixture mode has no AI_API_KEY, so the server answers 503.
    await page.goto("/");
    await page.getByRole("button", { name: "Ask the assistant" }).click();
    await page.getByLabel("Your question").fill("How does XSS work?");
    await page.getByRole("button", { name: "Ask", exact: true }).click();
    const status = page.getByRole("status").filter({ hasText: "Assistant unavailable" });
    await expect(status).toBeVisible({ timeout: 11_000 });
    await status.getByRole("link", { name: "Browse the map" }).click();
    await expect(page.getByRole("button", { name: /^domain / }).first()).toBeVisible();
    await page.getByRole("combobox", { name: "Search CyberMap" }).fill("xs");
    await expect(page.getByRole("option", { name: /Cross-site Scripting/ })).toBeVisible();
  });
});
