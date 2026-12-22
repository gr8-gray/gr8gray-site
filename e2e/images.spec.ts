import { expect, test } from "@playwright/test";

// The page once shipped about 9 MB of PNG up front. These keep it light.

test("background figures load only when their section is near", async ({
  page,
}) => {
  await page.goto("/work/", { waitUntil: "domcontentloaded" });
  const busts = page.locator(".bust-bg .bust-img");
  await expect(busts).toHaveCount(4);
  await expect(page.locator(".bust-bg .bust-img[src]")).toHaveCount(0);

  await page.locator("#figure-pythagoras").scrollIntoViewIfNeeded();
  for (const bust of await busts.all()) {
    await expect
      .poll(() => bust.evaluate((el) => (el as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
  }
});

test("work screenshots load, as WebP sized for the screen", async ({
  page,
}) => {
  await page.goto("/work/", { waitUntil: "domcontentloaded" });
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
