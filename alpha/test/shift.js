window.__shift = [];
(function () {
  const sel = ['.top > *', '.top .res > *', '.tbtns > *', '.hd', '.hd > *', '.hd .r > *', '.mfbar', '.mfrow > *', '.body', '.stat > *', '#main thead th', '#insp', '#insp .in > *', '#insp .btns > *', '.side .nav', '.scard', '.scard > *', '.hero', '.hero > *', '.tiles > *', '.sec'];
  let prev = new Map(), phase = 'start';
  const key = (el, i, s) => s + '#' + i + ':' + (el.className || el.tagName) + (el.dataset && (el.dataset.go || el.dataset.act || el.dataset.sort) || '');
  function snap() {
    const m = new Map();
    sel.forEach((s) => document.querySelectorAll(s).forEach((el, i) => { if (!el.offsetParent && el !== document.body) return; const r = el.getBoundingClientRect(); m.set(key(el, i, s), [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)].join(',')); }));
    return m;
  }
  window.__phase = (p) => { phase = p; prev = snap(); };
  setInterval(() => {
    const m = snap();
    for (const [k, v] of m) { const o = prev.get(k); if (o && o !== v) window.__shift.push(phase + ' | ' + k + ' ' + o + ' -> ' + v); }
    prev = m;
  }, 150);
})();
