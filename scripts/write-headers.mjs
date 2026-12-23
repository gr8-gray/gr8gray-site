// Writes the security headers for this build to dist/_headers, which Cloudflare Pages applies.
// Inline scripts are allowed by hash, so an injected one does not run. Every build makes new hashes.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2] ?? "dist";
const TURNSTILE = "https://challenges.cloudflare.com";
// Cloudflare adds its visitor counter to the live domain only, never to previews.
const COUNTER = "https://static.cloudflareinsights.com";
const COUNTER_REPORTS = "https://cloudflareinsights.com";
const MAX_LINE = 2000; // Cloudflare ignores longer lines

const pages = readdirSync(dir, { recursive: true })
  .filter((f) => f.endsWith(".html"))
  .map((f) => readFileSync(join(dir, f), "utf8"));

const hashes = new Set();
const formOrigins = new Set();
for (const html of pages) {
  for (const [, attrs, code] of html.matchAll(
    /<script\b([^>]*)>([\s\S]*?)<\/script>/g,
  )) {
    if (/\bsrc=|application\/ld\+json/.test(attrs)) continue;
    hashes.add(
      `'sha256-${createHash("sha256").update(code).digest("base64")}'`,
    );
  }
  for (const [, url] of html.matchAll(/<form\b[^>]*\baction="([^"]+)"/g)) {
    formOrigins.add(new URL(url).origin);
  }
}
if (formOrigins.size !== 1) {
  throw new Error(`expected one form address, found ${formOrigins.size}`);
}
const forms = [...formOrigins][0];

const policy = [
  "default-src 'none'",
  `script-src 'self' ${TURNSTILE} ${COUNTER} ${[...hashes].join(" ")}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  `connect-src 'self' ${forms} ${COUNTER_REPORTS}`,
  `frame-src ${TURNSTILE}`,
  `form-action ${forms}`,
  "base-uri 'none'",
  "frame-ancestors 'none'",
].join("; ");

const csp = `  Content-Security-Policy: ${policy}`;
if (csp.length > MAX_LINE) throw new Error("the policy line is too long");

writeFileSync(
  join(dir, "_headers"),
  `/*
${csp}
  Strict-Transport-Security: max-age=31536000
  X-Frame-Options: DENY
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()

# The same site under Cloudflare's own address: keep it out of search results.
https://gr8gray-site.pages.dev/*
  X-Robots-Tag: noindex
`,
);
console.log(`_headers written, ${hashes.size} inline scripts allowed`);
