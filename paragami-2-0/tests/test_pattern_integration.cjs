// Pattern module inside the real Generator page: panel <-> script <-> 3D mesh, both ways.
// Run: node tests/test_pattern_integration.cjs   (PG_NODE_MODULES -> folder with three/ and earcut/; PG_SHOTS -> screenshot dir)
const { open } = require('./pw_helper.cjs'); const path = require('path'), os = require('os'), fs = require('fs'), cp = require('child_process');
const SRC = path.resolve(__dirname, '..'), INDEX = require('./pw_helper.cjs').APP;
const SHOTS = process.env.PG_SHOTS || fs.mkdtempSync(path.join(os.tmpdir(), 'pgshots-'));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const clean = e => e.filter(x => !/Failed to load resource|fonts\.googleapis/.test(x));

(async () => {
  // ---- static: both engine copies are byte-identical to src/pattern/engine.js, and index.html is in sync with the sources
  const html = fs.readFileSync(INDEX, 'utf8'), eng = fs.readFileSync(path.join(SRC, 'src/pattern/engine.js'), 'utf8').replace(/\n+$/, '');
  const grab = (from, a, b) => { const i = html.indexOf(a, from), j = html.indexOf(b, i); return i < 0 || j < 0 ? null : html.slice(i + a.length, j); };
  const t0 = html.indexOf('<script type="text/plain" id="engine">');
  ok(grab(t0, '/*PG:begin-engine*/\n', '\n/*PG:end-engine*/') === eng, 'Worker engine text carries engine.js byte for byte');
  ok(grab(html.indexOf('<script id="pg-engine">'), '/*PG:begin-engine*/\n', '\n/*PG:end-engine*/') === eng, 'page script carries engine.js byte for byte');
  ok(html.includes('<script id="pg-panel">' + fs.readFileSync(path.join(SRC, 'src/pattern/panel.js'), 'utf8')) && html.includes('<style id="pg-panel-css">' + fs.readFileSync(path.join(SRC, 'src/pattern/panel.css'), 'utf8') + '</style>'), 'panel.js and panel.css inlined unchanged');
  ok(cp.spawnSync('python3', [path.join(SRC, 'src/patch_generator.py'), '--check']).status === 0, 'patch_generator.py --check: generator/index.html is up to date (re-running changes nothing)');

  const { browser, page, errors } = await open(INDEX);
  await page.setViewportSize({ width: 1500, height: 900 });
  const zmax = () => page.evaluate(() => window.__paragami.data && window.__paragami.data.m.zmax);
  const stat = () => page.evaluate(() => { const d = window.__paragami.data; return { n: d.blocks.length, z: d.m.zmax, v: d.blocks.reduce((a, b) => a + b.V.length, 0), sz: d.blocks.reduce((a, b) => { for (let i = 2; i < b.V.length; i += 3) a += b.V[i]; return a; }, 0), tl: d.blocks.reduce((a, b) => { let lo = 1e9, hi = -1e9; for (let i = 2; i < b.V.length; i += 3) if (b.V[i] > 0.5) { lo = Math.min(lo, b.V[i]); hi = Math.max(hi, b.V[i]); } return a + (hi > lo ? hi - lo : 0); }, 0), holes: d.blocks.filter(b => b.hole).length, err: document.getElementById('err').textContent }; });
  const mark = () => page.evaluate(() => { window.__prev = window.__paragami.data; });
  // a draft build is followed ~300 ms later by a full one, so a build queued before the change can land first: wait until no build follows for 800 ms
  const idle = () => page.waitForFunction(() => !document.getElementById('busy').textContent, null, { timeout: 25000 });
  const built = async () => {
    await page.waitForFunction(() => window.__paragami.data !== window.__prev && !document.getElementById('busy').textContent, null, { timeout: 25000 });
    for (let k = 0; k < 30; k++) { await page.evaluate(() => { window.__d0 = window.__paragami.data; }); await page.waitForTimeout(800); if (await page.evaluate(() => window.__paragami.data === window.__d0 && !document.getElementById('busy').textContent)) break; await idle(); }
    return stat();
  };
  const script = () => page.evaluate(() => window.__paragami.code.value);
  const spec = () => page.evaluate(() => window.__pgpanel.getSpec());
  const scr = (x, y) => page.evaluate(([x, y]) => window.__pgpanel._screen(x, y), [x, y]);
  const num = async (sel, v) => { await page.fill(sel + ' input[type=number]', String(v)); await page.press(sel + ' input[type=number]', 'Enter'); };
  const setMode = async id => { await page.click('#pgcol [data-act=mode]'); await page.waitForSelector('.pgp-pop'); await page.click('.pgp-pop [data-id="' + id + '"]'); };

  await page.waitForFunction(() => window.__paragami.data && !document.getElementById('busy').textContent, null, { timeout: 25000 });
  await page.waitForTimeout(500);
  // ---- load, panel (the merged Generator starts on its own design; the Pattern design is the first one in the picker)
  ok(clean(errors).length === 0, 'page loads with no errors ' + JSON.stringify(clean(errors)));
  await mark(); await page.evaluate(() => window.__paragami.load('Pattern')); await built();
  ok(await page.evaluate(() => document.getElementById('pname').textContent) === 'Pattern', 'the Pattern design loads from the picker');
  const titles = await page.evaluate(() => [...document.querySelectorAll('#pgcol .pgp-sec>summary')].map(s => s.querySelector('span:not(.pgp-ic)').textContent.trim()));
  ok(titles.length === 8 && titles.slice(6).join() === 'Effects,Print' && /Gradient/.test(titles[0]) && titles.some(t => /Pattern Mode/.test(t)) && titles.some(t => /Canvas/.test(t)) && titles.some(t => /Boundary/.test(t)) && titles.some(t => /Presets/.test(t)), 'right column shows the panel sections: ' + titles.join(' | '));
  ok(/@pattern \{/.test(await script()) && /PG\.cellsFor/.test(await script()), 'the Pattern design script carries @pattern and calls PG');
  let s0 = await stat();
  ok(s0.n > 50 && !s0.err && s0.z > 40, 'Pattern design builds real blocks: ' + JSON.stringify(s0));
  ok(await page.evaluate(() => [...document.querySelectorAll('#gal .card, #gal [role=option], #gal button')].length >= 0 && window.__paragami.presets().includes('Pattern')), 'Pattern is in the design list');

  // ---- mode switch changes the script and the mesh
  const sc0 = await script(); await mark(); await setMode('hex'); let s1 = await built();
  const sc1 = await script();
  ok(sc1 !== sc0 && /"mode":"hex"/.test(sc1), 'mode switch rewrites the textarea script');
  ok(s1.n !== s0.n && s1.n > 20 && !s1.err, 'mode switch changes the 3D piece count ' + s0.n + ' -> ' + s1.n);
  ok(await page.evaluate(() => document.getElementById('pname').textContent) === 'Pattern', 'edits stay on the current design name');
  // sliders survive regeneration: change Block gap in the Generator, then edit the pattern
  await page.evaluate(() => { const t = window.__paragami.code; t.value = t.value.replace(/let gap\s+= [\d.]+/, 'let gap    = 2.5'); t.dispatchEvent(new Event('input')); });
  await page.waitForTimeout(500); await mark(); await setMode('array'); await built();
  ok(/let gap\s+= 2\.5/.test(await script()), 'regenerating from the panel keeps user-edited sliders');
  ok(/"mode":"array"/.test(await script()), 'panel mode follows');

  // ---- 2D / 3D toggle and 2D editing
  ok(await page.evaluate(() => window.__view()) === '3d', 'starts in 3D');
  await page.click('#vw2d'); await page.waitForTimeout(400);
  ok(await page.evaluate(() => window.__view() === '2d' && !document.getElementById('pg2d').hidden && document.querySelector('#pg2d .pgp-cv').getBoundingClientRect().width > 300), '2D editor visible with a sized canvas');
  ok(/^Points: \d+ \| Hole Ratio: [\d.]+ %$/.test(await page.textContent('#pg2d .pgp-readout')), '2D readout');
  await page.screenshot({ path: path.join(SHOTS, 'int_2d_dark.png') });
  // fit-to-view in the real page: the whole 300 x 300 board sits inside the canvas with margin at the common desktop sizes
  for (const [w, h] of [[1920, 1000], [1366, 768], [1500, 900]]) {
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(500);
    const f = await page.evaluate(() => { const r = document.querySelector('#pg2d .pgp-cv').getBoundingClientRect(), P = window.__pgpanel, a = P._screen(-150, 150), z = P._screen(150, -150); return { t: a.y - r.top, l: a.x - r.left, b: r.height - (z.y - r.top), r: r.width - (z.x - r.left), size: z.x - a.x }; });
    ok(f.t >= 30 && f.l >= 20 && f.b >= 40 && f.r >= 20 && f.size > 300, 'board fully visible with margin at ' + w + 'x' + h + ' ' + JSON.stringify(f));
    if (w === 1920) await page.screenshot({ path: path.join(SHOTS, 'int_2d_1920.png') });
    if (w === 1366) await page.screenshot({ path: path.join(SHOTS, 'int_2d_1366.png') });
  }
  ok(await page.evaluate(() => !!document.querySelector('#pgcol [data-act=uvalue]') && !!document.querySelector('#pg2d [data-act=reset]') && !!document.querySelector('#pg2d [data-act=dice]')), 'Unified Value toggle and the Reset / Randomize toolbar buttons exist in the real page');
  // clear the default controller (flat), then add a Point controller in 2D
  await page.click('#pgcol [data-act=clear]'); await mark(); const sFlat = await built();
  ok(sFlat.z < 12, 'cleared controllers -> flat relief (z ' + sFlat.z + ')');
  await page.click('#pgcol [data-tool=point]'); const pc = await scr(60, 40); await page.mouse.click(pc.x, pc.y);
  await mark(); const sPt = await built();
  ok((await spec()).targets.height.ctl.length === 1 && /"ctl":\[\{"kind":"point"/.test(await script()), 'Point controller from the 2D view is written into the script');
  ok(sPt.z > sFlat.z + 20, 'Point controller raises the mesh ' + sFlat.z + ' -> ' + sPt.z);
  await page.keyboard.press('Escape');
  // select it with the select tool, change Center value on the Height tab
  await page.click('#pgcol [data-tab=height]'); const hh = await scr(60, 40); await page.mouse.click(hh.x, hh.y);
  const zHi = await zmax(); await mark(); await num('#pgcol [data-k=center]', 0.3); const sLo = await built();
  ok(Math.abs((await spec()).targets.height.ctl[0].v - 0.3) < 0.011 && sLo.z < zHi - 15, 'Height controller value 0.8 -> 0.3 lowers the mesh ' + zHi + ' -> ' + sLo.z);
  await mark(); await num('#pgcol [data-k=center]', 1); const sMax = await built();
  ok(sMax.z > sLo.z + 30, 'raising it again raises the mesh to ' + sMax.z);
  // Angle target changes the tilt of the tops (bounding box grows without touching Height)
  await page.click('#pgcol [data-tab=angle]'); await page.click('#pgcol [data-tool=point]'); const pa = await scr(-70, -50); await page.mouse.click(pa.x, pa.y); await page.keyboard.press('Escape');
  await mark(); const sAng = await built();
  ok(Math.abs(sAng.tl - sMax.tl) > 5 && !sAng.err && /"angle":\{"on":true/.test(await script()), 'Angle controller tilts tops (top spread ' + Math.round(sMax.tl) + ' -> ' + Math.round(sAng.tl) + ')');
  // underside through-holes use perf()
  await page.click('#pgcol [data-tab=height]');
  await mark(); await page.click('#pgcol [data-k=holes] .knob'); const sHole = await built();
  ok(/perf\(c,/.test(await script()) && sHole.holes > 20 && sAng.holes === 0 && !sHole.err, 'Through-holes switch the loop to perf(): pieces with holes ' + sAng.holes + ' -> ' + sHole.holes);
  await mark(); await page.click('#pgcol [data-k=holes] .knob'); await built();
  await page.click('#vw3d'); await page.waitForTimeout(400);
  ok(await page.evaluate(() => window.__view() === '3d' && document.getElementById('pg2d').hidden), 'back to 3D');

  // ---- undo (panel history, then the Generator's own history)
  const modeNow = (await spec()).mode;
  await mark(); await setMode('voronoi'); await built();
  ok((await spec()).mode === 'voronoi', 'mode voronoi');
  await page.focus('#pgcol [data-act=mode]'); await mark(); await page.keyboard.press('Control+z'); await built();
  ok((await spec()).mode === modeNow && new RegExp('"mode":"' + modeNow + '"').test(await script()), 'Ctrl+Z in the panel undoes once (mode ' + modeNow + ' again, script too)');
  await mark(); await page.keyboard.press('Control+Shift+z'); await built();
  ok((await spec()).mode === 'voronoi', 'redo reapplies');
  await page.waitForTimeout(1500); await page.click('#undo'); await page.waitForTimeout(1200);
  const um = (/"mode":"(\w+)"/.exec(await script()) || [])[1];
  ok(um !== 'voronoi' && (await spec()).mode === um, 'Generator undo button changes the script and the panel follows (mode ' + um + ')');

  // ---- script edits flow back to the panel (textarea, sliders)
  await page.evaluate(() => { const t = window.__paragami.code; t.value = t.value.replace(/let pseed\s*= \d+/, 'let pseed  = 77'); });
  await page.waitForTimeout(700);
  ok((await spec()).seed === 77, 'editing the Pattern seed slider line updates the panel seed');
  const noteSc = await script();
  await page.evaluate(() => { const t = window.__paragami.code; const l = t.value.split('\n'); const i = l.findIndex(x => x.startsWith('// @pattern ')); const o = JSON.parse(l[i].slice(11)); o.style.size = 11; l[i] = '// @pattern ' + JSON.stringify(o); t.value = l.join('\n'); t.dispatchEvent(new Event('input')); });
  await page.waitForTimeout(900);
  ok((await spec()).style.size === 11, 'typing into the @pattern line updates the panel (point size 11)');
  ok(noteSc.length > 0, 'script text readable');

  // ---- Board size from the panel (Canvas Settings) writes the Width slider
  await mark(); await num('#pgcol [data-k=width]', 400); await built();
  ok(/let width\s+= 400/.test(await script()), 'Canvas Settings width writes the script');
  ok(await page.evaluate(() => document.querySelector('input[type=number][data-p=width]').value) === '400', '... and the Generator Width slider');
  await mark(); await num('#pgcol [data-k=width]', 300); await built();

  // ---- Fluidity and Variation targets change the tops/heights (each with its own controller)
  for (const tab of ['fluidity', 'variation']) {
    const a = await stat(); await page.click('#pgcol [data-tab=' + tab + ']'); await page.click('#pgcol [data-tool=point]');
    await page.evaluate(() => document.querySelector('#pg2d').dispatchEvent(new Event('x'))); await page.click('#vw2d'); await page.waitForTimeout(300);
    const pp = await scr(-30, 20); await mark(); await page.mouse.click(pp.x, pp.y); const b = await built(); await page.keyboard.press('Escape');
    ok(Math.abs(b.sz - a.sz) > 1 && !b.err && (await spec()).targets[tab].on && (await spec()).targets[tab].ctl.length === 1, tab + ' controller changes the mesh (sum z ' + Math.round(a.sz) + ' -> ' + Math.round(b.sz) + ')');
    await page.click('#vw3d'); await page.waitForTimeout(200);
  }
  await page.click('#pgcol [data-tab=height]');

  // ---- 6000-piece cap: a layout far past the cap is clamped by the engine and builds without error
  await mark(); await page.evaluate(() => { const P = window.__paragami, sp = PG.parse(P.code.value); sp.mode = 'array'; sp.p = Object.assign(PG.defaults('array').p, { xSpacing: 4, zSpacing: 4 });
    P.setScript(PG.script(sp, P.code.value).replace(/let width\s+= \d+/, 'let width  = 600').replace(/let height\s+= \d+/, 'let height = 600')); });
  const sCap = await built();
  const clamped = await page.evaluate(() => PG.cells(window.__pgpanel.getSpec(), 600, 600).clamped === true);
  ok(clamped && sCap.n <= 6000 && sCap.n > 1000 && !sCap.err, '4 mm array on a 600 mm board is clamped by the engine and builds within 6000 pieces: ' + sCap.n + ' pieces, err "' + sCap.err + '"');
  await mark(); await page.evaluate(() => { const P = window.__paragami; P.setScript(P.code.value.replace(/let width\s+= \d+/, 'let width  = 300').replace(/let height\s+= \d+/, 'let height = 300')); }); await built();

  // ---- Non-rectangular board: PG.cellsFor trims through __keep
  await page.evaluate(() => { const t = window.__paragami.code; t.value = t.value.replace('let boardShape = "rectangle"', 'let boardShape = "circle"'); t.dispatchEvent(new Event('input')); });
  await mark(); const sCirc = await built();
  ok(sCirc.n > 30 && !sCirc.err, 'circle board builds ' + sCirc.n + ' pieces through cellsFor/__keep');
  await page.evaluate(() => { const t = window.__paragami.code; t.value = t.value.replace('let boardShape = "circle"', 'let boardShape = "rectangle"'); t.dispatchEvent(new Event('input')); });
  await mark(); await built();

  // ---- seed / presets do not break the loop; Live sync off decouples
  await page.click('#livebtn'); await page.waitForTimeout(100);
  const before = await script(); await setMode('hex'); await page.waitForTimeout(700);
  ok((await script()) === before && !/"mode":"hex"/.test(await script()), 'Live sync off: panel edits do not touch the script');
  await page.click('#livebtn'); await page.waitForTimeout(700);
  ok(await page.evaluate(() => document.getElementById('livebtn').getAttribute('aria-pressed')) === 'true', 'Live sync back on');
  await mark(); await setMode('array'); await built();

  // ---- another design: empty state; back to Pattern restores
  await page.evaluate(() => window.__paragami.load('Ripple')); await page.waitForTimeout(1200);
  ok(await page.evaluate(() => { const e = document.querySelector('#pgcol .pgp-empty'); return !!e && !e.hidden && /No pattern in this design/.test(e.textContent) && !!e.querySelector('[data-act=create]'); }), 'a design without @pattern shows the empty state with Create pattern design');
  ok(await page.evaluate(() => [...document.querySelectorAll('#pgcol .pgp-sec:not(.pgx)')].every(s => s.offsetParent === null) && [...document.querySelectorAll('#pgcol .pgx')].every(s => s.offsetParent !== null)), 'pattern sections hidden in the empty state; Effects and Print stay');
  await page.screenshot({ path: path.join(SHOTS, 'int_empty_dark.png') });
  // a design is progressive: Create adds the pattern after it, and panel edits rewrite only the pattern block
  const rip = (await script()).replace(/\s*$/, ''), z0 = (await stat()).sz; await mark(); await page.click('#pgcol [data-act=create]'); const z1 = (await built()).sz;
  ok(Math.abs(z1 - z0) > 1, 'the pattern drives the design\'s own pieces: Ripple heights change (' + z0.toFixed(0) + ' -> ' + z1.toFixed(0) + ')');
  const sa = await script();
  ok(sa.startsWith(rip) && /@pattern \{/.test(sa) && await page.evaluate(() => document.getElementById('pname').textContent) === 'Ripple', 'Create pattern design adds the pattern after the design: Ripple kept byte for byte, name kept');
  await page.evaluate(() => { const P = window.__paragami; P.setScript(P.code.value + '// my later work\nlet mine = 1;\n'); }); await page.waitForTimeout(1500);
  await mark(); await setMode('kagome'); const z2 = (await built()).sz;
  ok(Math.abs(z2 - z1) > 1, 'a pattern edit drives the design\'s pieces again (' + z1.toFixed(0) + ' -> ' + z2.toFixed(0) + ')');
  const sb = await script();
  ok(sb.startsWith(rip) && /\/\/ my later work\nlet mine = 1;\n$/.test(sb) && /"mode":"kagome"/.test(sb) && (sb.match(/^const pspec = /gm) || []).length === 1, 'a panel edit rewrites only the pattern block: the design above and the work below are kept');
  // the pattern fills only the board the design leaves free (Fin ring covers ~15%): more pieces, none on top of the design's
  await page.evaluate(() => window.__paragami.load('Fin ring')); await page.waitForTimeout(1500); const nf = (await stat()).n;
  await mark(); await page.click('#pgcol [data-act=create]'); const sf = await built();
  ok(sf.n > nf && !sf.err, 'Create on Fin ring adds pattern pieces around the design (' + nf + ' -> ' + sf.n + ')');
  // the pattern's lean (Angle target) reaches the design's own pieces too. Terrain is block()s without a top flow (a top flow keeps every top on its one
  // wave), so their lean shows as top slope (stat().tl)
  await page.evaluate(() => window.__paragami.load('Terrain')); await page.waitForTimeout(1500); await mark(); await page.click('#pgcol [data-act=create]'); const l0 = (await built()).tl;
  await mark(); await page.evaluate(() => { const P = window.__paragami, sp = PG.parse(P.code.value); sp.targets.angle.on = true; sp.targets.angle.min = 20; sp.targets.angle.max = 30; P.setScript(PG.script(sp, P.code.value)); });
  const s3 = await built(); ok(s3.tl > l0 + 50 && !s3.err, 'the pattern lean tilts the design\'s own blocks (Terrain, summed top rise ' + l0.toFixed(0) + ' -> ' + s3.tl.toFixed(0) + ' mm)');
  await page.evaluate(() => window.__paragami.load('Fin ring')); await page.waitForTimeout(1500); await mark(); await page.click('#pgcol [data-act=create]'); await built();
  // picking another design is undoable: one Undo gives the work back under its own name
  await page.waitForTimeout(800); await page.evaluate(() => window.__paragami.load('Sunburst')); await page.waitForTimeout(1500);
  await page.evaluate(() => document.getElementById('undo').click()); await page.waitForTimeout(1500);
  ok(/@pattern \{/.test(await script()) && /Fin ring/.test(await script()) && await page.evaluate(() => document.getElementById('pname').textContent) === 'Fin ring', 'Undo after a gallery pick restores the design with its pattern and its name');
  await page.evaluate(() => window.__paragami.load('Ripple')); await page.waitForTimeout(1000);
  await page.evaluate(() => window.__paragami.load('Pattern')); await page.waitForTimeout(1200);
  ok(await page.evaluate(() => !!window.__pgpanel.getSpec() && document.querySelectorAll('#pgcol .pgp-sec').length === 8 && [...document.querySelectorAll('#pgcol .pgp-sec')].some(s => s.offsetParent !== null)), 'switching back to Pattern restores the panel');

  // ---- reload persists
  await mark(); await setMode('poisson'); await built(); await page.waitForTimeout(1200);
  await page.reload(); await page.waitForFunction(() => window.__paragami && window.__paragami.data && !document.getElementById('busy').textContent, null, { timeout: 25000 }); await page.waitForTimeout(800);
  ok((await spec()) && (await spec()).mode === 'poisson' && /"mode":"poisson"/.test(await script()), 'reload restores the last script and panel (poisson)');
  ok(clean(errors).length === 0, 'no page errors in the whole session ' + JSON.stringify(clean(errors)));

  // ---- screenshots (dark / light), responsive stacking
  await mark(); await setMode('array'); await built();
  ok(!/3D preview could not load/.test(await page.evaluate(() => document.body.innerText)), '3D renders (three.js is served from node_modules by pw_helper; offline without it the pane says "3D preview could not load")');
  await page.screenshot({ path: path.join(SHOTS, 'int_3d_dark.png') });
  await page.evaluate(() => window.pgTheme('light')); await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(SHOTS, 'int_3d_light.png') });
  await page.click('#vw2d'); await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(SHOTS, 'int_2d_light.png') });
  await page.click('#vw3d'); await page.evaluate(() => window.pgTheme('blender'));
  for (const [w, h] of [[1000, 800], [700, 900]]) {
    await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(900);
    const g = await page.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); const v = r('#view'), p = r('#pgcol'); return { vy: v.bottom, py: p.top, pw: p.width, sw: document.documentElement.scrollWidth, secs: [...document.querySelectorAll('#pgcol .pgp-sec')].filter(s => s.getBoundingClientRect().width > 100).length }; });
    ok(g.py >= g.vy - 2 && g.pw >= w - 4 && g.sw <= w + 1 && g.secs === 8, 'stacked at ' + w + ': panel below the viewport, full width, eight sections (six pattern + Effects + Print), no overflow ' + JSON.stringify(g));
    await page.screenshot({ path: path.join(SHOTS, 'int_resp_' + w + '.png') });
    await page.click('#vw2d'); await page.waitForTimeout(500);
    ok(await page.evaluate(() => { const c = document.querySelector('#pg2d .pgp-cv').getBoundingClientRect(); return c.width > 200 && c.height > 100; }), '2D canvas sized at ' + w);
    await page.click('#vw3d');
  }
  // Rule 1 (fill the board): a Boundary never removes cells, for every method; the 2D editor marks exactly the cells the 3D script gives the design
  await page.setViewportSize({ width: 1500, height: 900 }); await mark(); await page.evaluate(() => window.__paragami.load('Pattern')); await built();
  const nFull = await page.evaluate(() => window.__paragami.data.blocks.length), base0 = await script();
  const setText = async t => { await mark(); await page.evaluate(t => window.__paragami.setScript(t), t); return built(); };
  const inCount = () => page.evaluate(() => { const t = window.__paragami.code.value, sp = PG.parse(t), W = +/let width\s*=\s*([\d.]+)/.exec(t)[1], H = +/let height\s*=\s*([\d.]+)/.exec(t)[1], pin = PG.inBoundary(sp, W, H);
    return PG.cellsFor(PG.fillSpec(sp), W, H).filter(c => pin(c) && !c.bg).length; });
  const cnt = {};
  for (const bt of ['circle', 'rrect']) for (const me of ['center', 'area', 'clip']) {
    const r = await setText(base0.replace('"boundary":{"type":"none","method":"center"', '"boundary":{"type":"' + bt + '","method":"' + me + '"').replace(/"scale":1,/, '"scale":0.5,'));
    ok(r.n === nFull, 'Rule 1: Boundary ' + bt + '/' + me + ' at half scale keeps all ' + nFull + ' cells (got ' + r.n + ')');
    await page.click('#vw2d'); await page.waitForTimeout(600);
    const shown = +(/^Points: (\d+)/.exec(await page.textContent('#pg2d .pgp-readout')) || [])[1], want = await inCount(); cnt[bt + me] = want;
    ok(shown === want && want > 0, '2D editor marks the same cells as 3D for ' + bt + '/' + me + ': ' + shown + ' vs ' + want);
    await page.click('#vw3d');
  }
  ok(cnt.circlearea < cnt.circlecenter && cnt.circlecenter < cnt.circleclip, 'Boundary method changes the result: area ' + cnt.circlearea + ' < center ' + cnt.circlecenter + ' < clip ' + cnt.circleclip);
  // Rule 1 with Effects: the fill mask lowers blocks, it never removes them
  await setText(base0);
  await mark(); await page.evaluate(() => { const c = window.__paragami.code; c.value = c.value + '\n// effects: {"mask":{"on":true,"fill":0.3}}'; c.dispatchEvent(new Event('input')); });
  let r = await built();
  ok(r.n === nFull && !/\/\/ effects:/.test(await script()), 'Rule 1: Effects fill mask at 30 % keeps all ' + nFull + ' blocks (got ' + r.n + ')');
  await mark(); await page.evaluate(() => { const c = window.__paragami.code; c.value = c.value + '\n// effects: {}'; c.dispatchEvent(new Event('input')); }); await built();
  // Old saved Pattern designs: the loop from before Rule 1 / Rule 2 is replaced on load, slider lines kept
  const old = base0.slice(0, base0.search(/^const pspec = /m)).replace(/let rise\s*=\s*\d+/, 'let rise   = 33') + 'const pspec = Object.assign(' + JSON.stringify(await page.evaluate(() => PG.parse(window.__paragami.code.value))) + ', { seed: pseed });\nconst pfield = PG.sample(pspec, width, height);\nfor (const c of PG.cellsFor(pspec, width, height)) {\n  const s = pfield.at(c);\n  block(c, { h: base + rise * s.h, top, gap, tilt: s.tilt, group: bands(s.h, colours) });\n}\n';
  r = await setText(old); const mg = await script();
  ok(/if \(!pin\(c\)\)/.test(mg) && /round: /.test(mg) && /let rise\s*=\s*33/.test(mg) && r.n === nFull, 'old saved Pattern script gets the current loop on load, sliders kept (' + r.n + ' blocks)');
  // Rule 2 (no sharp corners): every footprint is rounded, 2.5 mm in Organic modes and 0.8 mm elsewhere (slivers such as Cracks and Polar bricks are blunted)
  const ids = await page.evaluate(() => PG.MODES.map(m => m.id)); let worst = [180, ''];
  for (const id of ids) {
    await mark(); await page.evaluate(i => { const P = window.__paragami; P.setScript(PG.script(PG.defaults(i), P.code.value)); }, id);
    await page.waitForFunction(() => window.__paragami.data !== window.__prev && !document.getElementById('busy').textContent, null, { timeout: 90000 });
    const q = await page.evaluate(() => ({ n: window.__paragami.data.blocks.length, sharp: window.__paragami.data.sharp }));
    if (!(q.n > 0 && q.sharp >= 120)) ok(false, 'Rule 2: ' + id + ' sharpest corner ' + q.sharp + ' deg (need >= 120), ' + q.n + ' blocks');
    if (q.sharp < worst[0]) worst = [q.sharp, id];
  }
  ok(worst[0] >= 120, 'Rule 2: all ' + ids.length + ' modes rounded; sharpest corner ' + worst[0] + ' deg (' + worst[1] + ')');
  // Rule 1 (fill the board): edge slivers join a neighbour or give up their seed, so the pieces cover the outline (ref: sampled inBoard area, ~99.96 % on a circle)
  const cov = async src => {
    await page.evaluate(t => window.__paragami.setScript(t), 'let width = 300; let height = 300;\n' + src + '\nlet n = 0, a = 0; for (const c of C) { const p = c.poly; let s = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; s += p[i][0] * q[1] - q[0] * p[i][1]; } a += Math.abs(s) / 2; n++; }\nlet ref = 0; for (let x = -149.875; x < 150; x += 0.25) for (let y = -149.875; y < 150; y += 0.25) if (inBoard(x, y)) ref += 0.0625;\nthrow new Error(\'COV \' + (a / ref * 100).toFixed(3));');
    await page.waitForTimeout(150); await page.waitForFunction(() => !document.getElementById('busy').textContent, null, { timeout: 90000 }); await page.waitForTimeout(100);
    const m = (await page.textContent('#err')).match(/COV ([\d.]+)/); return m ? +m[1] : -1;
  };
  for (const [b, src, min] of [['rectangle', "const C = grid('hex', width, height, 24);", 99.99], ['circle', "const C = grid('hex', width, height, 24);", 99.9], ['heart', "const C = grid('quad', width, height, 24);", 99.5],
    ['rectangle', "const C = PG.cellsFor(PG.defaults('rhombille'), width, height);", 99.99], ['circle', "const C = PG.cellsFor(PG.defaults('rhombille'), width, height);", 99.9], ['circle', "const C = PG.cellsFor(PG.defaults('turing'), width, height);", 99.9], ['heart', "const C = PG.cellsFor(PG.defaults('blobs'), width, height);", 99.5]]) {
    const c = await cov("board('" + b + "');\n" + src); ok(c >= min, 'Rule 1: ' + src.match(/'(\w+)'/)[1] + ' on ' + b + ' covers ' + c + ' % of the board (need >= ' + min + ')');
  }
  console.log('screenshots: ' + SHOTS); console.log(fails ? 'FAILURES: ' + fails : 'ALL OK');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
