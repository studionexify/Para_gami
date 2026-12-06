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

  // 13d. fit-to-view: the whole board sits inside the canvas with margin on show, resize, board change and 0 / Home
  const box = () => page.evaluate(() => {
    const r = document.querySelector('.pgp-cv').getBoundingClientRect(), b = host.getBoard();
    const a = panel._screen(-b.w / 2, b.h / 2), z = panel._screen(b.w / 2, -b.h / 2);
    return { t: a.y - r.top, l: a.x - r.left, b: r.height - (z.y - r.top), r: r.width - (z.x - r.left), w: z.x - a.x, h: z.y - a.y };
  });
  const fits = (x, tag) => ok(x.t >= 20 && x.l >= 20 && x.b >= 20 && x.r >= 20 && x.w > 100 && x.h > 100, 'board fully inside the canvas with margin ' + tag + ': ' + JSON.stringify(x));
  fits(await box(), 'at 1280x860');
  await page.setViewportSize({ width: 900, height: 600 }); await wait(250);
  fits(await box(), 'after resize to 900x600');
  await page.setViewportSize({ width: 1920, height: 1000 }); await wait(250);
  fits(await box(), 'after resize to 1920x1000');
  await page.evaluate(() => host.setBoard({ w: 200, h: 500 })); await wait(150);
  fits(await box(), 'after board change to 200x500');
  await page.evaluate(() => host.setBoard({ w: 300, h: 300 })); await wait(150);
  const mz = await scr(0, 0); await page.mouse.move(mz.x, mz.y); await page.mouse.wheel(0, -800); await wait(80);
  const zoomed = await box(); ok(zoomed.w > (await (async () => { await page.focus('.pgp-cv'); await page.keyboard.press('0'); await wait(80); return (await box()).w; })()), 'wheel zoom enlarges, 0 refits');
  fits(await box(), 'after 0');
  await page.mouse.move(mz.x, mz.y); await page.mouse.wheel(0, -800); await page.keyboard.press('Home'); await wait(80);
  fits(await box(), 'after Home');
  await page.setViewportSize({ width: 1280, height: 860 }); await wait(200);

  // 13e. Gradient Control semantics (SolidVents section 5)
  await page.click('[data-tab=height]');
  await page.click('[data-act=clear]');
  ok(await page.getAttribute('[data-k=noise] input[type=range]', 'max') === '200', 'Noise slider runs 0..200 %');
  await page.fill('[data-k=noise] input[type=number]', '150'); await page.press('[data-k=noise] input[type=number]', 'Enter');
  ok(Math.abs((await spec()).targets.height.noise - 1.5) < 1e-6, 'noise 150 % -> targets.height.noise 1.5');
  await page.fill('[data-k=noise] input[type=number]', '0'); await page.press('[data-k=noise] input[type=number]', 'Enter');
  ok(await page.getAttribute('[data-act=uvalue]', 'aria-pressed') === 'true' && await page.getAttribute('[data-act=urange]', 'aria-pressed') === 'false', 'Unified Value on / Unify Range off by default');
  await page.click('[data-tool=point]'); await clickW(-80, 80); await clickW(80, -80); await page.keyboard.press('Escape');
  await page.focus('.pgp-cv'); await page.keyboard.press('v');
  s = await spec(); let H = s.targets.height;
  ok(H.ctl.length === 2 && Math.abs(H.ctl[0].r - 75) < 1 && Math.abs(H.ctl[1].r - 75) < 1, 'new controllers get the default radius 0.25 x min(W,H) = 75: ' + H.ctl.map(c => c.r));
  await clickW(-80, 80);
  await page.fill('[data-k=center] input[type=number]', '0.3'); await page.press('[data-k=center] input[type=number]', 'Enter');
  H = (await spec()).targets.height;
  ok(H.ctl.every(c => Math.abs(c.v - 0.3) < 1e-6) && Math.abs(H.value - 0.3) < 1e-6, 'Unified Value on: one centre value for every controller (c.v and T.value)');
  ok(await page.$('[data-badge]') === null, 'no #n badge while Unified Value is on');
  await page.click('[data-act=uvalue]');
  ok((await spec()).targets.height.unifyValue === false, 'Unified Value off -> targets.height.unifyValue false');
  ok((await page.textContent('[data-badge]')) === '#1', 'per-controller #1 badge when Unified Value is off');
  await page.fill('[data-k=center] input[type=number]', '0.9'); await page.press('[data-k=center] input[type=number]', 'Enter');
  await clickW(80, -80);
  ok((await page.textContent('[data-badge]')) === '#2', 'selecting the second controller shows #2');
  H = (await spec()).targets.height;
  ok(Math.abs(H.ctl[0].v - 0.9) < 1e-6 && Math.abs(H.ctl[1].v - 0.3) < 1e-6, 'Unified Value off: the field edits only the selected controller (#1 0.9, #2 0.3)');
  ok(Math.abs((await page.inputValue('[data-k=center] input[type=number]')) - 0.3) < 1e-6, 'centre field shows the selected controller value');
  await page.click('[data-act=uvalue]');
  H = (await spec()).targets.height;
  ok(H.unifyValue === true && H.ctl.every(c => Math.abs(c.v - 0.3) < 1e-6), 'turning Unified Value on copies the selected controller value to all (SolidVents rule)');
  // radius ring handle on the canvas
  ok(Math.abs((await spec()).targets.height.ctl[1].r - 75) < 1, 'default radius 75 shown');
  let rp = await scr(80 + 75, -80); await page.mouse.move(rp.x, rp.y); await page.mouse.down();
  let rp2 = await scr(80 + 105, -80); await page.mouse.move(rp2.x, rp2.y, { steps: 4 }); await page.mouse.up();
  H = (await spec()).targets.height;
  ok(Math.abs(H.ctl[1].r - 105) < 3 && Math.abs(H.ctl[0].r - 75) < 1, 'dragging the ring handle changes only the selected controller radius (105 / 75): ' + H.ctl.map(c => c.r));
  ok(Math.abs((await page.inputValue('[data-k=ctlr] input[type=number]')) - H.ctl[1].r) < 1, 'radius slider follows the ring');
  await page.click('[data-act=urange]');
  H = (await spec()).targets.height;
  ok(H.unifyRange === true && H.ctl.every(c => Math.abs(c.r - H.ctl[1].r) < 1e-6), 'Unify Range on: every controller takes the selected radius');
  rp = await scr(80 + H.ctl[1].r, -80); await page.mouse.move(rp.x, rp.y); await page.mouse.down();
  rp2 = await scr(80 + 50, -80); await page.mouse.move(rp2.x, rp2.y, { steps: 4 }); await page.mouse.up();
  H = (await spec()).targets.height;
  ok(H.ctl.every(c => Math.abs(c.r - 50) < 3), 'Unify Range on: dragging one ring moves all radii: ' + H.ctl.map(c => c.r));
  await page.click('[data-act=urange]');
  ok((await spec()).targets.height.unifyRange === false, 'Unify Range off');
  // does the engine in this tree implement the unify fields? (informational: the panel also writes c.v / c.r so either way works)
  const eng = await page.evaluate(() => {
    const sp = PGX.defaults('array'); sp.targets.height = { on: true, min: 0, max: 1, noise: 0, mode: 'value', unifyValue: true, value: 0.5, ctl: [{ kind: 'point', pts: [[0, 0]], v: 0, r: 40, falloff: 'smooth' }] };
    return PGX.field(sp, 'height', 0, 0, 300, 300);
  });
  console.log(eng > 0.2 ? 'ok   engine implements targets.<t>.unifyValue (field at the centre ' + eng.toFixed(2) + ')' : 'note engine does not read targets.<t>.unifyValue yet (the panel also writes every controller v, so the result is the same)');
  // Value / Range and Clear keep working
  await page.click('[data-act=range]'); ok((await spec()).targets.height.mode === 'range', 'Range mode'); await page.click('[data-act=value]');
  await page.click('[data-act=clear]'); ok(await ctlLen() === 0, 'Clear removes all controllers');
  await page.focus('.pgp-cv'); await page.keyboard.press('Control+z'); ok(await ctlLen() === 2, 'undo of Clear');
  await page.click('[data-act=clear]');

  // 13f. Boundary panel: type, Determination Method, Scale, Offset
  await page.click('[data-b=circle]');
  ok(await page.$('[data-k=b-method] select') !== null && await page.$('[data-k=b-scale]') !== null && await page.$('[data-k=b-offx]') !== null && await page.$('[data-k=b-offy]') !== null, 'boundary shows Determination Method, Scale and Offset X/Y');
  const mopts = await page.$$eval('[data-k=b-method] option', o => o.map(x => x.value + ':' + x.textContent));
  ok(mopts.join() === 'center:Center Point,area:Complete Area,clip:Boundary Clipping', 'method options: ' + mopts.join());
  await page.selectOption('[data-k=b-method] select', 'clip');
  await page.fill('[data-k=b-scale] input[type=number]', '0.5'); await page.press('[data-k=b-scale] input[type=number]', 'Enter');
  await page.fill('[data-k=b-offx] input[type=number]', '20'); await page.press('[data-k=b-offx] input[type=number]', 'Enter');
  await page.fill('[data-k=b-offy] input[type=number]', '-10'); await page.press('[data-k=b-offy] input[type=number]', 'Enter');
  const bo = (await spec()).boundary;
  ok(bo.type === 'circle' && bo.method === 'clip' && Math.abs(bo.scale - 0.5) < 1e-6 && bo.offx === 20 && bo.offy === -10, 'boundary.method/scale/offx/offy written: ' + JSON.stringify(bo));
  await wait(200);
  ok(await page.evaluate(() => { const q = PGX.parse(host.getScript()); return q && q.boundary && q.boundary.method === 'clip' && q.boundary.scale === 0.5; }), 'boundary fields survive the script round trip');
  await page.click('[data-b=rrect]');
  await page.selectOption('[data-k=b-method] select', 'area');
  ok((await spec()).boundary.method === 'area', 'rounded rect: method area');
  await page.click('[data-b=none]');
  ok(await page.$('[data-k=b-method]') === null, 'no method row for boundary None');

  // 13g. Reset to Defaults / Randomize Parameters (undoable) and the view toggles
  await page.click('[data-act=mode]'); await page.click('.pgp-pop [data-id=array]');
  await page.fill('[data-k=p-xSpacing] input[type=number]', '25'); await page.press('[data-k=p-xSpacing] input[type=number]', 'Enter');
  const before = await spec();
  await page.click('[data-act=dice]');
  let rz = await spec();
  const arr0 = await page.evaluate(() => PGX.MODES.filter(m => m.id === 'array')[0].params);
  ok(JSON.stringify(rz.p) !== JSON.stringify(before.p) && rz.seed !== before.seed, 'Randomize changes parameters and seed');
  ok(arr0.filter(q => q.type !== 'select' && q.type !== 'bool' && q.type !== 'pts' && !q.options).every(q => rz.p[q.k] >= q.min - 1e-9 && rz.p[q.k] <= q.max + 1e-9), 'random values stay inside each param min/max');
  ok(rz.mode === 'array', 'Randomize keeps the mode');
  await page.focus('.pgp-cv'); await page.keyboard.press('Control+z');
  ok(JSON.stringify((await spec()).p) === JSON.stringify(before.p), 'undo restores the parameters before Randomize');
  await page.click('[data-act=reset]');
  const dflt = await page.evaluate(() => PGX.defaults('array'));
  s = await spec();
  ok(JSON.stringify(s.p) === JSON.stringify(dflt.p) && s.mode === 'array' && s.style.size === dflt.style.size, 'Reset = PG.defaults(current mode)');
  await page.focus('.pgp-cv'); await page.keyboard.press('Control+z');
  ok(JSON.stringify((await spec()).p) === JSON.stringify(before.p), 'undo of Reset');
  ok(await page.getAttribute('[data-act=cells]', 'aria-pressed') === 'true', 'Show cells is on by default');
  const px = (x, y) => page.evaluate(([x, y]) => { const c = document.querySelector('.pgp-cv'), d = c.getContext('2d').getImageData(x * (c.width / c.getBoundingClientRect().width), y * (c.height / c.getBoundingClientRect().height), 1, 1).data; return [d[0], d[1], d[2]].join(','); }, [x, y]);
  const cvr = await page.evaluate(() => document.querySelector('.pgp-cv').getBoundingClientRect().toJSON());
  const sp0 = await scr(-30, 40); const pa = await px(sp0.x - cvr.left + 3, sp0.y - cvr.top + 17);
  await page.click('[data-act=cells]');
  ok(await page.getAttribute('[data-act=cells]', 'aria-pressed') === 'false', 'Show cells toggles off');
  await wait(60); const pb = await px(sp0.x - cvr.left + 3, sp0.y - cvr.top + 17);
  ok(pa !== pb, 'cell shading disappears when Show cells is off (' + pa + ' -> ' + pb + ')');
  await page.click('[data-act=cells]');
  await page.click('[data-act=sizefx]'); ok(await page.getAttribute('[data-act=sizefx]', 'aria-pressed') === 'false', 'size preview toggles off'); await page.click('[data-act=sizefx]');
  await page.screenshot({ path: path.join(SHOTS, 'pattern_ui_gradient.png') });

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
