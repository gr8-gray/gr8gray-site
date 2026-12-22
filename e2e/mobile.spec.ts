import { expect, test } from "@playwright/test";

// Layout rules that only matter on a phone.

test.skip(({ isMobile }) => !isMobile, "phone layouts only");

test.beforeEach(async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
});

test("the page does not scroll sideways", async ({ page }) => {
  const [content, screen] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(content).toBeLessThanOrEqual(screen);
});

test("the statue stays behind the headline and out of the way", async ({
  page,
}) => {
  const statue = page.locator(".hero-statue");
  await expect(statue).toHaveCSS("position", "absolute");
  await expect(statue).toHaveCSS("pointer-events", "none");
  // Faint enough that the text over it stays readable.
  const opacity = await statue.evaluate((el) => getComputedStyle(el).opacity);
  expect(Number(opacity)).toBeLessThanOrEqual(0.2);
});
