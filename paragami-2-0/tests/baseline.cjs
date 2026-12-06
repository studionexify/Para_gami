const { open } = require('./pw_helper.cjs'); const { run, hash } = require('./harness.cjs'); const fs = require('fs');
(async () => {
  const W = '/tmp/claude-0/s/332193745801/scratchpad/work/';
  const { browser, page, errors } = await open(W + 'lab.html');
  await page.waitForFunction(() => window.__p2 && window.__p2.data, null, { timeout: 30000 });
  const scripts = await page.evaluate(() => { const o = {}; for (const [k, v] of Object.entries(window.__p2.STARTS)) o[k] = window.__p2.compile(v, k); return o; });
  const engine = fs.readFileSync(W + 'root_engine.js', 'utf8');
  const base = {};
  for (const [k, s] of Object.entries(scripts)) { const r = run(engine, s); base[k] = r.error ? 'ERR ' + r.error : { n: r.blocks.length, h: hash(r.blocks.map(b => [b.V, b.F, b.group])) }; }
  fs.writeFileSync(W + 'baseline.json', JSON.stringify({ scripts, base }, null, 1));
  console.log(JSON.stringify(base)); console.log('errors', errors);
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
