import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { expectNoSeriousA11yIssues } from "./a11y";
import { FIXTURE_USERS, topicId } from "./helpers";

const signIn = async (context: BrowserContext, sid: string) => {
  await context.clearCookies();
  await context.addCookies([
    { name: "e2e_user", value: sid, url: test.info().project.use.baseURL! },
  ]);
};

async function submitResource(page: Page, topic: string, title: string, url: string) {
  await page.goto(`/submit?topic_id=${topic}`);
  await page.getByLabel("Title").fill(title);
  await page.getByLabel("URL").fill(url);
  await page.getByLabel("What is it?").fill("A clear free walkthrough.");
  await page.getByLabel(/Who made it/).fill("E2E Author");
  await page.getByRole("button", { name: "Submit for review" }).click();
  await expect(page.getByRole("status")).toContainText("review queue");
}

test.describe("moderation flow (T106)", () => {
  test("anonymous visitors are sent to sign in", async ({ page }) => {
    await page.goto("/submit");
    await expect(page).toHaveURL(/\/sign-in\?next=%2Fsubmit/);
  });

  test("submit → approve → appears on topic; submit → reject → submitter sees notes", async ({
    page,
    context,
    request,
  }) => {
    const topic = await topicId(request, "Firmware Analysis");
    const stamp = Date.now();

    await signIn(context, FIXTURE_USERS.member);
    await submitResource(
      page,
      topic,
      `Wi-Fi attacks explained ${stamp}`,
      `https://example.org/wifi-${stamp}`,
    );
    await submitResource(
      page,
      topic,
      `Sketchy course ${stamp}`,
      `https://example.org/sketchy-${stamp}`,
    );

    await signIn(context, FIXTURE_USERS.reviewer);
    await page.goto("/admin/submissions");
    await expectNoSeriousA11yIssues(page);
    const approveItem = page.getByRole("listitem", {
      name: `Submission: Wi-Fi attacks explained ${stamp}`,
    });
    await approveItem.getByRole("button", { name: "Approve and publish" }).click();
    await expect(approveItem).toHaveCount(0);

    const rejectItem = page.getByRole("listitem", { name: `Submission: Sketchy course ${stamp}` });
    await rejectItem.getByRole("button", { name: "Reject" }).click();
    await expect(rejectItem.getByRole("alert")).toContainText("Add notes");
    await rejectItem.getByLabel(/Review notes/).fill("Requires a paid subscription after lesson 1");
    await rejectItem.getByRole("button", { name: "Reject" }).click();
    await expect(rejectItem).toHaveCount(0);

    await page.goto(`/topics/${topic}`);
    await expect(
      page.locator("article", { hasText: `Wi-Fi attacks explained ${stamp}` }),
    ).toBeVisible();

    await signIn(context, FIXTURE_USERS.member);
    await page.goto("/me/submissions");
    const rejected = page.getByRole("listitem").filter({ hasText: `Sketchy course ${stamp}` });
    await expect(rejected).toContainText("rejected");
    await expect(rejected).toContainText("Requires a paid subscription after lesson 1");
  });

  test("anyone can report a resource; the reviewer sees it in the queue", async ({
    page,
    context,
    request,
  }) => {
    await context.clearCookies();
    await page.goto(`/topics/${await topicId(request, "TLS")}`);
    const card = page.locator("article").first();
    await card.getByRole("button", { name: "Report a problem" }).click();
    const dialog = page.getByRole("dialog", { name: "Report a problem" });
    await dialog.getByLabel("Link is broken").check();
    await dialog.getByLabel(/Details/).fill("Returns 404 for me");
    await dialog.getByRole("button", { name: "Send report" }).click();
    await expect(dialog.getByRole("status")).toContainText("Thanks");

    await signIn(context, FIXTURE_USERS.reviewer);
    await page.goto("/admin/reports");
    await expect(page.getByText("Returns 404 for me")).toBeVisible();
  });

  test("community members can't open the dashboard", async ({ page, context }) => {
    await signIn(context, FIXTURE_USERS.member);
    const res = await page.goto("/admin/submissions");
    expect(res?.status()).toBe(404);
  });
});
