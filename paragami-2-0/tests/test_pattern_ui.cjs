// Playwright UI test for src/pattern/panel.js. Run: node tests/test_pattern_ui.cjs   (env SHOTS = screenshot dir, default /tmp)
// Uses the real engine (src/pattern/engine.js) when present, else tests/pg_stub.js.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const SHOTS = process.env.SHOTS || '/tmp';
const real = fs.existsSync(path.join(__dirname, '../src/pattern/engine.js'));
const URL = 'file://' + path.join(__dirname, 'pattern_harness.html') + (real ? '' : '?engine=stub');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 860 } })).newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await page.goto(URL);
  await page.waitForSelector('.pgp-cv');
  await wait(300);

  const spec = () => page.evaluate(() => panel.getSpec());
  const scr = (x, y) => page.evaluate(([x, y]) => panel._screen(x, y), [x, y]);
  const clickW = async (x, y, o) => { const p = await scr(x, y); await page.mouse.click(p.x, p.y, o); };
  const pick = async (sel) => page.click(sel);
  const ctlLen = async (t) => (await spec()).targets[t || 'height'].ctl.length;

  // 1. mount + readout
  let ro = await page.textContent('.pgp-readout');
  ok(/^Points: \d+ \| Hole Ratio: [\d.]+ %$/.test(ro), 'readout format: ' + ro);
  ok((await page.$$('.pgp-sec')).length === 6, 'six panels');
  ok(await page.$('[data-tab=variation]') !== null, 'four tabs');

  // 2. every mode via the picker
  const modes = await page.evaluate(() => PGX.MODES.map(m => m.id));
  for (const id of modes) {
    await pick('[data-act=mode]');
    await page.waitForSelector('.pgp-pop');
    await page.click('.pgp-pop [data-id="' + id + '"]');
    await wait(60);
    const s = await spec();
    ok(s.mode === id, 'mode -> ' + id);
    ro = await page.textContent('.pgp-readout');
    ok(/^Points: \d+ \| Hole Ratio: [\d.]+ %$/.test(ro), 'readout after ' + id + ': ' + ro);
  }
  await pick('[data-act=mode]'); await page.click('.pgp-pop [data-id="' + modes[0] + '"]');
  await wait(200);
  ok(await page.evaluate(() => window.calls.length > 0 && /@pattern/.test(window.calls[window.calls.length - 1].t)), 'host.setScript called with @pattern');
  const arr = await page.$('[data-act=arr]');
  if (arr) { await arr.click(); await page.waitForSelector('.pgp-pop'); const o = await page.$$('.pgp-pop .pgp-card'); ok(o.length >= 2, 'arrangement picker has options'); await page.keyboard.press('Escape'); }

  // 3. Point controller by click; centre click -> ~[0,0]
  // The engine's default spec ships one Height point controller (so a fresh design is not flat): clear it first, the checks below count from 0.
  ok((await spec()).targets.height.ctl.length === 1, 'default spec has one height controller');
  await page.click('[data-act=clear]');
  ok(await ctlLen() === 0, 'Clear empties the default controller');
  await page.click('[data-tool=point]');
  await clickW(0, 0);
  let s = await spec();
  ok(s.targets.height.ctl.length === 1, 'point controller added (ctl length 1)');
  const c0 = s.targets.height.ctl[0];
  ok(c0.kind === 'point' && Math.hypot(c0.pts[0][0], c0.pts[0][1]) < 3, 'controller at canvas centre ~[0,0]: ' + JSON.stringify(c0.pts));
  await wait(200);
  ok(await page.evaluate(() => window.PGX.parse(window.host.getScript()).targets.height.ctl.length === 1), 'script carries the controller');

  // 4. select + drag the handle
  await page.keyboard.press('Escape');
  const from = await scr(0, 0), to = await scr(60, 40);
  await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 5 }); await page.mouse.up();
  s = await spec();
  const q = s.targets.height.ctl[0].pts[0];
  ok(Math.abs(q[0] - 60) < 3 && Math.abs(q[1] - 40) < 3, 'handle dragged to [60,40]: ' + JSON.stringify(q));

  // 5. undo / redo
  await page.keyboard.press('Control+z');
  s = await spec();
  ok(Math.hypot(s.targets.height.ctl[0].pts[0][0], s.targets.height.ctl[0].pts[0][1]) < 3, 'undo restores handle position');
  await page.keyboard.press('Control+Shift+z');
  s = await spec();
  ok(Math.abs(s.targets.height.ctl[0].pts[0][0] - 60) < 3, 'redo reapplies drag');

  // 6. line, curve, right-click insert
  await page.click('[data-tool=line]');
  const a = await scr(-80, -60), b = await scr(80, -60);
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 5 }); await page.mouse.up();
  ok(await ctlLen() === 2, 'line controller added');
  await page.keyboard.press('Escape');
  const mid = await scr(0, -60);
  await page.mouse.click(mid.x, mid.y, { button: 'right' });
  s = await spec();
  ok(s.targets.height.ctl[1].pts.length === 3 && s.targets.height.ctl[1].kind === 'curve', 'right-click inserts a point into the line');
  await page.click('[data-tool=curve]');
  await clickW(-80, 70); await clickW(-20, 90); await page.mouse.dblclick((await scr(40, 70)).x, (await scr(40, 70)).y);
  s = await spec();
  ok(s.targets.height.ctl.length === 3 && s.targets.height.ctl[2].kind === 'curve' && s.targets.height.ctl[2].pts.length === 3, 'curve finished by double-click (3 points): ' + JSON.stringify(s.targets.height.ctl[2] && s.targets.height.ctl[2].pts.length));
  // keyboard shortcuts
  await page.focus('.pgp-cv'); await page.keyboard.press('v'); await page.keyboard.press('p');
  ok(await page.getAttribute('[data-tool=point]', 'aria-pressed') === 'true', 'P selects the point tool');
  await page.keyboard.press('v');

  // 7. Delete removes selection
  await clickW(60, 40);
  await page.keyboard.press('Delete');
  ok(await ctlLen() === 2, 'Delete removes the selected controller');

  // 8. tabs, noise, value/range, clear
  for (const t of ['angle', 'fluidity', 'variation', 'height']) {
    await page.click('[data-tab=' + t + ']');
    ok(await page.getAttribute('[data-tab=' + t + ']', 'aria-selected') === 'true', 'tab ' + t);
  }
  await page.click('[data-tab=angle]');
  ok(/Degrees/.test(await page.textContent('.pgp-lbl:has(small)')), 'angle tab unit is degrees');
  await page.click('[data-tool=point]'); await clickW(10, 10);
  ok(await ctlLen('angle') === 1, 'angle controller added on angle tab');
  await page.keyboard.press('Escape');
  await page.fill('[data-k=noise] input[type=number]', '40'); await page.press('[data-k=noise] input[type=number]', 'Enter');
  ok(Math.abs((await spec()).targets.angle.noise - 0.4) < 1e-6, 'noise slider -> 0.4');
  await page.click('[data-act=range]');
  ok((await spec()).targets.angle.mode === 'range', 'Range toggle');
  await page.click('[data-act=value]');
  await page.click('[data-act=clear]');
  ok(await ctlLen('angle') === 0, 'Clear empties controllers');
  await page.click('[data-tab=height]');
  const seed0 = (await spec()).seed;
  await page.click('[data-act=seed]');
  ok((await spec()).seed !== seed0, 'seed button changes the seed');

  // 9. point style
  await page.click('[data-act=shape]'); await page.click('.pgp-pop [data-id=star]');
  ok((await spec()).style.shape === 'star', 'shape picker -> star');
  await page.fill('[data-k=size] input[type=number]', '14'); await page.press('[data-k=size] input[type=number]', 'Enter');
  ok((await spec()).style.size === 14, 'size 14');

  // 10. boundary types
  for (const t of ['circle', 'rrect', 'none']) {
    await page.click('[data-b=' + t + ']');
    ok((await spec()).boundary.type === t, 'boundary ' + t);
  }
  await page.click('[data-b=custom]');
  for (const p of [[-100, -100], [100, -100], [100, 100]]) await clickW(p[0], p[1]);
  await page.mouse.dblclick((await scr(-100, 100)).x, (await scr(-100, 100)).y);
  s = await spec();
  ok(s.boundary.type === 'custom' && s.boundary.pts.length === 4, 'custom boundary closed with 4 points: ' + JSON.stringify(s.boundary.pts && s.boundary.pts.length));
  await page.click('[data-b=none]');

  // 11. board mirror, both ways
  await page.evaluate(() => host.setBoard({ w: 420, h: 300 }));
  ok(await page.inputValue('[data-k=width] input[type=number]') === '420', 'host.setBoard mirrored into Width');
  await page.fill('[data-k=height] input[type=number]', '350'); await page.press('[data-k=height] input[type=number]', 'Enter');
  ok(await page.evaluate(() => host.getBoard().h) === 350, 'Height field calls host.setBoard');
  const cb = await page.evaluate(() => { const r = document.querySelector('.pgp-cv').getBoundingClientRect(); return [r.width, r.height]; });
  ok(cb[0] > 0 && cb[1] > 0, 'canvas has size');

  // 12. zoom / pan / ruler
  const z0 = await scr(100, 0);
  await page.mouse.move(z0.x, z0.y); await page.mouse.wheel(0, -400); await wait(80);
  const z1 = await scr(100, 0);
  ok(Math.abs(z1.x - z0.x) < 2 && Math.abs(z1.y - z0.y) < 2, 'wheel zoom anchors on the cursor');
  await page.focus('.pgp-cv'); await page.keyboard.press('r');
  ok(await page.getAttribute('[data-act=ruler]', 'aria-pressed') === 'true', 'R toggles the ruler');
  await page.keyboard.press('r'); await page.keyboard.press('0');

  // 13. presets, user presets
  await page.click('.pgp-sec[data-id=presets] summary');
  const pre = await page.$$('[data-preset]');
  ok(pre.length >= 4, 'built-in presets: ' + pre.length);
  await pre[1].click();
  s = await spec();
  ok(s.targets.height.ctl.length >= 1, 'preset applied');
  await page.fill('.pgp-save input', 'Mine'); await page.click('[data-act=savepreset]');
  ok(await page.$('[data-user=Mine]') !== null, 'user preset saved');
  await page.click('[data-user=Mine]');
  await page.screenshot({ path: path.join(SHOTS, 'pattern_ui_1.png') });

  // 13b. echo guard: a parse() that normalises the spec must not revert edits when the host calls load(parse(script))
  await page.evaluate(() => { window.__op = PGX.parse; PGX.parse = function (t) { const x = window.__op(t); if (x && x.style) delete x.style.color; return x; }; });
  await page.fill('input[type=color]', '#112233'); await wait(250);
  await page.evaluate(() => panel.load(PGX.parse(host.getScript())));
  ok((await spec()).style.color === '#112233', 'normalising echo does not revert the edit');
  await page.focus('.pgp-cv'); await page.keyboard.press('Control+z');
  ok((await spec()).style.color !== '#112233', 'echo added no extra history entry (one undo reverts the colour)');
  await page.evaluate(() => { PGX.parse = window.__op; });

  // 13c. light theme
  await page.evaluate(() => { document.documentElement.removeAttribute('data-theme'); host.fire('theme'); });
  await wait(150);
  await page.screenshot({ path: path.join(SHOTS, 'pattern_ui_light.png') });
  await page.evaluate(() => { document.documentElement.setAttribute('data-theme', 'blender'); host.fire('theme'); });

  // 14. host script reload + empty state
  await page.evaluate(() => { const s = PGX.defaults('random'); window.host.setScript(PGX.script(s)); });
  await wait(200);
  ok((await spec()).mode === 'random', 'external script change reloads panel');
  await page.evaluate(() => { window.host.setScript('// nothing\n'); });
  await wait(100);
  ok(await page.isVisible('.pgp-empty >> text=No pattern in this design'), 'empty state when parse returns null');
  await page.screenshot({ path: path.join(SHOTS, 'pattern_ui_empty.png') });
  await page.click('.pgp-empty [data-act=create] >> nth=0');
  await wait(200);
  ok((await spec()) !== null && /@pattern/.test(await page.evaluate(() => host.getScript())), 'Create pattern design');

  // 15. mode picker screenshot
  await page.click('[data-act=mode]'); await wait(120);
  await page.screenshot({ path: path.join(SHOTS, 'pattern_ui_picker.png') });
  await page.keyboard.press('Escape');
  await page.evaluate(() => panel.destroy());
  ok(await page.evaluate(() => document.querySelector('.pgp-cv') === null), 'destroy cleans up');

  ok(errors.length === 0, 'no console errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await browser.close();
  console.log(fails ? fails + ' FAILED' : 'ALL PASSED');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
