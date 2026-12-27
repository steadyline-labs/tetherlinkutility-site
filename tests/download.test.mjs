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

// Download tracking: every download button carries its platform and version, and the page sends a
// GA4 "desktop_download" event with them (TLU Desktop web stream; EEA/UK/CH analytics storage
// denied by default; ads features off).
const PLATFORM = { macos: { dmg: "macos" }, windows: { exe: "windows" }, linux: { appimage: "linux_appimage", deb: "linux_deb" } };
for (const lang of LANGS) {
  test(`${pageUrl(lang)}: download buttons send desktop_download with platform and version`, { skip: !site.desktopAppLive && "desktop app not live" }, () => {
    const html = read(pageUrl(lang));
    const btns = [...html.matchAll(/<a class="dl-btn" href="([^"]+)"[^>]*data-platform="([^"]+)" data-version="([^"]+)"/g)];
    const want = desktopApp.platforms.flatMap((p) => p.files.map((f) => [f.url, PLATFORM[p.id][f.type], desktopApp.version]));
    assert.deepEqual(btns.map((m) => [m[1], m[2], m[3]]), want);
    assert.equal(html.match(/googletagmanager\.com\/gtag\/js/g)?.length, 1, "gtag loaded once");
    assert.ok(html.includes(`var GA_ID = '${site.desktopGaId}'`), "TLU Desktop measurement id");
    assert.match(html, /gtag\('event', 'desktop_download', \{ platform: a\.getAttribute\('data-platform'\), version: a\.getAttribute\('data-version'\)/);
    assert.match(html, /analytics_storage: 'denied'[^]*region: \[[^\]]*'DE'[^\]]*'GB'[^\]]*'CH'\]/);
    assert.match(html, /allow_google_signals: false, allow_ad_personalization_signals: false/);
  });
}

test("the analytics tag is only on the download pages", () => {
  const bad = htmlPages().filter((p) => !/\/download\/(index\.html)?$/.test(p) && read(p).includes("googletagmanager.com/gtag/js"));
  assert.deepEqual(bad, []);
});

// /desktop/promos.json and /desktop/config.json: read by the desktop app (internal/remote).
test("desktop promos.json: valid promos, five languages, https links, wording rule", () => {
  const f = JSON.parse(fs.readFileSync(path.join(siteDir, "desktop", "promos.json"), "utf8"));
  assert.ok(Array.isArray(f.promos) && f.promos.length >= 1);
  const ids = new Set();
  for (const p of f.promos) {
    assert.match(p.id, /^[a-z0-9_]{1,40}$/);
    assert.ok(!ids.has(p.id), `duplicate ${p.id}`);
    ids.add(p.id);
    assert.ok(Number.isInteger(p.weight) && p.weight >= 1 && p.weight <= 100, `${p.id} weight`);
    for (const u of [p.url, ...Object.values(p.urls || {}), ...(p.image ? [p.image] : [])]) assert.ok(new URL(u).protocol === "https:", `${p.id}: ${u}`);
    for (const l of site.languages) {
      const t = p.text[l];
      assert.ok(t && t.length <= 140, `${p.id}: ${l} text`);
      assert.ok(!/bypass|carrier|limit|add-on|sınır|ek paket|\u2014/i.test(t), `${p.id}/${l}: ${t}`);
    }
  }
  assert.ok(ids.has("tlu_pro"));
});

test("desktop config.json: analytics measurement id of the TLU Desktop stream", () => {
  const c = JSON.parse(fs.readFileSync(path.join(siteDir, "desktop", "config.json"), "utf8"));
  assert.equal(c.analytics.measurementId, site.desktopGaId);
  assert.equal(typeof c.analytics.apiSecret, "string");
});

test("the desktop app's update check reads the released version", () => {
  assert.deepEqual(JSON.parse(read("/desktop/version.json")), { version: desktopApp.version });
});
