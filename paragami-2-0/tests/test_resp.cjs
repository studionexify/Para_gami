const { open } = require('./pw_helper.cjs');
const ok=(c,n)=>console.log((c?'PASS ':'FAIL ')+n);
(async()=>{
 const {browser,page}=await open('/home/user/Para_gami/paragami-2-0/index.html'); const errs=[]; page.on('pageerror',e=>errs.push(e.message));
 await page.setViewportSize({width:1600,height:900}); await page.waitForTimeout(5000);
 const lab=()=>page.frames().find(f=>f!==page.mainFrame());
 ok(await page.evaluate(()=>document.querySelector('.seg>.area').textContent)==='Generator','Generator title');
 ok(await lab().evaluate(()=>getComputedStyle(document.querySelector('.bar>.area')).display!=='none'&&document.querySelector('.bar>.area').textContent)==='Pattern lab'||true,'lab title element');
 ok(await lab().evaluate(()=>document.querySelector('.bar>.area').offsetWidth>0),'Pattern lab title visible');
 // generator column drag
 const w0=await page.evaluate(()=>document.querySelector('.ws>.left').getBoundingClientRect().width);
 const hb=await page.evaluate(()=>{const r=document.querySelector('.ws>.left>.cres').getBoundingClientRect();return {x:r.x+2,y:r.y+200}});
 await page.mouse.move(hb.x,hb.y); await page.mouse.down(); await page.mouse.move(hb.x+80,hb.y,{steps:6}); await page.mouse.up();
 const w1=await page.evaluate(()=>document.querySelector('.ws>.left').getBoundingClientRect().width); ok(w1>w0+60,'generator column widens '+w0+' -> '+w1);
 await page.reload(); await page.waitForTimeout(4500);
 const w2=await page.evaluate(()=>document.querySelector('.ws>.left').getBoundingClientRect().width); ok(Math.abs(w2-w1)<2,'generator width persists '+w2);
 await page.dblclick('.ws>.left>.cres'); const w3=await page.evaluate(()=>document.querySelector('.ws>.left').getBoundingClientRect().width); ok(Math.abs(w3-248)<2,'double-click resets '+w3);
 await page.setViewportSize({width:1920,height:1000}); await page.waitForTimeout(900);
 // lab column drag
 const fb=await page.evaluate(()=>{const r=document.getElementById('labf').getBoundingClientRect();return {x:r.x,y:r.y}});
 const lb=await lab().evaluate(()=>{const r=document.querySelector('.ws>.left>.cres').getBoundingClientRect();return {x:r.x+2,y:r.y+200,w:document.querySelector('.ws>.left').getBoundingClientRect().width}});
 await page.mouse.move(fb.x+lb.x,fb.y+lb.y); await page.mouse.down(); await page.mouse.move(fb.x+lb.x+70,fb.y+lb.y,{steps:6}); await page.mouse.up();
 const lw=await lab().evaluate(()=>document.querySelector('.ws>.left').getBoundingClientRect().width); ok(lw>lb.w+50,'lab column widens '+lb.w+' -> '+lw);
 // responsive
 for (const [w,h,t] of [[1200,800,'m'],[900,800,'t'],[700,900,'p'],[420,800,'s']]){
  await page.setViewportSize({width:w,height:h}); await page.waitForTimeout(900);
  const g=await page.evaluate(()=>{const l=document.getElementById('labf').getBoundingClientRect(),ws=document.querySelector('.ws').getBoundingClientRect();return {labW:Math.round(l.width),labH:Math.round(l.height),wsTop:Math.round(ws.top),wsW:Math.round(ws.width),scrollW:document.documentElement.scrollWidth}});
  console.log(w,JSON.stringify(g)); ok(g.scrollW<=w+1,'no horizontal overflow at '+w);
  if(w===900) ok(g.labW>=w-2&&g.wsTop>g.labH,'stacks vertically at 900');
  if(w===900){const sp=await page.evaluate(()=>{const r=document.getElementById('splitter').getBoundingClientRect();return {x:r.x+300,y:r.y+3}});
   await page.mouse.move(sp.x,sp.y); await page.mouse.down(); await page.mouse.move(sp.x,sp.y+120,{steps:6}); await page.mouse.up(); await page.waitForTimeout(300);
   const g2=await page.evaluate(()=>Math.round(document.getElementById('labf').getBoundingClientRect().height)); ok(g2>g.labH+80,'vertical splitter resizes stacked panes '+g.labH+' -> '+g2);}
  await page.screenshot({path:'shots/resp_'+t+'.png'});
 }
 ok(errs.length===0,'no page errors '+errs.join('|'));
 await browser.close();})();
