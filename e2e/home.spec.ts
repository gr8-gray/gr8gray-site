import { expect, test } from "@playwright/test";
import { about, clientQuote } from "../src/data/about";
import { EXAMPLE_SITE_URL, OFFER } from "../src/data/site";

// Customer path, step 1: a visitor lands on the page and every section of the
// pitch is actually there. If any of these fail, the funnel is broken before
// the form is even reached.

test.describe("home page renders", () => {
  test.beforeEach(async ({ page }) => {
    // domcontentloaded, not load: assertions auto-wait anyway, and the full
    // load event stalls on heavyweight background art over slow links.
    await page.goto("/", { waitUntil: "domcontentloaded" });
  });

  test("loads with the expected title and headline", async ({ page }) => {
    await expect(page).toHaveTitle(/gr8gray\.dev/i);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: /websites for contractors who are too busy to build one/i,
      }),
    ).toBeVisible();
  });

  test("all five pitch sections are present", async ({ page }) => {
    // Section ids double as the nav anchor contract — if one disappears,
    // nav links silently dead-end, so assert ids rather than headings alone.
    for (const id of ["hero", "offer", "work", "how", "contact"]) {
      await expect(page.locator(`section#${id}`)).toBeAttached();
    }
    await expect(page.locator("#work h2")).toContainText(/recent builds/i);
    await expect(page.locator("#how h2")).toContainText(/five steps/i);
  });

  test("nav links target existing anchors", async ({ page }) => {
    const hrefs = await page
      .locator('nav a[href^="#"], header a[href^="#"], a[href^="#"]')
      .evaluateAll((as) => as.map((a) => a.getAttribute("href")));
    // Every in-page link must resolve to a real element — a renamed section id
    // is the most likely regression on a single-page layout.
    for (const href of new Set(hrefs)) {
      if (!href || href === "#") continue;
      await expect(
        page.locator(href).first(),
        `anchor target ${href}`,
      ).toBeAttached();
    }
  });

  test("portfolio shows at least one work card with a link", async ({
    page,
  }) => {
    const workLinks = page.locator('#work a[href^="http"]');
    expect(await workLinks.count()).toBeGreaterThan(0);
  });

  test("the offer names its price, term and ownership", async ({ page }) => {
    const offer = page.locator("#offer");
    await expect(offer.locator("h2")).toHaveText(
      `${OFFER.down} down. ${OFFER.monthly} a month for ${OFFER.months} months.`,
    );
    for (const term of [
      "You own the site.",
      `${OFFER.after} a month if you want them, or take the site elsewhere`,
      "30 days' notice",
      "unless you pay the remaining months and keep it",
      "Up to two small changes a month",
      "Quoted separately",
      "stays in your name",
    ]) {
      await expect(offer).toContainText(term);
    }
  });

  test("the bio states plain facts and claims no certification", async ({
    page,
  }) => {
    const bio = page.locator(".bio");
    for (const fact of [about.role, ...about.facts]) {
      await expect(bio).toContainText(fact);
    }
    await expect(page.locator("main")).not.toContainText(
      /SDVOSB|VOSB|service-disabled|clearance/i,
    );
    await expect(page.locator(".client-quote")).toHaveCount(
      clientQuote ? 1 : 0,
    );
  });

  test("the example link shows only when there is a site to show", async ({
    page,
  }) => {
    await expect(
      page.getByRole("link", { name: "See an example" }),
    ).toHaveCount(EXAMPLE_SITE_URL ? 1 : 0);
  });

  test("no price appears besides the offer's own", async ({ page }) => {
    // textContent, so folded form options count too.
    const text = await page
      .locator("main")
      .evaluate((main) => main.textContent ?? "");
    const prices = new Set(text.match(/\$[\d.,]*\d[kK]?/g));
    expect([...prices].sort()).toEqual(
      [OFFER.down, OFFER.monthly, OFFER.after].sort(),
    );
  });
});
