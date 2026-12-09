
  // ======================================================================
  // Aktionen (data-act)
  // ======================================================================
  const ACT = {
    closeModal, go: (el) => go(el.dataset.go),
    palette, help: helpModal, palPick: palModal,
    burn: (el) => burnMany([el.dataset.id]), sellOne: (el) => sellMany([el.dataset.id]), flyTo: (el) => flyTo(Game.byId(el.dataset.id)),
    menu: () => document.documentElement.classList.toggle('side-open'),
    fullscreen: async () => {
      const d = document, el = d.documentElement;
      try {
        if (d.fullscreenElement || d.webkitFullscreenElement) { await (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
        const req = el.requestFullscreen || el.webkitRequestFullscreen; if (!req) throw new Error('not supported');
        await req.call(el, { navigationUI: 'hide' }); toast('Fullscreen on · Esc or Shift+F to exit', 'ok');
      } catch (e) { toast('Your browser blocked fullscreen. Open the game in its own tab and try again there.', 'err'); }
    },
    inspClose: () => document.documentElement.classList.remove('insp-open'),
    fontApply: () => { lsSet('planet-alpha-font-u', ($('#fU') || {}).value ? $('#fU').value.trim() : null); lsSet('planet-alpha-font-m', ($('#fM') || {}).value ? $('#fM').value.trim() : null); applyRoles(); Sfx.ok(); toast('Font applied. Loading it from Google Fonts.', 'ok'); if (cur === 'fonts') render(); },
    fontReset: () => { lsSet('planet-alpha-font-u', null); lsSet('planet-alpha-font-m', null); if ($('#fU')) $('#fU').value = ''; if ($('#fM')) $('#fM').value = ''; FONT_ROLES.forEach(([k]) => lsSet('planet-alpha-role-' + k, null)); applyRoles(); Sfx.close(); toast('Back to IBM Plex', 'ok'); if (cur === 'fonts') render(); },
    openSignal: (el) => { const k = el && el.dataset && el.dataset.k === 'sigT' && S().bag.sigT > 0 ? 'sigT' : S().bag.sig > 0 ? 'sig' : 'sigT'; if (Game.sigAll() <= 0) { if (S().post > 0) { runAction('claim'); return; } toast('No Signal Card in your Inventory. The next one arrives in ' + B.dropLeft() + '.', 'err'); return; } const src = [$('#insp .sigcard-big'), $('#main [data-id="i:' + k + '"]')].find((e) => e && e.offsetParent); Flow.openSignal(src ? src.getBoundingClientRect() : null, k); },
    heroMain: (el) => (S().post > 0 ? ACT.claim : ACT.openSignal)(el),
    openFx: (el) => { try { localStorage.setItem('planet-alpha-openfx', el.dataset.v); } catch (e) {} $$('#fxSeg .btn').forEach((b) => b.classList.toggle('on', b === el)); Sfx.tab && Sfx.tab(); toast('Opening effect: ' + OPENFX.find((x) => x[0] === el.dataset.v)[1][0], 'ok'); },
    fxTry: () => { Game.cheat('sig'); ACT.openSignal(); },
    claim: (el) => { if (!S().post) { if (cur !== 'home') go('home'); return; } const n = S().post; const r = Game.claimSignals(); if (!res(r)) return; Sfx.coin(2); flyGain(el, { sig: n }); popTile('i:sig'); toast(n > 1 ? n + ' Signal Cards added to Inventory' : 'Signal Card added to Inventory', 'gold', IC.sigcard, null, { label: 'View', run: () => go('planets', { cur: 'i:sig' }) }); },
    statusSig: () => { if (S().post > 0) runAction('claim'); else go('planets', { cur: 'i:sig' }); },
    buyCard: (el) => { const r = Game.buyCard(); if (res(r)) { Sfx.coin(2); popTile('i:sigT'); toast('Traded ' + RULES.AM_CARD + ' Antimatter for 1 Trader Signal Card', 'gold', IC.sigcardT, null, { label: 'Open', run: () => runAction('openSignal', { k: 'sigT' }) }); } },
    sellCrystals: (el) => { const k = (el && el.dataset.k) || 'all', n = el && el.dataset.n === 'all' ? 'all' : +((el && el.dataset.n) || 1); const r = Game.sellCrystals(k, k === 'all' ? 'all' : n); if (res(r)) { Sfx.coin(2); flyGain(el, { staub: r.staub }); toast(r.n + (r.n > 1 ? ' Crystals' : ' Crystal') + ' sold · +' + de(r.staub) + ' Dust', 'gold', IC.staub); } },
    collectAll: (el) => { const r = Game.collectAll(); if (!r.n) { toast('No Chest is ready yet', 'err'); return; } gotChests(el, r.gain); },
    collect: (el) => { const r = Game.collect(el.dataset.slot); if (res(r)) gotChests(el, r.gain); },
    openChests: (el) => { if (lootOpen) return; const k = (el && el.dataset.k) || 'all', n = el && el.dataset.n === 'all' ? 'all' : +((el && el.dataset.n) || 1); const hold = lootHold(); const r = Game.openChests(k, k === 'all' ? 'all' : n); if (res(r)) lootShow(r, hold); else hold.release(); },


    invView: (el) => { invView = el.dataset.v; lsSet('planet-alpha-invview', invView); render(); },
    openSlot: (el) => go('slots', { cur: el.dataset.slot }),

    mf: (el) => { const k = el.dataset.k, v = el.dataset.v; if (k === 'rar' || k === 'rank') { MF[k].has(v) ? MF[k].delete(v) : MF[k].add(v); } else if (k === 'afford') MF.afford = !MF.afford; else MF[k] = v; mfSave(); Sfx.tab && Sfx.tab(); render(); },
    mfSort: (el) => { const v = el.dataset.v; SORT.smarket = v === 'cheap' ? { k: 'price', dir: 1 } : v === 'ratio' ? { k: 'ratio', dir: -1 } : v === 'dust' ? { k: 'dust', dir: -1 } : { k: 'new', dir: -1 }; Sfx.tab && Sfx.tab(); render(); },
    mfReset: () => { MF.q = ''; MF.rar.clear(); MF.kind = 'all'; MF.pmax = ''; MF.afford = false; mfSave(); render(); },
    mfLive: () => { MF.live = !MF.live; mfSave(); toast(MF.live ? 'Live on · new listings appear right away' : 'Live off · new listings collect at the top', '', IC.steam); render(); },
    mfShow: () => { const b = $('#main .body'); render(); const nb = $('#main .body'); if (nb) nb.scrollTop = 0; },
    rfil: (el) => { const set = RF[el.dataset.k], v = el.dataset.v; if (!v) set.clear(); else set.has(v) ? set.delete(v) : set.add(v); render(); },
    logF: (el) => { logF = el.dataset.v; render(); },
    sTab: (el) => { sTab = el.dataset.v; sel().marks.clear(); render(); },
    openItem: (el) => { if (isItem(el.dataset.id)) { go('planets', { cur: el.dataset.id }); return; } const it = Game.byId(el.dataset.id); if (it) go(it.t === 'ufo' ? 'galaxy' : 'planets', { cur: it.id }); },

    toSlotView: (el) => { const so = Game.slotOf(el.dataset.id); if (so) go('slots', { cur: so.slot.id }); },
    toSlot: (el) => assignMany([el.dataset.id]),
    assignTo: (el) => { const sid = el.dataset.slot; if (res(Game.assign(sid, el.dataset.id))) { Sfx.ok(); toast('Placed · producing now', 'ok', null, () => { Game.unassign(sid); toast('Undone', 'ok'); }); } },
    pickFor: (el) => { go('slots', { cur: el.dataset.slot }); const b = $('#insp [data-main]'); if (b) b.focus({ preventScroll: true }); },
    unassign: (el) => unassignUndo(el.dataset.slot),
    unlock: () => { const n = Game.nextSlotN(), c = Game.slotCost(n); confirmBox('Unlock Slot ' + n + '?', (S().keyB ? 'Costs your <b>account-bound Key</b>.' : 'Costs <b>1 Key</b>.') + ' The slot is yours for good.', 'Yes, unlock', 'gold', () => { if (res(Game.unlockSlot())) { Sfx.unlock(); toast('Slot ' + n + ' unlocked!', 'gold', IC.key); } }); },
    slotUp: (el) => { const s = Game.slotById(el.dataset.slot); if (!s) return; const r = Game.slotUp(s.id); if (res(r)) { Sfx.unlock(); toast('Slot ' + (S().slots.indexOf(s) + 1) + ' is now Level ' + r.lvl, 'ok', IC.bolt); } },
    tempoUp: (el) => ACT.slotUp(el),
    steamSellKey: () => { if (res(Game.steamSellKey(), 'Key sold')) Sfx.coin(2); },
    steamBuy: (el) => { const r = Game.steamBuy(el.dataset.id); if (res(r)) { Sfx.coin(3); toast('Bought! ' + (r.item ? 'It is in your Inventory.' : '+1 Key'), 'ok', IC.steam); } },
    tutGo: () => { const st = S().tut ? S().tut.step : 99; if (TUT[st]) { Sfx.tab(); TUT[st].run(); } },
    tutSkip: () => confirmBox('Skip the tutorial?', 'The steps will be done for you: your first planet is revealed and placed on a slot, and Slots 2 and 3 are unlocked with your account-bound Keys. The Practice Planet stays in your Inventory.', 'Yes, skip', 'primary', () => { Game.tutSkip(); renderTut(); toast('Tutorial skipped', 'ok'); }),
    replay: (el) => Flow.replay(S().graves[+el.dataset.i]),
    bpView: (el) => bpView(el.dataset.id),
    bpF: (el) => { bpF = el.dataset.v; Sfx.tab && Sfx.tab(); render(); },
    grvView: (el) => grvView(el.dataset.id),
    viewBig: () => { if (cur === 'graves') { grvView(sel().cur); return; } const it = Game.byId(sel().cur) || (dViewer && dViewer.item); viewBig(it && it.t === 'planet' ? it : dViewer && dViewer.item); },
    detailSound: async (el) => {
      if (detailSound) { stopDetailSound(); el.classList && el.classList.remove('on'); toast('Sound off', ''); return; }
      const it = Game.byId(sel().cur); if (!it || it.t !== 'planet') return; try { detailSound = Gfx.snd.createPlayer(); const P = Gfx.snd.soundParams(Gfx.planetJson(it)); P.volume = Sfx.muted ? 0 : 0.45; await detailSound.start(P); toast('Sound of ' + rname(it) + ' · L to stop', 'ok', IC.sound); } catch (e) {}
    },
    mute: () => { Sfx.setMuted(!Sfx.muted); renderMute(); toast(Sfx.muted ? 'Sound off' : 'Sound on', 'ok', Sfx.muted ? IC.mute : IC.sound); },
    online: () => { Game.setOnline(!S().online); Sfx.toggle(S().online); bind(); toast(S().online ? 'Online: the drop timer is running.' : 'Offline: drops are paused, mining keeps going.', S().online ? 'ok' : ''); },
    testToggle: () => { const p = $('#testp'); p.hidden = !p.hidden; $('#testBtn').classList.toggle('on', !p.hidden); p.hidden ? Sfx.close() : Sfx.open(); if (!p.hidden) bind(p); },
    skip: (el) => { Game.skip(+el.dataset.ms); Sfx.whoosh(0.4, 0.15); toast('Time skipped: +' + dur(+el.dataset.ms, true), 'ok', IC.clock); render(); },
    speed: (el) => { Game.setSpeed(+el.dataset.v); $$('#speedSeg button').forEach((b) => b.classList.toggle('on', b === el)); },
    cheat: (el) => { Game.cheat(el.dataset.v); Sfx.coin(1); toast('Granted', 'ok'); },
    resetGame: () => confirmBox('Reset your save?', 'Everything is deleted and you start over, with the tutorial. This cannot be undone.', 'Yes, reset', 'danger', () => { Game.reset(); for (const k in SEL) delete SEL[k]; go('home'); renderTut(); toast('Started over', 'ok'); })
  };
  Object.assign(ACT, FONT_ACT);
  // Server-Aktionen zeigen kurz "lädt" (simulierte Antwortzeit), danach Erfolg oder Fehler direkt am Button.
  const LOAD = {}; // alles sofort, ohne Lade-Kreis (Nicolas 05.12.)
  function feedback(a, failed) {
    if (!a || !a.isConnected) return;
    const c = failed ? 'is-err' : 'is-done'; a.classList.remove('is-err', 'is-done'); void a.offsetWidth; a.classList.add(c);
    setTimeout(() => a.classList.remove(c), 650);
  }
  function runAct(a, e) {
    const f = ACT[a.dataset.act]; if (!f) return;
    const ms = LOAD[a.dataset.act];
    if (!ms || !a.classList.contains('btn')) { const e0 = lastErr; f(a, e); if (lastErr !== e0 && a.classList.contains('btn')) feedback(a, true); return; }
    if (a.classList.contains('is-loading')) return;
    a.style.minWidth = a.offsetWidth + 'px';
    a.classList.add('is-loading'); a.insertAdjacentHTML('afterbegin', '<span class="bspin" aria-hidden="true"></span>'); a.setAttribute('aria-busy', 'true');
    serverMs = 28 + Math.round(Math.random() * 24);
    setTimeout(() => {
      a.classList.remove('is-loading'); a.removeAttribute('aria-busy'); a.style.minWidth = ''; const sp = a.querySelector('.bspin'); if (sp) sp.remove();
      const e0 = lastErr; f(a, e); feedback(a, lastErr !== e0);
    }, ms);
  }
  // Auch ein gesperrter Button antwortet: wackeln + kurzer Grund.
  const WHY = { canCard: 'You need ' + RULES.AM_CARD + ' Antimatter.', hasPost: 'No new Signal Card right now.', hasSig: 'No Signal Card in your Inventory.', hasSigTr: 'No Trader Signal Card. Trade ' + RULES.AM_CARD + ' Antimatter for one.', anyCollect: 'No Chest is ready yet.', canCollect: 'No Chest is ready yet.', hasChest: 'No Chests in your Inventory.', canPassive: '', canUnlock: 'You need a Key for the next slot.', canTempo: 'Not enough Stardust, or already at max level.', canSteam: 'Not enough Steam Wallet funds.', has: 'You have none of these right now.' };
  function nope(d) {
    d.classList.remove('nope'); void d.offsetWidth; d.classList.add('nope'); setTimeout(() => d.classList.remove('nope'), 400);
    const k = (d.dataset.en || '').split(':')[0]; Sfx.error();
    const t = performance.now(); if (!d._why || t - d._why > 1500) { d._why = t; toast(WHY[k] || d.title || 'Not possible right now.', 'err'); }
  }
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.btn:not([disabled])')) return;
    const box = e.target.closest('td,.btns,.panel,.hd,.mf,.in,.sigbar,.row,.bulk') || e.target;
    const d = [...box.querySelectorAll('.btn[disabled],.ba[disabled]')].find((b) => { const r = b.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
    if (d) nope(d);
  });
  document.addEventListener('click', (e) => {
    const t = e.target;
    const mk = t.closest('[data-mark]'); if (mk) { e.preventDefault(); toggleMark(mk.dataset.mark, e.shiftKey); return; }
    if (t.closest('[data-markall]')) { markAll(!sel().marks.size); return; }
    const bk = t.closest('[data-bulk]'); if (bk && !bk.disabled) { runBulk(bk.dataset.bulk); return; }
    const so = t.closest('th[data-sort]'); if (so) { const s = SORT[cur] || {}; SORT[cur] = { k: so.dataset.sort, dir: s.k === so.dataset.sort ? -s.dir : -1 }; Sfx.tab(); render(); return; }
    const g = t.closest('[data-go]'); if (g && !t.closest('[data-act]')) { e.preventDefault(); go(g.dataset.go); return; }
    const a = t.closest('[data-act]'); if (a) { if (!a.disabled) runAct(a, e); return; }
    const tr = t.closest('#main [data-row]'); if (tr && !t.closest('button,input,select,a,.btn')) {
      if (e.shiftKey && SCREENS[cur].bulk) { toggleMark(tr.dataset.id, true); return; }
      setCursor(tr.dataset.id); if (window.innerWidth <= 960) document.documentElement.classList.add('insp-open');
    }
  });
  document.addEventListener('dblclick', (e) => { const tr = e.target.closest('#main [data-row]'); if (tr && !e.target.closest('button,input,select') && SCREENS[cur].enter) SCREENS[cur].enter(tr.dataset.id); });

  // ======================================================================
  // Neu zeichnen bei Spiel-Ereignissen
  // ======================================================================
  let rq = false;
  function soon() { if (rq) return; rq = true; requestAnimationFrame(() => { rq = false; if (cur === 'galaxy' || (Flow.sigOpen && Flow.sigOpen())) { bind(); return; } const a = document.activeElement; if (a && a.matches('input,select') && ($('#main').contains(a) || $('#insp').contains(a))) { bind(); return; } render(); }); }
  Game.on((ev) => {
    if (ev.t === 'tick') { bind(); return; }
    if (ev.t === 'post') { bind(); if (!Flow.busy()) { Sfx.unlock(); toast(ev.n > 1 ? ev.n + ' new Signal Cards · collect them up top' : 'New Signal Card · collect it up top', 'gold', IC.sigcard, null, { label: 'Collect', run: () => runAction('claim') }); } const c = $('.claim'); if (c) { c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); } }
    if (ev.t === 'claim' && ['home', 'planets'].includes(cur)) soon();
    if (['inv', 'slots', 'reset', 'skip'].includes(ev.t)) soon();
    if (ev.t === 'tut' || ev.t === 'reset') { renderTut(); if (ev.t === 'tut' && S().tut.step >= TUT.length) { Sfx.unlock(); toast('Tutorial complete! A bonus Signal Card is waiting for you. After that, a new one arrives every hour while you are online.', 'gold', IC.check); } }
    
    if (ev.t === 'mkt') { bind($('.side')); if (cur === 'smarket' && sTab === 'buy') mktLive(ev); return; }
    if (ev.t === 'bag') { bind(); if (['smarket', 'planets'].includes(cur)) soon(); }
  });
  // ======================================================================
  // Truhen öffnen: jede Truhe einzeln aufdecken, oben zählt der Staub mit
  // ======================================================================
  // Oben in der Leiste nichts verraten, bis aufgedeckt ist
  function lootHold() {
    const pills = $$('#wallet [data-b^="bag:"]'), old = pills.map((b) => [b, b.dataset.b, b.textContent]);
    pills.forEach((b) => { b.dataset.hold = b.dataset.b; b.removeAttribute('data-b'); });
    return { release: () => { old.forEach(([b, k]) => { b.dataset.b = k; delete b.dataset.hold; }); bind(); } };
  }
  let lootOpen = null;
  function gotChests(el, gain) {
    const n = Object.values(gain).reduce((x, y) => x + y, 0); Sfx.coin(2); flyGain(el, gain); Object.keys(gain).forEach((k) => popTile('i:' + k));
    toast(n + (n > 1 ? ' Chests' : ' Chest') + ' added to Inventory', 'gold', IC.chest('currentColor'), null, { label: 'Open', run: () => runAction('openChests', { k: 'all' }) });
  }
  // 09.12. Truhen-Öffnen: Varianten A Raster · B Bühne · C Ergebnis-Karte · D ohne Fenster · list = bisher (Test-Leiste „Chests“)
  const CHFX = () => { try { return localStorage.getItem('planet-alpha-chestfx') || 'A'; } catch (e) { return 'A'; } };
  function lootShow(r, hold) { const v = CHFX(); if (v === 'list') return lootList(r, hold); if (v === 'D') return lootFly(r, hold); return lootNew(r, hold, v); }
  const RI = (x) => RAR.indexOf(x);
  function lootNew(r, hold, v) {
    const rows = r.rows, N = rows.length, got = {}; RAR.forEach((x) => { got[x] = 0; }); let val = 0, n = 0, i = 0, timer = 0, fin = false;
    const cnt = {}; rows.forEach((x) => { cnt[x.rarity] = (cnt[x.rarity] || 0) + 1; }); const sub = RAR.filter((x) => cnt[x]).map((x) => cnt[x] + '× ' + RAR_LABEL[x]).join(' · ');
    const ov = document.createElement('div'); ov.className = 'chov v' + v;
    const tal = `<div class="ctal">${RAR.map((x) => `<div class="z" data-r="${x}" style="--c:${RAR_COLOR[x]}">${IC.crystal(RAR_COLOR[x])}<b>0</b><small>${RAR_LABEL[x]}</small></div>`).join('')}</div>`;
    const hd = (t) => `<div class="chd"><div><b>${t}</b><small>${sub}</small></div><span class="cpr">0 / ${N}</span></div>`;
    const ft = `<div class="cft"><button class="btn ghost" data-l="skip">Reveal all<kbd>Space</kbd></button><span class="sp"></span><button class="btn" data-l="sell" hidden>${IC.crystal('currentColor')}Sell crystals · <span class="csv">0</span> Dust</button><button class="btn primary" data-l="done" disabled>Done<kbd>Enter</kbd></button></div>`;
    const ttl = N > 1 ? 'Open ' + N + ' Chests' : 'Open Chest';
    let body = '';
    if (v === 'A') body = `${hd(ttl)}<div class="cgrid">${rows.map((x, k) => `<div class="cc" data-i="${k}" style="--c:${RAR_COLOR[x.rarity]};--k:${RAR_COLOR[x.cr]}"><span class="f">${IC.chest(RAR_COLOR[x.rarity])}</span><span class="b">${IC.crystal(RAR_COLOR[x.cr])}</span></div>`).join('')}</div>${tal}<div class="cval"><b class="cvn">0</b><small>Dust value · sell at the trader</small></div>`;
    if (v === 'B') body = `${hd(ttl)}<div class="cstage"><div class="cst"></div></div><div class="cq">${rows.map((x, k) => `<span data-i="${k}">${IC.chest(RAR_COLOR[x.rarity])}</span>`).join('')}</div>${tal}`;
    if (v === 'C') body = `<div class="chd"><div><b>${N > 1 ? 'Opening ' + N + ' Chests' : 'Opening Chest'}</b><small>${sub}</small></div></div><div class="cburst">${rows.slice(0, 9).map((x, k) => `<span style="--d:${k * 40}ms">${IC.chest(RAR_COLOR[x.rarity])}</span>`).join('')}</div><div class="cres" hidden></div>`;
    ov.innerHTML = `<div class="chbox" role="dialog" aria-label="Chests">${body}${ft}</div>`;
    document.body.append(ov); requestAnimationFrame(() => ov.classList.add('on'));
    const box = $('.chbox', ov), done = $('[data-l=done]', ov), skipB = $('[data-l=skip]', ov), sellB = $('[data-l=sell]', ov), prog = $('.cpr', ov);
    const bumpT = (x) => { const e = $(`.ctal [data-r="${x}"]`, ov); if (!e) return; e.classList.remove('z'); $('b', e).textContent = de(got[x]); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); };
    function count(x, fast) {
      n++; got[x.cr]++; val += x.staub; if (prog) prog.textContent = n + ' / ' + N; bumpT(x.cr); const cv = $('.cvn', ov); if (cv) cv.textContent = de(val);
      const up = RI(x.cr) > RI(x.rarity);
      if (!fast) { if (x.cr === 'mythic') { box.classList.remove('kflash'); void box.offsetWidth; box.classList.add('kflash'); Sfx.coin(3); } else if (up || RI(x.cr) >= 3) Sfx.coin(1); else if (n % 2) Sfx.tick && Sfx.tick(); }
      return up;
    }
    const wait = (x) => { const ci = RI(x.cr); return v === 'B' ? (ci >= 3 ? 1100 : ci > RI(x.rarity) ? 650 : Math.max(170, Math.min(650, 3200 / N))) : (ci >= 3 ? 700 : ci > RI(x.rarity) ? 260 : Math.max(45, Math.min(200, 2400 / N))); };
    function revealA(k, fast) { const x = rows[k], el = $(`.cc[data-i="${k}"]`, ov); el.classList.add('o'); if (count(x, fast)) el.classList.add('up'); if (RI(x.cr) >= 3) el.classList.add('hi'); if (!fast) { const g = $('.cgrid', ov); const t = el.offsetTop - g.clientHeight + el.offsetHeight + 8; if (t > g.scrollTop) g.scrollTop = t; } }
    function revealB(k, fast) {
      const x = rows[k]; const up = count(x, fast); const q = $(`.cq [data-i="${k}"]`, ov); if (q) { q.classList.add('d'); if (!fast) q.scrollIntoView({ block: 'nearest', inline: 'center' }); }
      if (fast) return; const st = $('.cst', ov); const c = RAR_COLOR[x.cr];
      const qk = wait(x) < 500 ? ' q' : ''; st.outerHTML = `<div class="cst run${qk}" style="--k:${c};--c:${RAR_COLOR[x.rarity]}"><div class="rays"></div><div class="big"><span class="bd">${IC.chest(RAR_COLOR[x.rarity])}</span><span class="ld">${IC.chest(RAR_COLOR[x.rarity])}</span><span class="cr">${IC.crystal(c)}</span></div><div class="cap"><b>${RAR_LABEL[x.cr]} Crystal</b><small>from a ${RAR_LABEL[x.rarity]} Chest${up ? ' · upgrade!' : ''}</small></div></div>`;
    }
    function revealC() {
      const best = rows.reduce((a, x) => (RI(x.cr) > RI(a.cr) ? x : a), rows[0]);
      const res = $('.cres', ov); res.hidden = false; $('.cburst', ov).remove();
      $('.chd b', ov).textContent = N > 1 ? N + ' Chests opened' : 'Chest opened';
      res.innerHTML = RAR.slice().reverse().map((x) => `<div class="cr ${got[x] ? '' : 'z'}" style="--c:${RAR_COLOR[x]}">${IC.crystal(RAR_COLOR[x])}<span class="n">${RAR_LABEL[x]} Crystal</span><span class="x">×${de(got[x])}</span><span class="v">${de(got[x] * RULES.CRYSTAL_VALUE[x])} Dust</span></div>`).join('')
        + `<div class="cbest" style="--c:${RAR_COLOR[best.cr]}">${IC.crystal(RAR_COLOR[best.cr])}<span>Best find: <b>${RAR_LABEL[best.cr]} Crystal</b> from a ${RAR_LABEL[best.rarity]} Chest</span></div><div class="cval"><b>${de(val)}</b><small>Dust value in total</small></div>`;
      if (best.cr === 'mythic') { box.classList.add('kflash'); Sfx.coin(3); } else Sfx.coin(RI(best.cr) >= 3 ? 3 : 2);
    }
    function next() {
      if (i >= N) return finish();
      if (v === 'C') { rows.forEach((x) => count(x, true)); i = N; revealC(); return finish(true); }
      const k = i++; v === 'A' ? revealA(k) : revealB(k); timer = setTimeout(next, wait(rows[k]));
    }
    function finish(quiet) { if (fin) return; fin = true; clearTimeout(timer);
      if (v === 'C' && i < N) { rows.forEach((x) => count(x, true)); i = N; revealC(); }
      for (; i < N; i++) v === 'A' ? revealA(i, true) : revealB(i, true);
      if (v === 'B') { const st = $('.cst', ov); const best = rows.reduce((a, x) => (RI(x.cr) > RI(a.cr) ? x : a), rows[0]); st.outerHTML = `<div class="cst run sum" style="--k:${RAR_COLOR[best.cr]}"><div class="rays"></div><div class="big"><span class="cr">${IC.crystal(RAR_COLOR[best.cr])}</span></div><div class="cap"><b>${de(val)} Dust value</b><small>best: ${RAR_LABEL[best.cr]} Crystal</small></div></div>`; }
      hold.release(); done.disabled = false; skipB.hidden = true; sellB.hidden = false; $('.csv', ov).textContent = de(val); done.focus({ preventScroll: true }); ov.classList.add('fin');
      if (!quiet) Sfx.coin && Sfx.coin(2); Object.keys(r.got || {}).forEach((c) => popTile('i:cr_' + c));
    }
    function close() { if (!fin) { finish(); return; } ov.classList.remove('on'); ov.classList.add('out'); setTimeout(() => ov.remove(), 140); document.removeEventListener('keydown', key, true); lootOpen = null; }
    function key(e) { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); close(); } else if (e.key === ' ') { e.preventDefault(); e.stopPropagation(); finish(); } }
    document.addEventListener('keydown', key, true);
    ov.addEventListener('click', (e) => { const b = e.target.closest('[data-l]'); if (b) { if (b.dataset.l === 'skip') finish(); else if (b.dataset.l === 'sell') { close(); runAction('sellCrystals', { k: 'all' }); } else close(); } else if (e.target === ov && fin) close(); });
    lootOpen = { close };
    timer = setTimeout(next, v === 'C' ? 800 : 300);
  }
  // D: kein Fenster. Kristalle fliegen von den Truhen-Zeilen (oder der Leiste) in die Kristall-Liste, danach kleine Zusammenfassung
  function lootFly(r, hold) {
    const rows = r.rows, N = rows.length, got = {}; let val = 0;
    const src = (x) => $(`#main .irow[data-id="i:ch_${x.rarity}"]`) || $('#insp .chestbig') || $('#wallet [data-g=chests]');
    const dst = (x) => $(`#main .irow[data-id="i:cr_${x.cr}"]`) || $('#wallet [data-g=chests]');
    const show = rows.slice().sort((a, b) => RI(b.cr) - RI(a.cr)).slice(0, 24).reverse();
    let k = 0; lootOpen = { close: () => {} };
    const tick = () => {
      if (k >= show.length) return end();
      const x = show[k++], a = src(x), b = dst(x); if (a && b) {
        const A = a.getBoundingClientRect(), B = b.getBoundingClientRect(); const f = document.createElement('div'); f.className = 'chfly'; f.style.setProperty('--k', RAR_COLOR[x.cr]); f.innerHTML = IC.crystal(RAR_COLOR[x.cr]);
        const x0 = A.left + 22, y0 = A.top + A.height / 2, x1 = B.left + 22, y1 = B.top + B.height / 2; f.style.left = x0 + 'px'; f.style.top = y0 + 'px'; document.body.append(f);
        const an = f.animate([{ transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 }, { transform: `translate(calc(-50% + ${(x1 - x0) / 2}px), calc(-50% + ${(y1 - y0) / 2 - 60}px)) scale(1.25)`, opacity: 1, offset: .5 }, { transform: `translate(calc(-50% + ${x1 - x0}px), calc(-50% + ${y1 - y0}px)) scale(.8)`, opacity: .9 }], { duration: 520, easing: 'cubic-bezier(.3,.1,.3,1)' });
        an.onfinish = () => { f.remove(); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); };
      }
      if (RI(x.cr) >= 3) Sfx.coin(RI(x.cr) === 4 ? 3 : 1); else if (k % 2) Sfx.tick && Sfx.tick();
      setTimeout(tick, Math.max(40, Math.min(140, 1600 / show.length)));
    };
    function end() { rows.forEach((x) => { got[x.cr] = (got[x.cr] || 0) + 1; val += x.staub; });
      setTimeout(() => { hold.release(); lootOpen = null; Object.keys(got).forEach((c) => popTile('i:cr_' + c)); Sfx.coin(2);
        toast((N > 1 ? N + ' Chests opened: ' : 'Chest opened: ') + RAR.filter((c) => got[c]).map((c) => '+' + got[c] + ' ' + RAR_LABEL[c]).join(' · '), 'gold', IC.chest('currentColor'), null, { label: 'Sell all · ' + de(val) + ' Dust', run: () => runAction('sellCrystals', { k: 'all' }) }); }, 560); }
    tick();
  }
  function lootList(r, hold) {
    const rows = r.rows, N = rows.length, total = { staub: 0 };
    const ov = document.createElement('div'); ov.className = 'lootov';
    const ttl = N > 1 ? 'Open ' + N + ' Chests' : 'Open Chest';
    const cnt = {}; rows.forEach((x) => { cnt[x.rarity] = (cnt[x.rarity] || 0) + 1; }); const sub = RAR.filter((x) => cnt[x]).map((x) => cnt[x] + '× ' + RAR_LABEL[x]).join(' · ');
    ov.innerHTML = `<div class="lootbox" role="dialog" aria-label="Loot"><div class="lh"><div><b>${ttl}</b><span>${sub}</span></div><span class="lp" id="lootProg">0 / ${N}</span></div>
      <div class="lsum one"><div class="ls s"><span class="ic">${IC.crystal('currentColor')}</span><b id="lsS">0</b><small>Dust value · sell at the trader</small></div></div>
      <div class="llist" id="lootList">${rows.map((x, i) => `<div class="lr ch" data-i="${i}" style="--rc:${RAR_COLOR[x.rarity]}"><span class="lt"><span class="cic">${IC.chest(RAR_COLOR[x.rarity])}</span>${RAR_LABEL[x.rarity]} Chest</span><span class="lv" style="--cc:${RAR_COLOR[x.cr]}"><span class="cic">${IC.crystal(RAR_COLOR[x.cr])}</span>${x.cr === 'mythic' ? '<span class="kdrop">Mythic Crystal</span>' : RAR_LABEL[x.cr] + ' Crystal'}<small class="muted"> · ${de(x.staub)}</small></span><span class="lx"></span><span class="cover"></span></div>`).join('')}</div>
      <div class="lf"><button class="btn ghost" data-l="skip">Reveal all<kbd>Space</kbd></button><span class="sp"></span><button class="btn primary" data-l="done" disabled>Done<kbd>Enter</kbd></button></div></div>`;
    document.body.append(ov); requestAnimationFrame(() => ov.classList.add('on'));
    const list = $('#lootList', ov), prog = $('#lootProg', ov), done = $('[data-l=done]', ov), skipB = $('[data-l=skip]', ov);
    const bump = (id, v) => { const e = $('#' + id, ov); e.textContent = de(v); const p = e.parentElement; p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); };
    let i = 0, n = 0, timer = 0, fin = false;
    const step = Math.max(45, Math.min(220, 2400 / Math.max(1, N)));
    function reveal(r, el, fast) {
      el.classList.add('open'); n++; prog.textContent = n + ' / ' + N;
      total.staub += r.staub; bump('lsS', total.staub);
      const ci = RAR.indexOf(r.cr), hi = ci > RAR.indexOf(r.rarity) || ci >= 2; if (hi) el.classList.add('hitf');
      if (r.cr === 'mythic' && !fast) { const lb = $('.lootbox', ov); lb.classList.remove('kflash'); void lb.offsetWidth; lb.classList.add('kflash'); Sfx.coin(3); }
      if (!fast) { if (hi) Sfx.coin(1); else if (n % 2) Sfx.tick && Sfx.tick(); }
      if (!fast) { const lt = el.offsetTop - list.clientHeight + el.offsetHeight + 8; if (lt > list.scrollTop) list.scrollTop = lt; }
    }
    function next() {
      if (i >= rows.length) return finish();
      const r = rows[i], el = $(`[data-i="${i}"]`, list); i++; reveal(r, el);
      const ci = RAR.indexOf(r.cr); timer = setTimeout(next, ci >= 3 ? 900 : ci === 2 ? 420 : ci > RAR.indexOf(r.rarity) ? 300 : step);
    }
    function finish() { if (fin) return; fin = true; clearTimeout(timer);
      for (; i < rows.length; i++) reveal(rows[i], $(`[data-i="${i}"]`, list), true);
      hold.release(); done.disabled = false; skipB.disabled = true; done.focus({ preventScroll: true }); ov.classList.add('fin');
      Sfx.coin && Sfx.coin(2); Object.keys(r.got || {}).forEach((c) => popTile('i:cr_' + c));
    }
    function close() { if (!fin) { finish(); return; } ov.classList.remove('on'); ov.classList.add('out'); setTimeout(() => ov.remove(), 140); document.removeEventListener('keydown', key, true); lootOpen = null; }
    function key(e) { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); close(); } else if (e.key === ' ') { e.preventDefault(); e.stopPropagation(); finish(); } }
    document.addEventListener('keydown', key, true);
    ov.addEventListener('click', (e) => { const b = e.target.closest('[data-l]'); if (b) { b.dataset.l === 'skip' ? finish() : close(); } else if (e.target === ov && fin) close(); });
    lootOpen = { close };
    timer = setTimeout(next, 320);
  }

  // Live-Markt: neue Zeilen an der richtigen Stelle einsetzen statt alles neu zu zeichnen (kein Springen)

  function mktLive(ev) {
    const tb = $('#mktT tbody'); if (!tb) return;
    for (const id of ev.gone) { const r = tb.querySelector(`tr[data-id="${CSS.escape(id)}"]`); if (!r) continue; r.classList.add('gone'); const b = $('button', r); if (b) { b.disabled = true; b.textContent = 'Sold'; } if (MF.live) setTimeout(() => { r.classList.add('out'); setTimeout(() => r.remove(), 130); }, 900); }
    if (!ev.add || !mktMatch(ev.add)) return;
    if (!MF.live) { mktPend++; const p = $('#mktPend'); if (p) { p.hidden = false; p.innerHTML = `${IC.arrowR.replace('<svg', '<svg style="transform:rotate(-90deg)"')}${mktPend} new listing${mktPend === 1 ? '' : 's'}`; p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); } return; }
    const L = mktList(), i = L.indexOf(ev.add); if (i < 0) return;
    const nxt = L.slice(i + 1).map((x) => tb.querySelector(`tr[data-id="${CSS.escape(x.id)}"]`)).find(Boolean);
    const tmp = document.createElement('tbody'); tmp.innerHTML = mktRow(ev.add, true); const row = tmp.firstElementChild;
    const dim = tb.querySelector('tr.dim'); if (dim) dim.remove();
    const body = $('#main .body'), keepTop = body && body.scrollTop > 4 && row && (!nxt || nxt.offsetTop < body.scrollTop + 40);
    const before = body ? body.scrollHeight : 0;
    tb.insertBefore(row, nxt || null); bind(row);
    if (keepTop) body.scrollTop += body.scrollHeight - before; // Blick bleibt, wo er war
    const n = $('#mktN'); if (n) n.textContent = L.length;
    setTimeout(() => { const b = $('.new', row); if (b) { b.style.transition = 'opacity .3s'; b.style.opacity = '0'; setTimeout(() => b.remove(), 300); } row.classList.remove('livein'); }, 6000);
  }
  // Struktur ändert sich mit der Zeit (Suche fertig, Mieter): einmal pro Sekunde prüfen
  let lastSig = '';
  setInterval(() => { const s = S(); if (!s) return; if (Math.random() < 0.2) serverMs = 30 + Math.round(Math.random() * 18);
    const sig = s.slots.map((x) => (x.pid || '-')).join('') + (cur === 'smarket' && s.steam ? s.steam.refreshAt : '');
    if (sig !== lastSig) { const first = !lastSig; lastSig = sig; if (!first && ['home', 'slots', 'smarket', 'planets', 'history'].includes(cur)) soon(); } }, 1000);

  function init() {
    try { Sfx.setProfile && Sfx.setProfile(lsGet('wz-snd', 'sanft')); } catch (e) {}
    applyFonts(); initFonts(); renderTop(); renderSide(); renderStatus(); renderPalBtn();
    $('#testBody').innerHTML = `
      <div><div class="tl">Game time</div><div class="row"><span class="clock" data-b="clock"></span><span class="sp"></span><span class="muted small">vorgespult <b data-b="skipped"></b></span></div></div>
      <div><div class="tl">Skip ahead</div><div class="tg">${[[10, '+10 min'], [60, '+1 h'], [180, '+3 h'], [600, '+10 h'], [1440, '+1 day'], [10080, '+7 days'], [43200, '+30 days']].map(([m, l]) => `<button class="btn sm" data-act="skip" data-ms="${m * 60e3}">${l}</button>`).join('')}</div></div>
      <div><div class="tl">Time speed</div><div class="seg" id="speedSeg">${[1, 60, 600, 3600].map((v) => `<button class="${(S().speed || 1) === v ? 'on' : ''}" data-act="speed" data-v="${v}">${v}×</button>`).join('')}</div></div>
      <div><div class="tl">Signal Card opening effect</div><div class="tg" id="fxSeg">${OPENFX.map(([k, l]) => `<button class="btn sm ${openFxCur() === k ? 'on' : ''}" data-act="openFx" data-v="${k}" title="${l[1]}">${l[0]}</button>`).join('')}</div><button class="btn sm primary wide" style="margin-top:6px" data-act="fxTry">Give a card and open it</button></div>
      <div><div class="tl">Force next Signal</div><select class="input" id="forceSel" style="width:100%"><option value="">Random (real odds)</option>${RAR.map((r) => `<option value="${r}">${RAR_LABEL[r]}</option>`).join('')}<option value="+sun">Random + bonus drop Sun</option><option value="+blackhole">Random + bonus drop Black Hole</option></select></div>
      <div><div class="tl">Grant</div><div class="tg">${[['post', '+1 Signal (Drop)'], ['sig', '+1 Signal Card'], ['sigT', '+1 Trader Card'], ['staub', '+2,000 Dust'], ['key', '+1 Key'], ['chests', '+35 Chests'], ['potUp', 'Keys in circulation +30 %'], ['potDown', 'Keys in circulation −30 %'], ['planets', '+5 planets'], ['age', 'Age slots by 10 days'], ['wallet', '+50 € Steam']].map(([v, l]) => `<button class="btn sm" data-act="cheat" data-v="${v}">${l}</button>`).join('')}</div></div>
      <div><button class="btn danger sm wide" data-act="resetGame">Reset save</button></div>`;
    bind();
    let last = 'home'; try { last = localStorage.getItem('planet-alpha-screen') || 'home'; } catch (e) {} if (last === 'post' || last === 'workshop') last = 'home';
    go(SCREENS[last] && last !== 'galaxy' ? last : 'home'); renderTut();
  }
  // Controller (Steam Deck): Steuerkreuz = Zeilen/Drehen, A = Enter, B = Esc, X = markieren, Y = alles abholen, LB/RB = Bereich wechseln, Start = Befehle, Select = Tastenkürzel
  const PADMAP = { 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight', 0: 'Enter', 1: 'Escape', 2: 'x', 3: 'a', 8: '?' };
  const padPrev = {};
  function padKey(key, mod) { const fr = Flow.frame && Flow.frame(); if (fr && !fr.classList.contains('off')) { const d = fr.contentDocument; const ae = d.activeElement; if (key === 'Enter' && ae && ae.matches('button')) { ae.click(); return; } if (key === 'Enter') { const b = d.querySelector('#resActs .btn.pri, .corner [data-a=open], #noteBox [data-a=open]'); if (b && b.offsetParent) { b.click(); return; } } (ae || d).dispatchEvent(new KeyboardEvent('keydown', { key, code: key === ' ' ? 'Space' : key, bubbles: true })); return; }
    const t = document.activeElement && document.activeElement !== document.body ? document.activeElement : document; const ev = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ctrlKey: !!mod }); if (key === 'Enter' && t.matches && t.matches('button')) { t.click(); return; } (t.dispatchEvent ? t : document).dispatchEvent(ev); }
  function padStep(d) { const i = NAVKEYS.indexOf(cur), n = NAVKEYS[(Math.max(0, i) + d + NAVKEYS.length) % NAVKEYS.length]; go(n); Sfx.tab(); }
  (function padLoop() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) { if (!p) continue; const prev = padPrev[p.index] || (padPrev[p.index] = {});
      if (cur === 'galaxy' && typeof GMap !== 'undefined' && GMap.active) GMap.padInput(p); // Live-Karte: Sticks bewegen/zoomen, Tasten wie überall
      if (cur === 'galaxy' && typeof Space !== 'undefined' && Space.mode === 'fly' && !$('#modal')) { p.buttons.forEach((b, i) => { const on = b.pressed, was = prev[i]; prev[i] = on; if (i === 1 && on && !was) padKey('Escape'); }); continue; } // Galaxie-Flug: Controller gehört pvp.js (B = zurück)
      p.buttons.forEach((b, i) => { const on = b.pressed, was = prev[i]; prev[i] = on; if (!on || was) return;
        if (PADMAP[i]) padKey(PADMAP[i]); else if (i === 4) padStep(-1); else if (i === 5) padStep(1); else if (i === 9) padKey('k', true); });
      const ay = p.axes[1] || 0, dir = ay > 0.6 ? 1 : ay < -0.6 ? -1 : 0; if (dir && prev.ax !== dir) padKey(dir > 0 ? 'ArrowDown' : 'ArrowUp'); prev.ax = dir; }
    requestAnimationFrame(padLoop);
  })();
  addEventListener('gamepadconnected', () => toast('Controller connected · A confirm, B back, LB/RB switch sections', 'ok'));
  // Eigenes Aufklapp-Menü statt Browser-Liste (Nicolas 06.12.: native Liste sah nicht nach Spiel aus). Das echte <select> bleibt versteckt und bekommt change-Events.
  const DD = { open: null };
  function ddLabel(sel) { const o = sel.options[sel.selectedIndex]; return o ? o.textContent : ''; }
  function ddEnhance(sel) {
    if (sel.dataset.dd) return; sel.dataset.dd = '1';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ddb' + (sel.closest('.mfi') ? ' inl' : '') + (sel.closest('#ui2sw') ? ' sw' : ''); b._sel = sel; b.setAttribute('aria-haspopup', 'listbox');
    if (sel.style.width) b.style.width = sel.style.width;
    b.innerHTML = `<span class="ddv"></span><i class="ddc"></i>`; b.querySelector('.ddv').textContent = ddLabel(sel);
    sel.hidden = true; sel.after(b); sel.addEventListener('change', () => { b.querySelector('.ddv').textContent = ddLabel(sel); });
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (DD.open && DD.open.b === b) ddClose(); else ddOpen(sel, b); });
    b.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); if (!DD.open) ddOpen(sel, b); } });
  }
  function ddOpen(sel, b) {
    ddClose(true); Sfx.tab && Sfx.tab();
    const m = document.createElement('div'); m.className = 'ddm'; m.setAttribute('role', 'listbox');
    const opts = [...sel.options]; [...sel.children].forEach((c) => { if (c.tagName === 'OPTGROUP') { const g = document.createElement('div'); g.className = 'ddg'; g.textContent = c.label; m.append(g); [...c.children].forEach(add); } else add(c); });
    function add(o) { const i = opts.indexOf(o); const it = document.createElement('button'); it.type = 'button'; it.className = 'ddi' + (i === sel.selectedIndex ? ' on' : ''); it.setAttribute('role', 'option'); it.dataset.i = i; it.innerHTML = `<span></span>${IC.check}`; it.firstChild.textContent = o.textContent; m.append(it); }
    document.body.append(m);
    const r = b.getBoundingClientRect(), w = Math.max(r.width, m.offsetWidth), h = m.offsetHeight; let top = r.bottom + 4; if (top + h > innerHeight - 8 && r.top - h - 4 > 8) { top = r.top - h - 4; m.classList.add('up'); }
    m.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px'; m.style.top = top + 'px'; m.style.minWidth = w + 'px';
    b.classList.add('open'); DD.open = { m, b, sel, f: sel.selectedIndex };
    requestAnimationFrame(() => m.classList.add('in')); ddFocus(sel.selectedIndex);
    m.addEventListener('click', (e) => { const it = e.target.closest('.ddi'); if (it) { e.stopPropagation(); ddPick(+it.dataset.i); } });
    m.addEventListener('pointermove', (e) => { const it = e.target.closest('.ddi'); if (it && +it.dataset.i !== DD.open.f) ddFocus(+it.dataset.i, true); });
  }
  function ddFocus(i, noScroll) { const o = DD.open; if (!o) return; const its = o.m.querySelectorAll('.ddi'); i = Math.max(0, Math.min(its.length - 1, i)); o.f = i; its.forEach((x, k) => x.classList.toggle('f', k === i)); its[i].focus({ preventScroll: !!noScroll }); }
  function ddPick(i) { const o = DD.open; if (!o) return; const ch = o.sel.selectedIndex !== i; o.sel.selectedIndex = i; const b = o.b; ddClose(); b.focus(); if (ch) o.sel.dispatchEvent(new Event('change', { bubbles: true })); Sfx.ok && Sfx.ok(); }
  function ddClose(now) { const o = DD.open; if (!o) return; DD.open = null; o.b.classList.remove('open'); const m = o.m; if (now) { m.remove(); return; } m.classList.remove('in'); m.classList.add('out'); setTimeout(() => m.remove(), 130); }
  addEventListener('keydown', (e) => { const o = DD.open; if (!o) return; const k = e.key;
    if (k === 'ArrowDown' || k === 'ArrowUp') ddFocus(o.f + (k === 'ArrowDown' ? 1 : -1)); else if (k === 'Home') ddFocus(0); else if (k === 'End') ddFocus(1e9);
    else if (k === 'Enter' || k === ' ') ddPick(o.f); else if (k === 'Escape') { const b = o.b; ddClose(); b.focus(); } else if (k === 'Tab') ddClose(); else return;
    e.preventDefault(); e.stopPropagation(); }, true);
  addEventListener('pointerdown', (e) => { if (DD.open && !e.target.closest('.ddm, .ddb')) ddClose(); }, true);
  addEventListener('resize', () => ddClose(true)); addEventListener('scroll', (e) => { if (DD.open && !(e.target.closest && e.target.closest('.ddm'))) ddClose(true); }, true);
  setInterval(() => { document.querySelectorAll('.ddb').forEach((b) => { const v = b._sel && ddLabel(b._sel); if (v != null && b.firstChild.textContent !== v) b.firstChild.textContent = v; }); }, 400);
  new MutationObserver(() => { document.querySelectorAll('select.input:not([data-dd]), #ui2sw select:not([data-dd])').forEach(ddEnhance); if (DD.open && !DD.open.b.isConnected) ddClose(true); }).observe(document.body, { childList: true, subtree: true });
  const OPENFX = [['whole', ['Whole', 'Card flies open, everything is ready at once']], ['flash', ['Flash', 'Flash of light, everything is ready underneath']], ['flip', ['Flip', 'Card flips over once']], ['unfold', ['Unfold', 'Stats unfold in one motion']], ['zoom', ['Zoom', 'Window is ready, planet rises from the depth']], ['steps', ['Step by step', 'Previous version: one thing after another']], ['i1', ['Spring · Sheet', 'Slides up from below, game blurs']], ['i2', ['Spring · App launch', 'Grows out of the card, corners round off']], ['i3', ['Spring · Bouncy', 'Pops open with a noticeable bounce']], ['i4', ['Spring · Alert', 'Shrinks in softly like a system alert']], ['i5', ['Spring · Rubber band', 'Drops from above and settles']], ['i6', ['Spring · Soft lens', 'Comes into focus from a blur']], ['i7', ['Spring · Island', 'Opens out of a pill at the top']], ['i8', ['Spring · Card tilt', 'Tips forward like a card in a slot']], ['i9', ['Spring · Depth', 'Game recedes, window lays over it']], ['i10', ['Spring · Pulse', 'Springs open and pulses once on a find']]];
  const openFxCur = () => { try { return localStorage.getItem('planet-alpha-openfx') || 'i3'; } catch (e) { return 'i3'; } };
  function forceOpt() { const v = $('#forceSel') ? $('#forceSel').value : ''; if (!v) return null; if (v[0] === '+') return { bonus: v.slice(1) }; return { rarity: v }; }

  return { init, go, render, bind, toast, modal, closeModal, confirmBox, flyGain, gIcon, IC, rb, rr, esc, de, dur, ser, rname, forceOpt, rnameH, WZ, setWz, PALS, setPal, palNow, get cur() { return cur; }, res, SCREENS, ACT, B, renderInsp, kb, plCell, sel, runAction, nope, rankBadge };
})();
