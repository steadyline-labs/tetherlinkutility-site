// Home "See it in action" segmented control (desktop client / sing-box): works with the keyboard,
// only the active group is visible, a played video is reset on switch, and without JS both groups show.
import { describe, test, before, after } from "node:test";
import assert from "node:assert/strict";
import { LANGS, prefix } from "./lib/site.mjs";
import { launch, skipBrowser } from "./lib/browser.mjs";

describe("home demo tabs in a browser", { skip: skipBrowser() }, () => {
  let browser;
  before(async () => { browser = await launch(); });
  after(async () => { await browser?.close(); });

  for (const lang of LANGS) {
    test(`${prefix(lang)}: tabs switch by click and arrow keys, state follows aria-selected`, async () => {
      const page = await browser.newPage();
      await page.goto(prefix(lang));
      const state = () => page.eval(`(() => {
        const t = [...document.querySelectorAll('#demo [role=tab]')];
        const vis = (id) => { const p = document.getElementById(id); return p.hidden || p.hasAttribute('inert') ? 'off' : 'on'; };
        return JSON.stringify({ sel: t.map((x) => x.getAttribute('aria-selected')), desktop: vis('demo-panel-desktop'), singbox: vis('demo-panel-singbox') });
      })()`);
      assert.deepEqual(JSON.parse(await state()), { sel: ["true", "false"], desktop: "on", singbox: "off" });
      // play a desktop video, then switch: the player must go away
      await page.eval(`document.querySelector('#demo-panel-desktop .video-facade').click()`);
      assert.equal(await page.eval(`document.querySelectorAll('#demo-panel-desktop iframe').length`), 1);
      await page.eval(`document.getElementById('demo-tab-desktop').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))`);
      assert.deepEqual(JSON.parse(await state()), { sel: ["false", "true"], desktop: "off", singbox: "on" });
      assert.equal(await page.eval(`document.querySelectorAll('#demo iframe').length`), 0, "player removed on switch");
      assert.equal(await page.eval(`document.getElementById('demo-tab-singbox').tabIndex`), 0);
      await page.eval(`document.getElementById('demo-tab-singbox').click()`);
      await page.eval(`document.getElementById('demo-tab-desktop').click()`);
      assert.deepEqual(JSON.parse(await state()), { sel: ["true", "false"], desktop: "on", singbox: "off" });
      await page.close();
    });

    test(`${prefix(lang)}: without JavaScript both groups are visible with headings and no tab bar`, async () => {
      const page = await browser.newPage({ javaScript: false });
      await page.goto(prefix(lang));
      const r = await page.eval(`(() => {
        const vis = (e) => e.getClientRects().length > 0;
        return JSON.stringify({
          tabs: vis(document.querySelector('.video-tabs')),
          titles: [...document.querySelectorAll('#demo .video-panel-title')].map(vis),
          panels: [...document.querySelectorAll('#demo .video-panel')].map((p) => vis(p) && !p.hidden),
        });
      })()`);
      assert.deepEqual(JSON.parse(r), { tabs: false, titles: [true, true], panels: [true, true] });
      await page.close();
    });
  }
});
