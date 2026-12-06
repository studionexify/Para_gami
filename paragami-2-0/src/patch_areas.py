R='/home/user/Para_gami/paragami-2-0/'
def sub(s,a,b):
    assert s.count(a)==1,(a,s.count(a)); return s.replace(a,b)
JS='''<script>(()=>{const K="%s",L=document.querySelector(".ws>.left");if(!L)return;const h=document.createElement("div"),R=document.documentElement,fit=()=>requestAnimationFrame(()=>dispatchEvent(new Event("resize"))),mx=()=>Math.max(200,L.parentElement.getBoundingClientRect().width-260),set=w=>{w=Math.round(Math.min(mx(),Math.max(200,w)));R.style.setProperty("--lw",w+"px");try{localStorage.setItem(K,w)}catch(e){}fit()};h.className="cres";h.tabIndex=0;h.setAttribute("role","separator");h.setAttribute("aria-orientation","vertical");h.setAttribute("aria-label","Resize controls column (arrow keys, double-click resets)");L.appendChild(h);try{const v=+localStorage.getItem(K);v&&R.style.setProperty("--lw",Math.min(mx(),Math.max(200,v))+"px")}catch(e){}h.onpointerdown=e=>{h.setPointerCapture(e.pointerId);h.classList.add("on")};h.onpointermove=e=>{h.classList.contains("on")&&set(e.clientX-L.getBoundingClientRect().left)};h.onpointerup=()=>h.classList.remove("on");h.ondblclick=()=>{R.style.removeProperty("--lw");try{localStorage.removeItem(K)}catch(e){}fit()};h.onkeydown=e=>{const k=e.key==="ArrowLeft"?-16:e.key==="ArrowRight"?16:0;k&&(e.preventDefault(),set(L.getBoundingClientRect().width+k))}})()</script>
</body>'''
# root
f=R+'index.html'; s=open(f).read()
if 'class="area"' not in s:
    s=sub(s,'<div class="seg" role="group" aria-label="View">\n','<div class="seg" role="group" aria-label="View">\n<b class="area">Generator</b>')
    s=sub(s,'</body>',JS%'pg-lw-gen')
    s=sub(s,'document.body.style.setProperty("--sw",Math.round(Math.min(innerWidth*.7,Math.max(innerWidth*.25,ev.clientX)))+"px");fit()};sp.onpointerup','innerWidth<1000?document.body.style.setProperty("--labh",Math.round(Math.min(innerHeight*.75,Math.max(innerHeight*.2,ev.clientY-lf.getBoundingClientRect().top)))+"px"):document.body.style.setProperty("--sw",Math.round(Math.min(innerWidth*.7,Math.max(innerWidth*.25,ev.clientX)))+"px");fit()};sp.onpointerup')
    s=sub(s,'const k=ev.key==="ArrowLeft"?-40:ev.key==="ArrowRight"?40:0;if(k){','const k=ev.key==="ArrowLeft"||ev.key==="ArrowUp"?-40:ev.key==="ArrowRight"||ev.key==="ArrowDown"?40:0;if(k){if(innerWidth<1000){document.body.style.setProperty("--labh",Math.round(Math.min(innerHeight*.75,Math.max(innerHeight*.2,lf.getBoundingClientRect().height+k)))+"px");fit();return}')
    open(f,'w').write(s)
# lab
f=R+'paragami2/index.html'; s=open(f).read()
if 'class="area"' not in s:
    s=sub(s,'<header class="bar">\n<div class="brand">','<header class="bar">\n<b class="area">Pattern lab</b>\n<div class="brand">')
    s=sub(s,'</body>',JS%'pg-lw-lab')
    open(f,'w').write(s)
print('ok')
