# gr8gray-site

Gr8Gray: Eric Gray's website repair business. Astro + Tailwind on Cloudflare Pages.

## Run

```
npm install
npm run dev
```

## Deploy

Cloudflare Pages → connect this repo → build command `npm run build` → output `dist/`.

DNS: `gr8gray.dev` is on Cloudflare.

## Form backend

Teaser form POSTs to `https://forms.gr8gray.dev/teaser` — see sibling repo `gr8gray-forms` (Cloudflare Worker).

Set the form endpoint via `PUBLIC_FORM_ENDPOINT` env var. Defaults to the production URL above.

See `docs/ARCHITECTURE.md` for the layout and rules.
