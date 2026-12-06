R='/home/user/Para_gami/paragami-2-0/'
def sub(s,a,b):
    assert s.count(a)==1,(a,s.count(a)); return s.replace(a,b)
JS='''<script>(()=>{const K="%s",L=document.querySelector(".ws>.left");if(!L)return;const h=document.createElement("div"),R=document.documentElement,fit=()=>requestAnimationFrame(()=>dispatchEvent(new Event("resize"))),mx=()=>Math.max(200,L.parentElement.getBoundingClientRect().width-260),set=w=>{w=Math.round(Math.min(mx(),Math.max(200,w)));R.style.setProperty("--lw",w+"px");try{localStorage.setItem(K,w)}catch(e){}fit()};h.className="cres";h.tabIndex=0;h.setAttribute("role","separator");h.setAttribute("aria-orientation","vertical");h.setAttribute("aria-label","Resize controls column (arrow keys, double-click resets)");L.appendChild(h);try{const v=+localStorage.getItem(K);v&&R.style.setProperty("--lw",Math.min(mx(),Math.max(200,v))+"px")}catch(e){}h.onpointerdown=e=>{h.setPointerCapture(e.pointerId);h.classList.add("on")};h.onpointermove=e=>{h.classList.contains("on")&&set(e.clientX-L.getBoundingClientRect().left)};h.onpointerup=()=>h.classList.remove("on");h.ondblclick=()=>{R.style.removeProperty("--lw");try{localStorage.removeItem(K)}catch(e){}fit()};h.onkeydown=e=>{const k=e.key==="ArrowLeft"?-16:e.key==="ArrowRight"?16:0;k&&(e.preventDefault(),set(L.getBoundingClientRect().width+k))}})()</script>
</body>'''
# root
f=R+'index.html'; s=open(f).read()
if 'class="area"' not in s:
    s=sub(s,'<aside class="pane left" aria-label="Design controls">\n','<aside class="pane left" aria-label="Design controls">\n<b class="area">Generator tools</b>\n')
    s=sub(s,'</body>',JS%'pg-lw-gen')
    s=sub(s,'sp.onpointermove=ev=>{if(!sp.classList.contains("on"))return;document.body.style.setProperty("--sw",Math.round(Math.min(innerWidth*.7,Math.max(innerWidth*.25,ev.clientX)))+"px");fit()}','sp.onpointermove=ev=>{if(!sp.classList.contains("on"))return;innerWidth<1100?document.body.style.setProperty("--labh",Math.round(Math.min(innerHeight*.8,Math.max(innerHeight*.15,innerHeight-ev.clientY-(document.getElementById("rhead").offsetHeight||0))))+"px"):document.body.style.setProperty("--sw",Math.round(Math.min(innerWidth*.55,Math.max(300,innerWidth-ev.clientX)))+"px");fit()}')
    s=sub(s,'sp.onkeydown=ev=>{const k=ev.key==="ArrowLeft"?-40:ev.key==="ArrowRight"?40:0;if(k){const w=lf.getBoundingClientRect().width+k;document.body.style.setProperty("--sw",Math.round(Math.min(innerWidth*.7,Math.max(innerWidth*.25,w)))+"px");fit()}}','sp.onkeydown=ev=>{const v=innerWidth<1100,k=ev.key==="ArrowLeft"||ev.key==="ArrowUp"?40:ev.key==="ArrowRight"||ev.key==="ArrowDown"?-40:0;if(k){const r=lf.getBoundingClientRect();v?document.body.style.setProperty("--labh",Math.round(Math.min(innerHeight*.8,Math.max(innerHeight*.15,r.height-k)))+"px"):document.body.style.setProperty("--sw",Math.round(Math.min(innerWidth*.55,Math.max(300,r.width+k)))+"px");fit()}}')
    open(f,'w').write(s)
# lab
f=R+'paragami2/index.html'; s=open(f).read()
if 'class="area"' not in s:
    s=sub(s,'<header class="bar">\n<div class="brand">','<header class="bar">\n<b class="area">Pattern lab</b>\n<div class="brand">')
    s=sub(s,'</body>',JS%'pg-lw-lab')
    s=sub(s,'</body>','<script>if(document.body.classList.contains("emb")){addEventListener("message",e=>{const c=e.data&&e.data.p2cmd;if(e.source===parent&&/^(save|rand|dice|play|undo|redo|copy|side)$/.test(c)){const b=document.getElementById(c);b&&b.click()}});parent.postMessage({p2ready:1},"*")}</script>\n</body>')
    open(f,'w').write(s)
print('ok')
