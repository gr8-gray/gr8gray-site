import { expect, test } from "@playwright/test";

// Layout rules that only matter on a phone.

test.skip(({ isMobile }) => !isMobile, "phone layouts only");

test.beforeEach(async ({ page }) => {
  await page.goto("/work/", { waitUntil: "domcontentloaded" });
});

test("the page does not scroll sideways", async ({ page }) => {
  const [content, screen] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(content).toBeLessThanOrEqual(screen);
});

test("background figures are centered", async ({ page }) => {
  // Desktop pins each figure to one side with a more specific selector; the
  // phone rule needs its !important declarations to win (src/styles/global.css).
  const offsets = await page.locator(".bust-bg .bust-fig").evaluateAll((els) =>
    els.map((el) => {
      const box = el.getBoundingClientRect();
      return Math.abs(box.left + box.width / 2 - window.innerWidth / 2);
    }),
  );
  expect(offsets.length).toBeGreaterThan(0);
  for (const offset of offsets) expect(offset).toBeLessThan(2);
});
