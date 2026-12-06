// Generator export with the cut-through perf() primitive: build a script, run every export kind, expect non-empty downloads.
const { open } = require('./pw_helper.cjs'); const path = require('path'), os = require('os'), fs = require('fs');
const INDEX = path.resolve(__dirname, '../index.html'), OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'pgexp-'));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const script = `let width = 300;
let height = 300;
const cs = grid("hex", width, height, 40, 0.8);
cs.forEach((c, i) => perf(c, { h: 6 + (i % 4), gap: 0.5, size: 0.3 + 0.6 * ((i * 37) % 100) / 100, group: 1 + (i % 3), shape: "circle" }));
`;
(async () => {
  const { browser, page, errors } = await open(INDEX); await page.waitForTimeout(2500);
  await page.evaluate(s => window.__paragami.setScript(s, 'perf test'), script); await page.waitForTimeout(5000);
  ok(await page.$eval('#err', e => e.textContent) === '', 'perf() script builds without error');
  ok(await page.evaluate(() => window.__paragami.data && window.__paragami.data.blocks && window.__paragami.data.blocks.length > 0), 'blocks built');
  const kinds = await page.$$eval('#xm button[data-x]', bs => bs.map(b => b.dataset.x)); console.log('export kinds:', kinds.join(','));
  ok(kinds.length >= 5, 'export menu lists ' + kinds.length + ' kinds');
  for (const k of kinds) {
    await page.click('#dlzip'); const dl = page.waitForEvent('download', { timeout: 120000 }).catch(() => null);
    await page.click('#xm button[data-x="' + k + '"]'); const d = await dl;
    if (d) { const f = path.join(OUT, d.suggestedFilename()); await d.saveAs(f); ok(fs.statSync(f).size > 1000, k + ' -> ' + d.suggestedFilename() + ' ' + fs.statSync(f).size + ' bytes'); }
    else ok(false, k + ' -> no download; ' + await page.$eval('#status', e => e.textContent));
  }
  const e2 = errors.filter(e => !/ERR_FAILED/.test(e)); ok(e2.length === 0, 'no page errors ' + e2.join('|'));
  await browser.close(); console.log(fails ? 'FAILURES: ' + fails : 'ALL OK');
})().catch(e => { console.error(e.message); process.exit(1); });
