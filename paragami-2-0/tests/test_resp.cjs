const { open } = require('./pw_helper.cjs');
const ok=(c,n)=>console.log((c?'PASS ':'FAIL ')+n);
(async()=>{
 const {browser,page}=await open('/home/user/Para_gami/paragami-2-0/index.html'); const errs=[]; page.on('pageerror',e=>errs.push(e.message));
 await page.setViewportSize({width:1600,height:900}); await page.waitForTimeout(5500);
 const lab=()=>page.frames().find(f=>f!==page.mainFrame());
 const geo=()=>page.evaluate(()=>{const r=s=>{const e=document.querySelector(s);if(!e)return null;const x=e.getBoundingClientRect();return {x:Math.round(x.x),y:Math.round(x.y),w:Math.round(x.width),h:Math.round(x.height)}};return {left:r('.ws>.left'),view:r('#view'),lab:r('#labf'),rhead:r('#rhead'),exp:r('#dlzip'),bar:r('.bar'),sp:r('#splitter'),sw:document.documentElement.scrollWidth}});
 let g=await geo();
 ok(g.left.x<g.view.x&&g.view.x<g.lab.x,'tools left | viewport centre | pattern lab right '+[g.left.x,g.view.x,g.lab.x]);
 ok(g.view.w>g.left.w*2&&g.view.w>g.lab.w,'viewport is the widest area '+g.view.w);
 ok(g.exp.x>=g.lab.x&&g.exp.y<g.lab.y,'Export button sits above the pattern column');
 ok(await lab().evaluate(()=>getComputedStyle(document.querySelector('.main>.view')).display==='none'),'pattern lab has no working area of its own');
 ok(await page.evaluate(()=>[...document.querySelectorAll('#menus .mb')].map(b=>b.textContent).join())==='File,Edit,View,Help','menu bar File/Edit/View/Help');
 // menus
 await page.click('#menus .mn:nth-child(1) .mb'); ok(await page.evaluate(()=>!document.querySelector('#menus .mn:nth-child(1) .mp').hidden),'File menu opens');
 await page.hover('#menus .mn:nth-child(2) .mb'); ok(await page.evaluate(()=>document.querySelector('#menus .mn:nth-child(1) .mp').hidden&&!document.querySelector('#menus .mn:nth-child(2) .mp').hidden),'hover switches menu');
 await page.keyboard.press('Escape'); ok(await page.evaluate(()=>[...document.querySelectorAll('.mp')].every(p=>p.hidden)),'Escape closes menus');
 const n0=await page.evaluate(()=>document.querySelector('#pname').textContent);
 await page.click('#menus .mn:nth-child(2) .mb'); await page.click('#menus .mn:nth-child(2) .mp button:has-text("Pattern: random recipe")'); await page.waitForTimeout(1500);
 ok(await page.evaluate(()=>document.querySelectorAll('.mp:not([hidden])').length===0),'menu closes after choosing');
 await page.click('#menus .mn:nth-child(3) .mb'); await page.click('#menus .mn:nth-child(3) .mp button:has-text("Script panel")'); await page.waitForTimeout(300);
 ok(await page.evaluate(()=>!!document.querySelector('.ws.side')),'View > Script panel opens the drawer');
 await page.click('#menus .mn:nth-child(3) .mb'); await page.click('#menus .mn:nth-child(3) .mp button:has-text("Script panel")');
 // column drags
 const w0=g.left.w; const hb={x:g.left.x+g.left.w-2,y:300};
 await page.mouse.move(hb.x,hb.y); await page.mouse.down(); await page.mouse.move(hb.x+80,hb.y,{steps:6}); await page.mouse.up();
 g=await geo(); ok(g.left.w>w0+60,'tools column widens '+w0+' -> '+g.left.w);
 const sw0=g.lab.w; await page.mouse.move(g.sp.x+2,400); await page.mouse.down(); await page.mouse.move(g.sp.x-100,400,{steps:6}); await page.mouse.up();
 g=await geo(); ok(g.lab.w>sw0+80,'pattern column widens '+sw0+' -> '+g.lab.w);
 await page.click('#menus .mn:nth-child(3) .mb'); await page.click('#menus .mn:nth-child(3) .mp button:has-text("Reset layout")'); await page.waitForTimeout(500);
 g=await geo(); ok(Math.abs(g.left.w-248)<3&&Math.abs(g.lab.w-360)<3,'Reset layout restores widths '+g.left.w+'/'+g.lab.w);
 // responsive
 for (const [w,h,t] of [[1366,768,'b'],[1000,800,'t'],[700,900,'p'],[420,800,'s']]){
  await page.setViewportSize({width:w,height:h}); await page.waitForTimeout(900); g=await geo();
  ok(g.sw<=w+1,'no horizontal overflow at '+w+' ('+g.sw+')');
  if(w===1000){ok(g.lab.y>g.view.y&&g.lab.w>=w-2,'stacks: properties below viewport at 1000');
   const h0=g.lab.h; await page.mouse.move(g.sp.x+300,g.sp.y+3); await page.mouse.down(); await page.mouse.move(g.sp.x+300,g.sp.y-120,{steps:6}); await page.mouse.up(); g=await geo(); ok(g.lab.h>h0+80,'vertical splitter grows properties '+h0+' -> '+g.lab.h);}
  await page.screenshot({path:'shots/resp_'+t+'.png'});
 }
 ok(errs.length===0,'no page errors '+errs.join('|'));
 await browser.close();})();
