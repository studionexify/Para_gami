#!/usr/bin/env python3
"""Splice the pattern module and the three-column Blender layout into ../../generator/index.html
(idempotent, anchored, fails loudly; every block sits between markers so a re-run only refreshes it).

  python3 paragami-2-0/src/patch_generator.py          # patch generator/index.html in place
  python3 paragami-2-0/src/patch_generator.py --check  # exit 1 when it is not up to date

Sources: src/pattern/{engine,panel,mount}.js, src/pattern/panel.css, src/perf_src.js, src/generator/{host,menus,lw}.js,
src/generator/layout.css, src/fonts/*.woff2.
Edit the sources, run this, then `node build.mjs` and commit generator/ and dist/.
"""
import base64, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))               # paragami-2-0/src
REPO = os.path.dirname(os.path.dirname(HERE))
INDEX = os.path.join(REPO, 'generator', 'index.html')
rd = lambda p: open(os.path.join(HERE, p), encoding='utf-8').read()


def die(msg):
    sys.exit('patch_generator: ' + msg)


def once(s, anchor, what):
    n = s.count(anchor)
    if n != 1:
        die('anchor for %s found %d times (expected 1): %r' % (what, n, anchor[:80]))
    return s.index(anchor)


def put(s, begin, end, body, anchor, what, after=False):
    """Replace the marked block when present, else insert it before (or after) the anchor."""
    if s.count(begin) > 1:
        die('duplicate marker ' + begin)
    if begin in s:
        i = s.index(begin)
        if end not in s[i:]:
            die('missing end marker after ' + begin)
        j = s.index(end, i) + len(end)
        return s[:i] + begin + body + end + s[j:]
    i = once(s, anchor, what) + (len(anchor) if after else 0)
    return s[:i] + begin + body + end + s[i:]


def swap(s, old, new, what):
    if new in s:
        return s
    once(s, old, what)
    return s.replace(old, new)


