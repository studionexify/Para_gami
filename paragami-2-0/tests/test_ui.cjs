const { open } = require('./pw_helper.cjs'); const fs = require('fs');
const W = '/tmp/claude-0/s/332193745801/scratchpad/work/';
const file = process.argv[2] || (W + 'lab_new.html');
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  // 1) old-format saved recipe (no finish/cut/phase/tvar) must load
  {
    const { browser, page, errors } = await open(file);
    await page.waitForFunction(() => window.__p2 && window.__p2.data, null, { timeout: 30000 });
    const old = await page.evaluate(() => { const r = structuredClone(window.__p2.rec); delete r.finish; delete r.cut; delete r.space.phase; delete r.board.tvar; delete r.relief.inv; return r; });
    await page.evaluate(r => localStorage.setItem('p2-now', JSON.stringify({ rec: r, nm: 'old' })), old);
    await page.evaluate(r => localStorage.setItem('p2-lib', JSON.stringify([{ nm: 'oldlib', rec: r }])), old);
    await page.reload(); await page.waitForFunction(() => window.__p2 && window.__p2.data, null, { timeout: 30000 });
    ok(await page.evaluate(() => !!window.__p2.rec.cut && window.__p2.rec.cut.mode === 'blocks' && window.__p2.rec.finish.mode === 'none'), 'old p2-now recipe back-filled with finish/cut defaults');
    await page.evaluate(() => document.querySelector('#lib button').click()); await page.waitForTimeout(800);
    ok(await page.evaluate(() => !!window.__p2.rec.cut), 'old library recipe back-filled on Open');
    // import an old-style script
    const code = await page.evaluate(() => { const c = window.__p2.compile(window.__p2.rec, 'old'); return c.replace(/(\/\/ recipe: )(.*)/, (m, a, j) => { const o = JSON.parse(j); delete o.finish; delete o.cut; return a + JSON.stringify(o); }); });
    await page.evaluate(c => { document.querySelector('#imp').value = c; document.querySelector('#impb').click(); }, code); await page.waitForTimeout(800);
    ok(await page.evaluate(() => document.querySelector('#status').textContent) === 'Imported', 'old-format script imports');
    ok(errors.filter(e => !/ERR_FAILED/.test(e)).length === 0, 'no page errors during back-fill: ' + JSON.stringify(errors.filter(e => !/ERR_FAILED/.test(e))));
    await browser.close();
  }
  // 2) UI behaviours
  const { browser, page, errors } = await open(file);
  await page.waitForFunction(() => window.__p2 && window.__p2.data, null, { timeout: 30000 });
  await page.click('#pt-cut'); await page.waitForTimeout(200);
  const rows0 = await page.evaluate(() => [...document.querySelectorAll('#pp-cut .row[data-s=cut]')].filter(r => !r.classList.contains('off')).map(r => r.dataset.k));
  ok(JSON.stringify(rows0) === '["mode"]', 'Cut tab: only Output shown in blocks mode: ' + JSON.stringify(rows0));
  await page.selectOption('#pp-cut .row[data-k=mode] select', 'plate'); await page.waitForTimeout(1200);
  const st = await page.evaluate(() => ({ n: window.__p2.data.blocks.length, holed: window.__p2.data.blocks.filter(b => b.H).length }));
  ok(st.holed > 0, 'switching Output to plate makes holed pieces: ' + JSON.stringify(st));
  const rows1 = await page.evaluate(() => [...document.querySelectorAll('#pp-cut .row[data-s=cut]')].filter(r => !r.classList.contains('off')).map(r => r.dataset.k));
  ok(rows1.includes('hole') && rows1.includes('smin') && !rows1.includes('thr') && !rows1.includes('pts'), 'plate mode rows: ' + rows1.join(','));
  await page.selectOption('#pp-cut .row[data-k=hole] select', 'star'); await page.waitForTimeout(800);
  ok(await page.evaluate(() => [...document.querySelectorAll('#pp-cut .row[data-s=cut]')].some(r => r.dataset.k === 'pts' && !r.classList.contains('off'))), 'star points row appears for star holes');
  await page.screenshot({ path: W + 'shots/cut_tab.png' });
  await page.selectOption('#pp-cut .row[data-k=mode] select', 'knockout'); await page.waitForTimeout(1000);
  ok(await page.evaluate(() => window.__p2.data.blocks.every(b => !b.H) && window.__p2.data.blocks.length > 0), 'knockout mode removes cells and makes plain plates');
  await page.selectOption('#pp-cut .row[data-k=mode] select', 'web'); await page.waitForTimeout(1000);
  ok(await page.evaluate(() => window.__p2.data.blocks.some(b => b.H)), 'web mode makes holed pieces');
  // finish
  await page.click('#pt-layers'); await page.waitForTimeout(100);
  await page.evaluate(() => document.querySelector('#pp-layers details[data-k=finish] summary').click());
  await page.selectOption('#pp-layers .row[data-s=finish][data-k=mode] select', 'dither'); await page.waitForTimeout(1000);
  const fr = await page.evaluate(() => [...document.querySelectorAll('#pp-layers .row[data-s=finish]')].filter(r => !r.classList.contains('off')).map(r => r.dataset.k));
  ok(fr.join() === 'mode,pitch,ang,lv,pat', 'dither shows pitch/angle/levels/pattern only: ' + fr.join());
  // dice
  const s0 = await page.evaluate(() => window.__p2.rec.space.seed); await page.click('#dice'); await page.waitForTimeout(800);
  ok(await page.evaluate(s => window.__p2.rec.space.seed !== s, s0), 'reseed button changes the seed');
  // play
  await page.evaluate(() => document.querySelector('#pp-layers details[data-k=space] summary').click());
  const p0 = await page.evaluate(() => window.__p2.rec.space.phase); await page.click('#play'); await page.waitForTimeout(2500); await page.click('#play');
  const p1 = await page.evaluate(() => window.__p2.rec.space.phase);
  ok(p1 !== p0, 'play advances phase ' + p0 + ' -> ' + p1);
  // drawn pad
  await page.evaluate(() => { const r = structuredClone(window.__p2.rec); r.layers = [{ type: 'ctrl', w: 1, blend: 'add', on: true, p: { base: 0 }, els: [] }]; r.space.sym = 'none'; r.cut.mode = 'blocks'; r.finish.mode = 'none'; window.__p2.setRec(r, 'pad'); }); await page.waitForTimeout(800);
  const cv = await page.$('#pp-layers canvas'); await cv.scrollIntoViewIfNeeded(); const box = await cv.boundingBox(); console.log('padbox',JSON.stringify(box));
  await page.mouse.click(box.x + box.width * .3, box.y + box.height * .3); await page.waitForTimeout(300);
  await page.click('.padbar button:nth-child(2)'); await page.mouse.move(box.x + box.width*.15, box.y + box.height*.8); await page.mouse.down(); await page.mouse.move(box.x + box.width*.85, box.y + box.height*.3, { steps: 5 }); await page.mouse.up(); await page.waitForTimeout(300);
  const els = await page.evaluate(() => window.__p2.rec.layers[0].els.map(e => e.k)); ok(els.join() === 'point,line', 'pad: point and line drawn: ' + els.join());
  await page.waitForTimeout(2500);
  console.log(await page.evaluate(() => JSON.stringify(window.__p2.rec.layers[0].els)));
  console.log(await page.evaluate(() => JSON.stringify({n:window.__p2.data.blocks.length,hs:[...new Set(window.__p2.data.blocks.map(b => Math.round(b.tc[2])))]})));
  ok(await page.evaluate(() => new Set(window.__p2.data.blocks.map(b => Math.round(b.tc[2]))).size > 3), 'drawn controllers shape the relief');
  // photo layer + loader
  await page.evaluate(() => { const r = structuredClone(window.__p2.rec); r.layers = [{ type: 'photo', w: 1, blend: 'add', on: true, p: {} }]; window.__p2.setRec(r, 'photo'); }); await page.waitForTimeout(800);
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAFklEQVR4nGNgYPj/n4EBBhgZGBj+MyAAAD1qBAMT5hR2AAAAAElFTkSuQmCC', 'base64'); 
  await page.setInputFiles('#pp-layers .photo input[type=file]', W + 'tiny.png'); await page.waitForTimeout(1500);
  console.log(await page.evaluate(() => JSON.stringify({a:typeof window.__imgJSON, b:(localStorage.getItem('paragami-photo')||'').slice(0,60)})));
  ok(await page.evaluate(() => !!(window.__imgJSON||localStorage.getItem('paragami-photo'))), 'photo loader stores the image');
  ok(errors.filter(e => !/ERR_FAILED/.test(e)).length === 0, 'no page errors in UI session: ' + JSON.stringify(errors.filter(e => !/ERR_FAILED/.test(e))));
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
