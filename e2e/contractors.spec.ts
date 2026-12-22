import { expect, test } from "@playwright/test";
import { bio, OFFER, SAMPLE_SITE_URL, terms } from "../src/data/contractors";
import { CONTACT_EMAIL } from "../src/data/site";
import {
  TEASER_FIELD_MAX,
  TEASER_PATH,
  TEASER_REQUIRED_FIELDS,
} from "../src/lib/teaserContract";

// The home page: the offer for contractors. Nothing here reaches a forms Worker: every
// request to it is aborted. The full submission is in happy-path.spec.ts.
test.beforeEach(async ({ page }) => {
  await page.route(`**${TEASER_PATH}`, (route) => route.abort());
  await page.goto("/", { waitUntil: "domcontentloaded" });
});

test("the first screen says what, how much and what to do", async ({
  page,
}) => {
  for (const text of [
    "Turn visitors into quote requests.",
    "Websites for contractors who are too busy to build one.",
    `${OFFER.down} down. ${OFFER.monthly} a month for ${OFFER.months} months. Then you own it.`,
  ]) {
    await expect(
      page.locator(".hero").getByText(text, { exact: true }),
    ).toBeInViewport({ ratio: 1 });
  }
  await expect(page.locator("#hero-button")).toBeInViewport({ ratio: 1 });
});

test("terms, prices and trust lines are the approved ones", async ({
  page,
}) => {
  const sheet = page.locator(".sheet");
  for (const term of terms) await expect(sheet).toContainText(term.text);
  await expect(sheet).toContainText(
    `${OFFER.after} a month if you want them, or take the site elsewhere`,
  );
  await expect(sheet).toContainText(`${OFFER.ads} more a month`);
  await expect(sheet).toContainText("Nobody can promise how many calls");
  for (const fact of bio.facts) {
    await expect(page.locator(".who")).toContainText(fact);
  }
  const text = (await page.locator("main").textContent()) ?? "";
  expect([...new Set(text.match(/\$\d[\d.,]*\b/g))].sort()).toEqual(
    [OFFER.down, OFFER.monthly, OFFER.after, OFFER.ads].sort(),
  );
  // Eric's number is not published, and the sample's is made up.
  await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
  expect(text).not.toMatch(/SDVOSB|VOSB|certified|clearance|guarantee/i);
});

test("the sample is labelled, and linked only once it is live", async ({
  page,
}) => {
  await expect(page.locator(".hero figcaption")).toContainText(
    "Sample site. Batture Fence & Gate is a made-up company.",
  );
  await expect(page.getByRole("link", { name: "See it live" })).toHaveCount(
    SAMPLE_SITE_URL ? 1 : 0,
  );
});

test("only services that exist are offered", async ({ page }) => {
  const get = page.locator(".get");
  await expect(get).toContainText("A quote form for your trade");
  await expect(get).not.toContainText(/right away|automatic|drafted/i);
});

test("the portfolio is one tap from the top", async ({ page }) => {
  await page.locator(".top").getByRole("link", { name: "My work" }).click();
  await expect(page).toHaveURL(/\/work\/$/);
  await expect(page.locator("#work h2")).toBeVisible();
});

test("the form matches the Worker's required fields", async ({ page }) => {
  const form = page.locator("#contractor-form");
  for (const name of TEASER_REQUIRED_FIELDS) {
    const field = form.locator(`[name="${name}"]`);
    await expect(field).toHaveAttribute("required", "");
    await expect(field).toHaveAttribute(
      "maxlength",
      String(TEASER_FIELD_MAX[name]),
    );
  }
  await form.getByRole("button", { name: "Send" }).click();
  expect(
    await form.evaluate((f) => (f as HTMLFormElement).checkValidity()),
  ).toBe(false);
  await expect(page.locator("#form-status")).toHaveText("");
});

test("a failed send says so and keeps what was typed", async ({ page }) => {
  const form = page.locator("#contractor-form");
  await form.locator('[name="name"]').fill("Playwright");
  await form.locator('[name="email"]').fill("noreply@example.com");
  await form.locator('[name="one_liner"]').fill("not a lead");
  await form.getByRole("button", { name: "Send" }).click();
  await expect(page.locator("#form-status")).toHaveText(
    `That did not send. Please email ${CONTACT_EMAIL}.`,
  );
  await expect(form.locator('[name="name"]')).toHaveValue("Playwright");
});

test.describe("on a phone", () => {
  test.skip(({ isMobile }) => !isMobile, "phone layouts only");

  test("nothing scrolls sideways and every target is 44px", async ({
    page,
  }) => {
    const { extra, small } = await page.evaluate(() => ({
      extra:
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
      small: [
        ...document.querySelectorAll("a, button, input:not([type=hidden])"),
      ]
        .filter((el) => el.checkVisibility())
        .map((el) => [
          el.textContent,
          Math.round(el.getBoundingClientRect().height),
        ])
        .filter(([, height]) => Number(height) < 44),
    }));
    expect(extra).toBe(0);
    expect(small).toEqual([]);
  });

  test("the bottom button never shows over the form", async ({ page }) => {
    const bar = page.locator("#sticky");
    await expect(bar).toBeHidden();
    await page.locator(".how").scrollIntoViewIfNeeded();
    await expect(bar).toBeVisible();
    // Check every position from the form's first appearance to the page end.
    for (const field of ["name", "email", "one_liner"]) {
      await page.locator(`#contractor-form [name="${field}"]`).focus();
      await expect(bar).toBeHidden();
    }
    await page.locator("footer").scrollIntoViewIfNeeded();
    await expect(bar).toBeHidden();
  });

  test("pictures stay light on mobile data", async ({ page }) => {
    let bytes = 0;
    page.on("response", async (r) => {
      if (r.request().resourceType() === "image") {
        bytes += await r.body().then(
          (body) => body.length,
          () => 0,
        );
      }
    });
    await page.reload({ waitUntil: "load" });
    for (const img of await page.locator("main img").all()) {
      await img.scrollIntoViewIfNeeded();
      await expect
        .poll(() => img.evaluate((el) => (el as HTMLImageElement).complete))
        .toBe(true);
    }
    expect(bytes).toBeGreaterThan(0);
    expect(bytes).toBeLessThan(250_000);
  });
});
