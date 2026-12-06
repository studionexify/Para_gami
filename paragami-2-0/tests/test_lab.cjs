const { open } = require('./pw_helper.cjs'); const { run, hash } = require('./harness.cjs'); const fs = require('fs');
const W = '/tmp/claude-0/s/332193745801/scratchpad/work/';
(async () => {
  const file = process.argv[2] || (W + 'lab_new.html');
  const { browser, page, errors } = await open(file);
  await page.waitForFunction(() => window.__p2 && window.__p2.data, null, { timeout: 30000 });
  const scripts = await page.evaluate(() => { const o = {}; for (const [k, v] of Object.entries(window.__p2.STARTS)) o[k] = window.__p2.compile(v, k); return o; });
  const engine = fs.readFileSync(W + 'engine_p.js', 'utf8');
  const base = JSON.parse(fs.readFileSync(W + 'baseline.json', 'utf8')).base;
  let bad = 0;
  for (const [k, s] of Object.entries(scripts)) {
    const t0 = Date.now(); const r = run(engine, s);
    if (r.error) { console.log('ERR ', k, r.error); bad++; continue; }
    const h = hash(r.blocks.map(b => [b.V, b.F, b.group])); const holes = r.blocks.filter(b => b.H).length;
    let verdict = '';
    if (base[k]) { const same = base[k].h === h && base[k].n === r.blocks.length; verdict = same ? 'REGRESSION-OK (identical)' : 'REGRESSION-FAIL'; if (!same) bad++; }
    console.log(k.padEnd(18), String(r.blocks.length).padStart(5), 'pieces', String(holes).padStart(5), 'holed', (Date.now() - t0) + 'ms', verdict);
  }
  console.log('page errors:', errors.filter(e => !/ERR_FAILED/.test(e))); console.log(bad ? 'FAILURES ' + bad : 'ALL OK');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
