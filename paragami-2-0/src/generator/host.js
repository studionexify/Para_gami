/* Host bridge for the pattern module on the Generator page (spliced by src/patch_generator.py after the page script).
   Gives window.__paragami what mount.js and the panel need: setScript, on(script|live|view|theme), live, __view, __pgSec,
   plus the 3D / 2D toggle, Live sync button, column splitter and theme switch. Uses the page's own let/const bindings
   (code, name, PRESETS, sig, camFit, run, R) the way the page script itself does. */
(() => {
  const $ = s => document.querySelector(s), L = { script: [], live: [], view: [], theme: [] };
  const fire = (k, ...a) => L[k].forEach(f => { try { f(...a); } catch (e) { console.error(e); } });

  // every change of the script text (typing, sliders, undo, design loads, setScript) fires 'script', debounced
  const pd = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
  let pt;
  const push = (d = 300) => { clearTimeout(pt); pt = setTimeout(() => fire('script', pd.get.call(code), name), d); };
  // a Pattern design saved before Rule 1 / Rule 2 reached its loop gets the current loop on load (PG.script keeps every line above `const pspec =`)
  const mig = t => { if (typeof t !== 'string') return t; const i = t.search(/^const pspec = /m), tail = i < 0 ? '' : t.slice(i); if (i < 0 || (/if \(!pin\(c\)\)/.test(tail) && /round: /.test(tail))) return t; const sp = PG.parse(t); return sp ? PG.script(sp, t) : t; };
  Object.defineProperty(code, 'value', { configurable: true, get() { return pd.get.call(this); }, set(v) { pd.set.call(this, mig(v)); push(); } });
  { const t = pd.get.call(code), m = mig(t); if (m !== t) { pd.set.call(code, m); sig = ''; run(); } } // the design restored at start-up was built before this ran
  code.addEventListener('input', () => push());

  // set the script (and register it under `nm` when given), rebuild
  const setScript = (text, nm) => {
    const n = nm ? String(nm).slice(0, 60) : name;
    if (nm) PRESETS[n] = text;
    name = n; $('#pname').textContent = n; const chg = text !== code.value; code.value = text; sig = ''; camFit = 0; run(true); if (chg) save(); // an unchanged echo must not push history (it would wipe Redo)
  };

  let view = '3d';
  const setView = v => {
    if ((v !== '3d' && v !== '2d') || v === view) return view;
    view = v; const d = v === '2d';
    $('#pg2d').hidden = !d; $('#vw3d').setAttribute('aria-pressed', !d); $('#vw2d').setAttribute('aria-pressed', d);
    document.body.classList.toggle('v2d', d);
    requestAnimationFrame(() => { dispatchEvent(new Event('resize')); if (!d && R) R.draw(); });
    fire('view', v); return view;
  };
  window.__view = v => v == null ? view : setView(v);
  $('#vw3d').onclick = () => setView('3d');
  $('#vw2d').onclick = () => setView('2d');

  $('#livebtn').onclick = () => { const on = $('#livebtn').getAttribute('aria-pressed') !== 'true'; $('#livebtn').setAttribute('aria-pressed', on); fire('live', on); };

  { // draggable splitter between the Generator and the right column (row splitter when stacked)
    const sp = $('#splitter'); let raf = 0;
    const fit = () => { raf || (raf = requestAnimationFrame(() => { raf = 0; dispatchEvent(new Event('resize')); })); };
    const B = document.body;
    sp.onpointerdown = ev => { sp.setPointerCapture(ev.pointerId); sp.classList.add('on'); };
    sp.onpointermove = ev => {
      if (!sp.classList.contains('on')) return;
      innerWidth < 1100
        ? B.style.setProperty('--pgh', Math.round(Math.min(innerHeight * .8, Math.max(innerHeight * .15, innerHeight - ev.clientY - ($('#rhead').offsetHeight || 0)))) + 'px')
        : B.style.setProperty('--sw', Math.round(Math.min(innerWidth * .55, Math.max(300, innerWidth - ev.clientX))) + 'px');
      fit();
    };
    sp.onpointerup = () => { sp.classList.remove('on'); fit(); };
    sp.onkeydown = ev => {
      const v = innerWidth < 1100, k = ev.key === 'ArrowLeft' || ev.key === 'ArrowUp' ? 40 : ev.key === 'ArrowRight' || ev.key === 'ArrowDown' ? -40 : 0;
      if (k) { const r = $('#pgcol').getBoundingClientRect(); v ? B.style.setProperty('--pgh', Math.round(Math.min(innerHeight * .8, Math.max(innerHeight * .15, r.height - k))) + 'px') : B.style.setProperty('--sw', Math.round(Math.min(innerWidth * .55, Math.max(300, r.width + k))) + 'px'); fit(); }
    };
  }

  window.pgTheme = t => { document.documentElement.dataset.theme = t; try { localStorage.setItem('pg-theme', t); } catch {} fire('theme', t); };
  $('#theme').onclick = () => window.pgTheme(document.documentElement.dataset.theme === 'blender' ? 'light' : 'blender');
  document.querySelectorAll('.ptabs button').forEach(b => b.title = [...b.childNodes].filter(n => n.nodeType === 3).map(n => n.data).join('').trim());

  const P = window.__paragami;
  P.setScript = setScript;
  P.on = (k, f) => { L[k].push(f); return () => { const i = L[k].indexOf(f); if (i >= 0) L[k].splice(i, 1); }; };
  Object.defineProperty(P, 'live', { get: () => $('#livebtn').getAttribute('aria-pressed') === 'true' });
  P.code = code;
})();
