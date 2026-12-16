// Refuses a build that must not reach production: one made with test settings,
// or one that is not this commit. Usage: GIT_SHA=<sha> node scripts/assert-prod-build.mjs [dir]
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2] ?? "dist";
const FORBIDDEN = [
  ["the Turnstile test key", /[123]x0{20}[A-F]{2}/],
  ["the test forms Worker", /forms-test/],
  ["a workers.dev address", /\.workers\.dev/],
  ["a site preview address", /gr8gray-site\.pages\.dev/],
  ["a local address", /https?:\/\/(localhost|127\.0\.0\.1)/],
];

const problems = [];
const files = readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && /\.(html|js|css|txt|xml|json)$/.test(f.name))
  .map((f) => join(f.parentPath, f.name));
if (!files.some((f) => f.endsWith(".html")))
  problems.push(`no pages in ${dir}`);
for (const file of files) {
  const text = readFileSync(file, "utf8");
  for (const [what, pattern] of FORBIDDEN) {
    if (pattern.test(text)) problems.push(`${file} contains ${what}`);
  }
}

const want = process.env.GIT_SHA;
const versionFile = join(dir, "version.txt");
const got = files.includes(versionFile)
  ? readFileSync(versionFile, "utf8").trim()
  : "no version.txt";
if (!want) problems.push("GIT_SHA is not set");
else if (got !== want) problems.push(`version is ${got}, expected ${want}`);

for (const p of problems) console.error(`not a production build: ${p}`);
if (problems.length > 0) process.exit(1);
console.log(`${files.length} files checked, version ${got}`);
