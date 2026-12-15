// /indir.html: the install page. Redirects by platform, shows both store links when the device is
// unknown, noindex and not in the sitemap (utility page, like help.html). Built only while
// site.iosLive is true; before that no indir page may exist.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { LANGS, SITE_URL, prefix, hreflang, read, htmlLang, links, hreflangs, sitemap, siteDir } from "./lib/site.mjs";
import site from "../src/_data/site.json" with { type: "json" };

for (const lang of LANGS) {
  const url = `${prefix(lang)}indir.html`;
  test(`${url}: lang, noindex, both store links, platform redirect`, { skip: !site.iosLive && "iOS not live" }, () => {
    const html = read(url);
    assert.equal(htmlLang(html), hreflang(lang));
    assert.match(html, /<meta name="robots" content="noindex, follow">/);
    const hrefs = links(html).map((a) => a.href);
    assert.ok(hrefs.includes(site.appStoreUrl), "App Store link");
    assert.ok(hrefs.includes(site.playUrl), "Google Play link");
    const head = html.slice(0, html.indexOf("</head>"));
    assert.ok(head.includes(`location.replace("${site.appStoreUrl}")`), "iOS redirect");
    assert.ok(head.includes(site.playUrl) && head.includes("location.replace(play)"), "Android redirect");
    assert.match(head, /utm_medium=indir&utm_campaign=" \+ src/, "source params on the Play referrer");
    assert.match(head, /iPhone\|iPad\|iPod/);
    assert.match(head, /Android/);
  });
}

test("indir pages carry alternates for every language and x-default, and the menu switches language", { skip: !site.iosLive && "iOS not live" }, () => {
  const want = Object.fromEntries(LANGS.map((l) => [hreflang(l), `${SITE_URL}${prefix(l)}indir.html`]));
  want["x-default"] = `${SITE_URL}/indir.html`;
  assert.deepEqual(hreflangs(read("/tr/indir.html")), want);
  const menu = read("/tr/indir.html").match(/<div class="lang-dropdown-menu"[\s\S]*?<\/div>/)[0];
  assert.deepEqual(links(menu).map((a) => a.href).sort(), LANGS.map((l) => `${prefix(l)}indir.html`).sort());
});

test("no indir page is listed in the sitemap", () => {
  assert.deepEqual(sitemap().map((e) => e.loc).filter((l) => l.endsWith("/indir.html")), []);
});

test("before iOS is live no indir page is built", { skip: site.iosLive && "iOS live" }, () => {
  for (const lang of LANGS) {
    assert.equal(fs.existsSync(path.join(siteDir, `${prefix(lang)}indir.html`)), false, `${prefix(lang)}indir.html`);
  }
});
