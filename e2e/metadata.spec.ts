import { expect, test } from "@playwright/test";
import { CONTACT_PHONE_E164 } from "../src/data/site";

// What search engines and link previews read. A missing
// file shows up as an HTML page, so the content type is checked too.

const SITE = "https://gr8gray.dev";

for (const [path, image] of [["/", "og-home.png"]]) {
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
  const r = await request.get("/og-home.png");
  expect(r.headers()["content-type"]).toBe("image/png");
  const png = await r.body();
  // Width and height sit at fixed offsets in a PNG header.
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
});

test("search engines are told who, what and where", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const data = JSON.parse(
    (await page.locator('script[type="application/ld+json"]').textContent()) ??
      "",
  );
  expect(data["@type"]).toBe("LocalBusiness");
  expect(data.name).toBe("Gr8Gray");
  expect(data.address.addressLocality).toBe("Chalmette");
  expect(data.telephone).toBe(CONTACT_PHONE_E164);
});

test("robots.txt and sitemap.xml are real files", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.headers()["content-type"]).toContain("text/plain");
  expect(await robots.text()).toContain(`Sitemap: ${SITE}/sitemap.xml`);

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.headers()["content-type"]).toContain("xml");
  const urls = await sitemap.text();
  expect(urls.match(/<loc>.*?<\/loc>/g)).toEqual([`<loc>${SITE}/</loc>`]);
});
