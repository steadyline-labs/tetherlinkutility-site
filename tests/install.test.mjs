// /indir.html: the install page the app's guide points to. Redirects by platform, shows both store
// links when the device is unknown, noindex and not in the sitemap (utility page, like help.html).
import { test } from "node:test";
import assert from "node:assert/strict";
import { LANGS, SITE_URL, prefix, hreflang, read, htmlLang, links, hreflangs, sitemap } from "./lib/site.mjs";
import site from "../src/_data/site.json" with { type: "json" };

for (const lang of LANGS) {
  const url = `${prefix(lang)}indir.html`;
  test(`${url}: lang, noindex, both store links, platform redirect`, () => {
    const html = read(url);
    assert.equal(htmlLang(html), hreflang(lang));
    assert.match(html, /<meta name="robots" content="noindex, follow">/);
    const hrefs = links(html).map((a) => a.href);
    assert.ok(hrefs.includes(site.appStoreUrl), "App Store link");
    assert.ok(hrefs.includes(site.playUrl), "Google Play link");
    const head = html.slice(0, html.indexOf("</head>"));
    assert.ok(head.includes(`location.replace("${site.appStoreUrl}")`), "iOS redirect");
    assert.ok(head.includes(`location.replace("${site.playUrl}")`), "Android redirect");
    assert.match(head, /iPhone\|iPad\|iPod/);
    assert.match(head, /Android/);
  });
}

test("indir pages carry alternates for every language and x-default, and the menu switches language", () => {
  const want = Object.fromEntries(LANGS.map((l) => [hreflang(l), `${SITE_URL}${prefix(l)}indir.html`]));
  want["x-default"] = `${SITE_URL}/indir.html`;
  assert.deepEqual(hreflangs(read("/tr/indir.html")), want);
  const menu = read("/tr/indir.html").match(/<div class="lang-dropdown-menu"[\s\S]*?<\/div>/)[0];
  assert.deepEqual(links(menu).map((a) => a.href).sort(), LANGS.map((l) => `${prefix(l)}indir.html`).sort());
});

test("no indir page is listed in the sitemap", () => {
  assert.deepEqual(sitemap().map((e) => e.loc).filter((l) => l.endsWith("/indir.html")), []);
});
