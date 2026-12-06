#!/usr/bin/env python3
"""Splice the pattern module into index.html (idempotent, anchored, fails loudly).

  python3 src/patch_pattern.py          # patch ../index.html in place
  python3 src/patch_pattern.py --check  # exit 1 if index.html is not up to date

What it writes (each block sits between markers, so a re-run only refreshes them):
  1. engine.js + the cellsFor wrapper at the end of <script type="text/plain" id="engine"> (the Worker text, scripts call PG)
  2. engine.js again as <script id="pg-engine"> right after it (same bytes, the 2D editor uses it)
  3. panel.css as <style id="pg-panel-css"> before </head>
  4. panel.js as <script id="pg-panel"> and the mount code <script id="pg-mount"> before </body>
  5. design 'Pattern' (in ae), its picker group (Ft) and first-run start design
  6. layout: the Effects and Print tabs leave the left rail (it keeps Shape / Board / Colour); their panels become hidden source
     holders (#pgx-src-fx / #pgx-src-print) that mount.js moves into two right-column sections; the Draw view and the model chip
     open those sections through window.__pgSec instead of the removed tabs
"""
import os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = os.path.join(ROOT, 'index.html')
rd = lambda p: open(os.path.join(ROOT, p), encoding='utf-8').read()


def die(msg):
    sys.exit('patch_pattern: ' + msg)


def once(s, anchor, what):
    n = s.count(anchor)
    if n != 1:
        die('anchor for %s found %d times (expected 1): %r' % (what, n, anchor[:70]))
    return s.index(anchor)


def put(s, begin, end, body, anchor, what):
    """Replace the marked block if present, else insert it before the anchor."""
    if s.count(begin) > 1:
        die('duplicate marker ' + begin)
    if begin in s:
        i = s.index(begin)
        if end not in s[i:]:
            die('missing end marker after ' + begin)
        j = s.index(end, i) + len(end)
        return s[:i] + begin + body + end + s[j:]
    i = once(s, anchor, what)
    return s[:i] + begin + body + end + s[i:]


