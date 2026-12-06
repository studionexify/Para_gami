// Theme toggle: Blender dark default, light toggle, persistence, tab tooltips.
const { open } = require('./pw_helper.cjs'); const path = require('path'), os = require('os'), fs = require('fs');
const INDEX = path.resolve(__dirname, '../index.html'), SHOTS = process.env.PG_SHOTS || fs.mkdtempSync(path.join(os.tmpdir(), 'pgshots-'));
const MN = async (page, m, i) => { await page.click('#menus .mn:nth-child(' + m + ') .mb'); await page.click('#menus .mn:nth-child(' + m + ') .mp button:has-text("' + i + '")'); };
let fails = 0; const ok = (c, n) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) { fails++; process.exitCode = 1; } };
(async () => {
  const { browser, page, errors } = await open(INDEX); await page.setViewportSize({ width: 1600, height: 900 }); await page.waitForTimeout(3500);
  const th = () => page.evaluate(() => document.documentElement.dataset.theme);
  ok(await th() === 'blender', 'default is blender dark');
  await page.screenshot({ path: path.join(SHOTS, 'theme_dark.png') });
  await MN(page, 3, 'Switch Blender'); await page.waitForTimeout(400); ok(await th() === 'light', 'View > theme toggles to light');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor); ok(bg !== 'rgb(29, 29, 29)', 'light bg is cream ' + bg);
  await page.screenshot({ path: path.join(SHOTS, 'theme_light.png') });
  ok(await page.evaluate(() => new Promise(r => { const off = window.__paragami.on('theme', t => { off(); r(t === 'blender'); }); window.pgTheme('blender'); setTimeout(() => r(false), 1000); })), 'pgTheme fires the theme listener');
  await MN(page, 3, 'Switch Blender'); await page.waitForTimeout(300); ok(await th() === 'light', 'View menu toggles again');
  await page.reload(); await page.waitForTimeout(3000); ok(await th() === 'light', 'persists after reload');
  await MN(page, 3, 'Switch Blender'); await page.waitForTimeout(300); ok(await th() === 'blender', 'back to blender');
  const tt = await page.evaluate(() => [...document.querySelectorAll('.ptabs button')].map(b => b.title)); ok(tt.length > 0 && tt.every(Boolean), 'tab tooltips ' + tt.join(','));
  ok(errors.filter(e => !/ERR_FAILED/.test(e)).length === 0, 'no page errors ' + errors.join('|'));
  await browser.close(); console.log(fails ? 'FAILURES: ' + fails : 'ALL OK'); console.log('screenshots:', SHOTS);
})().catch(e => { console.error(e); process.exit(1); });
