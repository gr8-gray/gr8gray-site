import { expect, test } from "@playwright/test";
import { DEFAULT_FORMS_ORIGIN } from "../src/lib/teaserContract";

// What Cloudflare adds around the page: headers, redirects and the 404 status.
// A local preview server does none of it, so these need a real deployment.
test.skip(
  ({ baseURL }) => /localhost|127\.0\.0\.1/.test(baseURL ?? ""),
  "needs a Cloudflare deployment",
);

test("security headers are sent", async ({ request }) => {
  const headers = (await request.get("/")).headers();
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["strict-transport-security"]).toContain("max-age=");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  const policy = headers["content-security-policy"];
  expect(policy).toContain("default-src 'none'");
  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).toContain(DEFAULT_FORMS_ORIGIN);
  // Cloudflare's visitor counter, which previews do not have.
  expect(policy).toContain("https://static.cloudflareinsights.com");
  expect(policy.match(/script-src [^;]*/)?.[0]).not.toContain("unsafe");
});

test("the policy blocks nothing the page needs", async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      const list = document.documentElement;
      list.dataset.blocked = `${list.dataset.blocked ?? ""} ${e.violatedDirective} ${e.blockedURI}`;
    });
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("html")).toHaveAttribute("data-ready", /.*/);
  await page.locator("#contractor-form").scrollIntoViewIfNeeded();
  // The spam check has to load: without it no form can be sent.
  await expect(page.locator('[name="cf-turnstile-response"]')).toBeAttached({
    timeout: 30_000,
  });
  await expect(page.locator("html")).not.toHaveAttribute("data-blocked", /.+/);
});

test("an unknown address is a real 404", async ({ page }) => {
  const response = await page.goto("/no-such-page", {
    waitUntil: "domcontentloaded",
  });
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading")).toHaveText(
    "This page doesn't exist.",
  );
  await page.getByRole("link").click();
  await expect(page.locator("#hero-button")).toBeVisible();
});

for (const old of ["/work", "/work/"]) {
  test(`${old} goes to the home page`, async ({ request }) => {
    const response = await request.get(old, { maxRedirects: 0 });
    expect(response.status()).toBe(301);
    expect(response.headers().location).toBe("/");
  });
}
