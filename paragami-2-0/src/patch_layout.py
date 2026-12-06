import re
R='/home/user/Para_gami/paragami-2-0/index.html'
s=open(R).read()
def sub(s,a,b):
    assert s.count(a)==1,(a[:60],s.count(a)); return s.replace(a,b)
if 'id="rhead"' not in s:
    s=sub(s,'<body>','<body class="splitm">')
    # pull the sync group and the Export group out of the top bar into the properties column header
    m=re.search(r'<div class="tg" id="modes".*?</div>\n',s,flags=re.S); modes=m.group(0); s=s.replace(modes,'')
    i=s.index('<div class="tg" role="group" aria-label="Export"'); j=s.index('</header>')
    exp=s[i:j]; s=s[:i]+s[j:]
    s=sub(s,'<div id="splitter"','<div class="rhead" id="rhead">'+modes+'<span class="sp"></span>'+exp+'</div>\n<div id="splitter"')
    # panels moved into menus: keep the buttons (handlers bind to them) but hide them
    s=sub(s,'<div class="tg" role="group" aria-label="Theme">','<div class="tg" role="group" aria-label="Theme" hidden>')
    s=sub(s,'<div class="tg" role="group" aria-label="Panels">','<div class="tg" role="group" aria-label="Panels" hidden>')
    MENU='''<nav class="menus" id="menus" role="menubar" aria-label="Application menu"></nav>
'''
    s=sub(s,'<div class="tg" role="group" aria-label="Design">',MENU+'<div class="tg" role="group" aria-label="Design">')
    JS='''<script>(()=>{const M={File:[["Open design…","#pick"],["Reset design","#reset"],0,["Export…","#dlzip"],0,["Save pattern to library","lab:save"],["Copy generator script","lab:copy"]],Edit:[["Undo","#undo","Ctrl+Z"],["Redo","#redo","Ctrl+Shift+Z"],0,["Surprise me","#dice"],0,["Pattern: undo","lab:undo"],["Pattern: redo","lab:redo"],["Pattern: random recipe","lab:rand"],["Pattern: new seeds","lab:dice"],["Pattern: play / stop","lab:play"]],View:[["Script panel","#side"],["Print guide","#guide"],["Pattern library","lab:side"],0,["Switch Blender / light theme","#theme"],["Live sync on / off","#livebtn"],0,["Reset layout","@layout"]],Help:[["Print guide","#guide"],["Script panel","#side"]]},nav=document.getElementById("menus"),lab=()=>document.getElementById("labf").contentWindow,fit=()=>requestAnimationFrame(()=>dispatchEvent(new Event("resize")));let open=null;const close=()=>{nav.querySelectorAll(".mn").forEach(m=>{m.classList.remove("open");m.querySelector(".mp").hidden=!0;m.querySelector(".mb").setAttribute("aria-expanded","false")});open=null},show=m=>{close();m.classList.add("open");m.querySelector(".mp").hidden=!1;m.querySelector(".mb").setAttribute("aria-expanded","true");open=m},run=t=>{if(t==="@layout"){for(const e of[document.documentElement,document.body])["--lw","--sw","--labh"].forEach(v=>e.style.removeProperty(v));try{localStorage.removeItem("pg-lw-gen");localStorage.removeItem("pg-lw-lab")}catch(e){}lab()&&lab().postMessage({p2layout:1},"*");fit()}else if(t.startsWith("lab:"))lab()&&lab().postMessage({p2cmd:t.slice(4)},"*");else{const b=document.querySelector(t);b&&b.click()}};for(const k in M){const m=document.createElement("div"),b=document.createElement("button"),p=document.createElement("div");m.className="mn";b.className="mb";b.type="button";b.textContent=k;b.setAttribute("role","menuitem");b.setAttribute("aria-haspopup","true");b.setAttribute("aria-expanded","false");p.className="mp";p.hidden=!0;p.setAttribute("role","menu");for(const it of M[k]){if(!it){p.appendChild(document.createElement("hr"));continue}const x=document.createElement("button");x.type="button";x.setAttribute("role","menuitem");x.textContent=it[0];if(it[2]){const i=document.createElement("i");i.textContent=it[2];x.appendChild(i)}x.onclick=()=>{close();run(it[1])};p.appendChild(x)}b.onclick=()=>open===m?close():show(m);b.onmouseenter=()=>open&&open!==m&&show(m);m.append(b,p);nav.appendChild(m)}document.addEventListener("pointerdown",e=>{open&&!nav.contains(e.target)&&close()});document.addEventListener("keydown",e=>{if(e.key==="Escape"&&open){const b=open.querySelector(".mb");close();b.focus()}else if(open&&(e.key==="ArrowDown"||e.key==="ArrowUp")){e.preventDefault();const it=[...open.querySelectorAll(".mp button")],i=it.indexOf(document.activeElement);it[(i+(e.key==="ArrowDown"?1:-1)+it.length)%it.length].focus()}else if(open&&(e.key==="ArrowRight"||e.key==="ArrowLeft")){const ms=[...nav.children],i=ms.indexOf(open);show(ms[(i+(e.key==="ArrowRight"?1:-1)+ms.length)%ms.length])}});addEventListener("message",e=>{const l=document.getElementById("labf");e.data&&e.data.p2ready&&e.source===l.contentWindow&&e.source.postMessage({p2theme:document.documentElement.dataset.theme},"*")})})()</script>
</body>'''
    s=sub(s,'</body>',JS)
    open(R,'w').write(s)
# lab: answer the layout reset
L=R.replace('index.html','paragami2/index.html'); t=open(L).read()
if 'p2layout' not in t:
    t=sub(t,'parent.postMessage({p2ready:1},"*")}</script>','addEventListener("message",e=>{e.source===parent&&e.data&&e.data.p2layout&&document.documentElement.style.removeProperty("--lw")});parent.postMessage({p2ready:1},"*")}</script>')
    open(L,'w').write(t)
print('ok')
