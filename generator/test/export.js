const {chromium}=require('playwright');const fs=require('fs');// usage: node export.js <dir with node_modules/three@0.147.0> <out dir>
const path=require('path'),D=path.resolve(process.argv[2]||'.')+'/',O=path.resolve(process.argv[3]||'.')+'/',PAGE='file://'+path.resolve(__dirname,'../index.html');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const p=await b.newPage({viewport:{width:1600,height:900}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.route('https://cdn.jsdelivr.net/npm/three@0.147.0/**',r=>{const f=D+'node_modules/three/'+r.request().url().split('three@0.147.0/')[1];r.fulfill({path:f,contentType:'text/javascript'})});
await p.route('https://cdn.jsdelivr.net/npm/earcut@2.2.4/**',r=>r.fulfill({path:D+'node_modules/earcut/dist/earcut.min.js',contentType:'text/javascript'}));
await p.route('https://fonts.googleapis.com/**',r=>r.fulfill({body:'',contentType:'text/css'}));
await p.goto(PAGE);
const wait=async()=>{await p.waitForFunction(()=>window.__paragami.data&&!document.querySelector('#busy').textContent,null,{timeout:20000})};
for(const k of await p.evaluate(()=>window.__paragami.presets())){
  const t0=Date.now();await p.evaluate(k=>window.__paragami.load(k),k);await p.waitForTimeout(50);await wait();const ms=Date.now()-t0;
  const r=await p.evaluate(async()=>{const {blob}=window.__paragami.pack();const u=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return {z:btoa(s),n:window.__paragami.data.blocks.length,err:document.querySelector('#err').textContent,stats:document.querySelector('#stats').innerText.replace(/\n/g,' | ')}});
  fs.writeFileSync(O+''+k.replace(/\W+/g,'_')+'.zip',Buffer.from(r.z,'base64'));console.log(k,r.n,ms+'ms','err:',JSON.stringify(r.err),r.stats);
  await p.screenshot({path:O+''+k.replace(/\W+/g,'_')+'.png'});}
// twist case
await p.evaluate(()=>window.__paragami.load('Vortex'));await p.waitForTimeout(300);await wait();
await p.evaluate(()=>{const c=window.__paragami.code;c.value=c.value.replace(/let twist  = 0;/,'let twist  = 30;');c.dispatchEvent(new Event('input'))});await p.waitForTimeout(800);await wait();
const r2=await p.evaluate(async()=>{const {blob}=window.__paragami.pack();const u=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)});
fs.writeFileSync(O+'Vortex_twist.zip',Buffer.from(r2,'base64'));await p.screenshot({path:O+'Vortex_twist.png'});
// slider: move cell range
const v=await p.$eval('#p-cell',e=>e.value);await p.fill('.row:has(#p-cell) input[type=number]',''+(+v+10));await p.press('.row:has(#p-cell) input[type=number]','Enter');await p.waitForTimeout(500);await wait();
console.log('slider rewrote line:',await p.evaluate(()=>window.__paragami.code.value.split('\n').find(l=>l.startsWith('let cell'))));
// errors
await p.evaluate(()=>{const c=window.__paragami.code;c.value='let a = 1;\nblock({poly:[[0,0],[10,0],[10,10],[5,2],[0,10]]});';c.dispatchEvent(new Event('input'))});await p.waitForTimeout(1200);
console.log('runtime err:',await p.textContent('#err'));
await p.evaluate(()=>{const c=window.__paragami.code;c.value='let a = 1;\n\nfor (;;';c.dispatchEvent(new Event('input'))});await p.waitForTimeout(1200);
console.log('syntax err:',await p.textContent('#err'));
await p.click('#reset');await p.waitForTimeout(500);await wait();await p.click('#tlay');await p.waitForTimeout(300);await p.screenshot({path:O+'layout.png'});
await p.setViewportSize({width:390,height:844});await p.click('#t3d');await p.waitForTimeout(400);await p.screenshot({path:O+'phone.png',fullPage:false});
console.log('scrollW',await p.evaluate(()=>document.documentElement.scrollWidth));
console.log('page errors:',errs);await b.close()})();
