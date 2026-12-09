/* Paragami pattern panel (ES2019). PGPanel.mount(el2d, elProps, host) -> {load, getSpec, destroy}.
   Uses only the documented PG API (bare global `PG`) and the host object from docs/pattern-contract.md. */
var PGPanel = (function () {
  'use strict';
  var TABS = [
    { k: 'height', l: 'Height', unit: 'Ratio' },
    { k: 'angle', l: 'Angle', unit: 'Degrees (°)' },
    { k: 'fluidity', l: 'Fluidity', unit: 'Ratio' },
    { k: 'variation', l: 'Variation', unit: 'Ratio' }];
  var SHAPES = [['circle', 'Circle'], ['rrect', 'Rounded square'], ['hex', 'Hexagon'], ['star', 'Star'], ['slot', 'Slot']];
  var BTYPES = [['none', 'None'], ['circle', 'Circle'], ['rrect', 'Rounded Rect'], ['custom', 'Custom']];
  var RAMP = [[20, 24, 48], [38, 64, 110], [37, 110, 130], [60, 160, 140], [120, 200, 130]];
  var LS = 'pg-pattern-presets';
  var FLIP = { gridOffsetZ: 1, gridAngle: 1, rotation: 1, crossRowSpin: 1 };
  var IC = {
    sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    height: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
    angle: '<path d="M5 19L19 5M5 19h14M11 19a6 6 0 0 0-2-4"/>',
    fluidity: '<path d="M3 12c3-6 6-6 9 0s6 6 9 0"/>',
    variation: '<circle class="f" cx="6" cy="7" r="1.6"/><circle class="f" cx="15" cy="6" r="1.6"/><circle class="f" cx="10" cy="13" r="1.6"/><circle class="f" cx="18" cy="15" r="1.6"/><circle class="f" cx="6" cy="18" r="1.6"/>',
    point: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8"/>',
    line: '<path d="M4 18L20 6"/><circle cx="4" cy="18" r="1.5"/><circle cx="20" cy="6" r="1.5"/>',
    curve: '<path d="M4 18C8 2 14 22 20 6"/>',
    value: '<path d="M5 9h14M5 15h14"/>',
    range: '<path d="M5 6v12M19 6v12M5 12h14"/>',
    trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle class="f" cx="9" cy="9" r="1.2"/><circle class="f" cx="15" cy="15" r="1.2"/><circle class="f" cx="15" cy="9" r="1.2"/><circle class="f" cx="9" cy="15" r="1.2"/>',
    select: '<path d="M6 4l12 7-5 1.5L11 18z"/>',
    zoom: '<circle cx="10" cy="10" r="6"/><path d="M15 15l5 5M10 7v6M7 10h6"/>',
    ruler: '<rect x="3" y="9" width="18" height="6" rx="1"/><path d="M7 9v3M11 9v2M15 9v3M19 9v2"/>',
    undo: '<path d="M9 7L4 12l5 5M4 12h10a6 6 0 0 1 6 6"/>',
    redo: '<path d="M15 7l5 5-5 5M20 12H10a6 6 0 0 0-6 6"/>',
    fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    cube: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
    grid: '<g class="f"><circle cx="6" cy="6" r="1.5"/><circle cx="12" cy="6" r="1.5"/><circle cx="18" cy="6" r="1.5"/><circle cx="6" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="18" cy="12" r="1.5"/><circle cx="6" cy="18" r="1.5"/><circle cx="12" cy="18" r="1.5"/><circle cx="18" cy="18" r="1.5"/></g>',
    board: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 9h3M9 4v3"/>',
    boundary: '<rect x="4" y="4" width="16" height="16" rx="2" stroke-dasharray="3 3"/>',
    preset: '<path d="M6 4h12v17l-6-4-6 4z"/>',
    style: '<circle cx="9" cy="9" r="4"/><rect x="12" y="12" width="8" height="8" rx="1"/>',
    chev: '<path d="M6 9l6 6 6-6"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    reset: '<path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4"/>',
    cells: '<path d="M4 4h16v16H4zM4 11l7-3 9 4M11 8V4M11 8l-2 7 5 5"/>',
    sizefx: '<circle cx="7" cy="12" r="2"/><circle cx="14" cy="12" r="4"/><circle cx="19" cy="12" r="1" class="f"/>'
  };

  /* ---------- tiny helpers ---------- */
  function h(tag, cls, txt, at) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    if (at) for (var k in at) e.setAttribute(k, at[k]);
    return e;
  }
  function ic(name) {
    var s = h('span', 'pgp-ic');
    s.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + (IC[name] || '') + '</svg>';
    return s;
  }
  function btn(label, icon, at) {
    var b = h('button', 'btn', null, at);
    b.type = 'button';
    if (icon) b.appendChild(ic(icon));
    if (label) b.appendChild(document.createTextNode(label));
    return b;
  }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function dec(step) { var s = String(step), i = s.indexOf('.'); return i < 0 ? 0 : s.length - i - 1; }
  var POLY = {};
  function unit(shape) { /* unit polygon, diameter 1, +y up */
    if (POLY[shape]) return POLY[shape];
    var a = [], i, t, r, k, cx, cy;
    if (shape === 'hex') for (i = 0; i < 6; i++) a.push([.5 * Math.cos(i * Math.PI / 3), .5 * Math.sin(i * Math.PI / 3)]);
    else if (shape === 'star') for (i = 0; i < 10; i++) { r = i % 2 ? .21 : .5; t = i * Math.PI / 5 - Math.PI / 2; a.push([r * Math.cos(t), r * Math.sin(t)]); }
    else if (shape === 'slot') {
      for (i = 0; i <= 8; i++) { t = -Math.PI / 2 + i / 8 * Math.PI; a.push([.3 + .2 * Math.cos(t), .2 * Math.sin(t)]); }
      for (i = 0; i <= 8; i++) { t = Math.PI / 2 + i / 8 * Math.PI; a.push([-.3 + .2 * Math.cos(t), .2 * Math.sin(t)]); }
    } else if (shape === 'rrect') {
      var cs = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
      for (k = 0; k < 4; k++) {
        cx = cs[k][0] * .32; cy = cs[k][1] * .32;
        for (i = 0; i <= 4; i++) { t = (k + i / 4) * Math.PI / 2; a.push([cx + .18 * Math.cos(t), cy + .18 * Math.sin(t)]); }
      }
    } else for (i = 0; i < 20; i++) a.push([.5 * Math.cos(i / 20 * 6.2832), .5 * Math.sin(i / 20 * 6.2832)]);
    return (POLY[shape] = a);
  }
  function shapeIcon(shape) {
    var s = h('span', 'pgp-ic');
    var pts = unit(shape).map(function (p) { return (12 + p[0] * 18).toFixed(1) + ',' + (12 - p[1] * 18).toFixed(1); }).join(' ');
    s.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><polygon points="' + pts + '"/></svg>';
    return s;
  }
  function ramp(t) {
    t = clamp(t, 0, 1) * (RAMP.length - 1);
    var i = Math.min(RAMP.length - 2, Math.floor(t)), f = t - i, a = RAMP[i], b = RAMP[i + 1];
    return 'rgb(' + Math.round(a[0] + (b[0] - a[0]) * f) + ',' + Math.round(a[1] + (b[1] - a[1]) * f) + ',' + Math.round(a[2] + (b[2] - a[2]) * f) + ')';
  }
  function opts(q) {
    return (q.options || q.opts || []).map(function (o) { return Array.isArray(o) ? [o[0], o[1] != null ? o[1] : String(o[0])] : [o, String(o)]; });
  }

  /* ---------- Create pattern design from an existing (non-pattern) script: keep the board and the left-panel sliders ---------- */
  // header = everything from the first group marker / width slider up to and including the surface(...) call of the shared Board block
  // (board shape, depth, lobes, turn, seed, edge, outline, topFlow, topSmooth, topRipple, topPattern, topWave) exactly as typed.
  // shortcut: lines before the Board block (other than comments) are dropped, and a script without a surface() or board() call keeps only width/height; upgrade when scripts start with setup code.
  function headerOf(src) {
    if (typeof src !== 'string') return null;
    var a = src.search(/^(?:\/\*[ \t]*\[|let[ \t]+width\b)/m);
    if (a < 0) return null;
    var tail = src.slice(a), m = /^surface\([^\n]*$/m.exec(tail) || /^board\([^\n]*$/m.exec(tail);
    if (!m) return null;
    var h = tail.slice(0, m.index + m[0].length);
    return /^let[ \t]+width\b/m.test(h) && /^let[ \t]+height\b/m.test(h) ? h + '\n' : null;
  }
  function numLet(src, k) {
    var m = new RegExp('^[ \\t]*let[ \\t]+' + k + '[ \\t]*=[ \\t]*(-?[\\d.]+)', 'm').exec(src);
    return m ? +m[1] : null;
  }
  // Same-named sliders carry over to the pattern script (PG.script writes: width, height, gap, base, rise, top, colours, pseed).
  //   pattern slider | taken from the old design (first one present wins) | note
  //   width, height  | width, height                                     | also inside the header
  //   gap            | gap                                               | block gap (mm)
  //   base           | base                                              | lowest block / rim height
  //   rise           | rise, amp, relief                                 | height range (amp = wave height of the wave designs, relief = Terrain)
  //   top            | top                                               | top size
  //   colours        | colours                                           | colour groups (the palette colours live in the page, not in the script, and stay as they are)
  //   pseed          | (none)                                            | the old designs have their own seeds, boardSeed stays in the header
  // Values are clamped to the pattern slider's own [min:step:max]. Everything else of the old design (cell, tile, wave, ...) has no pattern counterpart.
  var CARRY = { width: [], height: [], gap: [], base: [], rise: ['amp', 'relief'], top: [], colours: [] };
  function carry(old, txt) {
    Object.keys(CARRY).forEach(function (k) {
      var v = numLet(old, k);
      CARRY[k].forEach(function (a) { if (v == null) v = numLet(old, a); });
      if (v == null) return;
      txt = txt.replace(new RegExp('^(let[ \\t]+' + k + '[ \\t]*=[ \\t]*)(-?[\\d.]+)(.*)$', 'm'), function (m0, p1, p2, p3) {
        var r = /\[(-?[\d.]+):[\d.]+:(-?[\d.]+)\]/.exec(p3);
        return p1 + (r ? clamp(v, +r[1], +r[2]) : v) + p3;
      });
    });
    return txt;
  }

  function mount(el2d, elProps, host) {
    var alive = true, spec = null, cur = 'height', tool = 'select', sel = null;
    var draft = null, bdraft = null, ruler = null, mouse = null, drag = null, spaceDown = false;
    var lastEcho = '', hist = [], fut = [], lastKey = null, lastT = 0, tmr = 0, raf = 0, lastTxt = '', dirty = true;
    var view = { z: 1, px: 0, py: 0 }, newV = {}, newV2 = {}, showCells = true, sizeFx = true, rzN = 0;
    var lay = { key: '', sk: '', cells: null, pts: null, st: null }, fld = { key: '', vals: null };
    var cv, ctx, dpr = 1, cw = 0, ch = 0, pop = null, thumbs = {}, cols = null, ro = null;
    var refs = {}, listeners = [];
    TABS.forEach(function (t) { newV[t.k] = .8; newV2[t.k] = .2; });

    function on(t, ev, fn, o) { t.addEventListener(ev, fn, o); listeners.push([t, ev, fn, o]); }
    function board() { var b = host.getBoard(); return { w: b.w || b.width || 300, h: b.h || b.height || 300 }; }

    /* ---------- spec ---------- */
    function defaultsOf(mode) { try { return PG.defaults(mode); } catch (e) { return PG.defaults(); } }
    function norm(s) {
      var d = defaultsOf(s.mode), o = clone(s), dt = d.targets || {};
      o.p = Object.assign({}, d.p, o.p);
      o.style = Object.assign({}, d.style, o.style);
      o.underside = Object.assign({}, d.underside, o.underside);
      o.boundary = o.boundary || { type: 'none' };
      o.seed = o.seed || 1;
      o.targets = o.targets || {};
      TABS.forEach(function (t) {
        var x = Object.assign({ on: false, min: 0, max: t.k === 'angle' ? 35 : 1, noise: 0, mode: 'value' }, dt[t.k], o.targets[t.k]);
        x.ctl = x.ctl || [];
        o.targets[t.k] = x;
      });
      return o;
    }
    function modeInfo(id) { return PG.MODES.filter(function (m) { return m.id === id; })[0]; }
    function tgt() { return spec.targets[cur]; }
    function selC() { return spec && sel && sel.k === 'c' ? tgt().ctl[sel.ci] || null : null; }
    function snap() { return JSON.stringify(spec); }

    function mutate(fn, key) {
      var now = Date.now();
      if (!(key && key === lastKey && (key.indexOf('drag') === 0 || now - lastT < 700))) {
        hist.push(snap()); if (hist.length > 200) hist.shift(); fut = [];
      }
      lastKey = key || null; lastT = now;
      fn();
      changed();
    }
    function changed() {
      dirty = true; redraw();
      clearTimeout(tmr);
      tmr = setTimeout(emit, 120);
    }
    function emit() {
      if (!alive || !spec) return;
      tmr = 0;
      // keep the user's sliders: regenerate on top of the current script when it is already a pattern design
      var cur0 = host.getScript(), b = board();
      if (typeof cur0 === 'string' && PG.parse(cur0) && /^const pspec = /m.test(cur0)) lastTxt = PG.script(spec, cur0);
      else lastTxt = carry(cur0 || '', PG.script(spec, headerOf(cur0) || { width: b.w, height: b.h })); // Create pattern design: keep the board and the left-panel values
      var ep = PG.parse(lastTxt); lastEcho = ep ? JSON.stringify(norm(ep)) : ''; // what the host will hand back to load()
      var m = modeInfo(spec.mode);
      host.setScript(lastTxt, 'Pattern: ' + (m ? m.label : spec.mode));
    }
    function undo() {
      if (!hist.length || !spec) return;
      fut.push(snap()); spec = norm(JSON.parse(hist.pop())); afterJump();
    }
    function redo() {
      if (!fut.length || !spec) return;
      hist.push(snap()); spec = norm(JSON.parse(fut.pop())); afterJump();
    }
    function afterJump() {
      var had = el2d.contains(document.activeElement) || elProps.contains(document.activeElement);
      lastKey = null; sel = null; draft = null; bdraft = null; renderAll(); changed();
      // renderAll() rebuilt the controls: keep keyboard focus inside the panel so a following Ctrl+Shift+Z is still ours
      if (had && !el2d.contains(document.activeElement) && !elProps.contains(document.activeElement)) {
        var f = cv.offsetParent ? cv : elProps; if (!f.hasAttribute('tabindex')) f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true });
      }
    }

    function load(s) {
      if (!alive) return;
      if (!s) { lastTxt = lastEcho = ''; if (spec) { spec = null; sel = null; renderAll(); redraw(); } else showEmpty(true); return; } // echo state reset: undo / redo back to our last emitted design must reload
      var n = norm(s);
      var nj = JSON.stringify(n);
      if (spec && (nj === JSON.stringify(spec) || nj === lastEcho)) return; // our own echo
      if (spec) { hist.push(snap()); fut = []; }
      spec = n; lastTxt = lastEcho = ''; lastKey = null; sel = null; draft = null; bdraft = null;
      if (!TABS.some(function (t) { return t.k === cur; })) cur = 'height';
      renderAll(); redraw();
    }
    function onScript() {
      var t = host.getScript(), fh = refs.grad && refs.grad.querySelector('[data-act=flowhint]');
      if (fh) fillFlow(fh);
      if (t === lastTxt) return;
      load(PG.parse(t));
    }

    /* ---------- DOM: 2D stage ---------- */
    el2d.classList.add('pgp-2d');
    el2d.textContent = '';
    cv = h('canvas', 'pgp-cv', null, { tabindex: '0', 'aria-label': 'Pattern 2D editor. Tools: V select, P point, L line, C curve, Z zoom, R ruler.' });
    ctx = cv.getContext('2d');
    var tb = h('div', 'pgp-tb', null, { role: 'toolbar', 'aria-label': '2D tools' });
    var readout = h('div', 'pgp-readout', null, { 'aria-live': 'polite' });
    var hint = h('div', 'pgp-hint');
    var empty2d = h('div', 'pgp-empty');
    el2d.appendChild(cv); el2d.appendChild(tb); el2d.appendChild(readout); el2d.appendChild(hint); el2d.appendChild(empty2d);
    function tbBtn(label, icon, key, fn, tl) {
      var b = btn('', icon, { 'aria-label': label + (key ? ' (' + key + ')' : ''), title: label + (key ? ' (' + key + ')' : '') });
      if (tl) { b.dataset.tool = tl; b.setAttribute('aria-pressed', 'false'); }
      b.dataset.act = icon;
      b.onclick = fn; tb.appendChild(b); return b;
    }
    tbBtn('Select / move', 'select', 'V', function () { setTool('select'); }, 'select');
    tbBtn('Zoom tool', 'zoom', 'Z', function () { setTool(tool === 'zoom' ? 'select' : 'zoom'); }, 'zoom');
    tbBtn('Ruler', 'ruler', 'R', function () { setTool(tool === 'ruler' ? 'select' : 'ruler'); }, 'ruler');
    tbBtn('Fit view', 'fit', '0', function () { fit(); });
    tb.appendChild(h('span', 'dv'));
    tbBtn('Undo', 'undo', 'Ctrl+Z', undo);
    tbBtn('Redo', 'redo', 'Ctrl+Shift+Z', redo);
    tb.appendChild(h('span', 'dv'));
    tbBtn('Reset to defaults', 'reset', '', function () { resetDefaults(); });
    tbBtn('Randomize parameters', 'dice', '', function () { randomize(); });
    tb.appendChild(h('span', 'dv'));
    var bCells = tbBtn('Show cells', 'cells', '', function () { showCells = !showCells; pressed(bCells, showCells); redraw(); });
    var bSize = tbBtn('Preview size gradient (marks shrink where the Height field is high; export size is the Point Style size)', 'sizefx', '', function () { sizeFx = !sizeFx; pressed(bSize, sizeFx); redraw(); });
    bCells.dataset.act = 'cells'; bSize.dataset.act = 'sizefx'; pressed(bCells, true); pressed(bSize, true);
    tb.appendChild(h('span', 'dv'));
    tbBtn('3D view', 'cube', '', function () { if (host.view) host.view('3d'); });

    /* ---------- DOM: property panels ---------- */
    elProps.textContent = '';
    var props = h('div', 'pgp-props');
    var emptyP = h('div', 'pgp-empty'); emptyP.hidden = true;
    elProps.appendChild(props); elProps.appendChild(emptyP);
    function sec(id, title, icon, open) {
      var d = h('details', 'sec pgp-sec'), s = h('summary'), i = h('i');
      d.open = open; d.dataset.id = id;
      i.appendChild(ic(icon)); s.appendChild(i); s.appendChild(h('span', null, title));
      var body = h('div', 'in'); d.appendChild(s); d.appendChild(body); props.appendChild(d);
      refs[id] = body; return body;
    }
    sec('grad', 'Gradient Control', 'sliders', true);
    sec('style', 'Point Style', 'style', true);
    sec('mode', 'Pattern Mode', 'grid', true);
    sec('board', 'Canvas Settings', 'board', true);
    sec('bound', 'Boundary', 'boundary', true);
    sec('presets', 'Presets', 'preset', false);

    function showEmpty(v) {
      [empty2d, emptyP].forEach(function (e) {
        e.hidden = !v; e.textContent = '';
        if (!v) return;
        e.appendChild(h('div', null, 'No pattern in this design'));
        var b = btn('Create pattern design', null, { 'data-act': 'create' });
        b.onclick = create; e.appendChild(b);
      });
      props.hidden = v;
      readout.hidden = v; tb.hidden = v;
    }
    function create() {
      spec = norm(defaultsOf()); hist = []; fut = []; sel = null; lay.key = '';
      renderAll(); redraw(); clearTimeout(tmr); emit();
    }

    /* ---------- control builders ---------- */
    function row(key, label, min, max, step, val, cb) {
      var r = h('div', 'row'), l = h('label', null, label), rg = h('input'), nm = h('input');
      r.dataset.k = key;
      rg.type = 'range'; rg.min = min; rg.max = max; rg.step = step; rg.setAttribute('aria-label', label);
      nm.type = 'number'; nm.min = min; nm.max = max; nm.step = step; nm.setAttribute('aria-label', label + ' value');
      function paint() { rg.style.setProperty('--p', ((rg.value - min) / ((max - min) || 1) * 100) + '%'); }
      function set(v) { rg.value = v; nm.value = (+rg.value).toFixed(dec(step)); paint(); }
      set(val);
      on(rg, 'input', function () { nm.value = (+rg.value).toFixed(dec(step)); paint(); cb(+rg.value); });
      on(nm, 'change', function () {
        var v = parseFloat(nm.value);
        if (isNaN(v)) { set(rg.value); return; }
        set(clamp(v, min, max)); cb(+rg.value);
      });
      r.appendChild(l); r.appendChild(rg); r.appendChild(nm);
      return r;
    }
    function selRow(key, label, options, val, cb) {
      var r = h('div', 'row sel'), l = h('label', null, label), s = h('select', null, null, { 'aria-label': label });
      r.dataset.k = key;
      options.forEach(function (o) { var op = h('option', null, o[1]); op.value = o[0]; s.appendChild(op); });
      s.value = val;
      on(s, 'change', function () { cb(s.value); });
      r.appendChild(l); r.appendChild(s); return r;
    }
    function tog(key, label, val, cb) {
      var l = h('label', 'tog'), i = h('input'), k = h('span', 'knob');
      l.dataset.k = key; i.type = 'checkbox'; i.checked = !!val;
      on(i, 'change', function () { cb(i.checked); });
      l.appendChild(i); l.appendChild(k); l.appendChild(document.createTextNode(label));
      return l;
    }
    function pressed(b, v) { b.setAttribute('aria-pressed', v ? 'true' : 'false'); }

    /* ---------- popover picker ---------- */
    function closePop() {
      if (!pop) return;
      document.removeEventListener('pointerdown', pop.off, true);
      if (pop.el.parentNode) pop.el.parentNode.removeChild(pop.el);
      var a = pop.anchor; pop = null;
      if (a && a.focus && document.body.contains(a)) a.focus();
    }
    function popover(anchor, groups, curId, pick) {
      closePop();
      var el = h('div', 'pgp-pop', null, { role: 'listbox', 'aria-label': 'Picker' }), first = null;
      groups.forEach(function (g) {
        if (g.title) el.appendChild(h('div', 'pgp-pgt', g.title));
        var grid = h('div', 'pgp-grid');
        g.items.forEach(function (it) {
          var b = h('button', 'pgp-card' + (it.id === curId ? ' on' : ''), null, { type: 'button', role: 'option', 'aria-label': it.label, 'aria-selected': it.id === curId ? 'true' : 'false', 'data-id': it.id });
          if (it.icon) b.appendChild(it.icon());
          b.appendChild(h('span', null, it.label));
          b.onclick = function () { closePop(); pick(it.id); };
          if (!first || it.id === curId) first = b;
          grid.appendChild(b);
        });
        el.appendChild(grid);
      });
      document.body.appendChild(el);
      var r = anchor.getBoundingClientRect(), w = el.offsetWidth, hh = el.offsetHeight;
      var left = clamp(r.right - w, 8, Math.max(8, window.innerWidth - w - 8));
      var top = r.bottom + 4;
      if (top + hh > window.innerHeight - 8) top = Math.max(8, r.top - hh - 4);
      el.style.left = left + 'px'; el.style.top = top + 'px';
      var off = function (ev) { if (!el.contains(ev.target) && !anchor.contains(ev.target)) closePop(); };
      el.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { ev.stopPropagation(); closePop(); } });
      setTimeout(function () { if (pop && pop.el === el) document.addEventListener('pointerdown', off, true); }, 0);
      pop = { el: el, off: off, anchor: anchor };
      if (first) first.focus();
    }
    function thumb(s2) { /* tiny canvas drawn from PG.points of a spec */
      var c = h('canvas'), W = 112, H = 88, b = board();
      c.width = W; c.height = H;
      try {
        var pts = PG.points(s2, b.w, b.h), x = c.getContext('2d'), k = Math.min((W - 8) / b.w, (H - 8) / b.h);
        var rr = clamp(34 / Math.sqrt(pts.length + 1), .8, 4);
        x.fillStyle = (cols && cols.ink) || '#ccc'; x.beginPath();
        pts.forEach(function (p) { var X = W / 2 + p.x * k, Y = H / 2 - p.y * k; x.moveTo(X + rr, Y); x.arc(X, Y, rr, 0, 6.2832); });
        x.fill();
      } catch (e) { /* thumbnail is cosmetic */ }
      return c;
    }
    function cachedThumb(key, mk) {
      var b = board(), k = key + '|' + b.w + 'x' + b.h;
      if (!thumbs[k]) thumbs[k] = mk();
      var c = thumbs[k], d = h('canvas'); d.width = c.width; d.height = c.height;
      d.getContext('2d').drawImage(c, 0, 0); return d;
    }

    /* ---------- panels ---------- */
    function renderAll() {
      closePop();
      if (!spec) { showEmpty(true); return; }
      showEmpty(false);
      renderGrad(); renderStyle(); renderMode(); renderBoard(); renderBound(); renderPresets();
      syncTools();
    }
    // Angle / Fluidity are flattened by the Generator's surface smoothing while "Tops follow one surface" (topFlow) is above 0
    function fillFlow(e) {
      var f = host.getVar ? host.getVar('topFlow') : null;
      e.textContent = ''; e.hidden = !((cur === 'angle' || cur === 'fluidity') && f != null && f > 0);
      if (e.hidden) return;
      e.appendChild(document.createTextNode('Tops follow one surface is on: lower it in Shape > Top surface to see this effect. '));
      var a = h('button', 'pgp-link', 'Set to 0', { type: 'button', 'data-act': 'flow0' });
      a.onclick = function () { host.setVar('topFlow', 0); };
      e.appendChild(a);
    }
    function tabInfo() { return TABS.filter(function (t) { return t.k === cur; })[0]; }
    function disp(v) { var T = tgt(); return cur === 'angle' ? T.min + v * (T.max - T.min) : v; }
    function undisp(d) { var T = tgt(); return cur === 'angle' ? (d - T.min) / ((T.max - T.min) || 1) : d; }

    function allCtl(fn) { tgt().ctl.forEach(fn); }
    function renderGrad() {
      var b = refs.grad, T = tgt(), ti = tabInfo(), c = selC(), bd = board();
      var uv = T.unifyValue !== false, ur = !!T.unifyRange;
      b.textContent = '';
      var tabs = h('div', 'pgp-tabs', null, { role: 'tablist', 'aria-label': 'Gradient target' });
      TABS.forEach(function (t) {
        var x = h('button', 'pgp-tab', null, { type: 'button', role: 'tab', 'aria-selected': t.k === cur ? 'true' : 'false', 'data-tab': t.k });
        x.appendChild(ic(t.k)); x.appendChild(document.createTextNode(t.l));
        x.onclick = function () { cur = t.k; sel = null; closePop(); renderGrad(); syncTools(); redraw(); };
        tabs.appendChild(x);
      });
      b.appendChild(tabs);
      var fh = h('div', 'pgp-flow', null, { 'data-act': 'flowhint', role: 'note' }); fillFlow(fh); b.appendChild(fh);
      b.appendChild(tog('on', 'Affects ' + ti.l.toLowerCase(), T.on, function (v) { mutate(function () { T.on = v; }, 'on' + cur); }));
      var angle = cur === 'angle', hi = angle ? 90 : 1, st = angle ? 1 : .01;
      b.appendChild(row('min', angle ? 'Min angle (°)' : 'Min', 0, hi, st, T.min, function (v) { mutate(function () { T.min = v; }, 'min' + cur); }));
      b.appendChild(row('max', angle ? 'Max angle (°)' : 'Max', 0, hi, st, T.max, function (v) { mutate(function () { T.max = v; }, 'max' + cur); }));
      // Noise 0..200 % (SolidVents slider range) + dice that re-seeds the noise (and random layouts)
      var nl = h('div', 'pgp-line');
      nl.appendChild(row('noise', 'Noise (%)', 0, 200, 1, Math.round((T.noise || 0) * 100), function (v) { mutate(function () { T.noise = v / 100; }, 'noise' + cur); }));
      var dice = btn('', 'dice', { 'aria-label': 'Randomize noise pattern', title: 'Randomize noise pattern (new seed)', 'data-act': 'seed' });
      dice.onclick = function () { mutate(function () { spec.seed = 1 + Math.floor(Math.random() * 999); }); renderMode(); };
      nl.appendChild(dice); b.appendChild(nl);
      b.appendChild(h('div', 'pgp-lbl', 'Controls'));
      var seg = h('div', 'pgp-seg', null, { role: 'group', 'aria-label': 'Controller tools' });
      [['point', 'Point', 'P'], ['line', 'Line', 'L'], ['curve', 'Curve', 'C']].forEach(function (t) {
        var x = btn(t[1], t[0], { 'data-tool': t[0], 'aria-label': t[1] + ' controller (' + t[2] + ')', title: t[1] + ' (' + t[2] + ')' });
        x.onclick = function () { setTool(tool === t[0] ? 'select' : t[0]); };
        seg.appendChild(x);
      });
      b.appendChild(seg);
      // centre value: shared (Unified Value on) or per controller with a #n badge (off)
      var per = !!c && !uv, lb = h('div', 'pgp-lbl');
      var ls = h('span', null, angle ? 'Center angle' : 'Center value');
      if (per) ls.appendChild(h('span', 'pgp-badge', '#' + (sel.ci + 1), { 'data-badge': '1' }));
      lb.appendChild(ls); lb.appendChild(h('small', null, ti.unit)); b.appendChild(lb);
      var lo = angle ? T.min : 0, hiV = angle ? Math.max(T.max, T.min + 1) : 1;
      var cval = per ? c.v : uv ? (T.value != null ? T.value : c ? c.v : newV[cur]) : newV[cur];
      b.appendChild(row('center', angle ? 'Center angle' : 'Center value', lo, hiV, angle ? 1 : .01, disp(cval), function (d) {
        var v = clamp(undisp(d), 0, 1);
        if (uv) mutate(function () { T.value = v; newV[cur] = v; allCtl(function (k) { k.v = v; }); }, 'cv');
        else if (c) mutate(function () { c.v = v; }, 'cv');
        else newV[cur] = v;
      }));
      if (T.mode === 'range') {
        b.appendChild(row('center2', angle ? 'Range end (°)' : 'Range end', lo, hiV, angle ? 1 : .01, disp(c && c.v2 != null ? c.v2 : newV2[cur]), function (d) {
          var v = clamp(undisp(d), 0, 1);
          if (c) mutate(function () { c.v2 = v; }, 'cv2'); else newV2[cur] = v;
        }));
      }
      var vr = h('div', 'pgp-seg', null, { role: 'group', 'aria-label': 'Value or range' });
      var bv = btn('Value', 'value', { 'data-act': 'value', title: 'One value per controller' }), br = btn('Range', 'range', { 'data-act': 'range', title: 'Value changes from the first to the second end (along a line or out from a point)' }), bc = btn('Clear', 'trash', { 'data-act': 'clear', 'aria-label': 'Clear controls', title: 'Remove all controllers of this tab' });
      pressed(bv, T.mode !== 'range'); pressed(br, T.mode === 'range'); bc.classList.add('pgp-del');
      bv.onclick = function () { mutate(function () { T.mode = 'value'; }); renderGrad(); };
      br.onclick = function () {
        mutate(function () { T.mode = 'range'; T.ctl.forEach(function (k) { if (k.v2 == null) k.v2 = newV2[cur]; }); }); renderGrad();
      };
      bc.onclick = function () { mutate(function () { T.ctl = []; }); sel = null; renderGrad(); };
      vr.appendChild(bv); vr.appendChild(br); vr.appendChild(bc); b.appendChild(vr);
      // Unified Value (default on) and Unify Range (default off), SolidVents section 5.2
      var tv = h('div', 'pgp-seg', null, { role: 'group', 'aria-label': 'Unify' });
      var uvb = btn('Unified Value', null, { 'data-act': 'uvalue', 'aria-label': 'Unified Value', title: 'On: one centre value for every controller. Off: each controller keeps its own value (#n)' });
      var urb = btn('Unify Range', null, { 'data-act': 'urange', 'aria-label': 'Unify Range', title: 'On: all controllers share one radius. Off: each has its own ring handle' });
      pressed(uvb, uv); pressed(urb, ur);
      uvb.onclick = function () {
        mutate(function () {
          if (uv) { T.unifyValue = false; return; }
          var v = c ? c.v : T.value != null ? T.value : newV[cur];
          T.unifyValue = true; T.value = v; newV[cur] = v; allCtl(function (k) { k.v = v; });
        }); renderGrad();
      };
      urb.onclick = function () {
        mutate(function () {
          if (ur) { T.unifyRange = false; return; }
          var r = c && c.r > 0 ? c.r : T.range > 0 ? T.range : defR();
          T.unifyRange = true; T.range = r; allCtl(function (k) { k.r = r; });
        }); renderGrad();
      };
      tv.appendChild(uvb); tv.appendChild(urb); b.appendChild(tv);
      if (c) {
        b.appendChild(h('div', 'pgp-sub', 'Selected controller #' + (sel.ci + 1) + ' (' + c.kind + ')'));
        b.appendChild(row('ctlr', 'Radius (mm)', 1, Math.round(Math.max(bd.w, bd.h)), 1, c.r || defR(), function (v) {
          mutate(function () { if (ur) { T.range = v; allCtl(function (k) { k.r = v; }); } else c.r = v; }, 'ctlr');
        }));
        b.appendChild(selRow('falloff', 'Falloff', [['smooth', 'Smooth'], ['linear', 'Linear'], ['sharp', 'Sharp']], c.falloff || 'smooth', function (v) { mutate(function () { c.falloff = v; }); }));
      }
      b.appendChild(h('div', 'pgp-note', T.ctl.length + ' controller' + (T.ctl.length === 1 ? '' : 's') + '. Drag the ring to change a radius. Right-click a line or curve to add a point; Delete removes the selection.'));
    }

    function renderStyle() {
      var b = refs.style, s = spec.style, u = spec.underside;
      b.textContent = '';
      b.appendChild(h('div', 'pgp-sub', 'Shape'));
      var pk = btn('', null, { 'data-act': 'shape', 'aria-haspopup': 'listbox', 'aria-label': 'Point shape' });
      pk.classList.add('pgp-pick');
      var th = h('span', 'pgp-th ic'); th.appendChild(shapeIcon(s.shape)); pk.appendChild(th);
      pk.appendChild(h('span', null, (SHAPES.filter(function (x) { return x[0] === s.shape; })[0] || SHAPES[0])[1])); pk.appendChild(ic('chev'));
      pk.onclick = function () {
        popover(pk, [{ items: SHAPES.map(function (x) { return { id: x[0], label: x[1], icon: function () { var t = h('span', 'pgp-th ic'); t.appendChild(shapeIcon(x[0])); return t; } }; }) }], s.shape,
          function (id) { mutate(function () { s.shape = id; }); renderStyle(); });
      };
      b.appendChild(pk);
      b.appendChild(row('size', 'Size (mm)', 1, 100, .5, s.size, function (v) { mutate(function () { s.size = v; }, 'size'); }));
      b.appendChild(row('rot', 'Rotation (°)', 0, 360, 1, s.rot || 0, function (v) { mutate(function () { s.rot = v; }, 'rot'); }));
      var cr = h('label', 'pgp-color'), ci = h('input', null, null, { 'aria-label': 'Point colour' });
      ci.type = 'color'; ci.value = s.color || '#f7bb3b';
      on(ci, 'input', function () { mutate(function () { s.color = ci.value; }, 'color'); });
      cr.appendChild(h('span', null, 'Colour')); cr.appendChild(ci); b.appendChild(cr);
      b.appendChild(tog('holes', 'Through-holes on the underside', u.holes, function (v) { mutate(function () { u.holes = v; }); }));
      b.appendChild(row('web', 'Web (mm)', .2, 10, .1, u.web != null ? u.web : 2, function (v) { mutate(function () { u.web = v; }, 'web'); }));
      b.appendChild(row('minHole', 'Min hole (mm)', .2, 10, .1, u.minHole != null ? u.minHole : 1.5, function (v) { mutate(function () { u.minHole = v; }, 'minHole'); }));
    }

    function setMode(id) {
      mutate(function () { spec.mode = id; spec.p = defaultsOf(id).p; });
      sel = null; renderMode(); renderGrad();
    }
    function renderMode() {
      var b = refs.mode, m = modeInfo(spec.mode) || PG.MODES[0];
      b.textContent = '';
      var pk = btn('', null, { 'data-act': 'mode', 'aria-haspopup': 'listbox', 'aria-label': 'Pattern mode' });
      pk.classList.add('pgp-pick');
      var th = h('span', 'pgp-th'); th.appendChild(cachedThumb('m:' + m.id, function () { return thumb(defaultsOf(m.id)); }));
      th.style.width = '28px'; th.firstChild.style.cssText = 'width:28px;height:22px';
      pk.appendChild(th); pk.appendChild(h('span', null, m.label)); pk.appendChild(ic('chev'));
      pk.onclick = function () {
        var order = [], by = {};
        PG.MODES.forEach(function (x) { var g = x.group || 'Modes'; if (!by[g]) { by[g] = []; order.push(g); } by[g].push(x); });
        popover(pk, order.map(function (g) {
          return { title: g, items: by[g].map(function (x) { return { id: x.id, label: x.label, icon: function () { return cachedThumb('m:' + x.id, function () { return thumb(defaultsOf(x.id)); }); } }; }) };
        }), spec.mode, setMode);
      };
      b.appendChild(pk);
      m.params.forEach(function (q) {
        var v = spec.p[q.k]; if (v == null) v = q.def;
        var lab = q.label + (q.unit ? ' (' + q.unit + ')' : '');
        if (q.type === 'bool' || q.type === 'check') { b.appendChild(tog('p-' + q.k, q.label, v, function (x) { mutate(function () { spec.p[q.k] = x; }); })); return; }
        if (q.type === 'select' || q.type === 'arrangement' || q.options || q.opts) {
          var os = opts(q);
          if (q.type === 'arrangement' || /^arr/i.test(q.k)) {
            b.appendChild(h('div', 'pgp-sub', q.label));
            var ap = btn('', null, { 'data-act': 'arr', 'data-k': 'p-' + q.k, 'aria-haspopup': 'listbox', 'aria-label': q.label });
            ap.classList.add('pgp-pick');
            var cl = (os.filter(function (o) { return o[0] === v; })[0] || [v, String(v)])[1];
            ap.appendChild(h('span', null, cl)); ap.appendChild(ic('chev'));
            ap.onclick = function () {
              popover(ap, [{ items: os.map(function (o) {
                return { id: String(o[0]), label: o[1], icon: function () { return cachedThumb('a:' + spec.mode + ':' + o[0], function () { var s2 = clone(spec); s2.p[q.k] = o[0]; return thumb(s2); }); } };
              }) }], String(v), function (id) {
                var o = os.filter(function (x) { return String(x[0]) === id; })[0];
                mutate(function () { spec.p[q.k] = o ? o[0] : id; }); renderMode();
              });
            };
            b.appendChild(ap);
          } else b.appendChild(selRow('p-' + q.k, q.label, os, v, function (x) { mutate(function () { spec.p[q.k] = x; }); }));
          return;
        }
        // SolidVents labels, contract storage: SolidVents has +Z down and clockwise angles, the engine +y up and CCW, so these four are shown negated
        var fl = FLIP[q.k] && spec.mode === 'array' ? -1 : 1;
        b.appendChild(row('p-' + q.k, lab, fl < 0 ? -q.max : q.min, fl < 0 ? -q.min : q.max, q.step || 1, fl * v, function (x) { mutate(function () { spec.p[q.k] = fl * x; }, 'p' + q.k); }));
      });
      b.appendChild(row('seed', 'Seed', 1, 999, 1, spec.seed, function (v) { mutate(function () { spec.seed = v; }, 'seed'); }));
    }

    function renderBoard() {
      var b = refs.board, bd = board();
      b.textContent = '';
      b.appendChild(row('width', 'Width (mm)', 100, 1000, 1, bd.w, function (v) { var x = board(); host.setBoard({ w: v, h: x.h }); }));
      b.appendChild(row('height', 'Height (mm)', 100, 1000, 1, bd.h, function (v) { var x = board(); host.setBoard({ w: x.w, h: v }); }));
    }
    function setBoundary(type) {
      var bd = board(), o = { type: type };
      if (type === 'circle') o.r = Math.round(Math.min(bd.w, bd.h) / 2);
      if (type === 'rrect') o.radius = Math.round(Math.min(bd.w, bd.h) * .12);
      if (type === 'custom') {
        if (spec.boundary.type === 'custom' && spec.boundary.pts && spec.boundary.pts.length > 2) { renderBound(); return; }
        setTool('boundary'); renderBound(); return;
      }
      if (tool === 'boundary') setTool('select');
      mutate(function () { spec.boundary = o; }); renderBound();
    }
    function renderBound() {
      var b = refs.bound, bo = spec.boundary, bd = board(), mx = Math.round(Math.max(bd.w, bd.h));
      b.textContent = '';
      var seg = h('div', 'pgp-seg', null, { role: 'group', 'aria-label': 'Boundary type' });
      BTYPES.forEach(function (t) {
        var x = btn(t[1], null, { 'data-b': t[0] });
        pressed(x, t[0] === 'custom' ? (bo.type === 'custom' || tool === 'boundary') : (bo.type === t[0] && tool !== 'boundary'));
        x.onclick = function () { setBoundary(t[0]); };
        seg.appendChild(x);
      });
      b.appendChild(seg);
      if (bo.type !== 'none' && !(bo.type === 'custom' && !(bo.pts && bo.pts.length > 2))) {
        // SolidVents section 9: Determination Method (center|area|clip), Scale, Offset. Written to boundary.method / scale / offx / offy.
        b.appendChild(selRow('b-method', 'Determination Method', [['center', 'Center Point'], ['area', 'Complete Area'], ['clip', 'Boundary Clipping']], bo.method || 'center', function (v) { mutate(function () { bo.method = v; }); }));
        if (bo.type !== 'custom') b.appendChild(row('b-scale', 'Scale', .1, 2, .01, bo.scale != null ? bo.scale : 1, function (v) { mutate(function () { bo.scale = v; }, 'bscale'); }));
        b.appendChild(row('b-offx', 'Offset X (mm)', -Math.round(bd.w / 2), Math.round(bd.w / 2), 1, bo.offx || 0, function (v) { mutate(function () { bo.offx = v; }, 'boffx'); }));
        b.appendChild(row('b-offy', 'Offset Y (mm)', -Math.round(bd.h / 2), Math.round(bd.h / 2), 1, bo.offy || 0, function (v) { mutate(function () { bo.offy = v; }, 'boffy'); }));
      }
      if (bo.type === 'circle') b.appendChild(row('b-r', 'Radius (mm)', 5, mx, 1, bo.r || mx / 2, function (v) { mutate(function () { bo.r = v; }, 'br'); }));
      if (bo.type === 'rrect') b.appendChild(row('b-radius', 'Corner radius (mm)', 0, Math.round(Math.min(bd.w, bd.h) / 2), 1, bo.radius || 0, function (v) { mutate(function () { bo.radius = v; }, 'bradius'); }));
      if (bo.type === 'custom' || tool === 'boundary') {
        var n = bo.type === 'custom' && bo.pts ? bo.pts.length : 0;
        b.appendChild(h('div', 'pgp-note', tool === 'boundary' ? 'Click the canvas to add points; double-click or Enter closes the shape (' + (bdraft ? bdraft.length : 0) + ' so far).' : n + ' points. Drag them in the 2D view; Delete removes one.'));
        var rd = btn(tool === 'boundary' ? 'Cancel drawing' : 'Redraw points', null, { 'data-act': 'bdraw' });
        rd.onclick = function () { setTool(tool === 'boundary' ? 'select' : 'boundary'); renderBound(); };
        b.appendChild(rd);
      }
    }

    function builtin() {
      var bd = board(), W = bd.w, H = bd.h, M = Math.min(W, H);
      function pt(x, y, v, r) { return { kind: 'point', pts: [[x * W, y * H]], v: v, r: r * M, falloff: 'smooth' }; }
      function ln(x1, y1, x2, y2, v, v2) { return { kind: 'line', pts: [[x1 * W, y1 * H], [x2 * W, y2 * H]], v: v, v2: v2, r: .25 * M, falloff: 'smooth' }; }
      function P(name, mode, p, fn) {
        if (!modeInfo(mode)) return null;
        var s = defaultsOf(mode); if (p) Object.assign(s.p, p); fn(s); return { name: name, spec: s };
      }
      function T(s, k, ctl, o) { Object.assign(s.targets[k], { on: true, ctl: ctl }, o || {}); }
      return [
        P('Soft fade', 'array', null, function (s) { T(s, 'height', [ln(-.5, 0, .5, 0, .1, 1)], { mode: 'range' }); }),
        P('Centre bloom', 'array', null, function (s) { T(s, 'height', [pt(0, 0, 1, .35)]); }),
        P('Round vent', 'array', null, function (s) { s.boundary = { type: 'circle', r: Math.round(M / 2 * .95) }; T(s, 'height', [pt(0, 0, 1, .3)]); }),
        P('Spiral swell', 'spiral', null, function (s) { T(s, 'height', [pt(0, 0, 1, .4)]); }),
        P('Ripple rings', 'concentric', null, function (s) { T(s, 'height', [pt(0, 0, 1, .5)]); T(s, 'variation', [], { noise: .3 }); }),
        P('Sunflower', 'fibonacci', null, function (s) { T(s, 'height', [pt(0, 0, 1, .45)]); }),
        P('Tilted cracks', 'cracks', null, function (s) { T(s, 'angle', [pt(-.2, .1, 1, .4)]); T(s, 'variation', [], { noise: .4 }); }),
        P('Flow current', 'streams', null, function (s) { T(s, 'angle', [ln(-.4, -.3, .4, .3, 1, 0)], { mode: 'range' }); T(s, 'height', [ln(-.4, .3, .4, -.3, .2, 1)], { mode: 'range' }); }),
        P('Random scatter', 'random', null, function (s) { T(s, 'height', [pt(.2, -.2, 1, .35)], { noise: .35 }); })
      ].filter(Boolean);
    }
    function userPresets() { try { return JSON.parse(localStorage.getItem(LS) || '[]'); } catch (e) { return []; } }
    function saveUser(list) { try { localStorage.setItem(LS, JSON.stringify(list)); } catch (e) { /* storage unavailable */ } }
    function applySpec(s) { mutate(function () { spec = norm(s); }); sel = null; renderAll(); }
    function renderPresets() {
      var b = refs.presets, g = h('div', 'pgp-presets');
      b.textContent = '';
      builtin().forEach(function (p) {
        var x = btn(p.name, null, { 'data-preset': p.name });
        x.onclick = function () { applySpec(p.spec); };
        g.appendChild(x);
      });
      b.appendChild(g);
      b.appendChild(h('div', 'pgp-sub', 'My presets'));
      var sv = h('div', 'pgp-save'), ni = h('input', null, null, { type: 'text', placeholder: 'Preset name', 'aria-label': 'Preset name', maxlength: '40' });
      var sb = btn('Save', null, { 'data-act': 'savepreset' });
      sb.onclick = function () {
        var nm = ni.value.trim() || ('Preset ' + (userPresets().length + 1)), l = userPresets();
        l = l.filter(function (x) { return x.name !== nm; }); l.push({ name: nm, spec: clone(spec) });
        saveUser(l); renderPresets();
      };
      sv.appendChild(ni); sv.appendChild(sb); b.appendChild(sv);
      userPresets().forEach(function (p, i) {
        var r = h('div', 'pgp-user'), l = btn(p.name, null, { 'data-user': p.name }), d = btn('', 'x', { 'aria-label': 'Delete preset ' + p.name, title: 'Delete' });
        l.onclick = function () { applySpec(p.spec); };
        d.onclick = function () { var all = userPresets(); all.splice(i, 1); saveUser(all); renderPresets(); };
        r.appendChild(l); r.appendChild(d); b.appendChild(r);
      });
    }

    function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
    function hsl(hu, sa, li) {
      var k = function (n) { var a = sa * Math.min(li, 1 - li), q = (n + hu / 30) % 12; return li - a * Math.max(-1, Math.min(q - 3, 9 - q, 1)); };
      return '#' + [k(0), k(8), k(4)].map(function (x) { return ('0' + Math.round(x * 255).toString(16)).slice(-2); }).join('');
    }
    function resetDefaults() { /* PG.defaults(current mode), undoable; the board size stays */
      var m = spec.mode;
      mutate(function () { spec = norm(defaultsOf(m)); });
      sel = null; draft = null; bdraft = null; TABS.forEach(function (t) { newV[t.k] = .8; newV2[t.k] = .2; });
      if (tool !== 'select') tool = 'select';
      lay.key = ''; fit(); renderAll();
    }
    function randomize() { /* seeded random parameters of the current mode, within each param's min/max; undoable */
      mutate(function () {
        var r = rng((spec.seed * 7919 + (++rzN) * 104729) | 0), m = modeInfo(spec.mode);
        (m ? m.params : []).forEach(function (q) {
          if (q.type === 'pts') return;
          var os = opts(q);
          if (q.type === 'bool' || q.type === 'check') spec.p[q.k] = r() < .5;
          else if (os.length) spec.p[q.k] = os[Math.floor(r() * os.length)][0];
          else { var st = q.step || 1, v = Math.round((q.min + r() * (q.max - q.min)) / st) * st; spec.p[q.k] = +clamp(v, q.min, q.max).toFixed(4); }
        });
        spec.style.shape = SHAPES[Math.floor(r() * SHAPES.length)][0];
        spec.style.size = Math.round(6 + r() * 26);
        spec.style.color = hsl(Math.floor(r() * 360), .75, .55);
        spec.seed = 1 + Math.floor(r() * 999);
      });
      lay.key = ''; renderAll();
    }

    /* ---------- tools ---------- */
    var HINTS = {
      point: 'Click to add a point controller', line: 'Drag to draw a line controller',
      curve: 'Click to add curve points; double-click or Enter to finish',
      zoom: 'Click to zoom in, Alt/right-click to zoom out', ruler: 'Drag to measure',
      boundary: 'Click to add boundary points; double-click or Enter to close'
    };
    function setTool(t) {
      tool = t; draft = null; if (t !== 'boundary') bdraft = null; else bdraft = [];
      if (t !== 'ruler') ruler = null;
      syncTools(); if (spec) renderBound(); redraw();
    }
    function syncTools() {
      [el2d, elProps].forEach(function (r) {
        Array.prototype.forEach.call(r.querySelectorAll('[data-tool]'), function (b) { pressed(b, b.dataset.tool === tool); });
      });
      cv.style.cursor = { select: 'default', zoom: 'zoom-in', ruler: 'crosshair' }[tool] || 'crosshair';
      hint.textContent = HINTS[tool] || '';
    }

    /* ---------- geometry ---------- */
    // fit-to-view: the whole board plus a margin for the toolbar (top), the page status bar and readout (bottom); zoom 1 = fit
    var MX = 28, MT = 44, MB = 48;
    function S() { var b = board(); return Math.max(.01, Math.min((cw - 2 * MX) / b.w, (ch - MT - MB) / b.h)) * view.z; }
    function cy0() { return MT + (ch - MT - MB) / 2; }
    function toS(x, y, s) { s = s || S(); return [cw / 2 + (x - view.px) * s, cy0() - (y - view.py) * s]; }
    function fromS(sx, sy) { var s = S(); return [view.px + (sx - cw / 2) / s, view.py - (sy - cy0()) / s]; }
    function fit() { view.z = 1; view.px = 0; view.py = 0; redraw(); }
    function zoomAt(sx, sy, f) {
      var w = fromS(sx, sy); view.z = clamp(view.z * f, .25, 40);
      var s = S(); view.px = w[0] - (sx - cw / 2) / s; view.py = w[1] + (sy - cy0()) / s; redraw();
    }
    function evPos(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    function clampW(w) { var b = board(); return [clamp(w[0], -b.w / 2, b.w / 2), clamp(w[1], -b.h / 2, b.h / 2)]; }
    function handles() {
      var out = [];
      if (!spec) return out;
      tgt().ctl.forEach(function (c, ci) { c.pts.forEach(function (p, pi) { out.push({ k: 'c', ci: ci, pi: pi, x: p[0], y: p[1] }); }); });
      if (spec.boundary.type === 'custom' && spec.boundary.pts) spec.boundary.pts.forEach(function (p, pi) { out.push({ k: 'b', pi: pi, x: p[0], y: p[1] }); });
      return out;
    }
    function hitHandle(sx, sy) {
      var best = null, bd = 11, s = S();
      handles().forEach(function (hd) {
        var p = toS(hd.x, hd.y, s), d = Math.hypot(p[0] - sx, p[1] - sy);
        if (d <= bd) { bd = d; best = hd; }
      });
      return best;
    }
    function nearSeg(sx, sy) {
      var best = null, bd = 9, s = S();
      tgt().ctl.forEach(function (c, ci) {
        if (c.kind === 'point') return;
        for (var i = 0; i < c.pts.length - 1; i++) {
          var a = toS(c.pts[i][0], c.pts[i][1], s), b = toS(c.pts[i + 1][0], c.pts[i + 1][1], s);
          var dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((sx - a[0]) * dx + (sy - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
          var d = Math.hypot(sx - a[0] - t * dx, sy - a[1] - t * dy);
          if (d < bd) { bd = d; best = { ci: ci, i: i, t: t }; }
        }
      });
      return best;
    }
    function ctlDist(c, w) { /* distance from w to the controller geometry */
      if (c.kind === 'point' || c.pts.length < 2) return Math.hypot(w[0] - c.pts[0][0], w[1] - c.pts[0][1]);
      var best = Infinity;
      for (var i = 0; i < c.pts.length - 1; i++) {
        var a = c.pts[i], b = c.pts[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((w[0] - a[0]) * dx + (w[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
        best = Math.min(best, Math.hypot(w[0] - a[0] - t * dx, w[1] - a[1] - t * dy));
      }
      return best;
    }
    function ringPos(c) { /* where the radius handle sits: right of a point, beside the middle of the first segment of a line/curve */
      var r = c.r > 0 ? c.r : defR(), a = c.pts[0];
      if (c.kind === 'point' || c.pts.length < 2) return [a[0] + r, a[1]];
      var b = c.pts[1], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
      return [(a[0] + b[0]) / 2 - dy / L * r, (a[1] + b[1]) / 2 + dx / L * r];
    }
    function mkCtl(kind, pts) {
      var T = tgt(), c = { kind: kind, pts: pts, v: T.unifyValue !== false && T.value != null ? T.value : newV[cur], falloff: 'smooth', r: T.unifyRange && T.range > 0 ? T.range : defR() };
      if (T.mode === 'range') c.v2 = newV2[cur];
      return c;
    }
    function defR() { var bd = board(); return Math.round(Math.min(bd.w, bd.h) / 4 * 10) / 10; } // SolidVents default radius: 0.25 x min(W,H)
    function addCtl(c, key) {
      mutate(function () { var T = tgt(); T.on = true; T.ctl.push(c); }, key || 'add');
      sel = { k: 'c', ci: tgt().ctl.length - 1, pi: c.pts.length - 1 };
      renderGrad();
    }
    function finishCurve() {
      if (!draft) return;
      var pts = draft; draft = null;
      if (pts.length > 1) { /* the dblclick's second click just added a duplicate */
        var a = pts[pts.length - 1], b = pts[pts.length - 2];
        if (Math.hypot(a[0] - b[0], a[1] - b[1]) * S() < 4) pts.pop();
      }
      if (pts.length >= 2) addCtl(mkCtl('curve', pts)); else redraw();
    }
    function finishBoundary() {
      if (!bdraft) return;
      var pts = bdraft;
      if (pts.length > 1) {
        var a = pts[pts.length - 1], b = pts[pts.length - 2], s = S();
        if (Math.hypot(a[0] - b[0], a[1] - b[1]) * s < 4) pts.pop();
      }
      if (pts.length < 3) { redraw(); return; }
      bdraft = null; tool = 'select';
      mutate(function () { spec.boundary = { type: 'custom', pts: pts }; });
      syncTools(); renderBound(); redraw();
    }
    function deleteSel() {
      if (!sel || !spec) return;
      if (sel.k === 'c') {
        var T = tgt(), c = T.ctl[sel.ci]; if (!c) return;
        mutate(function () { if (c.kind === 'curve' && c.pts.length > 2) c.pts.splice(sel.pi, 1); else T.ctl.splice(sel.ci, 1); });
      } else if (sel.k === 'b') {
        var bo = spec.boundary;
        mutate(function () { if (bo.pts.length > 3) bo.pts.splice(sel.pi, 1); else spec.boundary = { type: 'none' }; });
        renderBound();
      }
      sel = null; renderGrad();
    }

    /* ---------- pointer / keyboard ---------- */
    on(cv, 'pointerdown', function (e) {
      if (!spec) return;
      cv.focus(); closePop();
      var q = evPos(e), w = clampW(fromS(q[0], q[1]));
      if (e.button === 1 || (e.button === 0 && spaceDown)) { drag = { t: 'pan', q: q, px: view.px, py: view.py }; cv.setPointerCapture(e.pointerId); e.preventDefault(); return; }
      if (e.button === 2) return;
      cv.setPointerCapture(e.pointerId);
      if (tool === 'zoom') { zoomAt(q[0], q[1], e.altKey ? 1 / 1.5 : 1.5); return; }
      if (tool === 'ruler') { ruler = { a: w, b: w }; drag = { t: 'ruler' }; redraw(); return; }
      if (tool === 'point') { addCtl(mkCtl('point', [w])); lastKey = 'drag'; drag = { t: 'ctl' }; return; }
      if (tool === 'line') { addCtl(mkCtl('line', [w, w.slice()])); lastKey = 'drag'; drag = { t: 'ctl', line: true }; return; }
      if (tool === 'curve') {
        if (!draft) draft = [];
        draft.push(w); redraw(); return;
      }
      if (tool === 'boundary') { if (!bdraft) bdraft = []; bdraft.push(w); renderBound(); redraw(); return; }
      var rc = selC();
      if (rc) { var rp = toS.apply(null, ringPos(rc)); if (Math.hypot(rp[0] - q[0], rp[1] - q[1]) <= 9) { drag = { t: 'ring' }; lastKey = null; return; } }
      var hd = hitHandle(q[0], q[1]);
      if (hd) {
        sel = hd; drag = { t: 'ctl' }; renderGrad(); redraw();
        if (hd.k === 'b') renderBound();
      } else {
        if (sel) { sel = null; renderGrad(); }
        drag = { t: 'pan', q: q, px: view.px, py: view.py, empty: true }; redraw();
      }
    });
    on(cv, 'pointermove', function (e) {
      var q = evPos(e); mouse = q;
      if (!drag) { if (draft || bdraft) redraw(); return; }
      var w = clampW(fromS(q[0], q[1]));
      if (drag.t === 'pan') {
        var s = S(); view.px = drag.px - (q[0] - drag.q[0]) / s; view.py = drag.py + (q[1] - drag.q[1]) / s; redraw();
      } else if (drag.t === 'ruler') { ruler.b = w; redraw(); }
      else if (drag.t === 'ring' && selC()) {
        var rcc = selC(), fw = fromS(q[0], q[1]), rr = clamp(Math.round(ctlDist(rcc, fw) * 10) / 10, 1, Math.max(board().w, board().h)), TT = tgt();
        mutate(function () { if (TT.unifyRange) { TT.range = rr; TT.ctl.forEach(function (k) { k.r = rr; }); } else rcc.r = rr; }, 'dragr');
        refs.grad.querySelectorAll('[data-k=ctlr] input').forEach(function (i) { i.value = rr; });
      }
      else if (drag.t === 'ctl' && sel) {
        mutate(function () {
          if (sel.k === 'c') { var c = tgt().ctl[sel.ci]; if (c) c.pts[sel.pi] = w; }
          else if (spec.boundary.pts) spec.boundary.pts[sel.pi] = w;
        }, 'drag');
      }
    });
    function endDrag() {
      if (drag && drag.t === 'ctl' && drag.line) {
        var c = selC();
        if (c && c.kind === 'line' && Math.hypot((c.pts[0][0] - c.pts[1][0]) * S(), (c.pts[0][1] - c.pts[1][1]) * S()) < 4) {
          tgt().ctl.splice(sel.ci, 1); sel = null; renderGrad(); changed();
        }
      }
      drag = null; lastKey = null;
    }
    on(cv, 'pointerup', endDrag);
    on(cv, 'pointercancel', endDrag);
    on(cv, 'dblclick', function () {
      if (tool === 'curve') finishCurve();
      else if (tool === 'boundary') finishBoundary();
    });
    on(cv, 'contextmenu', function (e) {
      e.preventDefault();
      if (!spec) return;
      var q = evPos(e);
      if (tool === 'zoom') { zoomAt(q[0], q[1], 1 / 1.5); return; }
      var n = nearSeg(q[0], q[1]);
      if (!n) return;
      var c = tgt().ctl[n.ci], a = c.pts[n.i], b = c.pts[n.i + 1];
      var np = [a[0] + (b[0] - a[0]) * n.t, a[1] + (b[1] - a[1]) * n.t];
      mutate(function () { c.pts.splice(n.i + 1, 0, np); if (c.pts.length > 2) c.kind = 'curve'; });
      sel = { k: 'c', ci: n.ci, pi: n.i + 1 }; renderGrad(); redraw();
    });
    on(cv, 'wheel', function (e) {
      e.preventDefault();
      var q = evPos(e); zoomAt(q[0], q[1], Math.exp(-e.deltaY * .0015));
    }, { passive: false });
    on(cv, 'pointerleave', function () { mouse = null; if (draft || bdraft) redraw(); });

    function onKey(e) {
      if (!spec) return;
      var t = e.target, typing = t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName);
      var mod = e.ctrlKey || e.metaKey, k = e.key;
      // stopPropagation: the Generator has its own window-level Ctrl+Z; inside the panel only the panel's history may react
      if (mod && (k === 'z' || k === 'Z')) { e.preventDefault(); e.stopPropagation(); if (e.shiftKey) redo(); else undo(); return; }
      if (mod && (k === 'y' || k === 'Y')) { e.preventDefault(); e.stopPropagation(); redo(); return; }
      if (typing || mod || e.altKey) return;
      if (k === ' ') { if (t === cv) spaceDown = true; return; }
      if (k === 'Enter') { if (tool === 'curve') finishCurve(); else if (tool === 'boundary') finishBoundary(); return; }
      if (k === 'Escape') { if (draft || bdraft || tool !== 'select') { setTool('select'); } else { sel = null; renderGrad(); redraw(); } return; }
      if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); deleteSel(); return; }
      var m = { v: 'select', p: 'point', l: 'line', c: 'curve', z: 'zoom', r: 'ruler' }[k.toLowerCase()];
      if (m) { setTool(tool === m && m !== 'select' ? 'select' : m); return; }
      if (k === '0' || k === 'Home') fit();
    }
    function onKeyUp(e) { if (e.key === ' ') spaceDown = false; }
    on(el2d, 'keydown', onKey); on(elProps, 'keydown', onKey);
    on(el2d, 'keyup', onKeyUp); on(cv, 'blur', function () { spaceDown = false; });

    /* ---------- drawing ---------- */
    function redraw() { dirty = true; if (!raf && alive) raf = requestAnimationFrame(frame); }
    function frame() { raf = 0; if (alive && dirty) draw(); }
    function resize() {
      var r = el2d.getBoundingClientRect(); dpr = window.devicePixelRatio || 1;
      var w = Math.round(r.width), hh = Math.round(r.height);
      if (w === cw && hh === ch && cv.width === Math.round(w * dpr)) return;
      if (!cw || !ch) fit(); // first show after display:none: always start fitted
      cw = w; ch = hh; cv.width = Math.round(cw * dpr); cv.height = Math.round(ch * dpr); redraw();
    }
    function colors() {
      var cs = getComputedStyle(el2d);
      function g(n, d) { return cs.getPropertyValue(n).trim() || d; }
      cols = { board: g('--pgp-board', '#2a2a2a'), line: g('--pgp-line', '#6a6a6a'), ink: g('--pgp-ink', '#e6e6e6'), acc: g('--pgp-acc', '#7aa3e8'), pri: g('--pgp-pri', '#e87d0d') };
      return cols;
    }
    function ensure() {
      var b = board(), k = JSON.stringify([spec.mode, spec.p, spec.boundary, spec.seed, b.w, b.h, spec.boundary.method === 'area' ? spec.style : 0]);
      if (k !== lay.key) { // same cells and the same in/out rule as the 3D script (Rule 1): every cell fills the board, the Boundary only picks which carry the design
        var pin = PG.inBoundary(spec, b.w, b.h), til = PG.MODES.some(function (m) { return m.id === spec.mode && m.tiling; }); // a tile's mark sits at its centre, a seeded cell's at its seed
        lay.key = k; lay.cells = PG.cellsFor(PG.fillSpec(spec), b.w, b.h) || []; lay.inn = lay.cells.map(function (c) { return pin(c); }); lay.pts = [];
        lay.cells.forEach(function (c, i) { if (lay.inn[i] && !c.bg) lay.pts.push({ x: til || c.px == null ? c.x : c.px, y: til || c.py == null ? c.y : c.py, rot: c.rot }); });
        fld.key = ''; lay.sk = '';
      }
      var sk = k + JSON.stringify([spec.style, spec.underside]);
      if (sk !== lay.sk) {
        lay.sk = sk; lay.st = PG.stats(spec, b.w, b.h) || {};
        var hr = lay.st.holeRatio || 0; // percent, 0..100 (contract)
        readout.textContent = '';
        readout.appendChild(document.createTextNode('Points: '));
        readout.appendChild(h('b', null, String(lay.pts.length))); // marks on the cells inside the Boundary, as the 3D builds them
        readout.appendChild(document.createTextNode(' | Hole Ratio: '));
        readout.appendChild(h('em', null, hr.toFixed(1) + ' %'));
      }
      var fk = lay.key + cur + JSON.stringify(spec.targets[cur]) + spec.seed;
      if (fk !== fld.key) {
        fld.key = fk;
        var v = new Float32Array(lay.cells.length);
        for (var i = 0; i < v.length; i++) v[i] = PG.field(spec, cur, lay.cells[i].x, lay.cells[i].y, b.w, b.h);
        fld.vals = v;
      }
      var zk = lay.key + JSON.stringify(spec.targets.height) + spec.seed + '|' + sizeFx;
      if (zk !== fld.zk) { /* per-mark Height field for the size preview (scale = 1 - 0.6 f) */
        fld.zk = zk; fld.sz = new Float32Array(lay.pts.length);
        if (sizeFx) for (var zi = 0; zi < lay.pts.length; zi++) fld.sz[zi] = PG.field(spec, 'height', lay.pts[zi].x, lay.pts[zi].y, b.w, b.h);
      }
    }
    function mark(x, y, px, rotDeg, shape) {
      var u = unit(shape), a = -rotDeg * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
      for (var i = 0; i < u.length; i++) {
        var X = x + (u[i][0] * co - u[i][1] * si) * px, Y = y + (u[i][0] * si + u[i][1] * co) * px;
        if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
      }
      ctx.closePath();
    }
    function polyPath(pts, s, closed) {
      pts.forEach(function (p, i) { var q = toS(p[0], p[1], s); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); });
      if (closed) ctx.closePath();
    }
    function draw() {
      dirty = false;
      resize();
      if (!cw || !ch) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, cw, ch);
      if (!spec) return;
      var C = colors(), b = board(), s = S(), a = toS(-b.w / 2, b.h / 2, s), z = toS(b.w / 2, -b.h / 2, s), i, N = 24;
      ensure();
      ctx.fillStyle = C.board; ctx.fillRect(a[0], a[1], z[0] - a[0], z[1] - a[1]);
      ctx.save(); ctx.beginPath(); ctx.rect(a[0], a[1], z[0] - a[0], z[1] - a[1]); ctx.clip();
      var paths = [], cells = lay.cells, vals = fld.vals;
      for (i = 0; i < N; i++) paths.push(new Path2D());
      var base = new Path2D(); // cells outside the Boundary: plain base blocks in 3D
      for (i = 0; i < cells.length; i++) {
        var pl = cells[i].poly, P = lay.inn[i] ? paths[Math.min(N - 1, Math.floor(clamp(vals[i], 0, 1) * N))] : base;
        for (var j = 0; j < pl.length; j++) { var q = toS(pl[j][0], pl[j][1], s); if (j) P.lineTo(q[0], q[1]); else P.moveTo(q[0], q[1]); }
        P.closePath();
      }
      ctx.strokeStyle = C.board; ctx.lineWidth = .75; ctx.lineJoin = 'round';
      if (showCells) { for (i = 0; i < N; i++) { ctx.fillStyle = ramp((i + .5) / N); ctx.fill(paths[i]); ctx.stroke(paths[i]); } ctx.fillStyle = C.line; ctx.globalAlpha = .35; ctx.fill(base); ctx.globalAlpha = 1; ctx.stroke(base); }
      var st = spec.style, pts = lay.pts;
      ctx.globalAlpha = .92; ctx.fillStyle = st.color || '#f7bb3b'; ctx.beginPath();
      var zv = sizeFx ? fld.sz : null;
      for (i = 0; i < pts.length; i++) { var m = toS(pts[i].x, pts[i].y, s); mark(m[0], m[1], Math.max(1.5, st.size * (pts[i].s || 1) * (zv ? 1 - .6 * zv[i] : 1) * s), (st.rot || 0) + (pts[i].rot || 0), st.shape); }
      ctx.fill(); ctx.globalAlpha = 1;
      ctx.restore();
      ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.strokeRect(a[0] + .5, a[1] + .5, z[0] - a[0], z[1] - a[1]);
      drawBoundary(C, s, b);
      drawCtl(C, s);
      if (ruler) {
        var r1 = toS(ruler.a[0], ruler.a[1], s), r2 = toS(ruler.b[0], ruler.b[1], s), dd = Math.hypot(ruler.a[0] - ruler.b[0], ruler.a[1] - ruler.b[1]);
        ctx.strokeStyle = C.pri; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(r1[0], r1[1]); ctx.lineTo(r2[0], r2[1]); ctx.stroke();
        var tx = dd.toFixed(1) + ' mm', mx = (r1[0] + r2[0]) / 2, my = (r1[1] + r2[1]) / 2;
        ctx.font = '11px Inter,system-ui,sans-serif'; var tw = ctx.measureText(tx).width;
        ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(mx - tw / 2 - 4, my - 17, tw + 8, 16);
        ctx.fillStyle = '#fff'; ctx.fillText(tx, mx - tw / 2, my - 5);
      }
    }
    var caps = null;
    function engineCaps() { /* does the engine apply boundary.scale? (the engine agent adds it; draw the outline accordingly) */
      if (caps) return caps;
      caps = { scale: false };
      try {
        var a = defaultsOf('array'), c = clone(a); a.boundary = { type: 'circle', r: 100 }; c.boundary = { type: 'circle', r: 100, scale: .5 };
        caps.scale = PG.points(a, 300, 300).length !== PG.points(c, 300, 300).length;
      } catch (e) { /* keep false */ }
      return caps;
    }
    function drawBoundary(C, s, b) {
      var bo = spec.boundary, ks = engineCaps().scale && bo.scale > 0 ? bo.scale : 1, ox = engineCaps().scale ? bo.offx || 0 : 0, oy = engineCaps().scale ? bo.offy || 0 : 0, c0 = toS(ox, oy, s);
      ctx.save(); ctx.strokeStyle = C.pri; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]); ctx.beginPath();
      if (bo.type === 'circle') ctx.arc(c0[0], c0[1], (bo.r || Math.min(b.w, b.h) / 2) * ks * s, 0, 6.2832);
      else if (bo.type === 'rrect') {
        var rr = clamp(bo.radius || 0, 0, Math.min(b.w, b.h) / 2) * s, a = toS(-b.w / 2, b.h / 2, s), z = toS(b.w / 2, -b.h / 2, s);
        ctx.moveTo(a[0] + rr, a[1]); ctx.arcTo(z[0], a[1], z[0], z[1], rr); ctx.arcTo(z[0], z[1], a[0], z[1], rr); ctx.arcTo(a[0], z[1], a[0], a[1], rr); ctx.arcTo(a[0], a[1], z[0], a[1], rr); ctx.closePath();
      } else if (bo.type === 'custom' && bo.pts && bo.pts.length > 1) polyPath(bo.pts, s, true);
      ctx.stroke(); ctx.setLineDash([]);
      if (bdraft && bdraft.length) {
        ctx.strokeStyle = C.acc; ctx.beginPath(); polyPath(bdraft, s, false);
        if (mouse) ctx.lineTo(mouse[0], mouse[1]);
        ctx.stroke(); ctx.fillStyle = C.acc;
        bdraft.forEach(function (p) { var q = toS(p[0], p[1], s); ctx.beginPath(); ctx.arc(q[0], q[1], 3.5, 0, 6.2832); ctx.fill(); });
      }
      if (bo.type === 'custom' && bo.pts) bo.pts.forEach(function (p, i) { dot(toS(p[0], p[1], s), sel && sel.k === 'b' && sel.pi === i, C, true); });
      ctx.restore();
    }
    function dot(q, on, C, sq) {
      ctx.fillStyle = on ? '#fff' : C.pri; ctx.strokeStyle = on ? C.pri : '#000'; ctx.lineWidth = on ? 2 : 1; ctx.beginPath();
      if (sq) ctx.rect(q[0] - 4, q[1] - 4, 8, 8); else ctx.arc(q[0], q[1], on ? 6 : 5, 0, 6.2832);
      ctx.fill(); ctx.stroke();
    }
    function drawCtl(C, s) {
      var T = tgt(), uv = T.unifyValue !== false;
      T.ctl.forEach(function (c, ci) {
        var isSel = sel && sel.k === 'c' && sel.ci === ci, q = c.pts.map(function (p) { return toS(p[0], p[1], s); }), R = (c.r > 0 ? c.r : defR()) * s;
        ctx.save();
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        // influence: a ring around a point, a capsule around a line / curve
        if (c.kind === 'point' || q.length < 2) {
          ctx.strokeStyle = C.acc; ctx.globalAlpha = isSel ? .9 : .6; ctx.lineWidth = isSel ? 1.5 : 1; ctx.setLineDash(isSel ? [] : [3, 3]);
          ctx.beginPath(); ctx.arc(q[0][0], q[0][1], R, 0, 6.2832); ctx.stroke();
          if (isSel) { ctx.globalAlpha = .08; ctx.fillStyle = C.acc; ctx.fill(); }
        } else {
          ctx.strokeStyle = C.acc; ctx.globalAlpha = isSel ? .16 : .07; ctx.lineWidth = 2 * R; ctx.setLineDash([]);
          ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]);
          if (c.kind === 'curve' && q.length > 2) {
            for (var i = 1; i < q.length - 1; i++) ctx.quadraticCurveTo(q[i][0], q[i][1], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2);
            ctx.lineTo(q[q.length - 1][0], q[q.length - 1][1]);
          } else for (var k = 1; k < q.length; k++) ctx.lineTo(q[k][0], q[k][1]);
          ctx.stroke();
          ctx.globalAlpha = 1; ctx.lineWidth = isSel ? 2.5 : 2; ctx.strokeStyle = isSel ? '#fff' : C.acc; ctx.stroke();
        }
        ctx.setLineDash([]); ctx.globalAlpha = 1;
        q.forEach(function (p, pi) { dot(p, isSel && sel.pi === pi, C, false); });
        if (T.ctl.length > 1 || !uv) { // #n badge, SolidVents numbering = creation order
          ctx.font = '600 10px Inter,system-ui,sans-serif'; ctx.fillStyle = C.ink; ctx.textBaseline = 'middle';
          ctx.fillText('#' + (ci + 1), q[0][0] + 9, q[0][1] - 9);
        }
        if (isSel) { // draggable radius handle at the controller's radius
          var rp = toS.apply(null, ringPos(c).concat([s]));
          ctx.setLineDash([2, 3]); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); ctx.lineTo(rp[0], rp[1]); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = C.acc; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.rect(rp[0] - 5, rp[1] - 5, 10, 10); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
      });
      if (draft && draft.length) {
        ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]); ctx.beginPath(); polyPath(draft, s, false);
        if (mouse) ctx.lineTo(mouse[0], mouse[1]);
        ctx.stroke(); ctx.restore();
        draft.forEach(function (p) { dot(toS(p[0], p[1], s), false, C, false); });
      }
    }

    /* ---------- host wiring ---------- */
    var onBoard = function () { if (!alive) return; lay.key = ''; fit(); if (spec) { renderBoard(); renderBound(); } redraw(); };
    var onTheme = function () { cols = null; thumbs = {}; redraw(); };
    host.on('script', onScript); host.on('board', onBoard); host.on('theme', onTheme);
    if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(function () { redraw(); }); ro.observe(el2d); }
    else on(window, 'resize', redraw);

    var api = {
      load: load,
      getSpec: function () { return spec ? clone(spec) : null; },
      destroy: function () {
        alive = false; clearTimeout(tmr); if (raf) cancelAnimationFrame(raf); closePop();
        if (ro) ro.disconnect();
        listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2], l[3]); });
        if (host.off) { host.off('script', onScript); host.off('board', onBoard); host.off('theme', onTheme); }
        el2d.textContent = ''; [props, emptyP].forEach(function (n) { if (n.parentNode === elProps) elProps.removeChild(n); }); el2d.classList.remove('pgp-2d'); // the host's own nodes in elProps (Effects, Print) stay
      },
      /* test hook: client coordinates of a world point */
      _screen: function (x, y) { var r = cv.getBoundingClientRect(), p = toS(x, y); return { x: r.left + p[0], y: r.top + p[1] }; }
    };
    resize();
    load(PG.parse(host.getScript()));
    if (!spec) showEmpty(true);
    return api;
  }
  return { mount: mount };
})();
