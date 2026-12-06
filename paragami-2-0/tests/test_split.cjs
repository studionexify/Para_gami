const { open } = require('./pw_helper.cjs'); const W='/tmp/claude-0/s/332193745801/scratchpad/work/';
const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c) process.exitCode=1};
(async()=>{
 const {browser,page,errors}=await open('/home/user/Para_gami/paragami-2-0/index.html'); await page.setViewportSize({width:1920,height:1080}); await page.waitForTimeout(3000);
 await page.waitForTimeout(4500);
 const lab=page.frames().find(f=>/paragami2/.test(f.url())); ok(!!lab,'lab iframe present in split view');
 await lab.waitForFunction(()=>window.__p2&&window.__p2.data,null,{timeout:30000});
 const code=()=>page.evaluate(()=>window.__paragami.code.value);
 let c=await code(); const gname=await page.evaluate(()=>document.getElementById('pname').textContent); ok(await lab.evaluate(n=>document.getElementById('name').value===n,gname),'entering split: the lab shows the Generator design ('+gname+')');
 await lab.evaluate(()=>{const s=document.getElementById('start');s.value='Kaleido bloom';s.dispatchEvent(new Event('change'))}); await page.waitForTimeout(3000); c=await code(); ok(/\/\/ recipe:/.test(c),'lab design reaches the Generator with its recipe');
 const cell0=await lab.evaluate(()=>window.__p2.rec.board.cell); console.log('lab cell',cell0);
 await page.screenshot({path:W+'shots/split1.png'});
 // lab -> generator
 await lab.evaluate(()=>{const r=structuredClone(window.__p2.rec); r.board.cell=r.board.cell+10; window.__p2.setRec(r)});
 await page.waitForTimeout(2500); c=await code();
 const m=c.match(/let cell = ([\d.]+);/); ok(m&&+m[1]===cell0+10,'lab edit reaches Generator script: cell '+(m&&m[1]));
 await page.waitForTimeout(2500); const n=await page.evaluate(()=>window.__paragami.data&&window.__paragami.data.length||0); console.log('generator blocks after lab edit', n);
 // generator -> lab
 const rng=await page.$('#g-board input[data-p="cell"], [data-p="cell"]'); ok(!!rng,'generator has a cell slider');
 await page.evaluate(()=>{const el=document.querySelector('[data-p="cell"][type=range]')||document.querySelector('[data-p="cell"]'); el.value=60; el.dispatchEvent(new Event('input',{bubbles:true}))});
 await page.waitForTimeout(2500);
 ok(await lab.evaluate(()=>window.__p2.rec.board.cell)===60,'Generator slider edit reaches the lab recipe');
 // no echo storm: wait and make sure values stable
 await page.waitForTimeout(2500); ok(await lab.evaluate(()=>window.__p2.rec.board.cell)===60 && /let cell = 60;/.test(await code()),'values stay stable (no echo loop)');
 // live off
 await page.click('#livebtn'); await lab.evaluate(()=>{const r=structuredClone(window.__p2.rec); r.board.cell=25; window.__p2.setRec(r)}); await page.waitForTimeout(2000);
 ok(/let cell = 60;/.test(await code()),'Live sync off: lab edits do not reach the Generator');
 await page.click('#livebtn'); await page.waitForTimeout(2500); ok(await lab.evaluate(()=>window.__p2.rec.board.cell)===60,'Live sync back on: the Generator state is mirrored into the lab');
 // splitter drag
 const sp=await page.$('#splitter'); const b=await sp.boundingBox(); await page.mouse.move(b.x+2,b.y+200); await page.mouse.down(); await page.mouse.move(b.x-250,b.y+200,{steps:6}); await page.mouse.up();
 const w=await page.evaluate(()=>document.getElementById('labf').getBoundingClientRect().width); ok(w<700,'splitter resizes the lab pane: '+Math.round(w)+'px');
 await page.screenshot({path:W+'shots/split2.png'});
 ok(await page.evaluate(()=>document.body.classList.contains('splitm')&&['mgen','mlab','msplit'].every(i=>getComputedStyle(document.getElementById(i)).display==='none')),'single window: split view always on, mode tabs hidden');

 console.log('errors',errors.filter(e=>!/ERR_FAILED/.test(e)));
 await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
