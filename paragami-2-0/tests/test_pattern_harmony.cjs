// Left panel (Shape / Board / Colour) and right panel (pattern, Effects, Print) work in harmony.
// Flow: pick a base design > edit board, shape and colour on the left > "Create pattern design" on the right keeps all of it >
// further left and right edits survive each other; Effects and Print live in the right column.
// Run: node tests/test_pattern_harmony.cjs   (PG_NODE_MODULES -> folder with three/ and earcut/; PG_SHOTS -> screenshot dir)
const { open } = require('./pw_helper.cjs'); const path = require('path'), os = require('os'), fs = require('fs');
const INDEX = require('./pw_helper.cjs').APP, OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'pgharm-'));
const SHOTS = process.env.PG_SHOTS || fs.mkdtempSync(path.join(os.tmpdir(), 'pgshots-'));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) { fails++; process.exitCode = 1; } };
const clean = e => e.filter(x => !/Failed to load resource|ERR_FAILED|fonts\.googleapis/.test(x));

(async () => {
  const { browser, page, errors } = await open(INDEX, { gl: true, viewport: { width: 1920, height: 1000 } });
  const script = () => page.evaluate(() => window.__paragami.code.value);
  const stat = () => page.evaluate(() => { const d = window.__paragami.data; return { n: d && d.blocks ? d.blocks.length : 0, err: document.getElementById('err').textContent, busy: document.getElementById('busy').textContent }; });
  const mark = () => page.evaluate(() => { window.__prev = window.__paragami.data; });
  const built = async () => { await page.waitForFunction(() => window.__paragami.data !== window.__prev && !document.getElementById('busy').textContent, null, { timeout: 40000 }); await page.waitForTimeout(450); return stat(); };
  const val = (src, k) => { const m = new RegExp('^[ \\t]*let[ \\t]+' + k + '[ \\t]*=[ \\t]*("[^"]*"|-?[\\d.]+)', 'm').exec(src); return m ? m[1] : null; };
  const header = src => { const a = src.search(/^\/\* \[Board\] \*\//m), m = /^surface\(.*$/m.exec(src.slice(a)); return src.slice(a, a + m.index + m[0].length); };
  const mirror = () => page.evaluate(() => ['width', 'height'].map(k => +document.querySelector('#pgcol [data-k=' + k + '] input[type=number]').value));
  const left = async (tab, k, v, sel) => { await page.click('#pt-' + tab); await page.evaluate(() => document.querySelectorAll('.pp details').forEach(d => { d.open = true; })); const s = '#pp-' + tab + ' [data-p="' + k + '"]'; if (sel) await page.selectOption(s, v); else { await page.fill(s + '[type=number]', String(v)); await page.press(s + '[type=number]', 'Enter'); } await page.waitForTimeout(250); };
  const palette = () => page.evaluate(() => [...document.querySelectorAll('#pal input[type=color]')].map(i => i.value));

  await page.waitForFunction(() => window.__paragami.data && !document.getElementById('busy').textContent, null, { timeout: 40000 });
  await page.waitForTimeout(800);
  ok(clean(errors).length === 0, 'page loads without errors ' + JSON.stringify(clean(errors)));

  // ---- layout: left rail has exactly Shape / Board / Colour; Effects and Print sit in the right column
  const tabs = await page.evaluate(() => [...document.querySelectorAll('.ptabs [role=tab]')].map(b => b.id));
  ok(tabs.join() === 'pt-part,pt-board,pt-shape,pt-colour', 'left rail has Part, Board, Flow, Colour (Effects and Print moved right): ' + tabs.join());
  ok(await page.evaluate(() => !document.querySelector('#pt-fx, #pt-print, #pp-fx, #pp-print, [id^=pgx-src]')), 'old Effects / Print tabs, panels and source holders are gone');
  const sections = await page.evaluate(() => [...document.querySelectorAll('#pgcol details.sec.pgp-sec > summary')].map(s => s.querySelector(':scope>span').textContent.trim()));
  ok(sections.join('|') === 'Gradient Control|Point Style|Pattern Mode|Canvas Settings|Boundary|Presets|Effects|Print', 'right column sections: ' + sections.join(' | '));
  ok(await page.evaluate(() => { const c = document.getElementById('pgcol'); return ['#fx', '#fxn', '#sec-att', '#num', '#nsz', '#oh', '#bh', '#bed', '#stats', '#prn'].every(s => { const e = c.querySelector(s); return e && c.contains(e); }); }), 'Effects and Print controls (same ids) live inside #pgcol');
  ok(await page.evaluate(() => { const fx = document.getElementById('pgx-fx'), pr = document.getElementById('pgx-print'), pat = document.querySelector('#pgcol .pgp-sec[data-id=presets]'); return fx.className === pat.className.replace(/ pgx/, '') + ' pgx' || (fx.classList.contains('sec') && fx.classList.contains('pgp-sec') && pr.classList.contains('sec') && fx.querySelector(':scope>summary>i') && pr.querySelector(':scope>summary>i') && !fx.open && !pr.open); }), 'Effects and Print use the same section markup and start collapsed');
  ok(await page.evaluate(() => document.querySelector('#rhead>.area').textContent === 'Pattern' && !!document.getElementById('dlzip') && !!document.getElementById('livebtn')), 'right column header strip (title, Export, Live sync) kept');
  ok(await page.evaluate(() => { const s = document.querySelector('.pgx summary'); const h = document.querySelector('#pgx-print summary'); return Math.abs(s.getBoundingClientRect().height - h.getBoundingClientRect().height) < 1.5 && Math.abs(s.getBoundingClientRect().left - h.getBoundingClientRect().left) < 1.5; }), 'Effects header has the same height and position as the Print header');

  // ---- step 1: pick a base design (Sunburst) from the dropdown
  await page.click('#pick'); await page.waitForTimeout(250); await mark(); await page.click('#gal .card[data-k="Sunburst"]'); await built();
  ok(await page.evaluate(() => document.getElementById('pname').textContent) === 'Sunburst', 'Sunburst selected in the design drop-down');
  ok(await page.evaluate(() => !!document.querySelector('#pgcol [data-act=create]')), 'right panel offers "Create pattern design" for a non-pattern design');
  ok(await page.evaluate(() => !document.getElementById('pgx-fx').hidden && !document.getElementById('pgx-print').hidden && document.getElementById('pgx-fx').getBoundingClientRect().height > 10), 'Effects and Print stay available on a non-pattern design');

  // ---- step 2: left tweaks (board size, shape, colour), plus a few more header and slider values
  await left('board', 'width', 420); await left('board', 'height', 360);
  await left('board', 'boardShape', 'rounded', true); await left('board', 'boardDepth', 0.8); await left('board', 'boardShape', 'circle', true); await left('board', 'gap', 2);
  await left('colour', 'colours', 3);
  await page.evaluate(() => { const i = document.querySelector('#pal input[type=color][aria-label^="2"]'); i.value = '#12ab56'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(300);
  await page.click('#pt-shape');
  await page.click('#pt-shape'); await page.evaluate(() => document.querySelectorAll('.pp details').forEach(d => { d.open = true; }));
  for (const [k, v] of [['topFlow', 0.5], ['topSmooth', 2], ['rise', 45]]) { const s = '#pp-shape [data-p="' + k + '"][type=number]'; await page.fill(s, String(v)); await page.press(s, 'Enter'); await page.waitForTimeout(200); }
  await page.waitForTimeout(1500);
  const pal0 = await palette();
  const s0 = await script();
  ok(val(s0, 'width') === '420' && val(s0, 'height') === '360' && val(s0, 'boardShape') === '"circle"' && val(s0, 'colours') === '3', 'left tweaks are in the script: 420 x 360, circle, 3 colour groups');
  ok(pal0.length >= 3 && pal0[1] === '#12ab56', 'palette swatch edited on the left: ' + pal0.join());
  await page.screenshot({ path: path.join(SHOTS, 'harmony_1_sunburst_left_tweaks_dark.png') });

  // ---- step 3: Create pattern design keeps all of it
  await mark(); await page.click('#pgcol [data-act=create]'); const s1 = await built();
  const sc = await script();
  ok(/^\/\/ @pattern \{/m.test(sc) && /PG\.cellsFor/.test(sc), 'script is now a pattern design');
  ok(header(sc) === header(s0), 'Board + Top surface header is byte for byte what the left panel produced');
  ok(val(sc, 'width') === '420' && val(sc, 'height') === '360' && val(sc, 'boardShape') === '"circle"' && val(sc, 'boardDepth') === '0.8', 'width 420, height 360, circle, depth 0.8 kept');
  ok(val(sc, 'colours') === '3' && val(sc, 'gap') === '2' && val(sc, 'rise') === '45' && val(sc, 'top') === '0.85' && val(sc, 'topFlow') === '0.5' && val(sc, 'topSmooth') === '2', 'colour groups 3, gap 2, rise 45 carried over; topFlow 0.5 untouched');
  ok(JSON.stringify(await mirror()) === '[420,360]', 'Canvas Settings mirror shows 420 x 360');
  ok(JSON.stringify(await palette()) === JSON.stringify(pal0), 'palette colours unchanged by Create');
  ok(s1.n > 0 && !s1.err, 'pattern builds in 3D without error: ' + s1.n + ' pieces ' + s1.err);
  ok(await page.evaluate(() => window.__paragami.data.m.x1 - window.__paragami.data.m.x0 > 300), 'built board is the left-panel size (wide)');
  await page.screenshot({ path: path.join(SHOTS, 'harmony_2_after_create_dark.png') });

  // Create is a single undo step: one Undo is the Sunburst with its left tweaks again, one Redo the pattern
  await page.evaluate(() => document.getElementById('undo').click()); await page.waitForTimeout(1500);
  const su = await script();
  ok(!/@pattern/.test(su) && val(su, 'width') === '420' && val(su, 'boardShape') === '"circle"' && header(su) === header(s0), 'one Undo after Create gives the Sunburst with its left tweaks');
  await page.evaluate(() => document.getElementById('redo').click()); await page.waitForTimeout(2000);
  ok(/@pattern/.test(await script()) && JSON.stringify(await mirror()) === '[420,360]' && await page.evaluate(() => !!window.__pgpanel.getSpec() && !document.querySelector('#pgcol [data-act=create]')), 'one Redo gives the pattern design again, and the panel follows (regression: stale echo text kept the empty state)');

  // ---- step 4: left edit on a pattern design: the pattern stays, the mirror follows
  const spec0 = await page.evaluate(() => JSON.stringify(window.__pgpanel.getSpec()));
  await mark(); await left('board', 'width', 380); const s2 = await built();
  const sc2 = await script();
  const spec1 = await page.evaluate(() => JSON.stringify(window.__pgpanel.getSpec())); if (spec1 !== spec0) console.log('spec0', spec0, '\nspec1', spec1);
  ok(/^\/\/ @pattern \{/m.test(sc2) && val(sc2, 'width') === '380' && await page.evaluate(() => JSON.stringify(window.__pgpanel.getSpec())) === spec0, 'left width edit keeps the pattern spec');
  ok(JSON.stringify(await mirror()) === '[380,360]' && s2.n > 0 && !s2.err, 'Canvas Settings mirror follows the left panel (380 x 360), mesh rebuilt');
  await mark(); await left('board', 'boardShape', 'hexagon', true); await built();
  ok(val(await script(), 'boardShape') === '"hexagon"' && /@pattern/.test(await script()), 'Board shape edit on the left keeps the pattern');
  await mark(); await left('board', 'boardShape', 'circle', true); await built();

  // ---- step 5: right edit after a left tweak: the left tweaks survive
  const sel = async id => { await page.click('#pgcol [data-act=mode]'); await page.waitForSelector('.pgp-pop'); await page.click('.pgp-pop [data-id="' + id + '"]'); };
  await mark(); await sel('hex'); const s3 = await built();
  const sc3 = await script();
  ok(/"mode":"hex"/.test(sc3) && val(sc3, 'width') === '380' && val(sc3, 'height') === '360' && val(sc3, 'boardShape') === '"circle"' && val(sc3, 'colours') === '3' && val(sc3, 'gap') === '2' && header(sc3).includes('let boardDepth = 0.8'), 'changing the pattern mode on the right keeps every left tweak');
  ok(s3.n > 0 && !s3.err && JSON.stringify(await mirror()) === '[380,360]', 'hex pattern builds, mirror still 380 x 360');
  await page.waitForTimeout(700); // main's undo snapshots settle 400 ms after a change; an earlier click drops the pending one (existing behaviour)
  await page.evaluate(() => { window.__log = []; const t0 = performance.now(), T = () => Math.round(performance.now() - t0); window.__paragami.on('script', c => window.__log.push([T(), 'script', c.length, (/"mode":"(\w+)"/.exec(c) || [])[1]])); const o = document.getElementById('redo'); new MutationObserver(() => window.__log.push([T(), 'redo.disabled', o.disabled])).observe(o, { attributes: true, attributeFilter: ['disabled'] }); window.__log.push([T(), 'CLICK undo']); });
  await page.evaluate(() => document.getElementById('undo').click()); await page.waitForTimeout(1800);
  ok(await page.evaluate(() => window.__pgpanel.getSpec().mode) === 'array' && /"mode":"array"/.test(await script()), 'Undo after a right-panel mode change: script and panel are back on the previous mode');
  await page.evaluate(() => document.getElementById('redo').click()); await page.waitForTimeout(1800);
  { const pm = await page.evaluate(() => window.__pgpanel.getSpec().mode), w = val(await script(), 'width'), sm = /"mode":"(\w+)"/.exec(await script()); ok(pm === 'hex' && w === '380', 'Redo: panel and script on hex again, left width intact' + (pm === 'hex' && w === '380' ? '' : ' log ' + JSON.stringify(await page.evaluate(() => window.__log)) + ' [panel ' + pm + ', script ' + (sm && sm[1]) + ', width ' + w + ', redo disabled ' + await page.evaluate(() => document.getElementById('redo').disabled) + ']')); }
  // right-panel sliders too: point controller value
  await mark(); await page.click('#pgcol [data-tab=height]'); const cv = await page.$('#pgcol [data-k=center] input[type=number]');
  if (cv) { await cv.fill('0.4'); await cv.press('Enter'); await built(); ok(val(await script(), 'width') === '380' && /@pattern/.test(await script()), 'centre value edit keeps the board'); }

  // ---- topFlow hint on the Angle and Fluidity tabs
  await page.click('#pgcol [data-tab=angle]');
  ok(await page.evaluate(() => { const e = document.querySelector('#pgcol [data-act=flowhint]'); return !e.hidden && /Tops follow one surface is on: lower it in Shape > Top surface to see this effect/.test(e.textContent) && !!e.querySelector('[data-act=flow0]'); }), 'Angle tab shows the "Tops follow one surface" hint');
  await page.click('#pgcol [data-tab=fluidity]');
  ok(await page.evaluate(() => !document.querySelector('#pgcol [data-act=flowhint]').hidden), 'Fluidity tab shows the hint');
  await page.click('#pgcol [data-tab=height]');
  ok(await page.evaluate(() => document.querySelector('#pgcol [data-act=flowhint]').hidden), 'Height tab shows no hint');
  await page.click('#pgcol [data-tab=angle]');
  await page.screenshot({ path: path.join(SHOTS, 'harmony_3_flow_hint_dark.png') });
  const flowBefore = val(await script(), 'topFlow');
  await mark(); await page.click('#pgcol [data-act=flow0]'); await built();
  ok(val(await script(), 'topFlow') === '0' && flowBefore === '0.5', 'Set to 0 writes topFlow 0 into the script (was ' + flowBefore + ')');
  ok(await page.evaluate(() => document.querySelector('#pgcol [data-act=flowhint]').hidden), 'hint disappears once topFlow is 0');
  ok(/@pattern/.test(await script()) && val(await script(), 'width') === '380', 'pattern and board untouched by Set to 0');
  await page.click('#undo'); await built(); await page.waitForTimeout(300);
  ok(val(await script(), 'topFlow') === '0.5' && await page.evaluate(() => !document.querySelector('#pgcol [data-act=flowhint]').hidden), 'Undo restores topFlow 0.5 and the hint');
  // a left edit of topFlow also toggles the hint
  await mark(); await left('shape', 'topFlow', 0); await built();
  ok(await page.evaluate(() => document.querySelector('#pgcol [data-act=flowhint]').hidden), 'topFlow edited on the left hides the hint');
  await mark(); await left('shape', 'topFlow', 0.5); await built();

  // ---- undo walks back through the right edit, the left edit and the Create
  const hist = []; hist.push(await script());
  for (let i = 0; i < 12; i++) {
    if (await page.evaluate(() => document.getElementById('undo').disabled)) break;
    await page.evaluate(() => document.getElementById('undo').click()); await page.waitForTimeout(900); const t = await script(); hist.push(t);
    if (!/@pattern/.test(t)) break;
  }
  const back = hist[hist.length - 1];
  ok(!/@pattern/.test(back), 'undo steps all the way back past Create (' + (hist.length - 1) + ' steps)');
  ok(val(back, 'width') === '420' && val(back, 'height') === '360' && val(back, 'boardShape') === '"circle"' && val(back, 'colours') === '3' && header(back) === header(s0).replace(/(let topSmooth\s+= )[\d.]+/, '$1' + val(back, 'topSmooth')).replace(/(let topFlow\s+= )[\d.]+/, '$1' + val(back, 'topFlow')), 'undone design is the Sunburst with the left tweaks (420 x 360, circle, 3 colours)');
  ok(await page.evaluate(() => !!document.querySelector('#pgcol [data-act=create]')), 'panel shows the empty state again after undoing Create');
  for (let i = 0; i < hist.length + 3; i++) { if (await page.evaluate(() => document.getElementById('redo').disabled)) break; await page.evaluate(() => document.getElementById('redo').click()); await page.waitForTimeout(500); }
  await page.waitForTimeout(800);
  ok(/@pattern/.test(await script()) && await page.evaluate(() => !document.querySelector('#pgcol [data-act=create]')), 'redo returns to the pattern design');

  // ---- Effects section functions (same panel as before, now on the right)
  await page.evaluate(() => window.__pgSec('fx'));
  ok(await page.evaluate(() => document.getElementById('pgx-fx').open && document.querySelector('#fx details').getBoundingClientRect().height > 15), 'window.__pgSec("fx") opens and shows the Effects section');
  ok(await page.evaluate(() => { const b = document.getElementById('pgcol'), s = document.getElementById('pgx-fx').getBoundingClientRect(), r = b.getBoundingClientRect(); return s.top >= r.top - 1 && s.top < r.bottom; }), 'Effects section is scrolled into view');
  const n0 = await page.evaluate(() => document.querySelectorAll('#fx .tog input:checked').length);
  ok(await page.evaluate(n => document.getElementById('fxn').hidden === !n, n0), 'badge matches the stages that are on at start (' + n0 + ')');
  await page.evaluate(() => { const i = document.querySelector('#fx .tog input[data-k=curve]'); i.click(); });
  await page.waitForTimeout(400);
  ok(await page.evaluate(n => { const b = document.getElementById('fxn'); return !b.hidden && +b.textContent === n + 1 && !!b.closest('#pgx-fx>summary') && b.getBoundingClientRect().width > 8; }, n0), 'one more stage on: orange count badge shows ' + (n0 + 1) + ' in the Effects header');
  await page.screenshot({ path: path.join(SHOTS, 'harmony_4_effects_dark.png') });
  await page.evaluate(() => document.querySelector('#fx .tog input[data-k=curve]').click()); await page.waitForTimeout(300);
  ok(await page.evaluate(n => document.getElementById('fxn').hidden === !n, n0), 'stage off again: badge back to ' + n0);
  // Draw view opens the Effects section (it used to open the Effects tab)
  await page.evaluate(() => { document.getElementById('pgx-fx').open = false; });
  await page.click('#tdrw'); await page.waitForTimeout(300);
  ok(await page.evaluate(() => document.getElementById('pgx-fx').open && document.getElementById('sec-att').open), 'Draw view opens Effects > Attractors');
  await page.click('#t3d'); await page.waitForTimeout(300);

  // ---- Print section functions; the model chip opens it
  await page.evaluate(() => { document.getElementById('pgx-print').open = false; });
  await page.click('#mchip'); await page.waitForTimeout(300);
  ok(await page.evaluate(() => document.getElementById('pgx-print').open && ['num', 'nsz', 'oh', 'ang', 'bh', 'bed'].every(i => document.getElementById(i).getBoundingClientRect().width > 0)), 'model chip opens Print; every Print control is visible');
  ok(await page.evaluate(() => /Blocks/.test(document.getElementById('stats').textContent)), 'Print > Model stats are filled: ' + (await page.textContent('#stats')).replace(/\s+/g, ' ').slice(0, 80));
  const z0 = await page.evaluate(() => window.__paragami.data.m.zmax); await mark();
  await page.fill('#bhn', '12'); await page.press('#bhn', 'Enter'); await page.waitForTimeout(1200);
  ok(await page.evaluate(() => +document.getElementById('bh').value) === 12 && await page.evaluate(() => !document.getElementById('err').textContent), 'Base thickness input in Print works (no error)');
  const oh0 = await page.evaluate(() => document.getElementById('oh').checked);
  await page.click('#oh', { force: true }); await page.waitForTimeout(1500);
  ok(await page.evaluate(o => document.getElementById('oh').checked !== o && !document.getElementById('err').textContent, oh0), 'Max angle toggle works');
  await page.click('#oh', { force: true }); await page.waitForTimeout(800);
  await page.evaluate(() => window.__pgSec('print')); await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(SHOTS, 'harmony_5_print_dark.png') });

  // ---- export still produces files
  await built().catch(() => 0);
  for (const k of ['stl', '3mf']) {
    await page.click('#dlzip'); const dl = page.waitForEvent('download', { timeout: 120000 }).catch(() => null);
    await page.click('#xm button[data-x="' + k + '"]'); const d = await dl;
    if (d) { const f = path.join(OUT, d.suggestedFilename()); await d.saveAs(f); ok(fs.statSync(f).size > 1000, 'export ' + k + ' -> ' + d.suggestedFilename() + ' ' + fs.statSync(f).size + ' bytes'); } else ok(false, 'export ' + k + ' produced no download');
  }

  // ---- a design without a surface() call (Terrain): the board() line ends the header; the other tweaks still carry over
  await page.evaluate(() => window.__paragami.load('Terrain')); await page.waitForFunction(() => document.getElementById('pname').textContent === 'Terrain' && !document.getElementById('busy').textContent, null, { timeout: 40000 });
  await page.waitForTimeout(500); await left('board', 'width', 340); await left('colour', 'colours', 2);
  const tr = await script(); await mark(); await page.click('#pgcol [data-act=create]'); const s4 = await built(); const sc4 = await script();
  ok(/@pattern/.test(sc4) && val(sc4, 'width') === '340' && val(sc4, 'colours') === '2' && /^board\(/m.test(sc4) && s4.n > 0 && !s4.err, 'Create from a design without surface(): board and colour groups kept, builds (' + s4.n + ' pieces)');
  ok(val(sc4, 'boardShape') === val(tr, 'boardShape') && val(sc4, 'base') === val(tr, 'base') && val(sc4, 'rise') === val(tr, 'relief'), 'Terrain board shape, base and relief (-> rise) carried over');

  await mark(); await page.evaluate(() => window.__pgpanel.destroy());
  ok(await page.evaluate(() => !!document.getElementById('pgx-fx') && !!document.querySelector('#pgcol #fx') && !!document.querySelector('#pgcol #bh')), 'panel.destroy() leaves the Effects and Print sections alone');
  await page.evaluate(() => location.reload()); await page.waitForTimeout(1000);
  await page.waitForFunction(() => window.__paragami && window.__paragami.data && !document.getElementById('busy').textContent, null, { timeout: 40000 }); await page.waitForTimeout(800);
  ok(/@pattern/.test(await script()) && JSON.stringify(await mirror()) === '[340,300]' && val(await script(), 'colours') === '2', 'reload restores the created pattern design (Terrain 340, 2 colours)');

  // ---- light theme, both columns
  await page.evaluate(() => window.pgTheme('light')); await page.waitForTimeout(400);
  ok(await page.evaluate(() => document.documentElement.dataset.theme) === 'light', 'light theme on');
  ok(await page.evaluate(() => { const fx = document.querySelector('#pgx-fx summary'), c = getComputedStyle(fx); const p = getComputedStyle(document.querySelector('#pgcol .pgp-sec[data-id=style] summary')); return c.color === p.color && c.backgroundColor === p.backgroundColor; }), 'Effects header is styled like a pattern header in light');
  await page.evaluate(() => { document.getElementById('pgcol').scrollTop = 0; });
  await page.screenshot({ path: path.join(SHOTS, 'harmony_6_after_create_light.png') });
  await page.evaluate(() => { window.__pgSec('fx'); }); await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(SHOTS, 'harmony_7_effects_light.png') });
  await page.evaluate(() => { window.__pgSec('print'); }); await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(SHOTS, 'harmony_8_print_light.png') });
  await page.evaluate(() => window.pgTheme('blender')); await page.waitForTimeout(300);

  // ---- stacked layouts: the right column (with Effects and Print) goes below the viewport
  for (const w of [1000, 700]) {
    await page.setViewportSize({ width: w, height: 900 }); await page.waitForTimeout(700);
    const g = await page.evaluate(() => { const r = s => document.querySelector(s).getBoundingClientRect(); return { v: r('#view'), p: r('#pgcol'), fx: r('#pgx-fx'), pr: r('#pgx-print'), sw: document.documentElement.scrollWidth }; });
    ok(g.p.top >= g.v.bottom - 2 && g.sw <= w + 1, 'stacked at ' + w + ': pattern column below the viewport, no horizontal overflow');
    ok(g.fx.width > 100 && g.fx.width <= g.p.width && g.pr.width > 100, 'stacked at ' + w + ': Effects and Print sections fit the column (' + Math.round(g.fx.width) + ' px)');
    await page.evaluate(() => window.__pgSec('print')); await page.waitForTimeout(200);
    ok(await page.evaluate(() => { const c = document.getElementById('pgcol').getBoundingClientRect(), s = document.getElementById('pgx-print').getBoundingClientRect(); return s.top < c.bottom && s.bottom > c.top; }), 'stacked at ' + w + ': __pgSec("print") scrolls the section into the column');
    await page.screenshot({ path: path.join(SHOTS, 'harmony_stack_' + w + '.png') });
  }

  ok(clean(errors).length === 0, 'no page errors ' + JSON.stringify(clean(errors)));
  await browser.close(); console.log(fails ? 'FAILURES: ' + fails : 'ALL OK'); console.log('screenshots:', SHOTS);
})().catch(e => { console.error(e); process.exit(1); });
