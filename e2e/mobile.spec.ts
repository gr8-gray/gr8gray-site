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

test("what it costs is on the first screen", async ({ page }) => {
  await expect(page.locator("#hero .cta .btn").first()).toBeInViewport();
  await expect(page.getByText("$0 down", { exact: true })).toBeInViewport();
  await expect(
    page.locator("#hero").getByText("$150 a month for 12 months"),
  ).toBeInViewport({ ratio: 1 });
});

test("everything tappable is at least 44px tall", async ({ page }) => {
  const small = await page
    .locator("a, button, summary, input:not([type=hidden]), textarea, select")
    .evaluateAll((els) =>
      els
        .filter((el) => el.checkVisibility())
        .map((el) => ({
          what: el.id || el.textContent?.trim(),
          height: Math.round(el.getBoundingClientRect().height),
        }))
        .filter((t) => t.height < 44),
    );
  expect(small).toEqual([]);
});

test("a swipe moves the project carousel", async ({ page }) => {
  const frame = page.locator("#workFrame");
  await frame.scrollIntoViewIfNeeded();
  const first = await page.locator("#workName").textContent();
  await frame.evaluate((el) => {
    const touch = (type: string, clientX: number) => {
      const t = new Touch({ identifier: 1, target: el, clientX, clientY: 200 });
      el.dispatchEvent(
        new TouchEvent(type, {
          touches: type === "touchend" ? [] : [t],
          changedTouches: [t],
        }),
      );
    };
    touch("touchstart", 300);
    touch("touchend", 100);
  });
  await expect(page.locator("#workName")).not.toHaveText(first ?? "");
});

test("changing projects never widens the page", async ({ page }) => {
  await page.locator("#workNext").click();
  // Measured while the slide is still moving in from the right.
  const extra = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(extra).toBe(0);
});