def main():
    s = open(INDEX, encoding='utf-8').read()
    orig = s
    eng, perf = rd('pattern/engine.js'), rd('perf_src.js').strip()
    for n, t in (('engine.js', eng), ('panel.js', rd('pattern/panel.js')), ('mount.js', rd('pattern/mount.js')), ('host.js', rd('generator/host.js')),
                 ('menus.js', rd('generator/menus.js')), ('lw.js', rd('generator/lw.js')), ('panel.css', rd('pattern/panel.css')), ('layout.css', rd('generator/layout.css'))):
        if '</script' in t.lower() or '</style' in t.lower():
            die(n + ' contains a closing tag')
    # perf(): the engine's own pieces are made with block(); the cut-through piece is one more primitive. In the Generator a piece
    # scales with the pattern scale like block() and counts as un-numbered (a number would sit in the hole).
    perf = perf.replace('T=max(u(e.h,6,"h"),.6)', 'T=max(u(e.h,6,"h")*__SCL,.6)').replace('nolab:!1,', 'nolab:__NUM>0,')
    if '__SCL' not in perf or 'nolab:__NUM>0' not in perf:
        die('perf_src.js no longer matches the two scaling anchors')

    # ---- 1. Worker engine text: perf(), then PG and the Generator's cellsFor ----
    ET = '<script type="text/plain" id="engine">'
    if s.count(ET) != 1:
        die('engine text script not found exactly once')
    a = s.index(ET)
    b = s.index('</script>', a)
    txt = s[a:b]
    for need in ('function __cell(', 'function __keep(', 'function __done(', 'function block(', 'function __inset(', 'function __convex('):
        if need not in txt:
            die('engine text lacks ' + need)
    B1 = '\n/*PG:begin-engine*/\n'
    P0, P1 = '\n/*PG:begin-perf*/\n', '\n/*PG:end-perf*/'
    for m in (P0, B1):
        if m in txt:
            txt = txt[:txt.index(m)]
            break
    # __keep returns the convex pieces of a cell that lie in the board (a cell may split in two); each one becomes a cell.
    # Pieces too small to print join a neighbour (__mend, Rule 1), which keeps that neighbour's design data.
    cells_for = ('\n/*PG:end-engine*/\nPG.cellsFor=(spec,w,h)=>{__W=+w;__H=+h;const P=[],M=[];__SL=[];try{for(const c of PG.cells(spec,w,h))for(const p of __keep(c.poly)){P.push(p);M.push(c)}'
                 '__mend(P,__SL)}finally{__SL=null}return P.map((p,k)=>{const c=M[k],g=__cell(p);g.i=c.i;g.px=c.px;g.py=c.py;if(c.rot!=null)g.rot=c.rot;return g})};')
    # PG.taken(): a predicate on cells, true where a cell overlaps (by more than 0.05 mm) the plan-view hull of a piece built so far. A pattern added to
    # a design calls it before its loop, so the design keeps its pieces and the pattern fills only the free board (no two pieces in one place).
    # shortcut: every cell is tested against every piece (bounding boxes first); add a grid when designs pass a few thousand pieces.
    cells_for += ('PG.taken=()=>{const H=[];for(const o of __out){const V=o.V,P=[];for(let i=0;i<V.length;i+=3)P.push([V[i],V[i+1]]);const h=__hull(P);if(h.length<3)continue;'
                  'let x0=1/0,y0=1/0,x1=-1/0,y1=-1/0;for(const q of h){x0=min(x0,q[0]);x1=max(x1,q[0]);y0=min(y0,q[1]);y1=max(y1,q[1])}H.push([h,x0,y0,x1,y1])}'
                  'const pr=(p,nx,ny)=>{let a=1/0,b=-1/0;for(const q of p){const d=nx*q[0]+ny*q[1];a=min(a,d);b=max(b,d)}return[a,b]},'
                  'sep=(A,B)=>{for(const P of[A,B])for(let i=0;i<P.length;i++){const a=P[i],c=P[(i+1)%P.length],l=hypot(c[0]-a[0],c[1]-a[1]);if(l<1e-9)continue;'
                  'const nx=(c[1]-a[1])/l,ny=(a[0]-c[0])/l,u=pr(A,nx,ny),w=pr(B,nx,ny);if(u[1]<=w[0]+.05||w[1]<=u[0]+.05)return true}return false};'
                  'return c=>{const p=c.poly||c;let x0=1/0,y0=1/0,x1=-1/0,y1=-1/0;for(const q of p){x0=min(x0,q[0]);x1=max(x1,q[0]);y0=min(y0,q[1]);y1=max(y1,q[1])}'
                  'return H.some(t=>t[1]<x1-.05&&t[3]>x0+.05&&t[2]<y1-.05&&t[4]>y0+.05&&!sep(p,t[0]))}};')
    # PG.drive(pin, field, keep, colours): the pieces built so far (the design a pattern was added to) take the pattern where pin(x, y) holds:
    # height x (keep/100 + (1 - keep/100) * h), so a piece keeps keep % of its height where the pattern is low; colour group bands(h, colours);
    # and the pattern's lean (its tilt slope t), the way the effects pass one on: block tilt += t, loft lean += t * h / 2 mm, part lean += t / 2.
    # h and t are sampled at the centre of the piece's plan bounding box. Recorded pieces (block/loft/part) get new options and are rebuilt in place,
    # as __flow does, so the top flow and the effects (which rebuild from those options) keep the change; other pieces (perf) are scaled in z above
    # their own bottom and sheared by t / 2.
    # shortcut: field.at() searches the nearest cell linearly for points that are not cell centres; fine for a few hundred pieces, add a grid past that.
    cells_for += ('PG.drive=(pin,fld,keep,colours)=>{const k=clamp(+keep/100||0),n=__out.length,R=new Map(),T=o=>[+(o&&o[0])||0,+(o&&o[1])||0];'
                  'for(const r of __Bk)R.set(r.i,[r,(o,h,t,g)=>{const a=T(o.tilt);return Object.assign({},o,{h:max(h,.6/__SCL),group:g,tilt:[a[0]+t[0],a[1]+t[1]]})},o=>block(r.c,o,r.i)]);'
                  'for(const r of __L)R.set(r.i,[r,(o,h,t,g)=>{const a=T(o.lean);h=max(h,4/__SCL);return Object.assign({},o,{h,group:g,lean:[a[0]+t[0]*h*.5,a[1]+t[1]*h*.5]})},o=>{__out[r.i]=__loft(r.c,o,r.f,r.s,r.i+1)}]);'
                  'for(const r of __P)R.set(r.i,[r,(o,h,t,g)=>{const n=Object.assign({},o,{h:max(h,2/__SCL),group:g});if(t[0]||t[1]){const a=(+o.dir||0)*PI/180,l=+o.lean||0,lx=l*cos(a)+t[0]*.5,ly=l*sin(a)+t[1]*.5;n.lean=hypot(lx,ly);n.dir=atan2(ly,lx)*180/PI}return n},o=>{__out[r.i]=__part(r.c,o,r.i+1)}]);'
                  'for(let j=0;j<n;j++){const o=__out[j],V=o.V;let x0=1/0,y0=1/0,x1=-1/0,y1=-1/0,z0=1/0,z1=-1/0;'
                  'for(let i=0;i<V.length;i+=3){x0=min(x0,V[i]);x1=max(x1,V[i]);y0=min(y0,V[i+1]);y1=max(y1,V[i+1]);z0=min(z0,V[i+2]);z1=max(z1,V[i+2])}'
                  'const x=(x0+x1)/2,y=(y0+y1)/2;if(!(z1>z0)||!pin(x,y))continue;const s=fld.at({x,y}),f=k+(1-k)*s.h,g=bands(s.h,colours),t=T(s.tilt),e=R.get(j);'
                  'if(e){const r=e[0],oo=e[1](r.o,(r.o.h!=null?+r.o.h:(z1-z0)/__SCL)*f,t,g);try{e[2](oo);r.o=oo}catch(err){__out[j]=o}continue}'
                  'const ff=max(f,.6/(z1-z0));for(let i=0;i<V.length;i+=3){const dz=(V[i+2]-z0)*ff;V[i]+=t[0]*.5*dz;V[i+1]+=t[1]*.5*dz;V[i+2]=z0+dz}'
                  'if(o.tc){const dz=(o.tc[2]-z0)*ff;o.tc[0]+=t[0]*.5*dz;o.tc[1]+=t[1]*.5*dz;o.tc[2]=z0+dz}o.group=g}};')
    s = s[:a] + txt + P0 + perf + P1 + B1 + eng.rstrip('\n') + cells_for + '\n/*PG:end-cellsFor*/' + s[b:]

    # ---- 2. page copy of the engine (same bytes), directly after the engine text ----
    B2, E2 = '<script id="pg-engine">/*PG:begin-engine*/\n', '\n/*PG:end-engine*/</script>'
    block2 = B2 + eng.rstrip('\n') + E2
    if B2 in s:
        i, j = s.index(B2), s.index(E2) + len(E2)
        s = s[:i] + block2 + s[j:]
    else:
        e = s.index('</script>', s.index(ET)) + len('</script>')
        s = s[:e] + '\n' + block2 + s[e:]

    # ---- 3. css: Inter + the Blender skin and three-column layout, then the pattern panel ----
    fonts = ''
    for w in (400, 500, 600):
        data = base64.b64encode(open(os.path.join(HERE, 'fonts', 'inter-latin-%d-normal.woff2' % w), 'rb').read()).decode()
        fonts += '@font-face{font-family:Inter;font-style:normal;font-weight:%d;font-display:swap;src:url(data:font/woff2;base64,%s) format("woff2")}\n' % (w, data)
    s = put(s, '<style id="compact">', '</style>\n', fonts + rd('generator/layout.css'), '</head>', 'head end')
    s = put(s, '<style id="pg-panel-css">', '</style>\n', rd('pattern/panel.css'), '</head>', 'head end')

    # ---- 4. head: theme boot (default Blender dark) ----
    s = swap(s, '<html lang="en">', '<html lang="en" data-theme="blender">', 'html tag')
    s = swap(s, '<meta charset="utf-8">\n',
             '<meta charset="utf-8">\n<script>try{document.documentElement.dataset.theme=localStorage.getItem("pg-theme")||"blender"}catch(e){document.documentElement.dataset.theme="blender"}</script>\n', 'meta charset')

    # ---- 5. body structure ----
    s = swap(s, '<body>\n<header class="bar">', '<body class="splitm">\n<header class="bar">', 'body tag')
    if '<nav class="menus"' not in s:
        once(s, '  <div class="tg" role="group" aria-label="Design">', 'design group')
        s = s.replace('  <div class="tg" role="group" aria-label="Design">',
                      '  <nav class="menus" id="menus" role="menubar" aria-label="Application menu"></nav>\n  <div class="tg" role="group" aria-label="Design">', 1)
    # the panel buttons stay (handlers bind to them) but the menu bar opens them; a theme button joins them
    if 'id="theme"' not in s:
        s = swap(s, '  <div class="tg" role="group" aria-label="Panels">',
                 '  <div class="tg" role="group" aria-label="Theme" hidden><button class="btn ic" id="theme" type="button" title="Theme: Blender dark / Paragami light" aria-label="Toggle Blender dark theme"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4v16"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg></button></div>\n'
                 '  <div class="tg" role="group" aria-label="Panels" hidden>', 'panels group')
    # the Export group moves from the top bar into the right column's header, beside Live sync
    if 'id="rhead"' not in s:
        i = once(s, '  <div class="tg" role="group" aria-label="Export" style="position:relative">', 'export group')
        j = s.index('</header>', i)
        exp = s[i:j].strip('\n')
        s = s[:i] + s[j:]
        sync = ('<div class="rhead" id="rhead"><b class="area">Pattern</b><div class="tg" role="group" aria-label="Sync"><button class="btn" id="livebtn" type="button" aria-pressed="true" '
                'title="On: pattern edits update the Generator script and script changes update the pattern panel. Off: the two stay independent.">Live sync</button></div>\n'
                '<span class="sp"></span>' + exp.strip() + '\n</div>\n')
        s = swap(s, '<div class="gal pgal" id="pgal" role="dialog" aria-label="Choose a starting part" hidden></div>\n',
                 '<div class="gal pgal" id="pgal" role="dialog" aria-label="Choose a starting part" hidden></div>\n'
                 '<div id="pgcol"><p class="note">Pattern panel loading</p></div>\n' + sync +
                 '<div id="splitter" role="separator" aria-orientation="vertical" aria-label="Drag to resize the pattern column" tabindex="0"></div>\n', 'gallery divs')
    s = swap(s, '  <aside class="pane left" aria-label="Design controls">\n',
             '  <aside class="pane left" aria-label="Design controls">\n    <b class="area">Generator tools</b>\n', 'left aside')
    # Effects and Print leave the left rail (it keeps Part, Board, Flow, Colour; room for more part tabs); mount.js moves their panels right
    def drop_tab(s, tid):
        a = s.find('      <button type="button" role="tab" id="pt-%s"' % tid)
        if a < 0:
            return s
        e = s.index('</button>\n', a) + len('</button>\n')
        return s[:a] + s[e:]
    s = drop_tab(drop_tab(s, 'fx'), 'print')
    s = swap(s, '<div class="pp" id="pp-fx" role="tabpanel" aria-labelledby="pt-fx" hidden>', '<div id="pgx-src-fx" hidden><b class="cnt" id="fxn" hidden></b>', 'Effects panel')
    s = swap(s, '<div class="pp" id="pp-print" role="tabpanel" aria-labelledby="pt-print" hidden>', '<div id="pgx-src-print" hidden><b class="cnt warn" id="prn" hidden>!</b>', 'Print panel')
    s = swap(s, '.ptabs{flex:none;display:grid;grid-template-columns:repeat(6,1fr)', '.ptabs{flex:none;display:grid;grid-template-columns:repeat(4,1fr)', 'tab rail columns')
    s = swap(s, "tab('draw');ptab('fx');const a=$('#sec-att')", "tab('draw');window.__pgSec('fx');const a=$('#sec-att')", 'Draw view -> Effects')
    s = swap(s, "$('#mchip').onclick=()=>{ptab('print');$('#pt-print').focus()}", "$('#mchip').onclick=()=>window.__pgSec('print')", 'model chip -> Print')
    # centre: 2D pattern editor overlay and the 3D / 2D toggle
    VW = ('<div id="pg2d" hidden></div>\n    <div class="seg vw" role="group" aria-label="Editor view"><button type="button" id="vw3d" aria-pressed="true" title="3D view of the relief">'
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 2 20.7 7v10L12 22 3.3 17V7zM12 12l8.7-5M12 12v10M12 12 3.3 7"/></svg><span>3D</span></button>'
          '<button type="button" id="vw2d" aria-pressed="false" title="2D pattern editor"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
          '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1.5"/><circle cx="16" cy="9" r="1.5"/><circle cx="9" cy="16" r="1.5"/><circle cx="16" cy="16" r="1.5"/></svg><span>2D Pattern</span></button></div>\n')
    s = swap(s, '    <div class="drw" id="drw"></div>\n', '    <div class="drw" id="drw"></div>\n    ' + VW, 'centre views')

    # ---- 6. design Pattern (first in the picker) ----
    # topFlow 0: the page's surface smoothing would flatten the Angle / Fluidity targets; the orphan trailing group header is dropped
    PD = ("'Pattern':PG.script(PG.defaults(\"array\"),HEAD.replace(/(let topFlow\\s*=\\s*)1/,(m,a)=>a+\"0\").replace(/\\/\\* \\[Board\\] \\*\\/\\n$/,\"\")),\n")
    if "const PRESETS={\n'Pattern':" in s:
        i = s.index("const PRESETS={\n'Pattern':") + len('const PRESETS={\n')
        j = s.index("\n'Part designer':", i) + 1
        s = s[:i] + PD + s[j:]
    else:
        s = swap(s, 'const PRESETS={\n', 'const PRESETS={\n' + PD, 'preset list')
    s = swap(s, "const CAT={'Parts & flows':[", "const CAT={Pattern:['Pattern'],'Parts & flows':[", 'picker groups')

    # ---- 7. scripts after the page script: host bridge, column width, menus, panel, mount ----
    # host.js goes inside the page script's own block (its let/const bindings are not global), just before the block closes
    PS = "<script>\n{\nconst $=s=>document.querySelector(s);"
    a = once(s, PS, 'page script start')
    e = s.index('\n}\n</script>', a)
    H0, H1 = '\n/*PG:begin-host*/\n', '\n/*PG:end-host*/'
    if H0 in s[a:e]:
        i = s.index(H0, a)
        s = s[:i] + H0 + rd('generator/host.js').rstrip('\n') + H1 + s[s.index(H1, i) + len(H1):]
    else:
        s = s[:e] + H0 + rd('generator/host.js').rstrip('\n') + H1 + s[e:]
    for sid, body in (('pg-lw', rd('generator/lw.js')), ('pg-menus', rd('generator/menus.js')),
                      ('pg-panel', rd('pattern/panel.js')), ('pg-mount', rd('pattern/mount.js'))):
        s = put(s, '<script id="%s">' % sid, '</script>\n', body.rstrip('\n') + '\n', '</body>', 'body end')

    if '--check' in sys.argv:
        sys.exit(0 if s == orig else 1)
    if s != orig:
        open(INDEX, 'w', encoding='utf-8').write(s)
        print('patch_generator: generator/index.html updated')
    else:
        print('patch_generator: generator/index.html already up to date')


main()
