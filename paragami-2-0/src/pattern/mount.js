/* Mount code for the Generator page (inlined by src/patch_pattern.py after the panel). Maps the pattern host object onto window.__paragami. */
(() => {
  const P = window.__paragami, M = P.code, q = s => document.querySelector(s);
  const subs = { script: [], board: [] };
  const num = n => { const m = new RegExp('^[ \\t]*let[ \\t]+' + n + '[ \\t]*=[ \\t]*(-?[\\d.]+)', 'm').exec(M.value); return m ? +m[1] : 300; };
  const bkey = () => num('width') + 'x' + num('height');
  let lastB = bkey();
  const fire = k => (...a) => subs[k].forEach(f => { try { f(...a); } catch (e) { console.error(e); } });
  // one subscription to the page: Live sync off keeps the panel and the script independent
  P.on('script', (code, name) => {
    if (!P.live) return;
    const b = bkey(); if (b !== lastB) { lastB = b; fire('board')(); }
    fire('script')(code, name);
  });
  P.on('live', on => { if (on) { lastB = bkey(); fire('board')(); fire('script')(M.value); } });
  const host = {
    getBoard: () => ({ w: num('width'), h: num('height') }),
    setBoard(b) {
      for (const [k, v] of [['width', b.w], ['height', b.h]]) {
        const i = q('input[type=number][data-p="' + k + '"]');
        if (i && v > 0 && +i.value !== +v) { i.value = v; i.dispatchEvent(new Event('change')); }
      }
    },
    getScript: () => M.value,
    // numeric slider line `let name = N` of the script (null when absent) and its undoable edit (goes through the page, not gated by Live sync)
    getVar(k) { const m = new RegExp('^[ \\t]*let[ \\t]+' + k + '[ \\t]*=[ \\t]*(-?[\\d.]+)', 'm').exec(M.value); return m ? +m[1] : null; },
    setVar(k, v) { P.setScript(M.value.replace(new RegExp('^([ \\t]*let[ \\t]+' + k + '[ \\t]*=[ \\t]*)-?[\\d.]+', 'm'), (m, a) => a + v)); },
    // a name is only passed when the script has no pattern yet (Create pattern design): later edits stay on the current design
    setScript(text, name) { if (P.live) P.setScript(text, PG.parse(M.value) ? undefined : name); },
    on(k, f) { if (subs[k]) subs[k].push(f); else if (k === 'view' || k === 'theme' || k === 'live') (host._off = host._off || []).push([k, f, P.on(k, f)]); },
    off(k, f) {
      if (subs[k]) { const i = subs[k].indexOf(f); if (i >= 0) subs[k].splice(i, 1); return; }
      (host._off || []).filter(o => o[0] === k && o[1] === f).forEach(o => o[2]());
    },
    view: v => window.__view(v)
  };
  window.__pgpanel = PGPanel.mount(q('#pg2d'), q('#pgcol'), host);

  // Effects and Print: the Generator's own panels (ids, listeners and badges untouched), moved from the left rail into two more
  // sections below the pattern sections. The left rail keeps Shape, Board and Colour only (room for a future 'Part shape' tab).
  const ICON = {
    fx: '<path d="m12 3 2.2 5.6L20 9l-4.5 3.8L17 19l-5-3.2L7 19l1.5-6.2L4 9l5.8-.4z"/>',
    print: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>'
  };
  for (const [id, title] of [['fx', 'Effects'], ['print', 'Print']]) {
    const src = q('#pgx-src-' + id); if (!src) continue;
    const d = document.createElement('details'), s = document.createElement('summary'), i = document.createElement('i'), body = document.createElement('div');
    d.className = 'sec pgp-sec pgx'; d.id = 'pgx-' + id; d.dataset.id = id;
    i.innerHTML = '<span class="pgp-ic"><svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[id] + '</svg></span>';
    const label = document.createElement('span'); label.textContent = title;
    s.append(i, label); body.className = 'in';
    for (const n of [...src.childNodes]) (n.classList && n.classList.contains('cnt') ? s : body).append(n);
    d.append(s, body); src.replaceWith(d);
    q('#pgcol').append(d);
  }
  // Open a moved section and bring it into view (Draw view, the model chip and tests use this).
  window.__pgSec = id => { const d = q('#pgx-' + id); if (!d) return; d.open = true; d.scrollIntoView({ block: 'nearest' }); const s = d.querySelector('summary'); if (s) s.focus({ preventScroll: true }); };
})();
