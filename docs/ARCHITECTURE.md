# gr8gray-site — Architecture

Freelance lead-funnel site for Eric Gray, live at **https://gr8gray.dev**.
One-page Astro static site. Its one job: convert a visitor into a teaser-form
submission. The form is handled by a **separate repo** — `gr8-gray/gr8gray-forms`
(Cloudflare Worker). Read "The site↔forms contract" below before touching the form.

## Tour — what lives where

```
astro.config.mjs          Astro config: site=https://gr8gray.dev, Tailwind v4 via Vite plugin
src/pages/index.astro     The home page, and the only one. Text in src/data/contractors.ts.
src/pages/404.astro       Served with a 404 status for unknown addresses
src/lib/
  homeMotion.ts           All motion on the home page. Optional: the HTML ships in its final state.
  teaserContract.ts       SINGLE SOURCE for the form's field names and max lengths. The in-repo half
                          of the contract with gr8gray-forms/src/contract.ts. Read its header first.
src/components/
  ExamplePhone.astro      The made-up business in the hero, broken and fixed
  ContractorForm.astro    The form and its submit script. THE money component.
src/data/                 contractors.ts (page text), site.ts (contact address)
src/styles/home.css       All styling
public/                   Files served as they are: favicon, font, robots.txt, sitemap.xml,
                          _redirects, og-home.png (1200x630 link preview)
scripts/                  Build steps: version stamp, security headers, production-build check
design-archive/           Kept source art that must not be published
.env.example              The two build-time env vars (see below)
e2e/                      Playwright specs against the LIVE site (see E2E policy)
.github/workflows/
  deploy.yml              Push to main → previews → E2E → Cloudflare Pages deploy
  pr.yml                  Every spec against a local test build, on each PR
  e2e.yml                 Weekly + manual E2E run against production
```

## Cross-cutting rules

- Page text lives in `src/data/contractors.ts`. Claims there must be true and something Eric can keep.
- No client framework and no new dependencies: plain Astro and small scripts.
- The page must read in full without JavaScript and with reduced motion.

## The site↔forms contract (cross-repo trap)

`ContractorForm.astro` and `gr8gray-forms/src/index.ts` are two halves of one feature
in two repos. **Any change to one side must be mirrored in the other.**

Each repo now single-sources its half:

- this repo: `src/lib/teaserContract.ts` — consumed by `ContractorForm.astro` (endpoint,
  maxlengths, enum values) and by `e2e/home.spec.ts` (asserts the rendered
  DOM matches it).
- gr8gray-forms: `src/contract.ts` — read by `src/index.ts` `validate()`.

The two contract files cannot import each other (separate repos) — they change
in lockstep, and each carries a header pointing at the other.

- Endpoint: `POST {PUBLIC_FORMS_ORIGIN}/teaser` (default `https://forms.gr8gray.dev`),
  JSON body, submitted via `fetch` from the inline script in ContractorForm.astro.
- Payload fields — names, max lengths, and enum values are validated server-side
  and must match exactly:

  | field                   | constraint                                                                  |
  | ----------------------- | --------------------------------------------------------------------------- |
  | `name`                  | required string, ≤100                                                       |
  | `email`                 | required, `EMAIL_PATTERN`, ≤254                                             |
  | `one_liner`             | required string, ≤500 (labelled "What do you need?")                        |
  | `success_metric`        | optional string, ≤500                                                       |
  | `deadline`              | optional: `hard` \| `soft` \| `flexible`                                    |
  | `budget`                | optional: `lt2k` \| `2to5k` \| `5to10k` \| `10to25k` \| `gt25k` \| `unsure` |
  | `examples`              | optional string, ≤1000                                                      |
  | `cf-turnstile-response` | Turnstile token (widget injects it into FormData)                           |

  The form sends only the three required fields and the token. The Worker still accepts the
  older six-field payload (`name_email`), so it deploys first; this form needs a Worker that knows the short payload.

- Responses the inline script handles: `200 {ok,id}` success; `202` submission
  saved but email delivery failed (still shown as success); `400` validation;
  `403` Turnstile rejection; on non-OK the UI shows the contact email
  (`CONTACT_EMAIL` in `src/data/site.ts`) as the fallback.
- **CORS (cross-repo, cannot be single-sourced):** the worker allowlists
  `https://gr8gray.dev`, `https://www.gr8gray.dev`, `http://localhost:4321`
  (`ORIGIN_ALLOWLIST` in `gr8gray-forms/src/contract.ts`). A new site origin
  (apex change, new domain) will silently break the form until added there. Preview
  URLs (`*.gr8gray-site.pages.dev`) are allowed by the test Worker only.
- **Build-time env baking:** `PUBLIC_FORMS_ORIGIN` and `PUBLIC_TURNSTILE_SITE_KEY`
  are inlined at `astro build` time (from GitHub secrets in CI). Rotating the
  Turnstile key or moving the worker requires a site **redeploy**, not just a
  secret update.

## Deploy path

Push to `main` → `.github/workflows/deploy.yml`, one job, in this order:

1. Build twice: the **production build** (real Turnstile key, production forms Worker), refused by
   `scripts/assert-prod-build.mjs` if it contains any test setting, and the **test build** (`BUILD_PROFILE=test`,
   test forms Worker).
2. Deploy both as Cloudflare Pages previews.
3. Read-only specs against the production build's preview, and a full form submission against the test build's.
4. Deploy the same, already tested production files to `main`, which serves gr8gray.dev.
5. Confirm `https://gr8gray.dev/version.txt` is this commit.

A failure before step 4 leaves production as it was. A build without `PUBLIC_TURNSTILE_SITE_KEY` fails unless
`BUILD_PROFILE=test`. Roll back in the Cloudflare dashboard (Pages → gr8gray-site → Deployments).

The test Worker's address is kept out of the repo: CI secret `FORMS_TEST_ORIGIN`.

## E2E policy (STOP 19)

- Specs live in `e2e/` and run in Playwright as desktop, Android and iPhone (Chromium for all three, so Safari's own
  rendering bugs are not covered).
- `npx playwright test` is read-only and targets the **live site** (`E2E_BASE_URL` overrides). `e2e/site.spec.ts`
  covers headers, redirects and the 404, and skips itself on localhost, which has none of them.
- `E2E_HAPPY=1` adds `happy-path.spec.ts`, a full submission. It needs a test build, and it blocks the production
  forms origin itself.
- **Tests must never submit a real lead** — every POST accepted by the production Worker emails Eric.
- CI: `pr.yml` on each PR, `deploy.yml` before each release, `e2e.yml` against production on Mondays 14:00 UTC.

Run the full path locally, with `npx wrangler dev --env test --port 8788` running in gr8gray-forms:

```sh
BUILD_PROFILE=test PUBLIC_FORMS_ORIGIN=http://localhost:8788 npm run build && npx astro preview
E2E_HAPPY=1 E2E_BASE_URL=http://localhost:4321 npx playwright test
```

## Known traps

- `scripts/write-headers.mjs` allows inline scripts by hash and names every outside address the page may use. A new
  outside script, font, picture or form address is blocked until it is added there.
- A Turnstile token works for one send, so the form resets the widget after each attempt.
- robots.txt, sitemap.xml and og-home.png are written by hand. A new page needs a sitemap entry.
- The `email_off` comments stop Cloudflare from scrambling the address, which would hide it without JavaScript.
- Turnstile dev key `1x00000000000000000000AA` always passes client-side but the live worker still rejects its
  tokens. Local form testing needs the local test env (see "E2E policy").
