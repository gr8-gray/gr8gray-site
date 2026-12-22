# gr8gray-site — Architecture

Freelance lead-funnel site for Eric Gray, live at **https://gr8gray.dev**.
Single-page Astro static site. Its one job: convert a visitor into a teaser-form
submission. The form is handled by a **separate repo** — `gr8-gray/gr8gray-forms`
(Cloudflare Worker). Read "The site↔forms contract" below before touching the form.

## Tour — what lives where

```
astro.config.mjs          Astro config: site=https://gr8gray.dev, Tailwind v4 via Vite plugin
src/pages/index.astro     The home page. Assembles components in order:
                          Hero → Work → ProductEngineering → About → Contact (+ Nav in components, Footer)
src/pages/contractors.astro  Light landing page for contractors at /contractors/. Own stylesheet
                          (src/styles/contractors.css, no global.css), text and prices in
                          src/data/contractors.ts, own short form (ContractorForm.astro, same
                          forms contract). Set SAMPLE_SITE_URL to show the sample site link.
src/lib/
  teaserContract.ts       SINGLE SOURCE for the form's field names, max lengths, and
                          enum values. The in-repo half of the cross-repo contract with
                          gr8gray-forms/src/contract.ts — read its header before touching.
src/components/
  Nav.astro               Doc-strip nav markup — currently NOT rendered (imported nowhere;
                          `docstrip` is absent from the built HTML). Kept intentionally;
                          wire it into index.astro if the strip should come back.
  Hero.astro              <section id="hero">, h1 "Ship your site in two weeks."
  Work.astro              <section id="work"> "Recent builds." — renders src/data/portfolio.ts
  ProductEngineering.astro <section id="pantheon"> "Personal firmware." — the four-figures block
  About.astro             <section id="how"> "Process — five steps, no surprises."
  Contact.astro           <section id="contact"> — the teaser form + submit JS. THE money component.
  PantheonBackground.astro Decorative scroll-reactive background (images in src/assets/pantheon/)
  Footer.astro            Footer
src/data/
  portfolio.ts            Portfolio entries (typed). Add/edit work items HERE, not in Work.astro.
  about.ts                Bio data consumed by About.astro
  site.ts                 Shared literals used by 2+ components: SECTION_IDS (anchor
                          contract), SITE_DOMAIN, LOCATION, REVISION. Edit here, not inline.
src/styles/global.css     All styling. Fonts: Cormorant Garamond / IBM Plex Mono / IBM Plex Sans.
src/assets/               Work screenshots and pantheon art as PNG sources; the build
                          publishes resized WebP copies, never the PNGs
public/                   Files served as they are: favicon, portrait, robots.txt,
                          sitemap.xml, og.png (1200x630 link preview)
design-archive/           Kept source art that must not be published
.env.example              The two build-time env vars (see below)
e2e/                      Playwright specs against the LIVE site (see E2E policy)
.github/workflows/
  deploy.yml              Push to main → previews → E2E → Cloudflare Pages deploy
  pr.yml                  Every spec against a local test build, on each PR
  e2e.yml                 Weekly + manual E2E run against production
```

## Cross-cutting rules

- **Content is data-driven.** Portfolio and bio text live in `src/data/*.ts`; components
  render them. Edit data files for content changes, components only for layout.
- Single page, anchor navigation. New sections need: a `<section id>`, a Nav link,
  and (if customer-visible) an E2E assertion in `e2e/`.
- No client framework — plain Astro + one inline `<script>` in Contact.astro.
  Keep it that way; the page's pitch is performance.

## The site↔forms contract (cross-repo trap)

`Contact.astro` and `gr8gray-forms/src/index.ts` are two halves of one feature
in two repos. **Any change to one side must be mirrored in the other.**

Each repo now single-sources its half:

- this repo: `src/lib/teaserContract.ts` — consumed by `Contact.astro` (endpoint,
  maxlengths, enum values) and by `e2e/contact-form.spec.ts` (asserts the rendered
  DOM matches it).
- gr8gray-forms: `src/contract.ts` — read by `src/index.ts` `validate()`.

The two contract files cannot import each other (separate repos) — they change
in lockstep, and each carries a header pointing at the other.

- Endpoint: `POST {PUBLIC_FORMS_ORIGIN}/teaser` (default `https://forms.gr8gray.dev`),
  JSON body, submitted via `fetch` from the inline script in Contact.astro.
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

  Optional fields sit in a closed `<details>` and are posted as `""` when untouched. The Worker still accepts the
  older six-field payload (`name_email`), so it deploys first; this form needs a Worker that knows the short payload.

- Responses the inline script handles: `200 {ok,id}` success; `202` submission
  saved but email delivery failed (still shown as success); `400` validation;
  `403` Turnstile rejection; on non-OK the UI shows the contact email
  (`CONTACT_EMAIL` in `src/data/site.ts`, upper-cased) as the fallback.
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
- `npx playwright test` is read-only and targets the **live site** (`E2E_BASE_URL` overrides): sections, nav anchors,
  the field contract, client-side validation, and on phones no sideways scroll and centered background figures.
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

- `hephaestus-manual.png.bak` in design-archive/ is a kept manual crop — don't "clean it up".
- The pantheon busts load by script (`data-src`), not `loading="lazy"`: their layer is fixed on
  screen, so the browser would fetch all four at first load. `e2e/images.spec.ts` covers it.
- robots.txt, sitemap.xml and og.png are written by hand. A new page needs a sitemap entry.
- Tailwind v4 scans EVERY src file (including .ts and comments) for class
  candidates. A bare utility word in a comment (e.g. the u-word for
  "capitalized") adds dead CSS and churns the bundle hash.
- All component `<script>`s are compiled and inlined into index.html
  (PantheonBackground's is `is:inline` and emitted verbatim) — script edits
  change the built HTML directly; there is no separate JS asset.
- Google Fonts are loaded from CDN; the page depends on network fonts (accepted trade-off).
- Turnstile dev key `1x00000000000000000000AA` always passes client-side but the
  live worker still rejects its tokens — local form testing needs the local test env
  (see "E2E policy").
- The two `!important` declarations in global.css's phone block are needed: the desktop
  rules are more specific. `e2e/mobile.spec.ts` covers them; never apply Biome's `--unsafe` fix.
