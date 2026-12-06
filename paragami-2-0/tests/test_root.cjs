const MN=async(page,m,i)=>{await page.click('#menus .mn:nth-child('+m+') .mb');await page.click('#menus .mn:nth-child('+m+') .mp button:has-text("'+i+'")')};
const VIEW={'#side':'Script panel','#guide':'Print guide','#theme':'Switch Blender'};
const clk=async(page,id,o)=>VIEW[id]?MN(page,3,VIEW[id]):page.click(id,o);
const { open } = require('./pw_helper.cjs'); const W = '/tmp/claude-0/s/332193745801/scratchpad/work/';
(async () => {
  const lab = await open(W + 'lab_new.html');
  await lab.page.waitForFunction(() => window.__p2 && window.__p2.data, null, { timeout: 30000 });
  const code = await lab.page.evaluate(() => { const S = window.__p2.STARTS; const p = Array.isArray(S) ? S.find(s => /Halftone plate/.test(JSON.stringify(s).slice(0,80))) : S['Halftone plate']; return window.__p2.compile(structuredClone(p.rec || p), 'Halftone plate'); });
  await lab.browser.close();
  const { browser, page, errors } = await open('/home/user/Para_gami/paragami-2-0/index.html');
  await page.waitForTimeout(2500);
  await clk(page,'#side'); await page.waitForTimeout(300);
  await page.fill('#code', code); await page.waitForTimeout(6000);
  console.log('err:', await page.$eval('#err', e => e.textContent));
  console.log('summary:', await page.evaluate(() => document.querySelector('#mchip').textContent));
  const kinds = await page.$$eval('#xm button[data-x]', bs => bs.map(b => b.dataset.x)); console.log('export kinds:', kinds.join(','));
  for (const k of kinds) {
    await page.click('#dlzip');
    const dl = page.waitForEvent('download', { timeout: 120000 }).catch(() => null);
    await page.click('#xm button[data-x="' + k + '"]'); const d = await dl;
    if (d) { const f = W + 'exp_' + d.suggestedFilename(); await d.saveAs(f); console.log(k, '->', d.suggestedFilename(), require('fs').statSync(f).size); }
    else console.log(k, '-> no download;', await page.$eval('#status', e => e.textContent));
  }
  await page.screenshot({ path: W + 'shots/root_perf.png' });
  console.log('page errors:', errors.filter(e => !/ERR_FAILED/.test(e)));
  await browser.close();
})().catch(e => { console.error(e.message); process.exit(1); });
