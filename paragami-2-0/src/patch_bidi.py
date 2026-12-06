import re
R='/home/user/Para_gami/paragami-2-0/'
def sub(s,a,b):
    assert s.count(a)==1,(a[:70],s.count(a)); return s.replace(a,b)
# ---------------- lab ----------------
f=R+'paragami2/index.html'; s=open(f).read()
if '__fxin' not in s:
    IC_RAW='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 6-6 6 6 6M16 6l6 6-6 6"/></svg>'
    IC_FX='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.6 5.6 6 .8-4.4 4.2 1.1 6L12 16.6l-5.3 3 1.1-6L3.4 9.4l6-.8z"/></svg>'
    m=re.search(r'<button type="button" role="tab" id="pt-cut".*?</button>',s,flags=re.S).group(0)
    s=s.replace(m,m+'\n<button type="button" role="tab" id="pt-fx" data-t="fx" aria-controls="pp-fx" aria-selected="false" tabindex="-1">'+IC_FX+'Effects</button>\n<button type="button" role="tab" id="pt-raw" data-t="raw" aria-controls="pp-raw" aria-selected="false" tabindex="-1" hidden>'+IC_RAW+'Script</button>')
    p='<div class="pp" id="pp-cut" role="tabpanel" aria-labelledby="pt-cut" hidden></div>'
    s=sub(s,p,p+'\n<div class="pp" id="pp-fx" role="tabpanel" aria-labelledby="pt-fx" hidden></div>\n<div class="pp" id="pp-raw" role="tabpanel" aria-labelledby="pt-raw" hidden></div>')
    JS=r'''let __raw=null,__rl="",__fxr=null,__rpq=0;
const __RL=t=>{const g=t.match(/\/\/ recipe: (\{.*\})\s*$/m);return g?g[1]:""},
__pv=t=>{const o=[];let g0="Script";for(const l of t.split("\n")){const h=l.match(/^\/\* \[(.+?)\] \*\//);if(h){g0=h[1];continue}const g=l.match(/^let (\w+)\s*=\s*(.+?);\s*\/\/ \[([^\]]*)\]\s*(.*)$/);if(!g)continue;let val;try{val=JSON.parse(g[2])}catch{continue}const sp=g[3];let k;if(sp==="text")k="text";else if(sp.includes(":")){const a=sp.split(":").map(Number);if(a.length<2||a.length>3||!a.every(isFinite)||typeof val!="number")continue;k=a.length===2?[a[0],1,a[1]]:a}else if(sp.includes(",")){if(typeof val!="string")continue;k=sp.split(",")}else continue;o.push({n:g[1],val,k,label:g[4]||g[1],g:g0})}return o},
__rp=()=>{__rpq||(__rpq=requestAnimationFrame(()=>{__rpq=0;__raw&&__live&&me&&parent.postMessage({p2live:{name:String($||"Untitled").trim(),code:__raw.code}},"*")}))},
__rs=(n,val)=>{__raw.code=__raw.code.replace(new RegExp("^(let "+n+"\\s*=\\s*).+?(;\\s*// \\[)","m"),(a,p,q)=>p+JSON.stringify(val)+q);__rp()},
__rr=()=>{const P=c("#pp-raw");P.textContent="";const by=new Map;for(const x of __raw.vars){by.has(x.g)||by.set(x.g,[]);by.get(x.g).push(x)}const nt=document.createElement("p");nt.className="note";nt.textContent="This design is a Generator script. Its controls are shown here, and edits go both ways.";P.append(nt);for(const[g,xs]of by){const d=document.createElement("details"),s=document.createElement("summary"),i=document.createElement("div");d.className="sec";d.dataset.k="raw-"+g;d.open=!0;s.textContent=g;i.className="in";d.append(s,i);for(const x of xs){const h={[x.n]:x.val},cb=()=>__rs(x.n,h[x.n]);let r;if(x.k==="text"){r=document.createElement("div");r.className="row";const l=document.createElement("label"),t=document.createElement("input");t.type="text";t.value=x.val;l.textContent=x.label;r.append(l,t);t.onchange=()=>{h[x.n]=t.value;cb()};x.set=val=>{h[x.n]=val;t.value=val}}else{r=Q(h,typeof x.k[0]=="number"?[x.n,x.label,x.k[0],x.k[1],x.k[2]]:[x.n,x.label,x.k],cb);x.set=val=>{h[x.n]=val;const sl=r.querySelector("input[type=range]"),nu=r.querySelector("input[type=number]"),se=r.querySelector("select");if(se)se.value=val;if(sl){sl.value=val;nu.value=val;H(sl)}}}i.append(r)}P.append(d)}},
__tabs=raw=>{for(const t of["layers","relief","board","colour","cut"])c("#pt-"+t).hidden=raw;c("#pt-raw").hidden=!raw;document.body.classList.toggle("raw",raw);!raw&&c("#pt-raw").getAttribute("aria-selected")==="true"&&c("#pt-layers").click()},
__er=(nm,code,vars)=>{__raw={code,vars,sig:vars.map(x=>x.n).join()};if(nm){$=nm;c("#name").value=nm}__tabs(!0);__rr();c("#pt-raw").click()},
__in=p=>{if(!__live||!p||typeof p.code!="string")return;const code=p.code,nm=typeof p.name=="string"&&p.name.trim()?p.name.trim().slice(0,60):null,rl=__RL(code);
if(rl){if(__raw||rl!==__rl){let r=null;try{r=JSON.parse(rl)}catch{}if(r&&Array.isArray(r.layers)&&r.layers.length&&r.layers.every(t=>v[t.type])){window.__leaveRaw();__rl=rl;E(r,nm||$);__apply(code);F(),Y();try{__last=B(m,$||"Untitled")}catch{}Z();return}}
if(__apply(code)){F(),Y();try{__last=B(m,$||"Untitled")}catch{}Z()}return}
const vars=__pv(code);if(!vars.length)return;const sig=vars.map(x=>x.n).join();
if(__raw&&__raw.sig===sig&&(!nm||nm===$)){__raw.code=code;for(const x of vars){const o=__raw.vars.find(y=>y.n===x.n);o&&o.val!==x.val&&(o.val=x.val,o.set&&o.set(x.val))}}else __er(nm||$,code,vars)},
__fxin=p=>{if(!p||!p.schema||!p.state)return;if(!__fxr){__fxr={reg:{},st:p.state};const P=c("#pp-fx");P.textContent="";const nt=document.createElement("p");nt.className="note";nt.textContent="The same stages as Generator tools > Effects. Edit on either side.";P.append(nt);for(const[k,title,,,rows]of p.schema){const d=document.createElement("details"),s=document.createElement("summary"),i=document.createElement("div");d.className="sec";d.dataset.k="fx-"+k;s.textContent=title;i.className="in";d.append(s,i);const h=__fxr.st[k]||{},reg=__fxr.reg[k]={},send=(key,val)=>parent.postMessage({p2fxset:{k,key,val}},"*"),tg=document.createElement("label"),cb=document.createElement("input"),kn=document.createElement("span");tg.className="tog row1";cb.type="checkbox";cb.checked=!!h.on;kn.className="knob";tg.append(cb,kn,"Use on this design");cb.onchange=()=>{h.on=cb.checked;send("on",h.on)};reg.on=x=>{h.on=x;cb.checked=!!x};i.append(tg);if(k==="att"){const n=document.createElement("p"),b=document.createElement("button");n.className="note";reg.n=x=>{n.textContent=x+" attractor"+(x===1?"":"s")+" - draw them in the Draw view"};reg.n(h.n||0);b.type="button";b.className="btn";b.textContent="Clear attractors";b.onclick=()=>send("list",[]);i.append(n,b)}for(const[key,label,a,b2,st]of rows){const r=Q(h,Array.isArray(a)?[key,label,a]:[key,label,a,st,b2],()=>send(key,h[key]));reg[key]=x=>{h[key]=x;const sl=r.querySelector("input[type=range]"),nu=r.querySelector("input[type=number]"),se=r.querySelector("select");if(se)se.value=x;if(sl){sl.value=x;nu.value=x;H(sl)}};i.append(r)}P.append(d)}}
for(const k in p.state)for(const key in p.state[k]){const f=__fxr.reg[k]&&__fxr.reg[k][key];f&&f(p.state[k][key])}};
window.__leaveRaw=()=>{__raw&&(__raw=null,__last="",__tabs(!1))};__tabs(!1);
'''
    s=sub(s,'window.__out=()=>{if(!__live||!me)return;let code;try{code=B(m,$||"Untitled")}catch{return}if(code===__last)return;__last=code;','window.__out=()=>{if(!__live||!me||__raw)return;let code;try{code=B(m,$||"Untitled")}catch{return}if(code===__last)return;__last=code;__rl=__RL(code);')
    s=sub(s,'let __live=!1,__last="";','let __live=!1,__last="";'+JS.replace('\n','\n',1)+'\n') if False else s
    # insert helpers right before window.__out (they need __live/__last/__apply already declared)
    s=sub(s,'window.__out=()=>{if(!__live||!me||__raw)return;',JS+'window.__out=()=>{if(!__live||!me||__raw)return;')
    s=sub(s,'__live=!!d.p2split;document.body.classList.toggle("sp-on",__live);__last="";__live&&window.__out()}','__live=!!d.p2split;document.body.classList.toggle("sp-on",__live);__last=""}')
    s=sub(s,'if(d.p2sync&&typeof d.p2sync.code=="string"&&__live&&__apply(d.p2sync.code)){F(),Y();try{__last=B(m,$||"Untitled")}catch{}Z()}','d.p2sync&&__in(d.p2sync),d.p2fx&&__fxin(d.p2fx)')
    s=sub(s,'E=function(e,n,a=!0){m=M(structuredClone(e))','E=function(e,n,a=!0){window.__leaveRaw&&window.__leaveRaw();m=M(structuredClone(e))')
    s=sub(s,'ge=e=>{const n=JSON.parse(e);m=n.rec','ge=e=>{window.__leaveRaw&&window.__leaveRaw();const n=JSON.parse(e);m=n.rec')
    open(f,'w').write(s)
