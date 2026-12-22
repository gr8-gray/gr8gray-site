import { expect, test } from "@playwright/test";

// What search engines and link previews read. Cloudflare Pages answers unknown
// paths with the home page, so a missing file shows up as HTML, not as a 404.

const SITE = "https://gr8gray.dev";

for (const [path, image] of [
  ["/", "og-contractors.png"],
  ["/work/", "og.png"],
]) {
  test(`${path} names its canonical URL and link preview`, async ({ page }) => {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `${SITE}${path}`,
    );
    for (const [selector, content] of [
      ['meta[property="og:title"]', await page.title()],
      ['meta[property="og:url"]', `${SITE}${path}`],
      ['meta[property="og:image"]', `${SITE}/${image}`],
      ['meta[name="twitter:card"]', "summary_large_image"],
    ]) {
      await expect(page.locator(selector), selector).toHaveAttribute(
        "content",
        content,
      );
    }
  });
}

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
  const urls = await sitemap.text();
  for (const path of ["/", "/work/"]) {
    expect(urls).toContain(`<loc>${SITE}${path}</loc>`);
  }
  expect(urls).not.toContain("contractors");
});
