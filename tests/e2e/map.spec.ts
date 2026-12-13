import { expect, test } from "@playwright/test";
import { expectNoSeriousA11yIssues } from "./a11y";

test.describe("US1 topic map (T034)", () => {
  test("shows all 15 domains and drills down to topics and subtopics", async ({ page }) => {
    await page.goto("/map");
    const domains = page.locator('svg [data-kind="domain"]');
    await expect(domains).toHaveCount(15);

    await page.getByRole("button", { name: /^domain Web Application Security/ }).click();
    const topics = page.locator('svg [data-kind="topic"]');
    await expect(topics.first()).toBeVisible();
    await expect(page.getByRole("button", { name: /^topic Cross-site Scripting/ })).toBeVisible();

    await page.getByRole("button", { name: /^topic Cross-site Scripting/ }).click();
    await expect(page.getByRole("button", { name: /^subtopic Reflected XSS/ })).toBeVisible();
    await expect(page.getByRole("complementary", { name: "Selected item" })).toContainText(
      "Cross-site Scripting",
    );
  });

  test("works with the keyboard alone", async ({ page }) => {
    await page.goto("/map");
    const first = page.locator('svg [data-kind="domain"]').first();
    await first.focus();
    await page.keyboard.press("Enter"); // expand Web Application Security
    await expect(page.locator('svg [data-kind="topic"]').first()).toBeVisible();
    await page.keyboard.press("ArrowDown"); // into topics
    await expect(page.locator('svg [data-kind="topic"]:focus')).toHaveCount(1);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter"); // expand that topic
    await page.keyboard.press("Escape"); // collapse back
    await page.keyboard.press("ArrowUp"); // back to the domain
    await expect(page.locator('svg [data-kind="domain"]:focus')).toHaveCount(1);
    await page.keyboard.press("ArrowRight");
    await expect(page.locator('svg [data-kind="domain"]').nth(1)).toBeFocused();
  });

  test("list view offers the same tiers", async ({ page }) => {
    await page.goto("/map");
    await page.getByRole("button", { name: "List view" }).click();
    const list = page.getByRole("list", { name: "Cybersecurity domains" });
    await expect(list.locator(":scope > li")).toHaveCount(15);
    await list.getByRole("button", { name: /Cryptography/ }).click();
    await expect(page.getByRole("list", { name: "Topics in Cryptography" })).toBeVisible();
  });

  test("has no serious accessibility violations", async ({ page }) => {
    await page.goto("/map");
    await expectNoSeriousA11yIssues(page);
    await page.getByRole("button", { name: "List view" }).click();
    await expectNoSeriousA11yIssues(page);
  });
});

test("pages send security headers and run with no CSP violations (T112)", async ({ page }) => {
  const violations: string[] = [];
  page.on("console", (m) => {
    if (/Content Security Policy|Refused to/.test(m.text())) violations.push(m.text());
  });
  const res = await page.goto("/map");
  const h = res!.headers();
  expect(h["content-security-policy"]).toMatch(/nonce-/);
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  await page
    .getByRole("button", { name: /^domain / })
    .first()
    .click();
  expect(violations).toEqual([]);
});
