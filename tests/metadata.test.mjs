import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import sitemap from "../app/sitemap.ts";
import robots from "../app/robots.ts";
import { ACTIVE_TOOLS, TOOLS } from "../lib/tools.ts";
import { pageMetadata, SITE_URL } from "../lib/site.ts";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("site URL defaults to the verified public domain unless overridden", () => {
  if (!process.env.NEXT_PUBLIC_SITE_URL) {
    assert.equal(SITE_URL, "https://tools.hcnatividad.com");
  }
});

test("sitemap contains only public indexable routes", () => {
  const entries = sitemap();
  const urls = entries.map((entry) => new URL(entry.url));
  const paths = urls.map((url) => url.pathname);

  for (const path of ["/", "/about", "/report"]) {
    assert.ok(paths.includes(path), `missing ${path}`);
  }
  for (const tool of ACTIVE_TOOLS) {
    assert.ok(paths.includes(`/tools/${tool.slug}`), `missing ${tool.slug}`);
  }
  for (const tool of TOOLS.filter((t) => t.enabled === false)) {
    assert.ok(!paths.includes(`/tools/${tool.slug}`), `hidden ${tool.slug} in sitemap`);
  }
  assert.ok(!paths.some((path) => path.startsWith("/api/")));
  assert.equal(paths.length, ACTIVE_TOOLS.length + 3);
  for (const url of urls) {
    assert.equal(url.origin, new URL(SITE_URL).origin);
  }
});

test("robots allows pages, blocks the issue API, and references the sitemap", () => {
  assert.equal(robots().sitemap, `${SITE_URL}/sitemap.xml`);
  assert.equal(robots().rules.userAgent, "*");
  assert.equal(robots().rules.allow, "/");
  assert.equal(robots().rules.disallow, "/api/");
});

test("page metadata emits absolute canonical and per-page sharing tags", () => {
  const metadata = pageMetadata({
    title: "JSON Formatter",
    description: "Format JSON in your browser.",
    path: "/tools/json-formatter",
  });
  assert.equal(metadata.alternates.canonical, `${SITE_URL}/tools/json-formatter`);
  assert.equal(metadata.openGraph.title, "JSON Formatter");
  assert.equal(metadata.openGraph.description, "Format JSON in your browser.");
  assert.equal(metadata.openGraph.url, `${SITE_URL}/tools/json-formatter`);
  assert.equal(metadata.twitter.card, "summary_large_image");
  assert.equal(metadata.twitter.title, "JSON Formatter");
  assert.equal(metadata.openGraph.images[0].url, "/avixia-og.png");
  assert.deepEqual(metadata.twitter.images, ["/avixia-og.png"]);
});

test("no analytics integration remains in source or dependencies", () => {
  for (const file of ["../app/layout.tsx", "../package.json", "../package-lock.json"]) {
    assert.doesNotMatch(read(file), /@vercel\/analytics|Analytics \/\>/, file);
  }
});

test("about copy discloses downloads, local storage, and report publication", () => {
  const about = read("../app/about/page.tsx");
  assert.match(about, /Tesseract/);
  assert.match(about, /Hugging Face/);
  assert.match(about, /Browser caching is disabled/);
  assert.match(about, /local\s*storage/i);
  assert.match(about, /Clear button/);
  assert.match(about, /public GitHub issue/);
  assert.match(about, /page\s+URL/);
  assert.match(about, /Speed Insights/);
});

test("report form discloses what a submission publishes", () => {
  const form = read("../components/report-form.tsx");
  assert.match(form, /public GitHub issue/);
  assert.match(form, /page you&apos;re on/);
  assert.match(form, /anything you enter in Contact/);
});
