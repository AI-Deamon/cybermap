import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yIssues } from "./a11y";

test.describe("US3 contribution opportunities (T063)", () => {
  test("lists at least 5 projects with name, description and difficulty", async ({ page }) => {
    await page.goto("/contribute");
    const cards = page.locator("article");
    expect(await cards.count()).toBeGreaterThanOrEqual(5);
    for (const card of await cards.all()) {
      await expect(card.getByRole("heading")).not.toBeEmpty();
      await expect(card.getByText(/Contribution difficulty:/)).toBeAttached();
      await expect(card.locator("p").first()).not.toBeEmpty();
    }
    await expectNoSeriousA11yIssues(page);
  });

  test("filters by difficulty", async ({ page }) => {
    await page.goto("/contribute");
    await page.getByRole("link", { name: "Advanced" }).click();
    await expect(page).toHaveURL(/difficulty=advanced/);
    await expect(page.locator("article")).toHaveCount(1);
    await expect(page.locator("article")).toContainText("Metasploit");
  });
});
