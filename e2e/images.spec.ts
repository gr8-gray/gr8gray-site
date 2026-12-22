import { expect, test } from "@playwright/test";

// The page once shipped about 9 MB of PNG up front. These keep it light.

test("the one statue loads as a small WebP", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const statue = page.locator(".hero-statue");
  await expect(statue).toHaveCount(1);
  await expect
    .poll(() => statue.evaluate((el) => (el as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  const src = await statue.evaluate(
    (el) => (el as HTMLImageElement).currentSrc,
  );
  expect(src).toMatch(/\.webp$/);
  const file = await page.request.get(src);
  expect((await file.body()).length).toBeLessThan(150_000);
});

test("work screenshots load, as WebP sized for the screen", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.locator("#work").scrollIntoViewIfNeeded();
  const shots = page.locator("#work .stage-img img");
  expect(await shots.count()).toBeGreaterThan(0);
  for (const shot of await shots.all()) {
    await expect
      .poll(() => shot.evaluate((el) => (el as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
    expect(
      await shot.evaluate((el) => (el as HTMLImageElement).currentSrc),
    ).toMatch(/\.webp$/);
  }
});
