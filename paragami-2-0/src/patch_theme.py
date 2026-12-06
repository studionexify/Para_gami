import re
R='/home/user/Para_gami/paragami-2-0/'
BOOT='<script>try{document.documentElement.dataset.theme=localStorage.getItem("pg-theme")||"blender"}catch(e){document.documentElement.dataset.theme="blender"}</script>'
TIT='document.querySelectorAll(".ptabs button").forEach(b=>b.title=[...b.childNodes].filter(n=>n.nodeType==3).map(n=>n.data).join("").trim()),'
def sub(s,a,b):
    assert s.count(a)==1,(a,s.count(a)); return s.replace(a,b)
def common(s):
    if 'data-theme' in s: return None
    s=sub(s,'<html lang="en">','<html lang="en" data-theme="blender">')
    return sub(s,'<meta charset="utf-8">','<meta charset="utf-8">'+BOOT)
# root
f=R+'index.html'; s=common(open(f).read())
s=sub(s,'<div class="tg" role="group" aria-label="Panels">','<div class="tg" role="group" aria-label="Theme"><button class="btn ic" id="theme" type="button" title="Theme: Blender dark / Paragami light" aria-label="Toggle Blender dark theme"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4v16" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg></button></div>\n<div class="tg" role="group" aria-label="Panels">')
s=sub(s,'addEventListener("message",e=>{const o=e.data&&e.data.p2open;','window.pgTheme=t=>{document.documentElement.dataset.theme=t;try{localStorage.setItem("pg-theme",t)}catch{}lpost({p2theme:t})},u("#theme").onclick=()=>window.pgTheme(document.documentElement.dataset.theme==="blender"?"light":"blender"),u("#labf").addEventListener("load",()=>lpost({p2theme:document.documentElement.dataset.theme})),'+TIT+'addEventListener("message",e=>{const o=e.data&&e.data.p2open;')
open(f,'w').write(s)
# lab
f=R+'paragami2/index.html'; s=common(open(f).read())
s=sub(s,'addEventListener("message",e=>{if(!me||e.source!==parent||!e.data)return;const d=e.data;if("p2split"in d)','addEventListener("message",e=>{const t=e.data&&e.data.p2theme;e.source===parent&&(t==="blender"||t==="light")&&(document.documentElement.dataset.theme=t)}),'+TIT+'addEventListener("message",e=>{if(!me||e.source!==parent||!e.data)return;const d=e.data;if("p2split"in d)')
open(f,'w').write(s); print('ok')
