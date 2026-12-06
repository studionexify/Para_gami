const { open } = require('./pw_helper.cjs');
const ok=(c,n)=>console.log((c?'PASS ':'FAIL ')+n);
(async()=>{
 const {browser,page}=await open('/home/user/Para_gami/paragami-2-0/index.html'); const errs=[]; page.on('pageerror',e=>errs.push(e.message));
 await page.setViewportSize({width:1700,height:950}); await page.waitForTimeout(5500);
 const lab=()=>page.frames().find(f=>f!==page.mainFrame());
 const gsetRow=(label,val)=>page.evaluate(([l,v])=>{const r=[...document.querySelectorAll('.ws>.left .row')].find(x=>x.querySelector('label')&&x.querySelector('label').textContent.trim().startsWith(l));if(!r)return 'norow';const s=r.querySelector('input[type=range]');s.value=v;s.dispatchEvent(new Event('input',{bubbles:true}));return 'ok'},[label,val]);
 const ggetRow=label=>page.evaluate(l=>{const r=[...document.querySelectorAll('.ws>.left .row')].find(x=>x.querySelector('label')&&x.querySelector('label').textContent.trim().startsWith(l));return r&&r.querySelector('input[type=range]').value},label);
 const lrow=(sel,label)=>lab().evaluate(([s,l])=>{const r=[...document.querySelectorAll(s+' .row')].find(x=>x.querySelector('label')&&x.querySelector('label').textContent.trim().startsWith(l));return r?r.querySelector('input[type=range],select,input[type=text]').value:null},[sel,label]);
 const lset=(sel,label,val)=>lab().evaluate(([s,l,v])=>{const r=[...document.querySelectorAll(s+' .row')].find(x=>x.querySelector('label')&&x.querySelector('label').textContent.trim().startsWith(l));const i=r.querySelector('input[type=range]');i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));return 1},[sel,label,val]);
 // 1. generator design -> lab raw mode
 await page.evaluate(()=>window.__paragami.load('Sunburst')); await page.waitForTimeout(1800);
 ok(await lab().evaluate(()=>!document.getElementById('pt-raw').hidden&&document.getElementById('pt-layers').hidden),'Generator design switch puts the lab in script mode');
 ok(await lab().evaluate(()=>document.getElementById('name').value)==='Sunburst','lab shows the design name');
 const n=await lab().evaluate(()=>document.querySelectorAll('#pp-raw .row').length); ok(n>=15,'lab lists the script controls ('+n+')');
 // 2. generator slider -> lab
 ok(await gsetRow('Rays',20)==='ok','generator Rays row found'); await page.waitForTimeout(1200);
 ok(await lrow('#pp-raw','Rays')==='20','generator slider reaches the lab: '+await lrow('#pp-raw','Rays'));
 // 3. lab slider -> generator
 await lset('#pp-raw','Rays',7); await page.waitForTimeout(1200);
 ok(await ggetRow('Rays')==='7','lab slider reaches the generator: '+await ggetRow('Rays'));
 ok(await page.evaluate(()=>/let rays\s*=\s*7;/.test(window.__paragami.code.value)),'script text updated');
 // 4. script text edit -> lab
 await page.evaluate(()=>{const M=window.__paragami.code;M.value=M.value.replace(/let rays\s*=\s*\d+;/,'let rays = 11;');M.dispatchEvent(new Event('input',{bubbles:true}))}); await page.waitForTimeout(1500);
 ok(await lrow('#pp-raw','Rays')==='11','hand-edited script reaches the lab: '+await lrow('#pp-raw','Rays'));
 // 5. board slider shared var
 await gsetRow('Block size',60); await page.waitForTimeout(1200);
 ok(await lrow('#pp-raw','Block size')==='60','board value mirrored');
 // 6. recipe design: lab creates it, generator leaves it and comes back
 await lab().evaluate(()=>{const s=document.getElementById('start');s.value='Kaleido bloom';s.dispatchEvent(new Event('change'))}); await page.waitForTimeout(2500);
 ok(await page.evaluate(()=>/recipe:/.test(window.__paragami.code.value)),'lab design carries its recipe into the generator');
 await page.evaluate(()=>window.__paragami.load('Sunburst')); await page.waitForTimeout(2000);
 ok(await lab().evaluate(()=>!document.getElementById('pt-raw').hidden),'generator switch away puts the lab in script mode');
 ok(await lab().evaluate(()=>['start','rand','dice','play','litter','save','copy'].every(i=>document.getElementById(i).disabled)),'script mode disables Start-from/Random/New seeds/Play/New litter/Save/Copy');
 await page.evaluate(()=>window.__paragami.load('Kaleido bloom')); await page.waitForTimeout(2500);
 console.log(JSON.stringify(await lab().evaluate(()=>({raw:document.getElementById('pt-raw').hidden,lay:document.getElementById('pt-layers').hidden,cls:document.body.className,name:document.getElementById('name').value}))));
 ok(await lab().evaluate(()=>document.getElementById('pt-raw').hidden&&!document.getElementById('pt-layers').hidden),'recipe design restores the lab recipe tabs');
 ok(await lab().evaluate(()=>['start','rand','dice','play','litter','save','copy'].every(i=>!document.getElementById(i).disabled)),'recipe design re-enables them');
 ok(await lab().evaluate(()=>/Rings/.test(document.querySelector('#pp-layers').textContent)),'lab shows the recipe layers');
 // 7. lab start-from -> generator
 await lab().evaluate(()=>{const s=document.getElementById('start');s.value='Moiré';s.dispatchEvent(new Event('change'))}); await page.waitForTimeout(2500);
 ok(await page.evaluate(()=>document.getElementById('pname').textContent)==='Moiré','lab Start-from reaches the generator design name');
 // 8. effects
 ok(await lab().evaluate(()=>document.querySelectorAll('#pp-fx details').length)===4,'lab Effects tab lists 4 stages');
 await page.evaluate(()=>{const c=document.querySelector('#fx input[data-k=curve]');c.checked=true;c.dispatchEvent(new Event('change'))}); await page.waitForTimeout(1200);
 ok(await lab().evaluate(()=>document.querySelector('#pp-fx details[data-k=fx-curve] input[type=checkbox]').checked),'generator effect toggle reaches the lab');
 await lab().evaluate(()=>{const r=[...document.querySelectorAll('#pp-fx details[data-k=fx-curve] .row')].find(x=>x.querySelector('label').textContent.startsWith('Strength'));const i=r.querySelector('input[type=range]');i.value=0.8;i.dispatchEvent(new Event('input',{bubbles:true}))}); await page.waitForTimeout(1200);
 ok(await page.evaluate(()=>window.__paragami.fx.curve.amt)===0.8,'lab effect slider reaches the generator');
 await lab().evaluate(()=>{const c=document.querySelector('#pp-fx details[data-k=fx-mask] input[type=checkbox]');c.checked=true;c.dispatchEvent(new Event('change'))}); await page.waitForTimeout(1000);
 ok(await page.evaluate(()=>window.__paragami.fx.mask.on&&document.querySelector('#fx input[data-k=mask]').checked),'lab effect toggle reaches the generator and its panel');
 ok(errs.length===0,'no page errors '+errs.join('|'));
 await page.screenshot({path:'shots/bidi.png'}); await browser.close();})();
