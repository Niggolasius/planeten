// Eigene Tooltips statt grauer Browser-Tooltips (Nicolas 07.12.). Nimmt jedes title-Attribut, zeigt es nach kurzer Pause im Spielstil.
(() => {
  let el = null, cur = null, t = 0;
  const box = () => { if (!el) { el = document.createElement('div'); el.className = 'uitip'; el.setAttribute('role', 'tooltip'); document.body.append(el); } return el; };
  function take(n) { const s = n.getAttribute('title'); if (s) { n.dataset.tip = s; n.removeAttribute('title'); } return n.dataset.tip; }
  function place(n) { const b = box(), r = n.getBoundingClientRect(); b.style.left = '0px'; b.style.top = '0px'; b.classList.remove('up');
    const w = b.offsetWidth, h = b.offsetHeight; let y = r.bottom + 8; if (y + h > innerHeight - 6) { y = r.top - h - 8; b.classList.add('up'); }
    const x = Math.max(6, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 6)); b.style.left = Math.round(x) + 'px'; b.style.top = Math.round(y) + 'px'; }
  function show(n) { const s = n.dataset.tip; if (!s || !n.isConnected) return; const b = box(); b.textContent = s; place(n); b.classList.add('on'); }
  function hide() { clearTimeout(t); cur = null; if (el) el.classList.remove('on'); }
  addEventListener('pointerover', (e) => {
    const n = e.target.closest && e.target.closest('[title], [data-tip]'); if (n === cur) return; hide(); if (!n || e.pointerType === 'touch') return;
    if (!take(n)) return; cur = n; t = setTimeout(() => { if (cur === n) show(n); }, 450);
  }, true);
  addEventListener('pointerdown', hide, true); addEventListener('keydown', hide, true); addEventListener('scroll', hide, true); addEventListener('blur', hide);
  setInterval(() => { if (cur && !cur.isConnected) hide(); }, 300);
})();