# ---------------- root ----------------
f=R+'index.html'; s=open(f).read()
if 'p2fxset' not in s:
    s=sub(s,'fxPanel:Be}','fxPanel:Be,get fxSchema(){return ro},setFx:(k,key,val)=>{I[k][key]=val;Z()}}')
    old='{const pd=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value");let tm;Object.defineProperty(M,"value",{configurable:!0,get(){return pd.get.call(this)},set(v){pd.set.call(this,v);SPL.on&&SPL.live&&(clearTimeout(tm),tm=setTimeout(()=>{const c=pd.get.call(M);c!==SPL.last&&lpost({p2sync:{code:c}})},300))}})}'
    new='{const pd=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value");let tm;const push=(d=300)=>{SPL.last&&pd.get.call(M)!==SPL.last&&(SPL.last="");SPL.on&&SPL.live&&(clearTimeout(tm),tm=setTimeout(()=>{const c=pd.get.call(M);c!==SPL.last&&lpost({p2sync:{code:c,name:V}})},d))};window.__p2push=push;Object.defineProperty(M,"value",{configurable:!0,get(){return pd.get.call(this)},set(v){pd.set.call(this,v);push()}})}'
    s=sub(s,old,new)
    s=sub(s,'M.addEventListener("input",()=>{po(),le(450)})','M.addEventListener("input",()=>{po(),le(450),window.__p2push&&window.__p2push(500)})')
    J='''<script>(()=>{const lab=()=>document.getElementById("labf").contentWindow,P=()=>window.__paragami;let last="",ready=!1;const sendDesign=()=>{const live=document.getElementById("livebtn").getAttribute("aria-pressed")==="true";lab().postMessage({p2split:live},"*");live&&lab().postMessage({p2sync:{code:P().code.value,name:document.getElementById("pname").textContent}},"*");last=""},sendFx=()=>{if(!ready||!P()||!P().fx)return;const I=P().fx,st={};for(const k in I){const o={...I[k]};if(k==="att"){o.n=(I.att.list||[]).length;delete o.list}st[k]=o}const j=JSON.stringify(st);if(j!==last){last=j;lab().postMessage({p2fx:{schema:P().fxSchema,state:st}},"*")}};addEventListener("message",e=>{const d=e.data;if(!d||e.source!==lab())return;if(d.p2ready){ready=!0;setTimeout(()=>{sendDesign();sendFx()},60)}if(d.p2fxset){const s=d.p2fxset,I=P().fx;if(typeof s.k=="string"&&typeof s.key=="string"&&I[s.k]&&Object.prototype.hasOwnProperty.call(I[s.k],s.key)){const o=document.querySelector("#fx details[open]"),id=o&&o.id;P().setFx(s.k,s.key,s.val);P().fxPanel();id&&document.getElementById(id)&&(document.getElementById(id).open=!0)}}});document.getElementById("livebtn").addEventListener("click",()=>setTimeout(sendDesign,40));setInterval(sendFx,350)})()</script>
</body>'''
    s=sub(s,'</body>',J)
    open(f,'w').write(s)
print('ok')
