import { expect, test } from "@playwright/test";

// What search engines and link previews read. Cloudflare Pages answers unknown
// paths with the home page, so a missing file shows up as HTML, not as a 404.

const SITE = "https://gr8gray.dev";

test("the page names its canonical URL and link preview", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    `${SITE}/`,
  );
  for (const [selector, content] of [
    ['meta[property="og:title"]', await page.title()],
    ['meta[property="og:url"]', `${SITE}/`],
    ['meta[property="og:image"]', `${SITE}/og.png`],
    ['meta[name="twitter:card"]', "summary_large_image"],
    ['meta[name="twitter:image"]', `${SITE}/og.png`],
  ]) {
    await expect(page.locator(selector), selector).toHaveAttribute(
      "content",
      content,
    );
  }
});

test("the preview image is a 1200x630 PNG", async ({ request }) => {
  const r = await request.get("/og.png");
  expect(r.headers()["content-type"]).toBe("image/png");
  const png = await r.body();
  // Width and height sit at fixed offsets in a PNG header.
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
});

test("robots.txt and sitemap.xml are real files", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.headers()["content-type"]).toContain("text/plain");
  expect(await robots.text()).toContain(`Sitemap: ${SITE}/sitemap.xml`);

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.headers()["content-type"]).toContain("xml");
  expect(await sitemap.text()).toContain(`<loc>${SITE}/</loc>`);
});
