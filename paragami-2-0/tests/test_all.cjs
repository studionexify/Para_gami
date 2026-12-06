const MN=async(page,m,i)=>{await page.click('#menus .mn:nth-child('+m+') .mb');await page.click('#menus .mn:nth-child('+m+') .mp button:has-text("'+i+'")')};
const VIEW={'#side':'Script panel','#guide':'Print guide','#theme':'Switch Blender'};
const clk=async(page,id,o)=>VIEW[id]?MN(page,3,VIEW[id]):page.click(id,o);
const { open } = require('./pw_helper.cjs'); const W='/tmp/claude-0/s/332193745801/scratchpad/work/'; const R='/home/user/Para_gami/paragami-2-0/';
let fails=0; const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m); if(!c){fails++;process.exitCode=1}};
const clean=e=>e.filter(x=>!/ERR_FAILED/.test(x));
async function sweep(page,scope,label){
  // buttons
  const btn=await page.$$eval(scope+' button:not([disabled]), '+scope+' summary',els=>els.map((e,i)=>{e.setAttribute('data-sw',i);return {i,t:(e.id||e.textContent||e.title||'').trim().slice(0,24),vis:!!(e.offsetWidth||e.offsetHeight)}}));
  let n=0; for(const b of btn){ if(!b.vis||/^(dlzip|dlsvg|photo|impb|save|copy|copy2|open|litter)$/.test(b.t)||/Export|Library/.test(b.t)) continue; try{await page.click(`${scope} [data-sw="${b.i}"]`,{timeout:1500,force:false});n++}catch{} await page.waitForTimeout(40); }
  // selects
  const sels=await page.$$eval(scope+' select',els=>els.map((e,i)=>{e.setAttribute('data-ss',i);return {i,o:[...e.options].map(o=>o.value),vis:!!(e.offsetWidth||e.offsetHeight)}}));
  let ns=0; for(const s of sels){ if(!s.vis) continue; for(const v of s.o.slice(0,6)){ try{await page.selectOption(`${scope} [data-ss="${s.i}"]`,v,{timeout:1500});ns++}catch{} await page.waitForTimeout(25);} }
  // ranges
  const nr=await page.$$eval(scope+' input[type=range]',els=>{let c=0;for(const e of els){if(!(e.offsetWidth||e.offsetHeight))continue;const lo=+e.min||0,hi=+e.max||100;for(const v of [lo,hi,(lo+hi)/2]){e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));c++}}return c});
  console.log(`  ${label}: clicked ${n} buttons, ${ns} select changes, ${nr} slider moves`);
}
(async()=>{
 // ---- Generator
 let {browser,page,errors}=await open(R+'index.html'); await page.setViewportSize({width:1600,height:950}); await page.waitForTimeout(3000);
 for(const t of ['shape','board','colour','fx','print']){ await page.click('#pt-'+t); await page.waitForTimeout(150);
   await page.evaluate(()=>{for(const d of document.querySelectorAll('.pp:not([hidden]) details'))d.open=true});
   await sweep(page,'.pp:not([hidden])','generator tab '+t); }
 for(const id of ['#t3d','#tund','#tlay','#tdrw','#tdim','#undo','#redo','#dice','#reset','#side','#guide','#side','#guide']){ try{await clk(page,id,{timeout:2000})}catch(e){ok(false,'click '+id)} await page.waitForTimeout(250); }
 await page.click('#pick'); await page.waitForTimeout(300); const cards=await page.$$('#gal .card'); ok(cards.length>5,'design gallery lists '+cards.length+' designs');
 let loaded=0; for(const i of [1,3,6]){ if(await page.evaluate(()=>document.getElementById('gal').hidden)){ await page.click('#pick'); await page.waitForTimeout(250);} const cs=await page.$$('#gal .card'); await cs[i].click(); await page.waitForTimeout(2200); const n=await page.evaluate(()=>window.__paragami.data&&window.__paragami.data.blocks?window.__paragami.data.blocks.length:0); if(n>0)loaded++; }
 ok(loaded===3,'gallery designs build ('+loaded+'/3)');
 await page.click('#dlzip'); await page.waitForTimeout(150); ok(await page.evaluate(()=>!document.getElementById('xm').hidden),'export menu opens'); await page.keyboard.press('Escape');
 await clk(page,'#side'); await page.waitForTimeout(200); ok(await page.evaluate(()=>document.querySelector('.ws.side')!==null),'Script drawer opens'); await clk(page,'#side');
 ok(clean(errors).length===0,'generator: no page errors '+JSON.stringify(clean(errors))); await browser.close();
 // ---- Lab
 ({browser,page,errors}=await open(R+'paragami2/index.html')); await page.setViewportSize({width:1600,height:950}); await page.waitForFunction(()=>window.__p2&&window.__p2.data,null,{timeout:30000});
 for(const t of ['layers','relief','board','colour','cut']){ await page.click('#pt-'+t); await page.waitForTimeout(150);
   await page.evaluate(()=>{for(const d of document.querySelectorAll('.pp:not([hidden]) details'))d.open=true});
   await sweep(page,'.pp:not([hidden])','lab tab '+t); }
 for(const id of ['#v3d','#vtop','#rand','#dice','#undo','#redo','#play','#play','#side','#side','#litter']){ try{await page.click(id,{timeout:2500})}catch(e){ok(false,'click lab '+id)} await page.waitForTimeout(300); }
 const startOpts=await page.$$eval('#start option',o=>o.map(x=>x.value)); let good=0; for(const v of startOpts.slice(0,12)){ await page.selectOption('#start',v).catch(()=>{}); await page.waitForTimeout(500); if(await page.evaluate(()=>window.__p2.data&&window.__p2.data.blocks&&window.__p2.data.blocks.length>0))good++; }
 ok(good>=startOpts.slice(0,12).length-1,'lab start recipes build ('+good+'/'+Math.min(12,startOpts.length)+')');
 await page.click('#save'); await page.waitForTimeout(300); await page.click('#side'); await page.waitForTimeout(300); ok(await page.evaluate(()=>document.querySelectorAll('#lib li').length>0),'Save adds to the library');
 ok(clean(errors).length===0,'lab: no page errors '+JSON.stringify(clean(errors))); await browser.close();
 console.log(fails?('FAILURES: '+fails):'ALL OK');
})().catch(e=>{console.error(e);process.exit(1)});
