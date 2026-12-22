import { expect, test } from "@playwright/test";
import {
  BUDGET_VALUES,
  DEADLINE_VALUES,
  DEFAULT_FORMS_ORIGIN,
  TEASER_PATH,
} from "../src/lib/teaserContract";

// Customer path, step 3: a visitor really submits the form and is told it
// arrived. Runs only with E2E_HAPPY=1, against a test build that posts to the
// test forms Worker, which answers with the mail instead of sending it.

for (const withDetails of [false, true]) {
  test(`teaser form submits and shows success (${withDetails ? "every field" : "required fields only"})`, async ({
    page,
  }) => {
    // Never production, whatever the build says: that would email a real lead.
    await page.route(`${DEFAULT_FORMS_ORIGIN}/**`, (route) => route.abort());

    await page.goto("/#contact", { waitUntil: "domcontentloaded" });
    const form = page.locator("form#teaser-form");
    expect(await form.getAttribute("action")).not.toContain(
      DEFAULT_FORMS_ORIGIN,
    );

    await form.locator('[name="name"]').fill("E2E Happy Path");
    await form.locator('[name="email"]').fill("noreply@example.com");
    await form
      .locator('[name="one_liner"]')
      .fill("site happy path, not a lead");
    if (withDetails) {
      await form.getByText("Add details (optional)").click();
      await form
        .locator('[name="success_metric"]')
        .fill("the form says RECEIVED");
      await form.locator('[name="deadline"]').selectOption(DEADLINE_VALUES[0]);
      await form.locator('[name="budget"]').selectOption(BUDGET_VALUES[0]);
      await form.locator('[name="examples"]').fill("n/a");
    }
    // Turnstile's test widget passes by itself and fills this hidden field.
    await expect(form.locator('[name="cf-turnstile-response"]')).toHaveValue(
      /.+/,
      { timeout: 30_000 },
    );

    const answered = page.waitForResponse(
      (r) => r.url().endsWith(TEASER_PATH) && r.request().method() === "POST",
    );
    await form.getByRole("button", { name: /submit/i }).click();
    const response = await answered;
    expect(response.status()).toBe(200);
    expect((await response.json()).dryRun).toBe(true);
    await expect(page.locator("#form-status")).toHaveText(
      "RECEIVED · REPLY WITHIN 24 HOURS",
    );
  });
}

test("the short form on /contractors submits and shows success", async ({
  page,
}) => {
  await page.route(`${DEFAULT_FORMS_ORIGIN}/**`, (route) => route.abort());

  await page.goto("/contractors/#start", { waitUntil: "domcontentloaded" });
  const form = page.locator("form#contractor-form");
  expect(await form.getAttribute("action")).not.toContain(DEFAULT_FORMS_ORIGIN);

  await form.locator('[name="name"]').fill("E2E Happy Path");
  await form.locator('[name="email"]').fill("noreply@example.com");
  await form.locator('[name="one_liner"]').fill("contractors page, not a lead");
  await expect(form.locator('[name="cf-turnstile-response"]')).toHaveValue(
    /.+/,
    { timeout: 30_000 },
  );

  const answered = page.waitForResponse(
    (r) => r.url().endsWith(TEASER_PATH) && r.request().method() === "POST",
  );
  await form.getByRole("button", { name: "Send" }).click();
  const response = await answered;
  expect(response.status()).toBe(200);
  expect((await response.json()).dryRun).toBe(true);
  await expect(page.locator("#form-status")).toHaveText(
    "Sent. I'll reply within 24 hours.",
  );
});
