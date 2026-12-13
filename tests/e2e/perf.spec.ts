import { expect, test } from "@playwright/test";

test("the map pans and zooms at about 60fps (T113)", async ({ page }) => {
  await page.goto("/map");
  await page
    .getByRole("button", { name: /^domain / })
    .first()
    .waitFor();
  const svg = page.locator("svg").first();
  const box = (await svg.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  const fps = page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        let frames = 0;
        const start = performance.now();
        const tick = () => {
          frames++;
          if (performance.now() - start < 2000) requestAnimationFrame(tick);
          else resolve(frames / 2);
        };
        requestAnimationFrame(tick);
      }),
  );
  for (let i = 0; i < 20; i++) {
    await page.mouse.wheel(0, i % 2 ? 120 : -120);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + (i % 5) * 10, box.y + box.height / 2, {
      steps: 4,
    });
    await page.mouse.up();
  }
  const measured = await fps;
  console.log(`map fps during interaction: ${measured.toFixed(1)}`);
  expect(measured).toBeGreaterThanOrEqual(50);
});
