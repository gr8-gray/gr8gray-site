import { expect, test } from "@playwright/test";
import {
  bio,
  checks,
  HEADLINE,
  OFFER_LINE,
  tags,
  terms,
} from "../src/data/contractors";
import {
  CONTACT_EMAIL,
  CONTACT_PHONE,
  CONTACT_PHONE_E164,
} from "../src/data/site";
import {
  EMAIL_PATTERN,
  TEASER_FIELD_MAX,
  TEASER_PATH,
  TEASER_REQUIRED_FIELDS,
} from "../src/lib/teaserContract";

// The home page. Nothing here reaches a forms Worker: every
// request to it is aborted. The full submission is in happy-path.spec.ts.
test.beforeEach(async ({ page }) => {
  await page.route(`**${TEASER_PATH}`, (route) => route.abort());
  await page.goto("/", { waitUntil: "domcontentloaded" });
});

const heading = `${HEADLINE.before} ${HEADLINE.place} ${HEADLINE.after}`;

test("the first screen says what, the offer and what to do", async ({
  page,
}) => {
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
  for (const part of [
    page.getByRole("heading", { level: 1 }),
    page.locator(".hero").getByText(OFFER_LINE, { exact: true }),
    page.locator("#hero-button"),
  ]) {
    await expect(part).toBeInViewport({ ratio: 1 });
  }
});

