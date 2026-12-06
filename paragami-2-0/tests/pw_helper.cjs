const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
// three.js / earcut are fetched from a CDN by the page; tests serve them from a local node_modules (set PG_NODE_MODULES).
const NODE = process.env.PG_NODE_MODULES || '/tmp/claude-0/s/332193745801/scratchpad/work/node/node_modules';
const MAP = {
  'three@0.147.0/build/three.min.js': NODE + '/three/build/three.min.js',
  'three@0.147.0/examples/js/controls/OrbitControls.js': NODE + '/three/examples/js/controls/OrbitControls.js',
  'earcut@2.2.4/dist/earcut.min.js': NODE + '/earcut/dist/earcut.min.js',
};
async function open(file, opts = {}) {
  const browser = await chromium.launch({ args: opts.gl ? ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1500, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message + (process.env.PG_STACK ? ' @ ' + (e.stack || '').split('\n').slice(1, 4).join(' | ') : '')));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.route('**/*', route => {
    const u = route.request().url();
    for (const k in MAP) if (u.includes(k)) return route.fulfill({ path: MAP[k], contentType: 'application/javascript' });
    if (u.startsWith('file:')) return route.continue();
    return route.abort();
  });
  await page.goto('file://' + file + (opts.query || ''));
  return { browser, page, errors };
}
// the Generator under test: the repo's generator/index.html (the pattern module is spliced in by src/patch_generator.py)
const APP = process.env.PG_APP || path.resolve(__dirname, '../../generator/index.html');
module.exports = { open, APP };