def main():
    s = open(INDEX, encoding='utf-8').read()
    eng, css, panel = rd('src/pattern/engine.js'), rd('src/pattern/panel.css'), rd('src/pattern/panel.js')
    mount = rd('src/pattern/mount.js')
    for n, t in (('engine.js', eng), ('panel.css', css), ('panel.js', panel), ('mount.js', mount)):
        if '</script' in t.lower() or '</style' in t.lower():
            die(n + ' contains a closing tag')
    orig = s

    # 1. Worker engine text: PG after the engine's own definitions, then the Generator cellsFor
    ET = '<script type="text/plain" id="engine">'
    if s.count(ET) != 1:
        die('engine text script not found exactly once')
    a = s.index(ET)
    b = s.index('</script>', a)
    txt = s[a:b]
    for need in ('function __cell(', 'function __keep(', 'function __done(', 'function perf(', 'function block('):
        if need not in txt:
            die('engine text lacks ' + need)
    B1, E1 = '\n/*PG:begin-engine*/\n', '\n/*PG:end-cellsFor*/'
    if B1 in txt:
        txt = txt[:txt.index(B1)]
    cells_for = (
        '\n/*PG:end-engine*/\nPG.cellsFor=(spec,w,h)=>{__W=+w;__H=+h;const out=[];for(const c of PG.cells(spec,w,h)){const p=__keep(c.poly);if(!p)continue;'
        'const g=__cell(p);g.i=c.i;g.px=c.px;g.py=c.py;if(c.rot!=null)g.rot=c.rot;out.push(g)}return out};')
    s = s[:a] + txt + B1 + eng.rstrip('\n') + cells_for + E1 + s[b:]

    # 2. page copy of the engine (same bytes), directly after the engine text
    B2, E2 = '<script id="pg-engine">/*PG:begin-engine*/\n', '\n/*PG:end-engine*/</script>'
    block2 = B2 + eng.rstrip('\n') + E2
    if B2 in s:
        i, j = s.index(B2), s.index(E2) + len(E2)
        s = s[:i] + block2 + s[j:]
    else:
        b = s.index('</script>', s.index(ET)) + len('</script>')
        s = s[:b] + '\n' + block2 + s[b:]

    # 3. css
    s = put(s, '<style id="pg-panel-css">', '</style>', css, '</head>', 'head end')
    # 4. panel + mount
    s = put(s, '<script id="pg-panel">', '</script>\n', panel.rstrip('\n') + '\n', '</body>', 'body end')
    s = put(s, '<script id="pg-mount">', '</script>\n', mount.rstrip('\n') + '\n', '</body>', 'body end')

    # 5. design Pattern, picker group, first-run start
    # topFlow 0: the page's surface smoothing would flatten the Angle / Fluidity targets
    AE = ',ae={Pattern:PG.script(PG.defaults("array"),S.replace(/(let topFlow\\s*=\\s*)1/,(m,a)=>a+"0")),Interference:'
    if ',ae={Pattern:' in s:
        i = once(s, ',ae={Pattern:', 'design list'); j = s.index(',Interference:', i)
        s = s[:i] + AE + s[j + len(',Interference:'):]
    else:
        i = once(s, ',ae={Interference:', 'design list')
        s = s[:i] + AE + s[i + len(',ae={Interference:'):]
    if 'Ft={Pattern:["Pattern"],' not in s:
        i = once(s, 'Ft={Waves:[', 'picker groups')
        s = s[:i] + 'Ft={Pattern:["Pattern"],Waves:[' + s[i + len('Ft={Waves:['):]
    if ':xe("Pattern")}' not in s:
        i = once(s, ':xe("Ripple")}', 'first-run design')
        s = s[:i] + ':xe("Pattern")}' + s[i + len(':xe("Ripple")}'):]

    # 6. left rail = Shape, Board, Colour; Effects and Print live in the right column (see mount.js)
    def swap(s, old, new, what):
        if new in s:
            return s
        once(s, old, what)
        return s.replace(old, new)

    def drop_tab(s, tid):
        a = s.find('<button type="button" role="tab" id="pt-%s"' % tid)
        if a < 0:
            return s
        b = s.index('</button>\n', a) + len('</button>\n')
        return s[:a] + s[b:]
    s = drop_tab(drop_tab(s, 'fx'), 'print')
    s = swap(s, '<div class="pp" id="pp-fx" role="tabpanel" aria-labelledby="pt-fx" hidden>',
             '<div id="pgx-src-fx" hidden><b class="cnt" id="fxn" hidden></b>', 'Effects panel')
    s = swap(s, '<div class="pp" id="pp-print" role="tabpanel" aria-labelledby="pt-print" hidden>',
             '<div id="pgx-src-print" hidden><b class="cnt warn" id="prn" hidden>!</b>', 'Print panel')
    s = swap(s, '<div class="ptabs" role="tablist" aria-label="Control sections">',
             '<!-- Left rail: Shape, Board, Colour. A future "Part shape" tab is one more button (id pt-x, data-t="x") plus one more .pp panel (id pp-x) here; the tab code reads every .ptabs [role=tab]. Effects and Print live in the right column. -->\n'
             '<div class="ptabs" role="tablist" aria-label="Control sections">', 'tab rail')
    s = swap(s, '.ptabs{flex:none;display:grid;grid-template-columns:repeat(5,1fr)', '.ptabs{flex:none;display:grid;grid-template-columns:repeat(3,1fr)', 'tab rail columns')
    s = swap(s, 'Pe("fx");const e=u("#sec-att")', 'window.__pgSec("fx");const e=u("#sec-att")', 'Draw view -> Effects')
    s = swap(s, 'u("#mchip").onclick=()=>{Pe("print"),u("#pt-print").focus()}', 'u("#mchip").onclick=()=>window.__pgSec("print")', 'model chip -> Print')

    if '--check' in sys.argv:
        sys.exit(0 if s == orig else 1)
    if s != orig:
        open(INDEX, 'w', encoding='utf-8').write(s)
        print('patch_pattern: index.html updated')
    else:
        print('patch_pattern: index.html already up to date')


main()