test("the headline and the example phone fit at every width", async ({
  page,
}) => {
  await page.evaluate(() => document.fonts.ready);
  // 320 is a small or zoomed phone; 860 to 1093 is a big phone held sideways or a tablet.
  for (const width of [320, 360, 390, 859, 860, 932, 1024, 1093, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    const over = await page.evaluate(() => {
      const box = (s: string) =>
        (document.querySelector(s) as HTMLElement).getBoundingClientRect();
      return {
        headline: box(".whole").right - box(".hero-text").right,
        phone: box("#phone").right - box(".demo").right,
      };
    });
    expect(over.headline, `headline at ${width}px`).toBeLessThanOrEqual(1);
    expect(over.phone, `phone at ${width}px`).toBeLessThanOrEqual(1);
  }
});

test("the only price is $0 and no claim goes too far", async ({ page }) => {
  const main = page.locator("main");
  for (const item of [...tags, ...terms, ...checks]) {
    await expect(main).toContainText(item.text);
  }
  for (const fact of bio.facts) {
    await expect(page.locator(".who")).toContainText(fact);
  }
  // Without the spinning digits, which are only decoration.
  const text = await main.evaluate((el) => {
    const copy = el.cloneNode(true) as HTMLElement;
    for (const hidden of copy.querySelectorAll("[aria-hidden]")) {
      hidden.remove();
    }
    return copy.textContent ?? "";
  });
  expect([...new Set(text.match(/\$\d[\d.,]*/g))]).toEqual(["$0"]);
  expect(text).not.toMatch(
    /a month|monthly|24 hours|SDVOSB|VOSB|certified|clearance|guarantee/i,
  );
  expect(text, "no code shows on the page").not.toMatch(/<!--|-->|undefined/);
  // Every phone link shows and dials the same number.
  const calls = page.locator('a[href^="tel:"]');
  await expect(calls).toHaveText([CONTACT_PHONE, CONTACT_PHONE]);
  for (const call of await calls.all()) {
    await expect(call).toHaveAttribute("href", `tel:${CONTACT_PHONE_E164}`);
  }
  expect(`+1${CONTACT_PHONE.replace(/\D/g, "")}`).toBe(CONTACT_PHONE_E164);
  await expect(page.locator(".called")).toContainText(
    `I call from ${CONTACT_PHONE}. It's a Texas area code, but I live in Chalmette.`,
  );
  await expect(page.locator(".hero .caption")).toContainText("made-up company");
});

test("nothing links to the old portfolio", async ({ page }) => {
  await expect(page.locator('a[href*="/work"]')).toHaveCount(0);
});

test("the switch breaks and fixes the example by keyboard", async ({
  page,
}) => {
  const toggle = page.getByRole("switch", { name: "Show the fixed site" });
  await expect(page.locator("html")).toHaveAttribute("data-ready", "1");
  await toggle.focus();
  const before = await toggle.getAttribute("aria-checked");
  const after = before === "true" ? "false" : "true";
  await page.keyboard.press("Space");
  await expect(toggle).toHaveAttribute("aria-checked", after);
  // The opening animation must not flip it back.
  await page.waitForTimeout(1200);
  await expect(toggle).toHaveAttribute("aria-checked", after);
});

test("the carousel shows every site", async ({ page }) => {
  await expect(page.locator("#deck h3")).toHaveText([
    "Bayou Charity",
    "Green Collar Landscaping",
    "Immortal Vibes",
    "Operation Healing Waters",
    "Metron Matrix Solutions",
  ]);
});

test("the carousel reaches both ends", async ({ page }) => {
  const next = page.locator("#next");
  await next.scrollIntoViewIfNeeded();
  await expect(page.locator("#prev")).toBeDisabled();
  const cards = await page.locator("#deck > li").count();
  for (let i = 1; i < cards; i++) {
    await next.click();
    if (i < cards - 1) await page.waitForTimeout(700);
  }
  await expect(next).toBeDisabled();
  await expect(page.locator("#prev")).toBeEnabled();
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("everything can be read, with an address to write to", async ({
    page,
  }) => {
    await expect(page.locator("h1")).toHaveText(heading);
    await expect(page.locator(".good")).toBeVisible();
    await expect(page.locator("#tags")).toContainText(tags[0].text);
    await expect(page.locator("#start").getByText(CONTACT_EMAIL)).toBeVisible();
    await expect(page.locator("#start").getByText(CONTACT_PHONE)).toBeVisible();
    // Playwright does not render noscript text, so this reads the page source.
    expect(await (await page.request.get("/")).text()).toContain(
      "This form needs JavaScript.",
    );
  });
});

test.describe("with reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });
  test("the page starts, and stays, fixed", async ({ page }) => {
    await expect(page.locator("html")).toHaveAttribute("data-ready", "1");
    await expect(page.locator("html")).not.toHaveClass(/motion|broken/);
    await expect(page.locator(".good")).toBeVisible();
    await expect(page.locator("#switch")).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });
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

/** Stands in for the spam check: one new token per reset, like the real one. */
const fakeCheck = `(() => {
  let n = 0;
  const box = document.querySelector(".cf-turnstile");
  const field = document.createElement("input");
  field.type = "hidden"; field.name = "cf-turnstile-response";
  box.append(field);
  const reset = () => { field.value = "token-" + ++n; };
  window.turnstile = { reset };
  setTimeout(reset, 600);
})()`;

test("a failed send says so, keeps the text, and can be tried again", async ({
  page,
}) => {
  const tokens: string[] = [];
  await page.route("https://challenges.cloudflare.com/**", (route) =>
    route.fulfill({ contentType: "text/javascript", body: fakeCheck }),
  );
  await page.route(`**${TEASER_PATH}`, (route) => {
    tokens.push(route.request().postDataJSON()["cf-turnstile-response"]);
    return tokens.length === 1
      ? route.abort()
      : route.fulfill({
          json: { ok: true },
          headers: { "access-control-allow-origin": "*" },
        });
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  const form = page.locator("#contractor-form");
  await expect(form.locator('[name="email"]')).toHaveAttribute(
    "pattern",
    EMAIL_PATTERN,
  );
  await form.locator('[name="name"]').fill("Playwright");
  await form.locator('[name="email"]').fill("noreply@example.com");
  await form.locator('[name="one_liner"]').fill("not a lead");
  const send = form.getByRole("button", { name: "Send" });
  await send.click();
  const status = page.locator("#form-status");
  await expect(status).toHaveText(
    `That did not send. Please email ${CONTACT_EMAIL}.`,
  );
  await expect(status.getByRole("link")).toHaveAttribute(
    "href",
    `mailto:${CONTACT_EMAIL}`,
  );
  await expect(page.locator("#heart")).toBeHidden();
  await expect(form.locator('[name="name"]')).toHaveValue("Playwright");

  // Each token works once, so the second try needs a new one.
  await send.click();
  await expect(status).toHaveText("Sent. I'll reply within one business day.");
  expect(tokens).toEqual(["token-1", "token-2"]);
});

test("a missed spam check box is named, and ticking it lets the form send", async ({
  page,
}) => {
  // Shows a box and gives no token until it is ticked.
  const askingCheck = `(() => {
    const box = document.querySelector(".cf-turnstile");
    const field = document.createElement("input");
    field.type = "hidden"; field.name = "cf-turnstile-response";
    const tick = document.createElement("input");
    tick.type = "checkbox"; tick.id = "fake-box";
    tick.onchange = () => { field.value = "ticked"; window[box.dataset.afterInteractiveCallback](); };
    box.append(field, tick);
    window.turnstile = { reset: () => { throw new Error("the box must stay"); } };
    window[box.dataset.beforeInteractiveCallback]();
  })()`;
  await page.route("https://challenges.cloudflare.com/**", (route) =>
    route.fulfill({ contentType: "text/javascript", body: askingCheck }),
  );
  let sends = 0;
  await page.route(`**${TEASER_PATH}`, (route) => {
    sends++;
    return route.abort();
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  const form = page.locator("#contractor-form");
  await form.locator('[name="name"]').fill("Playwright");
  await form.locator('[name="email"]').fill("noreply@example.com");
  await form.locator('[name="one_liner"]').fill("not a lead");
  await expect(page.locator("#fake-box")).toBeVisible();
  const send = form.getByRole("button", { name: "Send" });
  await send.click();
  const status = page.locator("#form-status");
  await expect(status).toHaveText(
    `Please tick the "Verify you are human" box, then press Send again. No box? Email ${CONTACT_EMAIL}.`,
    { timeout: 12_000 },
  );
  const link = status.getByRole("link", { name: CONTACT_EMAIL });
  await expect(link).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`);
  expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  expect(sends).toBe(0);

  // Once ticked it does send; this failure is a different one, so it says so.
  await page.locator("#fake-box").check();
  await page.evaluate(() => {
    (window as Window & { turnstile?: object }).turnstile = { reset() {} };
  });
  await send.click();
  await expect(status).toHaveText(
    `That did not send. Please email ${CONTACT_EMAIL}.`,
  );
  expect(sends).toBe(1);
});

test("a spam check that never loads keeps the general message", async ({
  page,
}) => {
  await page.route("https://challenges.cloudflare.com/**", (route) =>
    route.abort(),
  );
  await page.reload({ waitUntil: "domcontentloaded" });
  const form = page.locator("#contractor-form");
  await form.locator('[name="name"]').fill("Playwright");
  await form.locator('[name="email"]').fill("noreply@example.com");
  await form.locator('[name="one_liner"]').fill("not a lead");
  await form.getByRole("button", { name: "Send" }).click();
  await expect(page.locator("#form-status")).toHaveText(
    `That did not send. Please email ${CONTACT_EMAIL}.`,
    { timeout: 12_000 },
  );
});

// Safari's visible area, with its bars showing.
for (const [width, height] of [
  [320, 568],
  [375, 553],
  [375, 667],
  [390, 664],
  [393, 659],
  [402, 714],
  [430, 740],
  [430, 932],
]) {
  test(`the first screen lights up without scrolling at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator("html")).not.toHaveClass(/broken/, {
      timeout: 4000,
    });
    await expect(page.locator("#switch")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });
}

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
    await page.locator(".check").scrollIntoViewIfNeeded();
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
