// Layout: tools left | viewport centre | Pattern column right; menus, column drags, responsive stacking, 3D/2D toggle.
// Run: node tests/test_resp.cjs   (PG_NODE_MODULES -> folder with three/ and earcut/; PG_SHOTS -> screenshot dir)
const { open } = require('./pw_helper.cjs'); const path = require('path'), os = require('os'), fs = require('fs');
const INDEX = require('./pw_helper.cjs').APP, SHOTS = process.env.PG_SHOTS || fs.mkdtempSync(path.join(os.tmpdir(), 'pgshots-'));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
(async () => {
  const { browser, page } = await open(INDEX); const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.setViewportSize({ width: 1600, height: 900 }); await page.waitForTimeout(3500);
  const geo = () => page.evaluate(() => { const r = s => { const e = document.querySelector(s); if (!e) return null; const x = e.getBoundingClientRect(); return { x: Math.round(x.x), y: Math.round(x.y), w: Math.round(x.width), h: Math.round(x.height) }; };
    return { left: r('.ws>.left'), view: r('#view'), pg: r('#pgcol'), rhead: r('#rhead'), exp: r('#dlzip'), live: r('#livebtn'), bar: r('.bar'), sp: r('#splitter'), cv: r('#cv'), p2: r('#pg2d'), sw: document.documentElement.scrollWidth }; });
  let g = await geo();
  ok(g.left.x < g.view.x && g.view.x < g.pg.x, 'tools left | viewport centre | Pattern column right ' + [g.left.x, g.view.x, g.pg.x]);
  ok(g.view.w > g.left.w * 2 && g.view.w > g.pg.w, 'viewport is the widest area ' + g.view.w);
  ok(g.exp.x >= g.pg.x && g.exp.y < g.pg.y && g.live.x >= g.pg.x && g.live.y < g.pg.y, 'Export and Live sync sit above the Pattern column');
  ok(await page.evaluate(() => document.querySelector('#rhead>.area').textContent === 'Pattern' && document.querySelector('.left>.area').textContent === 'Generator tools'), 'column titles');
  ok(await page.evaluate(() => !document.querySelector('iframe') && !window.__paragami.mode && !window.__paragami.setFx), 'no lab iframe or lab bridge left');
  ok(await page.evaluate(() => !document.getElementById('pgcol').textContent.includes('Pattern panel loading') && document.querySelectorAll('#pgcol .pgp-sec').length === 8 && document.querySelectorAll('.ptabs [role=tab]').length === 4), 'pattern panel mounted in #pgcol (six pattern sections + Effects + Print); left rail has four tabs (Part, Board, Flow, Colour)');
  ok(await page.evaluate(() => [...document.querySelectorAll('#menus .mb')].map(b => b.textContent).join()) === 'File,Edit,View,Help', 'menu bar File/Edit/View/Help');
  // 3D / 2D toggle
  ok(await page.evaluate(() => window.__view() === '3d' && document.getElementById('pg2d').hidden && document.getElementById('vw3d').getAttribute('aria-pressed') === 'true'), 'default view is 3D');
  await page.click('#vw2d'); await page.waitForTimeout(250); const g2 = await geo();
  ok(await page.evaluate(() => window.__view() === '2d' && !document.getElementById('pg2d').hidden && document.getElementById('vw2d').getAttribute('aria-pressed') === 'true'), '2D Pattern button shows #pg2d');
  ok(g2.p2.w === g.view.w && g2.p2.h === g.view.h && g2.cv.w === g.cv.w && g2.cv.h === g.cv.h, '#pg2d covers the viewport; 3D canvas keeps its size ' + g2.cv.w + 'x' + g2.cv.h);
  await page.screenshot({ path: path.join(SHOTS, 'view2d.png') });
  await page.click('#menus .mn:nth-child(3) .mb'); await page.click('#menus .mn:nth-child(3) .mp button:has-text("3D view")');
  ok(await page.evaluate(() => window.__view() === '3d' && document.getElementById('pg2d').hidden), 'View > 3D view returns to 3D');
  ok(await page.evaluate(() => window.__view('2d') === '2d' && window.__view('x') === '2d' && window.__view('3d') === '3d'), 'window.__view(v) sets and returns the current view');
  // menus
  await page.click('#menus .mn:nth-child(1) .mb'); ok(await page.evaluate(() => !document.querySelector('#menus .mn:nth-child(1) .mp').hidden), 'File menu opens');
  await page.hover('#menus .mn:nth-child(2) .mb'); ok(await page.evaluate(() => document.querySelector('#menus .mn:nth-child(1) .mp').hidden && !document.querySelector('#menus .mn:nth-child(2) .mp').hidden), 'hover switches menu');
  await page.keyboard.press('Escape'); ok(await page.evaluate(() => [...document.querySelectorAll('.mp')].every(p => p.hidden)), 'Escape closes menus');
  await page.click('#menus .mn:nth-child(2) .mb'); await page.click('#menus .mn:nth-child(2) .mp button:has-text("Redo")'); await page.waitForTimeout(800);
  ok(await page.evaluate(() => document.querySelectorAll('.mp:not([hidden])').length === 0), 'menu closes after choosing');
  await page.click('#menus .mn:nth-child(3) .mb'); await page.click('#menus .mn:nth-child(3) .mp button:has-text("Script panel")'); await page.waitForTimeout(300);
  ok(await page.evaluate(() => !!document.querySelector('.ws.side')), 'View > Script panel opens the drawer');
  await page.click('#menus .mn:nth-child(3) .mb'); await page.click('#menus .mn:nth-child(3) .mp button:has-text("Script panel")');
  // Live sync + script hooks
  ok(await page.evaluate(() => { const P = window.__paragami; const a = P.live; document.getElementById('livebtn').click(); const b = P.live; document.getElementById('livebtn').click(); return a === true && b === false && P.live === true; }), 'Live sync toggles __paragami.live');
  ok(await page.evaluate(() => new Promise(res => { const P = window.__paragami; const off = P.on('script', (code, name) => { off(); res(typeof code === 'string' && code.includes('//PGTEST') && typeof name === 'string'); }); P.setScript(P.code.value + '\n//PGTEST'); setTimeout(() => res(false), 3000); })), 'setScript fires the script listener');
  // column drags
  const w0 = g.left.w; const hb = { x: g.left.x + g.left.w - 2, y: 300 };
  await page.mouse.move(hb.x, hb.y); await page.mouse.down(); await page.mouse.move(hb.x + 80, hb.y, { steps: 6 }); await page.mouse.up();
  g = await geo(); ok(g.left.w > w0 + 60, 'tools column widens ' + w0 + ' -> ' + g.left.w);
  const sw0 = g.pg.w; await page.mouse.move(g.sp.x + 2, 400); await page.mouse.down(); await page.mouse.move(g.sp.x - 100, 400, { steps: 6 }); await page.mouse.up();
  g = await geo(); ok(g.pg.w > sw0 + 80, 'Pattern column widens ' + sw0 + ' -> ' + g.pg.w);
  await page.click('#menus .mn:nth-child(3) .mb'); await page.click('#menus .mn:nth-child(3) .mp button:has-text("Reset layout")'); await page.waitForTimeout(500);
  g = await geo(); ok(Math.abs(g.left.w - 248) < 3 && Math.abs(g.pg.w - 360) < 3, 'Reset layout restores widths ' + g.left.w + '/' + g.pg.w);
  // responsive
  for (const [w, h, t] of [[1366, 768, 'b'], [1000, 800, 't'], [700, 900, 'p'], [420, 800, 's']]) {
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(900); g = await geo();
    ok(g.sw <= w + 1, 'no horizontal overflow at ' + w + ' (' + g.sw + ')');
    if (w === 1000) {
      ok(g.pg.y > g.view.y && g.pg.w >= w - 2, 'stacks: Pattern column below the viewport at 1000');
      const h0 = g.pg.h; await page.mouse.move(g.sp.x + 300, g.sp.y + 3); await page.mouse.down(); await page.mouse.move(g.sp.x + 300, g.sp.y - 120, { steps: 6 }); await page.mouse.up(); g = await geo();
      ok(g.pg.h > h0 + 80, 'vertical splitter grows the Pattern column ' + h0 + ' -> ' + g.pg.h);
    }
    await page.screenshot({ path: path.join(SHOTS, 'resp_' + t + '.png') });
  }
  ok(errs.length === 0, 'no page errors ' + errs.join('|'));
  await browser.close(); console.log(fails ? 'FAILURES: ' + fails : 'ALL OK'); console.log('screenshots:', SHOTS);
})().catch(e => { console.error(e); process.exit(1); });
