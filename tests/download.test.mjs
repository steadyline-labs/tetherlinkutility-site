// /download/: the desktop app page, every site language (src/download.njk).
// Gated by site.desktopAppLive: while false no page is built and nothing points to it
// (no link, no sitemap entry, no llms.txt line). Once live: lang, alternates, sitemap,
// one download link per file from src/_data/desktopApp.json.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { SITE_URL, siteDir, prefix, hreflang, read, htmlPages, htmlLang, links, hreflangs, sitemap } from "./lib/site.mjs";
import site from "../src/_data/site.json" with { type: "json" };
import desktopApp from "../src/_data/desktopApp.json" with { type: "json" };

const LANGS = desktopApp.languages;
const pageUrl = (lang) => `${prefix(lang)}download/`;
const isPage = (href) => /^(https:\/\/tetherlinkutility\.com)?\/([a-z]{2}\/)?download\/?$/.test(href);

test("desktop app page exists in every site language", () => {
  assert.deepEqual([...LANGS].sort(), [...site.languages].sort());
});

test("while the desktop app is not live, no download page is built, linked or listed", { skip: site.desktopAppLive && "desktop app live" }, () => {
  for (const l of site.languages) {
    assert.ok(!fs.existsSync(path.join(siteDir, prefix(l), "download")), `${prefix(l)}download/ built`);
  }
  const bad = htmlPages().filter((p) => links(read(p)).some((a) => isPage(a.href)));
  assert.deepEqual(bad, []);
  assert.deepEqual(sitemap().map((e) => e.loc).filter((l) => l.includes("/download/")), []);
  assert.ok(!read("/llms.txt").includes("/download/"), "llms.txt mentions /download/");
});

for (const lang of LANGS) {
  test(`${pageUrl(lang)}: lang, alternates, one download link per file`, { skip: !site.desktopAppLive && "desktop app not live" }, () => {
    const html = read(pageUrl(lang));
    assert.equal(htmlLang(html), hreflang(lang));
    const want = Object.fromEntries(LANGS.map((l) => [hreflang(l), `${SITE_URL}${pageUrl(l)}`]));
    want["x-default"] = `${SITE_URL}/download/`;
    assert.deepEqual(hreflangs(html), want);
    const hrefs = links(html).map((a) => a.href);
    for (const p of desktopApp.platforms) {
      for (const f of p.files) {
        assert.equal(f.url, `https://github.com/steadyline-labs/tetherlinkutility-site/releases/download/desktop-v${desktopApp.version}/${f.file}`);
        assert.equal(hrefs.filter((h) => h === f.url).length, 1, f.url);
      }
    }
    assert.match(html, new RegExp(`>${desktopApp.version.replace(/\./g, "\\.")}<`));
  });
}

test("live download pages are in the sitemap", { skip: !site.desktopAppLive && "desktop app not live" }, () => {
  const locs = sitemap().map((e) => e.loc).filter((l) => l.includes("/download/"));
  assert.deepEqual(locs.sort(), LANGS.map((l) => `${SITE_URL}${pageUrl(l)}`).sort());
});

for (const lang of LANGS) {
  test(`${pageUrl(lang)}: Windows SmartScreen note, SHA256SUMS link, no stale macOS unsigned note`, { skip: !site.desktopAppLive && "desktop app not live" }, () => {
    const html = read(pageUrl(lang));
    assert.ok(html.includes("dl-unsigned"), "Windows note missing");
    assert.equal((html.match(/dl-unsigned/g) || []).length, 1, "only the Windows card has a first-open note");
    assert.ok(html.includes(desktopApp.sumsUrl), "SHA256SUMS link missing");
  });
}
