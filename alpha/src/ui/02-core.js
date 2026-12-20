
  // ======================================================================
  // Rückmeldung: Klang, Toasts (mit Rückgängig), Flug-Zahlen
  // ======================================================================
  let lastHover = 0, hoverEl = null;
  document.addEventListener('pointerover', (e) => {
    const b = e.target.closest('.btn,.nav,.tb,.fl,.seg button,.ba,.pi,.palbtn');
    if (b && b !== hoverEl) { hoverEl = b; const t = performance.now(); if (t - lastHover > 60 && !b.disabled) { lastHover = t; Sfx.hover(); } }
    if (!b) hoverEl = null;
  });
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.btn,.ba,.tb,.cmd'); if (b && !b.disabled) { Sfx.press(); return; }
    if (e.target.closest('.nav,.seg button,.fl,.cb,.palbtn')) Sfx.tab();
  });
  let lastErr = 0, lastUndo = null;
  function popTile(id) { requestAnimationFrame(() => { const el = $(`[data-id="${CSS.escape(id)}"].tile`) || $(`[data-id="${CSS.escape(id)}"].irow`); if (el) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } }); }
  function toast(msg, kind, icon, undo, act) {
    const t = document.createElement('div'); t.className = 'toast ' + (kind || '');
    t.innerHTML = (icon || (kind === 'err' ? IC.warn : kind === 'ok' ? IC.check : '')) + '<span>' + esc(msg) + '</span>';
    if (kind === 'err') { Sfx.error(); lastErr++; }
    if (undo) {
      const u = document.createElement('button'); u.className = 'undo'; u.innerHTML = 'Undo<kbd>Ctrl Z</kbd>';
      const run = () => { if (t._done) return; t._done = true; lastUndo = null; u.disabled = true; Sfx.close(); undo(); kill(); };
      u.onclick = run; t.append(u); lastUndo = run;
    }
    if (act) { const b = document.createElement('button'); b.className = 'undo'; b.textContent = act.label; b.onclick = () => { kill(); act.run(); }; t.append(b); }
    const kill = () => { t.classList.add('out'); setTimeout(() => t.remove(), 240); if (undo && lastUndo && t._run === lastUndo) lastUndo = null; };
    t._run = lastUndo;
    $('#toasts').append(t); setTimeout(kill, undo || act ? 6000 : kind === 'err' ? 2800 : 2300);
    while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove();
  }
  function res(r, okMsg) { if (!r.ok) { toast(r.msg, 'err'); return false; } if (okMsg) toast(okMsg, 'ok'); return true; }
  function flyGain(from, gains) {
    if (!from || !from.isConnected) from = $('#main');
    const r = from.getBoundingClientRect(); let i = 0;
    for (const k in gains) {
      if (!gains[k]) continue; const pill = $('.pill[data-g="' + (GOODS[k] && GOODS[k].chest ? 'chests' : k) + '"]'); const el = document.createElement('div'); el.className = 'fly'; el.innerHTML = gIcon(k) + '+' + de(gains[k]); el.style.color = GOODS[k].color; document.body.append(el);
      const x0 = r.left + r.width / 2 - 20, y0 = r.top - 6 - i * 4; const pr = pill && pill.offsetParent ? pill.getBoundingClientRect() : null;
      const anim = el.animate(pr ? [{ transform: `translate(${x0}px,${y0}px)`, opacity: 1 }, { transform: `translate(${x0}px,${y0 - 24}px)`, opacity: 1, offset: .3 }, { transform: `translate(${pr.left}px,${pr.top + 4}px) scale(.7)`, opacity: .3 }]
        : [{ transform: `translate(${x0}px,${y0}px)`, opacity: 1 }, { transform: `translate(${x0}px,${y0 - 46}px)`, opacity: 0 }], { duration: 820 + i * 80, easing: 'cubic-bezier(.4,0,.2,1)' });
      anim.onfinish = () => { el.remove(); if (pill) { pill.classList.remove('bump'); void pill.offsetWidth; pill.classList.add('bump'); } };
      i++;
    }
    if (i) Sfx.coin(i);
  }

  // ======================================================================
  // Fenster (Modal) und "Bist du sicher?"
  // ======================================================================
  function modal(title, body, foot, opts) {
    closeModal(true); opts = opts || {};
    const bg = document.createElement('div'); bg.className = 'modal-bg'; bg.id = 'modal';
    bg.innerHTML = `<div class="modal ${opts.wide ? 'wide' : ''} ${opts.cls || ''}" role="dialog" aria-modal="true">${title !== null ? `<div class="mh"><h3>${title}</h3><span class="sp"></span><button class="btn ghost icon sm" data-act="closeModal" aria-label="Close">${IC.x}</button></div>` : ''}<div class="mb ${opts.flush ? 'flush' : ''}">${body}</div>${foot ? `<div class="mf">${foot}</div>` : ''}</div>`;
    bg.addEventListener('pointerdown', (e) => { if (e.target === bg) closeModal(); });
    document.body.append(bg); if (!opts.silent) Sfx.open(); bind(bg); return bg;
  }
  function closeModal(quiet) { const m = $('#modal'); if (m) { m.remove(); if (quiet !== true) Sfx.close(); } }
  // Ja/Nein-Abfrage. Enter = Ja, Esc = Nein. Ja zeigt kurz "lädt".
  function confirmBox(title, text, okLabel, kind, onOk) {
    const m = modal(title, `<p style="margin:0">${text}</p>`, `<span class="hint">Enter = ${okLabel} · Esc = Cancel</span><button class="btn" data-act="closeModal">No</button><button class="btn ${kind || 'primary'}" id="cOk">${okLabel}</button>`);
    const ok = $('#cOk', m);
    let done = false; ok.onclick = () => { if (done) return; done = true; closeModal(true); onOk(); }; // sofort, kein Lade-Kreis (Nicolas 06.12.)
    m._enter = () => ok.click(); setTimeout(() => ok.focus(), 30);
  }

  // ======================================================================
  // Bindungen (laufende Werte)
  // ======================================================================
  const slot = (id) => Game.slotById(id) || {};
  let serverMs = 38;
  const hm = (h) => { h = Math.max(0, h); const d = Math.floor(h / 24); return d >= 2 ? d + ' d ' + Math.floor(h % 24) + ' h' : dur(h * 3600e3, true); };
  const pct = (v) => de(v, v < 1 ? 3 : 2) + ' %';
  const B = {
    bag: (k) => de(k === 'chests' ? Game.chestCount() : S().bag[k] || 0),
    amTotal: () => de(S().stats.am || 0),
    canCard: () => (S().bag.am || 0) >= RULES.AM_CARD,
    wallet: () => Game.euro(S().wallet),
    post: () => S().post,
    hasPost: () => S().post > 0,
    noPost: () => S().post <= 0,
    dropLeft: () => S().online ? dur(Game.interval() - S().dropMs) : 'paused',
    dropP: () => S().dropMs / Game.interval(),
    online: () => S().online,
    offline: () => !S().online,
    interval: () => dur(Game.interval(), true),
    clock: () => { const d = new Date(Game.now()); return d.toLocaleDateString('en-US', { weekday: 'short', day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }); },
    skipped: () => S().skip > 1000 ? '+' + hm(S().skip / 3600e3) : '–',
    isSkipped: () => S().skip > 1000,
    canKey: () => false,
    canBuild: () => Game.chestCount() > 0,
    hasChest: () => Game.chestCount() > 0,
    hasCrys: () => Game.crystalCount() > 0,
    crysVal: () => de(Game.crystalValue()),
    chestN: () => de(Game.chestCount()),
    keyChance: () => de(Game.pot().sig, 1) + ' %',
    potTxt: () => { const p = Game.pot(); return de(p.circ) + ' in circulation · target ' + de(p.target); },
    potF: () => '×' + de(Game.pot().f, 2),
    hasSig: () => S().bag.sig > 0,
    hasSigTr: () => (S().bag.sigT || 0) > 0,
    hasAnySig: () => Game.sigAll() > 0,
    invBadge: () => Game.sigAll() > 0 ? Game.sigAll() + ' Signal' + (Game.sigAll() > 1 ? 's' : '') : Game.chestCount() ? Game.chestCount() + (Game.chestCount() > 1 ? ' Chests' : ' Chest') : S().items.filter((x) => x.t === 'planet').length,
    claimTxt: () => S().post ? 'Collect card' + (S().post > 1 ? ' ×' + S().post : '') : S().online ? 'Signal in ' + dur(Game.interval() - S().dropMs) : 'Signal paused',
    heroCan: () => S().post > 0 || Game.sigAll() > 0,
    heroTxt: () => S().post > 0 ? 'Collect' : Game.sigAll() > 0 ? 'Open card' : 'On its way',
    claimTxtP: () => 'Collect card' + (S().post > 1 ? ' ×' + S().post : ''),
    sigWord: () => Game.sigAll() === 1 ? 'Signal Card in inventory' : 'Signal Cards in inventory',
    maxKeys: () => '0',
    keysTxt: () => '',
    postWord: () => S().post === 1 ? 'new Signal Card' : 'new Signal Cards',
    mineDustS: (id) => { const st = Game.store(slot(id)); return st.n ? '+' + st.n : ''; },
    // Platz
    mineAmt: (id) => { const st = Game.store(slot(id)); return st.it ? st.chests + ' / ' + st.cap + ' chests' : ''; },
    mineDust: (id) => { const st = Game.store(slot(id)); if (!st.it) return ''; return st.n ? st.n + (st.n > 1 ? ' chests' : ' chest') + ' ready' : 'next in ' + Math.ceil(st.toNextMin) + ' min'; },
    mineP: (id) => { const st = Game.store(slot(id)); return st.it ? Math.min(1, (st.chests + (st.full ? 0 : st.prog * st.st.per)) / st.cap) : 0; },
    mineFull: (id) => Game.store(slot(id)).full,
    mineLeft: (id) => { const st = Game.store(slot(id)); if (!st.it) return ''; return st.full ? 'Full · paused until collected' : 'full in ' + hm(st.toFullMin / 60); },
    nextP: (id) => { const st = Game.store(slot(id)); return st.it ? st.prog : 0; },
    slotLvl: (id) => 'Lvl ' + slot(id).lvl,
    canCollect: (id) => Game.store(slot(id)).n >= 1,
    canTempo: (id) => { const c = Game.lvlCost(slot(id)); return c != null && S().bag.staub >= c; },
    tempoCost: (id) => { const c = Game.lvlCost(slot(id)); return c == null ? 'max' : de(c); },
    mineTotal: () => { let n = 0; for (const s of S().slots) n += Game.store(s).n; return n ? n + (n > 1 ? ' chests' : ' chest') + ' ready' : 'no chests yet'; },
    anyCollect: () => S().slots.some((s) => Game.store(s).n >= 1),
    mineRate: () => { let d = 0, n = 0; for (const s of S().slots) { const it = s.pid && Game.byId(s.pid); const st = it && pstats(it, s.lvl); if (st) { d += st.dustH; n++; } } return n ? 'Mining ≈ ' + de(d, 1) + ' Dust/h' : 'Mining off'; },
    readyN: () => S().slots.filter((x) => Game.store(x).full).length,
    hasReady: () => B.readyN() > 0,
    canUnlock: () => Game.nextSlotN() <= RULES.SLOT_CAP && Game.canPay(Game.slotCost(Game.nextSlotN())),
    unlockTxt: () => { const n = Game.nextSlotN(); if (n > RULES.SLOT_CAP) return 'Maximum'; return '1 Key'; },
    supplyA: (id) => { const it = Game.byId(id); if (!it) return ''; const s = Game.supply(it.rarity); return de(s.alive) + ' <span class="muted">of ' + de(s.dropped) + '</span>'; },
    supplyB: (id) => { const it = Game.byId(id); if (!it) return ''; return de(Game.supply(it.rarity).burned); },
    supply: (id) => { const it = Game.byId(id); if (!it) return ''; const s = Game.supply(it.rarity); return de(s.dropped) + ' / ' + de(s.alive) + ' / ' + de(s.burned); },
    canSteam: (id) => { const L = S().steam && S().steam.list.find((x) => x.id === id); return !!L && S().wallet + 1e-9 >= L.price; },
    has: (k) => (S().bag[k] || 0) > 0,
    none: (k) => !((S().bag[k] || 0) > 0),
    keyFree: () => (S().bag.key || 0) - (S().keyB || 0) > 0,
    keyBTxt: () => S().keyB ? S().keyB + ' account-bound (not tradable, used first)' : 'none',
    hasN: (k) => de(S().bag[k] || 0),
    srv: () => S().online ? 'Online · Server ' + serverMs + ' ms' : 'Offline · drop timer paused',
    postTxt: () => S().post ? '✦ ' + B.claimTxtP() : Game.sigAll() ? Game.sigAll() + ' Signal Card' + (Game.sigAll() > 1 ? 's' : '') + ' in inventory' : 'no Signal Cards',
    slotsUsed: () => S().slots.filter((x) => x.pid).length + ' / ' + S().slots.length,
    nPlanets: () => S().items.filter((x) => x.t === 'planet').length,
    nGraves: () => S().graves.length,
    nBp: () => (S().bp || []).length,
    nSteam: () => (S().steam ? S().steam.list.length : 0)
  };
  const rankBadge = () => '';
  function lifeBar(it) { const st = pstats(it); return st ? `<small>${de(st.dust)} Dust/h</small>` : '<span class="muted">Collectible</span>'; }
  function callB(spec) { const i = spec.indexOf(':'), k = i < 0 ? spec : spec.slice(0, i), a = i < 0 ? undefined : spec.slice(i + 1); const f = B[k]; if (!f) return undefined; try { return f(a); } catch (e) { return undefined; } }
  function bind(root) {
    root = root || document;
    $$('[data-b]', root).forEach((el) => { const v = callB(el.dataset.b); if (v !== undefined && el.textContent !== String(v)) el.textContent = v; });
    $$('[data-bh]', root).forEach((el) => { const v = callB(el.dataset.bh); if (v !== undefined && el._h !== v) { el._h = v; el.innerHTML = v; } });
    $$('[data-p]', root).forEach((el) => { const v = callB(el.dataset.p); if (v !== undefined) el.style.setProperty('--p', Math.max(0, Math.min(1, v)).toFixed(4)); });
    $$('[data-en]', root).forEach((el) => { const v = !!callB(el.dataset.en); if (el.disabled === v) el.disabled = !v; });
    $$('[data-show]', root).forEach((el) => { const v = !!callB(el.dataset.show); if (el.hidden === v) el.hidden = !v; });
    $$('[data-cls]', root).forEach((el) => { const [c, spec] = el.dataset.cls.split('|'); el.classList.toggle(c, !!callB(spec)); });
  }

  // ======================================================================
  // Bausteine für Tabellen
  // ======================================================================
  const seen = new Set();
  const isNew = (it) => Game.now() - it.got < 10 * 60e3 && !seen.has(it.id);
  // NEU verschwindet, sobald man mit der Maus drüberfährt (oder die Zeile auswählt)
  document.addEventListener('mouseover', (e) => {
    const r = e.target.closest && e.target.closest('[data-row][data-id]'); if (!r || seen.has(r.dataset.id)) return;
    const b = r.querySelectorAll('.new'); seen.add(r.dataset.id); if (!b.length) return;
    b.forEach((n) => { n.style.transition = 'opacity .12s ease-in, transform .12s ease-in'; n.style.opacity = '0'; n.style.transform = 'scale(.8)'; setTimeout(() => n.remove(), 130); });
  }, { passive: true });
  const rr = (r) => `<span class="rr"><i style="background:${RAR_COLOR[r]}"></i>${RAR_LABEL[r]}</span>`;
  const thumb = (it) => Gfx.thumbImg(it);
  const plCell = (it, sub) => `<div class="pl"><span class="pic">${thumb(it)}</span><span class="nm">${rnameH(it)}${isNew(it) ? ' <span class="job new">NEW</span>' : ''}${sub ? `<span class="sub">${sub}</span>` : ''}</span></div>`;
  const cbx = (id, on) => `<td class="cbx"><button class="cb ${on ? 'on' : ''}" data-mark="${id}" aria-label="select"></button></td>`;
  const kb = (k) => `<kbd>${k}</kbd>`;
  const euroNet = (v) => Game.euro(v * (1 - RULES.STEAM_FEE));
  function jobTag(it) {
    const so = Game.slotOf(it.id);
    if (so) { const st = Game.store(so.slot); return st.full ? '<span class="job ok">' + st.cap + ' chests · full</span>' : `<span class="job m">${IC.pick.replace('<svg', '<svg style="width:12px;height:12px"')}mining · Slot ${S().slots.indexOf(so.slot) + 1}</span>`; }
    if (it.t === 'ufo') return S().ship === it.id ? '<span class="job ok">active ship</span>' : '<span class="job">in hangar</span>';
    if (it.lock === 'burn') return '<span class="job h">Practice · burn</span>';
    if (!RAR.includes(it.rarity)) return '<span class="job">Collectible · idle</span>';
    return '<span class="job">idle</span>';
  }
  const lockTag = (it) => it.lock === 'start' ? '<span class="job">First Planet · bound</span>' : it.lock === 'burn' ? '<span class="job h">Practice Planet</span>' : '';
  const ORD = ['common', 'rare', 'epic', 'legendary', 'mythic', 'sun', 'blackhole'];

  // Auswahl pro Bildschirm: Cursor (eine Zeile, zeigt Details) und Markierungen (Mehrfachauswahl)
  const SEL = {};
  const sel = () => SEL[cur] || (SEL[cur] = { cur: null, marks: new Set(), anchor: null });
  function rowsOf() { const sc = SCREENS[cur]; return sc && sc.rows ? sc.rows() : []; }
  function fixCursor() { const s = sel(), L = rowsOf(); if (!L.length) { s.cur = null; return; } if (!L.includes(s.cur)) s.cur = L.find((id) => typeof id !== 'string' || !id.startsWith('i:') || (S().bag[id.slice(2)] || 0) > 0) || L[0]; /* v95: nicht mit leerem Stapel (×0) starten */ for (const m of [...s.marks]) if (!L.includes(m)) s.marks.delete(m); }
  function setCursor(id, scroll) {
    const s = sel(); if (s.cur === id) return; s.cur = id; seen.add(id);
    $$('#main [data-row]').forEach((tr) => tr.classList.toggle('cur', tr.dataset.id === id));
    if (scroll) { const tr = $(`#main tr[data-id="${CSS.escape(id)}"]`); if (tr) tr.scrollIntoView({ block: 'nearest' }); }
    renderInsp(); Sfx.tick && Sfx.tick();
  }
  function toggleMark(id, range) {
    if (String(id).slice(0, 2) === 'i:') return;
    const s = sel(), L = rowsOf().filter((x) => String(x).slice(0, 2) !== 'i:');
    if (range && s.anchor && L.includes(s.anchor)) { const a = L.indexOf(s.anchor), b = L.indexOf(id); const on = !s.marks.has(id); for (let i = Math.min(a, b); i <= Math.max(a, b); i++) on ? s.marks.add(L[i]) : s.marks.delete(L[i]); }
    else { s.marks.has(id) ? s.marks.delete(id) : s.marks.add(id); s.anchor = id; }
    paintMarks();
  }
  function markAll(on) { const s = sel(); if (on) rowsOf().forEach((id) => { if (String(id).slice(0, 2) !== 'i:' && id !== 'lock') s.marks.add(id); }); else s.marks.clear(); paintMarks(); }
  function paintMarks() {
    const s = sel();
    $$('#main [data-row]').forEach((tr) => { const on = s.marks.has(tr.dataset.id); tr.classList.toggle('sel', on); const c = $('.cb', tr); if (c) c.classList.toggle('on', on); });
    const all = $('#main [data-markall]'); if (all) { const n = s.marks.size, t = rowsOf().filter((x) => String(x).slice(0, 2) !== 'i:').length; all.classList.toggle('on', n && n === t); all.classList.toggle('part', n > 0 && n < t); }
    renderBulk();
  }
  function renderBulk() {
    const host = $('#bulk'); if (!host) return; const sc = SCREENS[cur], s = sel(), ids = [...s.marks];
    if (!ids.length || !sc.bulk) { host.hidden = true; host.innerHTML = ''; return; }
    const acts = sc.bulk(ids);
    host.hidden = false;
    host.innerHTML = `<b>${ids.length} selected</b>${acts.map((a) => `<button class="ba ${a.d ? 'd' : ''}" data-bulk="${a.k}" ${a.off ? 'disabled title="' + esc(a.off) + '"' : ''}>${kb(a.k)}${a.label}</button>`).join('')}<span class="sp"></span><button class="ba" data-bulk="Esc">${kb('Esc')}clear</button>`;
  }
  function runBulk(k) {
    const sc = SCREENS[cur], ids = [...sel().marks]; if (k === 'Esc') { markAll(false); Sfx.close(); return; }
    const a = sc.bulk && sc.bulk(ids).find((x) => x.k === k); if (!a) return;
    if (a.off) { toast(a.off, 'err'); return; }
    a.run(ids);
  }
  // Kopf einer sortierbaren Tabelle
  const SORT = {};
  function th(key, label, cls) { const s = SORT[cur]; return `<th data-sort="${key}" class="${cls || ''} ${s && s.k === key ? 's' + (s.dir > 0 ? ' up' : '') : ''}">${label}</th>`; }
  function sorted(L, getters, def) {
    const s = SORT[cur] || (SORT[cur] = def); const g = getters[s.k]; if (!g) return L;
    return L.slice().sort((a, b) => { const x = g(a), y = g(b); return (x < y ? -1 : x > y ? 1 : 0) * s.dir; });
  }

  // ======================================================================
  // Router, Inspektor, Seitenleiste
  // ======================================================================
  const SCREENS = {};
  let cur = 'planets';
  function go(name, opts) {
    if (!SCREENS[name]) return;
    if (SCREENS[cur] && SCREENS[cur].leave && cur !== name) SCREENS[cur].leave();
    cur = name; document.documentElement.classList.remove('side-open');
    $$('.nav').forEach((b) => b.classList.toggle('on', b.dataset.go === name));
    if (opts && opts.cur) { sel().cur = opts.cur; }
    render();
    try { localStorage.setItem('planet-alpha-screen', name); } catch (e) {}
  }
  function render() {
    const sc = SCREENS[cur]; fixCursor();
    document.documentElement.dataset.insp = sc.insp ? 'on' : 'off';
    const host = $('#main'); const oldBody = $('.body', host); const keep = host.firstElementChild && host.firstElementChild.dataset.s === cur; const st = keep && oldBody ? oldBody.scrollTop : 0;
    const el = document.createElement('div'); el.className = 'screen'; el.dataset.s = cur; if (keep) el.style.animation = 'none';
    el.innerHTML = sc.html() + (sc.bulk ? '<div class="bulk" id="bulk" hidden></div>' : '');
    host.replaceChildren(el); const nb = $('.body', el); if (keep && nb) nb.scrollTop = st;
    if (sc.mount) sc.mount(el);
    const s = sel(); $$('[data-row]', el).forEach((tr) => { tr.classList.toggle('cur', tr.dataset.id === s.cur); });
    el.classList.add('noanim'); paintMarks(); bind(el); renderInsp(); renderTut(); try { tutHi(); } catch (e) {} requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('noanim')));
  }
  let inspKey = '';
  function renderInsp(force) {
    const sc = SCREENS[cur], host = $('#insp'); if (!sc.insp) { if (dViewer) dViewer.clear(); host.innerHTML = ''; inspKey = ''; return; }
    const id = sel().cur; const key = cur + ':' + id;
    const html = sc.insp(id);
    host.innerHTML = `<button class="btn ghost icon sm inspx" data-act="inspClose" aria-label="Close details">${IC.x}</button><div class="in" ${key === inspKey && !force ? 'style="animation:none"' : ''}>${html}</div>`; inspKey = key;
    const slotEl = $('#dvslot', host);
    if (slotEl) { const it = Game.byId(id) || (sc.viewItem && sc.viewItem(id)); if (it) { slotEl.replaceWith(ensureViewer()); if (!dViewer.item || dViewer.item.id !== it.id || dViewer.item.seed !== it.seed || !dViewer.g) dViewer.set(it); } }
    else if (dViewer) dViewer.clear();
    let ft = host.querySelector('.in > .btns');
    if (!ft) { const lose = [...host.querySelectorAll('.in > .btn')]; if (lose.length) { ft = document.createElement('div'); ft.className = 'btns'; lose.forEach((b) => { b.classList.add('full'); ft.append(b); }); $('.in', host).append(ft); } }
    if (ft) { ft.classList.add('foot'); const hd = host.querySelector('.in > .sub') || host.querySelector('.in > h2'); if (hd && hd.parentElement === ft.parentElement) hd.after(ft); } // Haupt-Knöpfe direkt unter den Titel (Nicolas 06.12.: unten fand man sie schlecht)
    if (sc.inspMount) sc.inspMount(host);
    host.classList.add('noanim'); bind(host); requestAnimationFrame(() => requestAnimationFrame(() => host.classList.remove('noanim')));
  }
  let dViewer = null, dHost = null;
  function ensureViewer() {
    if (!dHost) { dHost = document.createElement('div'); dHost.className = 'dview'; dHost.innerHTML = `<div class="hint">Drag to rotate</div><button class="btn sm dvbig" data-act="viewBig" data-key="e" title="View large (E)">${kb('E')}${IC.expand || ''}View</button>`; dViewer = new Gfx.Viewer(dHost); }
    return dHost;
  }
  // Early Access (Nicolas 08.12.): Base und Blueprints raus aus der Navigation; Blueprints werden weiter unsichtbar mitgeschrieben (Game.S.bp)
  const NAV = [
    ['Station', [['home', 'Overview', IC.home, ''], ['slots', 'Slots', IC.slots, '<span class="c" data-cls="y|hasReady" data-b="slotsUsed"></span>'], ['galaxy', 'Galaxy', IC.galaxy, '']]],
    ['Inventory', [['planets', 'Inventory', IC.planet, '<span class="c" data-cls="y|hasAnySig" data-b="invBadge"></span>'], ['history', 'History', IC.history, '']]],
    ['Trade', [['smarket', 'Steam Market', IC.steam, '<span class="c" data-b="nSteam"></span>']]],
    ['Archive', [['graves', 'Graveyard', IC.grave, '<span class="c" data-b="nGraves"></span>'], ['log', 'Log', IC.log, '']]]
    // Fonts-Seite raus (Nicolas 09.12.: Spieler wählt keine Schrift; fest Exo 2 + Inter)
  ];
  const NAVKEYS = ['home', 'slots', 'planets', 'history', 'smarket', 'galaxy', 'graves', 'log'];
  function renderSide() {
    $('#side').innerHTML = NAV.map(([g, L]) => `<div class="grp">${g}</div>` + L.map(([k, l, i, c]) => `<button class="nav" data-go="${k}" title="${l}${NAVKEYS.indexOf(k) >= 0 ? ' (key ' + ((NAVKEYS.indexOf(k) + 1) % 10) + ')' : ''}">${i}<span>${l}</span>${c}</button>`).join('')).join('') +
      `<div class="foot">Ctrl+K for everything · ? shortcuts</div>`;
  }
  const PILLS = [['staub', 'Dust'], ['key', 'Keys'], ['am', 'Antimatter'], ['chests', 'Chests']];
  function renderTop() {
    $('#wallet').innerHTML = `<button class="claim" data-act="claim" data-cls="ready|hasPost" title="Collect Signal Cards">${IC.sigcard}<span data-b="claimTxt"></span></button>` + PILLS.map(([k, l], i) => `<span class="pill" data-g="${k}" ${k === 'staub' ? '' : k === 'chests' ? 'data-go="planets"' : `data-act="openItem" data-id="i:${k}"`} title="${k === 'chests' ? 'Chests in inventory' : GOODS[k].long || GOODS[k].label}">${l} <b data-b="bag:${k}">0</b></span>`).join('') +
      `<span class="pill" data-g="wallet" title="Steam Wallet (simulated)">Steam <b data-b="wallet">0</b></span>`;
    $('.cmd').innerHTML = `${IC.cmd}<span>Command or serial number …</span><kbd>Ctrl</kbd><kbd>K</kbd>`;
    $('#testBtn').innerHTML = IC.test + '<span>Test</span>';
    renderFs();
    renderPalBtn(); renderMute();
  }
  function renderStatus() {
    $('#status').innerHTML = `<span class="srv f1" data-cls="ok|online" data-b="srv"></span><span class="f2">Next signal <b data-b="dropLeft"></b></span><button class="f3" data-act="statusSig" data-cls="w|hasPost" data-b="postTxt"></button><span class="f4" data-b="mineRate"></span><span class="f5"><span data-show="isSkipped">Game time <b data-b="clock"></b></span></span>
      <span class="sp"></span><button data-act="palPick" id="stPal"></button><button data-act="help">? Shortcuts</button>`;
  }
  const FS_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
  const FS_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  function renderFs() { const b = $('#fsBtn'); if (!b) return; const on = !!fsEl(); b.innerHTML = (on ? FS_OFF : FS_ON) + '<span>' + (on ? 'Window' : 'Fullscreen') + '</span>'; b.classList.toggle('on', on); }
  document.addEventListener('fullscreenchange', () => { renderFs(); Sfx.tab(); window.dispatchEvent(new Event('resize')); });
  document.addEventListener('webkitfullscreenchange', renderFs);
  function renderMute() { const b = $('#muteBtn'); if (b) b.innerHTML = Sfx.muted ? IC.mute : IC.sound; }

  // ======================================================================
  // Farbwelten und eigene Schriften
  // ======================================================================
  const PALS = [['a', 'Afterglow', 0, ['#2a1640', '#f08a24', '#f6f3ef', '#e0452b']], ['b', 'Northern Lights', 1, ['#0b0d12', '#22c3ee', '#15171d', '#8b5cf6']], ['c', 'Cobalt', 0, ['#1530c9', '#ffe14d', '#f2f4f8', '#1530c9']], ['d', 'Mission Control', 1, ['#060c17', '#ffb000', '#0d1626', '#ffb000']],
    ['e', 'Petrol & Coral', 0, ['#123c46', '#ef5b45', '#fbf8f3', '#ef5b45']], ['f', 'Synthwave', 1, ['#3a1260', '#ff3d9a', '#161024', '#5ff3ff']], ['g', 'Ice', 0, ['#dbe6f5', '#5b5bf0', '#ffffff', '#7a6cff']], ['h', 'Graphite & Lime', 1, ['#0a0a0b', '#c6f432', '#16171a', '#c6f432']],
    ['i', 'Graphite & Orange', 1, ['#0b0b0c', '#ff7a1a', '#141416', '#ffb02e']], ['j', 'Graphite & Cyan', 1, ['#0a0b0d', '#2de2e6', '#131518', '#7cf7ff']], ['k', 'Ink & Lime', 1, ['#080d1a', '#b6f23a', '#101624', '#e4ff6b']], ['l', 'Night Violet & Mint', 1, ['#120c20', '#3df5b4', '#1c152b', '#5ff3ff']], ['m', 'Polar Night', 1, ['#071318', '#5ff0d0', '#0f1d22', '#8b5cf6']], ['n', 'Sunset', 1, ['#170d24', '#ffb84d', '#21162e', '#ff4f8b']], ['o', 'Ozone', 1, ['#081020', '#4d8bff', '#10192b', '#7cc4ff']], ['p', 'Ember', 1, ['#110c0b', '#ff5a3c', '#1b1514', '#ffa23c']], ['q', 'Graphite & Gold', 1, ['#0c0c0d', '#ffcc33', '#161516', '#ffe38a']], ['r', 'Neon on Graphite', 1, ['#0c0b10', '#ff4fd8', '#16141b', '#8b5cf6']]];
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  // Werkzeug-Neugestaltungen (Nicolas 05.12.): html[data-wz], 0 = bisher
  const WZ = [['0', 'Original'], ['1', 'Calm'], ['2', 'List'], ['3', 'Two Columns'], ['4', 'Tiles'], ['5', 'Grid'], ['6', 'Ring'], ['7', 'Numbers'], ['8', 'Flat'], ['9', 'Control Room'], ['10', 'Quiet']];
  document.documentElement.dataset.wz = lsGet('wz-var2', '4'); document.documentElement.dataset.myth = lsGet('wz-myth', '2'); document.documentElement.dataset.cbg = lsGet('wz-cbg', '2'); document.documentElement.dataset.btn = lsGet('wz-btn', 'sanft');
  function setWz(v, quiet) { if (!WZ.some((x) => x[0] === v)) return; document.documentElement.dataset.wz = v; lsSet('wz-var2', v); render(); if (!quiet) { Sfx.tab(); toast('Layout variant: ' + WZ.find((x) => x[0] === v)[1], 'ok'); } }
  const palNow = () => document.documentElement.dataset.pal || 'b';
  function setPal(k, quiet) {
    const p = PALS.find((x) => x[0] === k); if (!p) return; document.documentElement.dataset.pal = k; lsSet('planet-alpha-pal', k); lsSet(p[2] ? 'planet-alpha-pal-dark' : 'planet-alpha-pal-light', k);
    renderPalBtn(); $$('.palbtn').forEach((b) => b.classList.toggle('on', b.dataset.pal === k)); if (!quiet) { Sfx.tab(); toast('Color theme: ' + p[1] + (p[2] ? ' (dark)' : ' (light)'), 'ok'); }
  }
  function toggleDark() { const p = PALS.find((x) => x[0] === palNow()); const want = p && p[2] ? lsGet('planet-alpha-pal-light', 'c') : lsGet('planet-alpha-pal-dark', 'b'); setPal(want); }
  function renderPalBtn() { const p = PALS.find((x) => x[0] === palNow()) || PALS[1]; const b = $('#palBtn'); if (b) b.innerHTML = `<span class="sw" style="background:${p[3][2]}"><i style="background:${p[3][0]}"></i><i style="background:${p[3][1]}"></i></span><span>${p[0].toUpperCase()} · ${p[1]}</span>`; const s = $('#stPal'); if (s) s.textContent = 'Palette ' + p[0].toUpperCase() + ' ' + p[1]; }
  const GF = 'https://fonts.googleapis.com/css2?display=swap&family=';
  function link(id, href) { let l = document.getElementById(id); if (!href) { if (l) l.remove(); return; } if (!l) { l = document.createElement('link'); l.id = id; l.rel = 'stylesheet'; document.head.append(l); } if (l.href !== href) l.href = href; }
  function applyFonts() {
    const u = lsGet('planet-alpha-font-u', ''), m = lsGet('planet-alpha-font-m', ''); const fam = [u, m].filter(Boolean).map((f) => encodeURIComponent(f).replace(/%20/g, '+'));
    link('userFonts', fam.length ? GF + fam.join('&family=') : null); link('userFonts2', fam.length ? GF + fam.map((f) => f + ':wght@400;500;600;700').join('&family=') : null);
    const H = document.documentElement.style, q = (f) => `'${f.replace(/'/g, '')}', system-ui, sans-serif`;
    if (u) H.setProperty('--font-ui', q(u)); else H.removeProperty('--font-ui');
    if (m) H.setProperty('--font-mono', q(m)); else H.removeProperty('--font-mono');
  }
  function palModal() {
    const cur0 = palNow();
    const m = modal('Color Theme and Font', `<div class="lab">Color theme · press D to switch light/dark</div><div class="palgrid">${PALS.map(([k, n, dk, c]) => `<button class="palbtn ${k === cur0 ? 'on' : ''}" data-pal="${k}"><span class="pv"><i style="background:${c[0]}"></i><em><i style="background:${dk ? c[0] : c[2]};opacity:.85"></i><i style="background:${c[2]};--x:${c[1]}"></i></em></span>${k.toUpperCase()} · ${esc(n)}<small>${dk ? 'dark' : 'light'}</small></button>`).join('')}</div>
      <div class="lab" style="margin-top:18px">Font</div><p class="note">Custom fonts (drop a file or ZIP) and Google Fonts names are in the <b>Fonts</b> tab.</p>`,
      `<span class="sp"></span><button class="btn primary" data-go="fonts" data-act="closeModal">Go to Fonts ${IC.arrowR}</button>`, { wide: true });
    m.addEventListener('click', (e) => { const b = e.target.closest('.palbtn'); if (b) setPal(b.dataset.pal); });
    m._enter = () => closeModal();
  }

  // ======================================================================
  // Befehlspalette (Strg+K): springen, handeln, Planeten per Seriennummer finden
  // ======================================================================
  function commands() {
    const L = [];
    NAV.forEach(([g, items]) => items.forEach(([k, l, i]) => L.push({ g: 'Go to', t: l, ic: i, d: g, run: () => go(k) })));
    const A = (t, ic, d, run, en) => L.push({ g: 'Actions', t, ic, d, run, off: en === false });
    A('Collect Signal Card', IC.sigcard, '', () => runAction('claim'), S().post > 0);
    A('Open Signal Card', IC.sigcard, 'O', () => runAction('openSignal', { k: 'sig' }), S().bag.sig > 0);
    A('Open Trader Signal Card', IC.sigcardT, 'no Antimatter', () => runAction('openSignal', { k: 'sigT' }), (S().bag.sigT || 0) > 0);
    A('Collect all (mining)', IC.pick, 'A', () => runAction('collectAll'), B.anyCollect());
    A('Trade Antimatter for a Signal Card', IC.sigcard, RULES.AM_CARD + ' Antimatter', () => runAction('buyCard'), B.canCard());
    A('Sell all crystals', IC.crystal, B.crysVal() + ' Dust', () => runAction('sellCrystals', { k: 'all' }), B.hasCrys());
    A('Open all chests', IC.chest, B.chestN() + ' chests', () => runAction('openChests', { k: 'all' }), B.hasChest());
    A('Unlock slot', IC.lock, B.unlockTxt(), () => runAction('unlock'), B.canUnlock());
    A(S().online ? 'Go offline' : 'Go online', IC.signal, '', () => runAction('online'));
    A('Toggle light / dark', IC.inv, 'D', toggleDark);
    A('Color theme and font …', IC.font, 'P', palModal);
    A(Sfx.muted ? 'Sound on' : 'Sound off', IC.sound, '', () => runAction('mute'));
    A('Test tools', IC.test, 'T', () => runAction('testToggle'));
    [[60, '+1 h'], [180, '+3 h'], [600, '+10 h']].forEach(([mm, l]) => A('Fast-forward ' + l, IC.clock, 'Test', () => { Game.skip(mm * 60e3); toast('Fast-forwarded: ' + l, 'ok', IC.clock); }));
    A('Fullscreen on/off', IC.inv, 'Shift+F', () => ACT.fullscreen());
    A('Show keyboard shortcuts', IC.keyb, '?', helpModal);
    S().items.filter((it) => it.t === 'planet').forEach((it) => L.push({ g: 'Inventory', t: rname(it), ic: thumb(it), d: RAR_LABEL[it.rarity], q: String(it.serial) + ' ' + it.seed, run: () => go('planets', { cur: it.id }) }));
    ['sig', 'sigT', 'key', 'am', ...CHESTS].forEach((k) => L.push({ g: 'Inventory', t: GOODS[k].label, ic: gIcon(k), d: '×' + de(S().bag[k]), q: GOODS[k].short, run: () => go('planets', { cur: 'i:' + k }) }));
    return L;
  }
  function palette() {
    if ($('#modal .pal')) return;
    const m = modal(null, `<div class="pin">${IC.cmd}<input id="pq" placeholder="Command, section or serial number …" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></div><div class="pl-list" id="plist"></div><div class="pf"><span>${kb('↑')}${kb('↓')} select</span><span>${kb('Enter')} run</span><span>Type a serial number, e.g. 58</span></div>`, null, { cls: 'pal', flush: true });
    const inp = $('#pq', m), list = $('#plist', m); let items = [], idx = 0; const all = commands();
    const draw = () => {
      const q = inp.value.trim().toLowerCase().replace('#', '');
      items = (q ? all.filter((c) => (c.t + ' ' + c.d + ' ' + (c.q || '') + ' ' + c.g).toLowerCase().includes(q)) : all.filter((c) => c.g !== 'Inventory')).slice(0, 60);
      idx = Math.min(idx, Math.max(0, items.length - 1)); let g = '';
      list.innerHTML = items.length ? items.map((c, i) => (c.g !== g ? `<div class="pg">${(g = c.g)}</div>` : '') + `<button class="pi ${i === idx ? 'on' : ''}" data-i="${i}" ${c.off ? 'style="opacity:.45"' : ''}><span class="ic">${c.ic || ''}</span>${esc(c.t)}<span class="d">${esc(c.d || '')}</span></button>`).join('') : '<div class="empty"><b>Nothing found</b>Try another word or a serial number.</div>';
      const on = $('.pi.on', list); if (on) on.scrollIntoView({ block: 'nearest' });
    };
    const runI = (i) => { const c = items[i]; if (!c) return; if (c.off) { toast('Not possible right now: ' + c.t, 'err'); return; } closeModal(true); Sfx.ok(); c.run(); };
    inp.oninput = () => { idx = 0; draw(); };
    inp.onkeydown = (e) => {
      if (['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) e.stopPropagation();
      if (e.key === 'ArrowDown') { idx = Math.min(items.length - 1, idx + 1); draw(); Sfx.tick && Sfx.tick(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { idx = Math.max(0, idx - 1); draw(); Sfx.tick && Sfx.tick(); e.preventDefault(); }
      else if (e.key === 'Enter') { runI(idx); e.preventDefault(); }
    };
    list.addEventListener('click', (e) => { const b = e.target.closest('.pi'); if (b) runI(+b.dataset.i); });
    list.addEventListener('pointermove', (e) => { const b = e.target.closest('.pi'); if (b && +b.dataset.i !== idx) { idx = +b.dataset.i; $$('.pi', list).forEach((x) => x.classList.toggle('on', x === b)); } });
    draw(); setTimeout(() => inp.focus(), 10);
  }
  function helpModal() {
    const K = (l, ...k) => `<div>${l}<span>${k.map(kb).join('')}</span></div>`;
    modal('Keyboard Shortcuts', `<div class="keys"><h4>Everywhere</h4>${K('Commands and search', 'Ctrl', 'K')}${K('Keyboard shortcuts', '?')}${K('Section 1–9, 0', '1', '…', '0')}${K('Open Signal Card', 'O')}${K('Collect all', 'A')}${K('Light / Dark', 'D')}${K('Color theme and font', 'P')}${K('Test tools', 'T')}${K('Fullscreen on/off', 'Shift', 'F')}${K('Undo', 'Ctrl', 'Z')}
      <h4>In tables and grids</h4>${K('Row down / up', 'J', 'K')}${K('Tiles with arrow keys', '←', '↑', '↓', '→')}${K('Select', 'X')}${K('Select range', 'Shift', 'Click')}${K('Select all', 'Ctrl', 'A')}${K('Clear selection', 'Esc')}${K('Main action of the row', 'Enter')}
      <h4>Planets and slots</h4>${K('Place on a slot', 'M')}${K('Sell on Steam', 'V')}${K('Burn', 'B')}${K('Remove from slot', 'U')}${K('Collect', 'C')}${K('Buy slot level', 'G')}${K('Show in the Galaxy', 'F')}${K('Planet sound', 'L')}${K('View large', 'E')}</div>`, `<span class="hint">Keys act on the selected rows, otherwise on the current row.</span><button class="btn primary" data-act="closeModal">Got it</button>`, { wide: true });
  }

  // ======================================================================
  // Tastatur
  // ======================================================================
  const typing = () => { const a = document.activeElement; return a && (a.matches('input,select,textarea') || a.isContentEditable); };
  document.addEventListener('keydown', (e) => {
    const k = e.key, mod = e.ctrlKey || e.metaKey;
    if (mod && k.toLowerCase() === 'k') { e.preventDefault(); if ($('#modal .pal')) closeModal(); else palette(); return; }
    if (Flow.busy && Flow.busy()) return;
    const m = $('#modal');
    if (m) { if (k === 'Escape') { e.preventDefault(); closeModal(); } else if (k === 'Enter' && m._enter && !e.target.matches('textarea,select,button,#pq')) { e.preventDefault(); m._enter(); } return; }
    if (mod && k.toLowerCase() === 'z' && !typing()) { if (lastUndo) { e.preventDefault(); lastUndo(); } return; }
    if (typing()) { if (k === 'Escape') document.activeElement.blur(); return; }
    if (cur === 'galaxy' && k !== 'Escape' && !/^[0-9]$/.test(k)) return;
    if (!$('#testp').hidden && k === 'Escape') { $('#testp').hidden = true; Sfx.close(); return; }
    const sc = SCREENS[cur], s = sel(), L = rowsOf();
    if (mod && k.toLowerCase() === 'a' && sc.bulk) { e.preventDefault(); markAll(true); Sfx.tab(); return; }
    if (mod || e.altKey) return;
    const lk = k.length === 1 ? k.toLowerCase() : k;
    if (e.shiftKey && lk === 'f') { e.preventDefault(); ACT.fullscreen(); return; }
    if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(k) && gridMove(k)) { e.preventDefault(); return; }
    if (lk === 'j' || k === 'ArrowDown' || lk === 'k' || k === 'ArrowUp') {
      if (!L.length) return; e.preventDefault(); const d = (lk === 'j' || k === 'ArrowDown') ? 1 : -1; const i = Math.max(0, Math.min(L.length - 1, L.indexOf(s.cur) + d)); setCursor(L[i], true); if (e.shiftKey && sc.bulk) toggleMark(L[i]); return;
    }
    if ((lk === 'x' || k === ' ') && sc.bulk && s.cur) { e.preventDefault(); toggleMark(s.cur); Sfx.tab(); return; }
    if (k === 'Escape') { if (s.marks.size) { markAll(false); Sfx.close(); } document.documentElement.classList.remove('insp-open', 'side-open'); return; }
    if (k === 'Enter' && sc.enter && s.cur) { e.preventDefault(); sc.enter(s.cur); return; }
    if (k === '?') { helpModal(); return; }
    if (/^[0-9]$/.test(k)) { const t = NAVKEYS[(+k + 9) % 10]; if (t) { go(t); Sfx.tab(); } return; }
    // Bildschirm-Tasten: erst auf Markierte (Massenaktion), sonst auf die aktuelle Zeile
    const KU = lk.toUpperCase();
    if (s.marks.size && sc.bulk) { const a = sc.bulk([...s.marks]).find((x) => x.k === KU); if (a) { e.preventDefault(); runBulk(KU); return; } }
    if (lk === 'e' && !e.ctrlKey && !e.metaKey) { const vb = $('#insp .dvbig, #insp [data-act=bpView]'); if (vb) { e.preventDefault(); vb.click(); return; } }
    if (sc.keys && sc.keys[lk] && (s.cur || sc.keysNoCur)) { e.preventDefault(); const btn = $(`#insp [data-key="${lk}"]`) || $(`#main [data-key="${lk}"]`); if (btn && btn.disabled) { nope(btn); return; } if (btn) { btn.click(); return; } sc.keys[lk](s.cur); return; }
    if (lk === 'o') { runAction('openSignal'); return; }
    if (lk === 'a') { runAction('collectAll'); return; }
    if (lk === 'd') { toggleDark(); return; }
    if (lk === 'p') { palModal(); return; }
    if (lk === 't') { runAction('testToggle'); return; }
  });
  // Kacheln (Inventar, Plätze): Pfeile springen zur nächsten Kachel in dieser Richtung
  function gridMove(k) {
    const s = sel(), curEl = s.cur && $(`#main [data-row][data-id="${CSS.escape(s.cur)}"]`);
    if (!curEl || curEl.tagName === 'TR') return false;
    const r0 = curEl.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
    let best = null, bd = 1e9;
    $$('#main [data-row]').forEach((el) => { if (el === curEl) return; const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, dx = x - cx, dy = y - cy;
      const ok = k === 'ArrowRight' ? dx > 4 && Math.abs(dy) < r0.height / 2 : k === 'ArrowLeft' ? dx < -4 && Math.abs(dy) < r0.height / 2 : k === 'ArrowDown' ? dy > 4 : dy < -4;
      if (!ok) return; const d = k === 'ArrowLeft' || k === 'ArrowRight' ? Math.abs(dx) : Math.abs(dy) * 4 + Math.abs(dx); if (d < bd) { bd = d; best = el; } });
    if (best) setCursor(best.dataset.id, true);
    return true;
  }
  // Aktion so ausführen, als hätte man den passenden Knopf gedrückt (gleiche Rückmeldung)
  function runAction(act, data) {
    const b = $(`.btn[data-act="${act}"]`);
    if (b && !data) { if (b.disabled) { nope(b); return; } b.click(); return; }
    const fake = document.createElement('button'); Object.assign(fake.dataset, data || {}); fake.dataset.act = act;
    const e0 = lastErr; ACT[act] && ACT[act](fake); if (lastErr !== e0) Sfx.error();
  }
