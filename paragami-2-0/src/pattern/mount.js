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
})();
