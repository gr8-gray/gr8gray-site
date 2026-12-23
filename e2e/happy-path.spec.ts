import { expect, test } from "@playwright/test";
import { DEFAULT_FORMS_ORIGIN, TEASER_PATH } from "../src/lib/teaserContract";

// Customer path, step 3: a visitor really submits the form and is told it
// arrived. Runs only with E2E_HAPPY=1, against a test build that posts to the
// test forms Worker, which answers with the mail instead of sending it.

test("the short form on the home page submits and shows success", async ({
  page,
}) => {
  await page.route(`${DEFAULT_FORMS_ORIGIN}/**`, (route) => route.abort());

  await page.goto("/#start", { waitUntil: "domcontentloaded" });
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
    "Sent. I'll reply within one business day.",
  );
  await expect(page.locator("#heart")).toBeVisible();
});
