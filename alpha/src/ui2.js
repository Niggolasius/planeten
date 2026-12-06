/* UI2: radikal neue Oberflächen als Design-Umschalter über der Alpha.
   Jede Richtung rendert denselben Spielstand (Game-API v3) in eigenem Aufbau.
   "werkzeug" = bisherige Oberfläche (Layer aus). */
const UI2 = (() => {
  const DESIGNS = [
    { k: 'werkzeug', n: 'Werkzeug' },
    { k: 'atlas', n: 'A · Atlas' },
    { k: 'knete', n: 'B · Knetwerk' },
    { k: 'funk', n: 'C · Funkraum' },
    { k: 'cockpit', n: 'D · Cockpit' },
    { k: 'zeit', n: 'E · Zeitband' },
    { k: 'orbit', n: 'F · Sternkarte' },
    { k: 'tisch', n: 'G · Kartentisch' },
    { k: 'regal', n: 'H · Werkstatt-Regal' },
    { k: 'deck', n: 'I · Controller (Steam Deck)' },
    { k: 'museum', n: 'J · Museum' },
    { k: 'blatt', n: 'K · Boulevardblatt' },
    { k: 'plus', n: 'L · Atlas+ (Mischung)' },
    { k: 'plusk', n: 'M · Atlas+ Knete (gleiche Struktur)' },
    { k: 'plusf', n: 'N · Atlas+ Funk (gleiche Struktur)' },
  ];
  const PSK = { plus: '', plusk: 'knete', plusf: 'funk' }; const DD = () => (d in PSK ? 'plus' : d), SK = () => PSK[d] || '';
  const RCOL = { common: '#b8c0cc', rare: '#4da3ff', epic: '#b05cff', legendary: '#ffb02e', mythic: '#ff3d6e', sun: '#ffd23f', blackhole: '#b06bff' };
  const RL = (r) => RAR_LABEL[r] || r;
  const de = (n) => Math.round(n).toLocaleString('en-US');
  const dd = (n) => (Math.round(n * 10) / 10).toLocaleString('en-US');
  const ser = (it) => String(it.serial).padStart(5, '0');
  const ROM = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  const rom = (i) => ROM[i] || String(i + 1);
  const $ = (s, r) => (r || document).querySelector(s);
  let d = 'atlas', view = 'station', root, sw, ov, pick = null, missingThumb = false;
  try { d = localStorage.getItem('ui2-start') || localStorage.getItem('ui2-design') || 'atlas'; } catch (e) {}
  if (!DESIGNS.some((x) => x.k === d)) d = 'atlas';

  // ---------- Modell aus dem Spielstand ----------
  function M() {
    const S = Game.S, slots = S.slots.map((sl, i) => {
      const s = Game.store(sl), it = s.it;
      return { i, id: sl.id, it, lvl: sl.lvl, ch: s.chests || 0, full: !!s.full, st: s.st, next: s.toNextMin, tofull: s.toFullMin, up: Game.lvlCost(sl) };
    });
    const used = new Set(S.slots.map((x) => x.pid).filter(Boolean));
    const free = S.items.filter((x) => x.t === 'planet' && !used.has(x.id) && x.lock !== 'burn');
    const chests = {}; RAR.forEach((r) => { chests[r] = S.bag['ch_' + r] || 0; });
    const nch = RAR.reduce((a, r) => a + chests[r], 0);
    const dustH = slots.reduce((a, s) => a + (s.st ? s.st.dustH : 0), 0);
    const dropLeft = S.online ? Math.max(0, Game.interval() - S.dropMs) : null;
    return { S, slots, free, chests, nch, dustH, staub: S.bag.staub, key: S.bag.key, sig: S.bag.sig + S.post, dropLeft, nextCost: Game.slotCost(Game.nextSlotN()).key };
  }
  const mmss = (ms) => { if (ms == null) return 'pausiert'; const t = Math.ceil(ms / 1000), m = Math.floor(t / 60), s = t % 60; return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'); };
  const hm = (min) => min >= 60 ? Math.floor(min / 60) + ' h ' + Math.round(min % 60) + ' min' : Math.ceil(min) + ' min';
  function img(it, cls) {
    const u = Gfx.thumb(it); if (!u) { missingThumb = true; return `<span class="ph ${cls || ''}" style="--rc:${RCOL[it.rarity]}"></span>`; }
    return `<img class="${cls || ''}" src="${u}" alt="">`;
  }

  // ---------- Aktionen ----------
  // Runde 12: Klang + Haptik je Design. snd: 'design' | 'game' (alter Spielklang) | 'off'
  let snd = 'design'; try { snd = localStorage.getItem('ui2-snd') || 'design'; } catch (e) {}
  let AC = null; function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } } if (AC.state === 'suspended') AC.resume(); return AC; }
  // Bausteine: t = tone(Welle, Hz, Dauer, Lautst., Gleit-Ziel), n = Rauschen(Dauer, Filter-Hz, Lautst.)
  function tone(c, at, w, f, dur, v, f2) { const o = c.createOscillator(), g = c.createGain(); o.type = w; o.frequency.setValueAtTime(f, at); if (f2) o.frequency.exponentialRampToValueAtTime(f2, at + dur); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(v, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); o.connect(g).connect(c.destination); o.start(at); o.stop(at + dur + 0.02); }
  let NB = null; function noise(c, at, dur, fq, v, q) { if (!NB) { NB = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate); const d = NB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = NB; f.type = 'bandpass'; f.frequency.value = fq; f.Q.value = q || 1.2; g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur); s.connect(f).connect(g).connect(c.destination); s.start(at); s.stop(at + dur + 0.02); }
  // Jedes Design: eigene „Materialien“. Werte: [tick, tab, coin, ok, err] als Funktionen (c, t)
  const K = {
    werkzeug: { tick: (c, t) => noise(c, t, 0.025, 4200, 0.12, 3), tab: (c, t) => tone(c, t, 'square', 1200, 0.03, 0.03), coin: (c, t) => { tone(c, t, 'triangle', 1320, 0.07, 0.07); tone(c, t + 0.05, 'triangle', 1760, 0.09, 0.06); }, ok: (c, t) => tone(c, t, 'sine', 880, 0.12, 0.08), err: (c, t) => tone(c, t, 'square', 180, 0.12, 0.04) },
    atlas: { tick: (c, t) => noise(c, t, 0.04, 2400, 0.1, 0.8), tab: (c, t) => noise(c, t, 0.12, 1800, 0.08, 0.5), coin: (c, t) => { tone(c, t, 'sine', 988, 0.18, 0.06); tone(c, t + 0.07, 'sine', 1319, 0.22, 0.05); }, ok: (c, t) => { noise(c, t, 0.08, 900, 0.1, 0.7); tone(c, t, 'sine', 660, 0.2, 0.05); }, err: (c, t) => noise(c, t, 0.15, 300, 0.15, 1) },
    knete: { tick: (c, t) => tone(c, t, 'sine', 420, 0.07, 0.09, 260), tab: (c, t) => tone(c, t, 'sine', 300, 0.1, 0.1, 520), coin: (c, t) => { tone(c, t, 'sine', 520, 0.09, 0.1, 780); tone(c, t + 0.08, 'sine', 780, 0.12, 0.09, 1040); }, ok: (c, t) => { tone(c, t, 'sine', 392, 0.1, 0.1); tone(c, t + 0.09, 'sine', 523, 0.1, 0.1); tone(c, t + 0.18, 'sine', 784, 0.18, 0.1); }, err: (c, t) => tone(c, t, 'sine', 260, 0.2, 0.12, 140) },
    funk: { tick: (c, t) => tone(c, t, 'square', 1800, 0.018, 0.035), tab: (c, t) => { noise(c, t, 0.09, 3000, 0.06, 0.4); tone(c, t + 0.05, 'square', 1000, 0.03, 0.03); }, coin: (c, t) => { [0, 0.06, 0.12].forEach((d) => tone(c, t + d, 'square', 1500, 0.035, 0.03)); }, ok: (c, t) => { tone(c, t, 'square', 1000, 0.06, 0.03); tone(c, t + 0.09, 'square', 1000, 0.18, 0.03); }, err: (c, t) => { noise(c, t, 0.2, 2000, 0.08, 0.3); tone(c, t, 'sawtooth', 120, 0.2, 0.03); } },
    cockpit: { tick: (c, t) => { noise(c, t, 0.02, 6000, 0.14, 4); tone(c, t, 'square', 90, 0.03, 0.05); }, tab: (c, t) => { noise(c, t, 0.03, 5000, 0.15, 3); noise(c, t + 0.04, 0.02, 3000, 0.1, 3); }, coin: (c, t) => tone(c, t, 'triangle', 1046, 0.15, 0.06), ok: (c, t) => { tone(c, t, 'triangle', 784, 0.08, 0.06); tone(c, t + 0.1, 'triangle', 1046, 0.15, 0.06); }, err: (c, t) => { [0, 0.16].forEach((d) => tone(c, t + d, 'square', 440, 0.1, 0.04)); } },
    zeit: { tick: (c, t) => tone(c, t, 'sine', 2000, 0.02, 0.04), tab: (c, t) => tone(c, t, 'sine', 1500, 0.05, 0.05, 900), coin: (c, t) => { tone(c, t, 'sine', 1568, 0.12, 0.05); tone(c, t + 0.06, 'sine', 2093, 0.14, 0.04); }, ok: (c, t) => tone(c, t, 'sine', 1175, 0.2, 0.06), err: (c, t) => tone(c, t, 'triangle', 220, 0.18, 0.06) },
    orbit: { tick: (c, t) => tone(c, t, 'sine', 660, 0.12, 0.04, 700), tab: (c, t) => tone(c, t, 'sine', 330, 0.35, 0.05, 495), coin: (c, t) => { tone(c, t, 'sine', 880, 0.5, 0.04); tone(c, t + 0.1, 'sine', 1320, 0.6, 0.03); }, ok: (c, t) => { tone(c, t, 'sine', 440, 0.6, 0.05); tone(c, t, 'sine', 660, 0.6, 0.03); }, err: (c, t) => tone(c, t, 'sine', 300, 0.4, 0.06, 150) },
    tisch: { tick: (c, t) => noise(c, t, 0.05, 1600, 0.12, 0.6), tab: (c, t) => noise(c, t, 0.15, 2500, 0.1, 0.4), coin: (c, t) => { [0, 0.05, 0.11].forEach((d, i) => { noise(c, t + d, 0.04, 3500 + i * 400, 0.12, 5); tone(c, t + d, 'sine', 2400 + i * 200, 0.05, 0.02); }); }, ok: (c, t) => noise(c, t, 0.08, 800, 0.15, 0.8), err: (c, t) => noise(c, t, 0.12, 400, 0.15, 0.8) },
    regal: { tick: (c, t) => tone(c, t, 'triangle', 300, 0.05, 0.08, 220), tab: (c, t) => { tone(c, t, 'triangle', 200, 0.08, 0.1, 150); noise(c, t, 0.05, 1200, 0.06, 1); }, coin: (c, t) => { tone(c, t, 'sine', 1200, 0.25, 0.05); tone(c, t, 'sine', 3010, 0.15, 0.015); }, ok: (c, t) => { tone(c, t, 'triangle', 262, 0.15, 0.1); tone(c, t + 0.06, 'triangle', 392, 0.2, 0.08); }, err: (c, t) => tone(c, t, 'triangle', 110, 0.2, 0.12) },
    deck: { tick: (c, t) => tone(c, t, 'sine', 900, 0.03, 0.05), tab: (c, t) => tone(c, t, 'sine', 600, 0.06, 0.06, 800), coin: (c, t) => { tone(c, t, 'sine', 1047, 0.08, 0.06); tone(c, t + 0.06, 'sine', 1568, 0.12, 0.05); }, ok: (c, t) => { tone(c, t, 'sine', 523, 0.08, 0.07); tone(c, t + 0.07, 'sine', 1047, 0.14, 0.06); }, err: (c, t) => tone(c, t, 'sine', 200, 0.15, 0.08) },
    plus: { tick: (c, t) => noise(c, t, 0.035, 2600, 0.1, 0.8), tab: (c, t) => noise(c, t, 0.12, 1800, 0.08, 0.5), coin: (c, t) => { tone(c, t, 'sine', 520, 0.09, 0.1, 780); tone(c, t + 0.08, 'sine', 780, 0.12, 0.09, 1040); }, ok: (c, t) => { tone(c, t, 'sine', 392, 0.1, 0.1); tone(c, t + 0.09, 'sine', 523, 0.1, 0.1); tone(c, t + 0.18, 'sine', 784, 0.18, 0.1); }, err: (c, t) => tone(c, t, 'sine', 260, 0.2, 0.12, 140) },
    blatt: { tick: (c, t) => noise(c, t, 0.05, 3000, 0.1, 0.5), tab: (c, t) => { noise(c, t, 0.18, 2200, 0.12, 0.35); noise(c, t + 0.08, 0.12, 4200, 0.06, 0.5); }, coin: (c, t) => { [0, 0.07].forEach((d) => { noise(c, t + d, 0.05, 250, 0.25, 1); tone(c, t + d, 'square', 70, 0.05, 0.04); }); tone(c, t + 0.16, 'sine', 1568, 0.2, 0.04); }, ok: (c, t) => { [0, 0.12, 0.24].forEach((d) => noise(c, t + d, 0.06, 300, 0.22, 1)); }, err: (c, t) => { noise(c, t, 0.25, 1500, 0.1, 0.3); tone(c, t, 'sawtooth', 110, 0.2, 0.03); } },
    museum: { tick: (c, t) => noise(c, t, 0.06, 900, 0.08, 1.5), tab: (c, t) => { noise(c, t, 0.05, 700, 0.1, 1.5); noise(c, t + 0.28, 0.05, 650, 0.07, 1.5); }, coin: (c, t) => { tone(c, t, 'sine', 1760, 0.8, 0.03); tone(c, t, 'sine', 2637, 0.6, 0.015); }, ok: (c, t) => { tone(c, t, 'sine', 523, 0.7, 0.04); tone(c, t + 0.12, 'sine', 659, 0.7, 0.035); tone(c, t + 0.24, 'sine', 784, 0.9, 0.03); }, err: (c, t) => tone(c, t, 'sine', 196, 0.5, 0.05) },
  };
  // Haptik: Controller-Rumpeln (Steam Deck / Gamepad-API) + Handy-Vibration als Rückfall. [Dauer ms, schwach, stark]
  const HAP = { tick: [18, 0.15, 0], tab: [30, 0.3, 0.05], coin: [60, 0.5, 0.3], ok: [90, 0.4, 0.5], err: [140, 0.2, 0.8] };
  function haptic(n) { const h = HAP[n]; if (!h) return; try { const g = navigator.getGamepads && [...navigator.getGamepads()].find((x) => x && x.vibrationActuator); if (g) { g.vibrationActuator.playEffect('dual-rumble', { duration: h[0], weakMagnitude: h[1], strongMagnitude: h[2] }); return; } } catch (e) {} }
  function sfx(n) { if (snd === 'off') return; haptic(n); if (snd === 'game') { try { Sfx[n] && Sfx[n](); } catch (e) {} return; } const k = K[d] || K.werkzeug; if (!k[n]) { try { Sfx[n] && Sfx[n](); } catch (e) {} return; } try { const c = ac(); if (c) k[n](c, c.currentTime + 0.005); } catch (e) {} }
  function bump(sel) { root.querySelectorAll(sel).forEach((e) => { e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }); }
  function fail(r) { if (r && !r.ok) { UI.toast(r.msg, 'err'); sfx('tick'); shakeBtn(); return true; } return false; }
  let lastBtn = null; function shakeBtn() { if (lastBtn) { lastBtn.classList.remove('nope'); void lastBtn.offsetWidth; lastBtn.classList.add('nope'); } }
  const A = {
    signal() { const S = Game.S; if (S.bag.sig <= 0 && S.post > 0) Game.claimSignals(); if (Game.S.bag.sig <= 0) { UI.toast('Noch kein Signal. Das nächste kommt in ' + mmss(M().dropLeft) + '.', 'err'); shakeBtn(); return; } prelude(); },
    collect(el) { const r = Game.collect(el.dataset.id); if (fail(r)) return; if (isP()) fly(el, r.n); sfx('coin'); bump('.u2-chests'); UI.toast(r.n + (r.n > 1 ? ' Truhen' : ' Truhe') + ' abgeholt', 'gold'); },
    collectAll() { const pre = isP() ? [...root.querySelectorAll('.pr.full,.pr.has')].slice(0, 8) : []; const r = Game.collectAll(); if (!r.n) { UI.toast('Noch nichts zum Abholen', 'err'); shakeBtn(); return; } pre.forEach((e, i) => setTimeout(() => fly(e, 1), i * 60)); sfx('coin'); bump('.u2-chests'); },
    openAll() { const r = Game.openChests('all', 'all'); if (fail(r)) return; sfx('ok'); showChest(r); },
    unlock() { confirm('Platz aufschließen?', 'Das kostet 1 Schlüssel. Du hast ' + Game.S.bag.key + '.', 'Aufschließen', () => { const r = Game.unlockSlot(); if (!fail(r)) { sfx('ok'); if (isP()) { const L = Game.S.slots; fxm[L[L.length - 1].id] = { c: 'born', u: Date.now() + 900 }; fxScroll(); } bump('.u2-slot:last-of-type'); } }); },
    up(el) { const id = el.dataset.id; const r = Game.slotUp(id); if (!fail(r)) { sfx('ok'); if (isP()) { fxm[id] = { c: 'lvup', u: Date.now() + 800 }; } UI.toast('Platz auf Stufe ' + r.lvl, 'gold'); } },
    place(el) { pick = el.dataset.id; render(); setTimeout(() => { const b = root.querySelector('.u2-pick .pp'); if (b) b.focus(); }, 30); },
    put(el) { const r = Game.assign(pick, el.dataset.id); pick = null; if (!fail(r)) { sfx('ok'); const e = Game.S.slots.findIndex((x) => !x.pid); if (e >= 0) sel = e; } render(); },
    take(el) { const r = Game.unassign(el.dataset.id); fail(r); },
    cancel() { pick = null; render(); },
    burn(el) { const it = Game.byId(el.dataset.id), why = Game.canBurn(it); if (why) { UI.toast(why, 'err'); shakeBtn(); return; } Flow.openBurn(it); },
    sell(el) { const it = Game.byId(el.dataset.id); confirm('Am Steam-Markt verkaufen?', RL(it.rarity) + ' #' + ser(it) + ' für etwa ' + Game.euro(Game.steamValue(it)) + '.', 'Verkaufen', () => { const r = Game.steamSell(it.id); if (!fail(r)) sfx('coin'); }); },
    view(el) { view = el.dataset.v; sfx('tab'); fresh(); render(); },
    market() { view = 'market'; sfx('tab'); fresh(); render(); },
    graves() { view = 'graves'; sfx('tab'); fresh(); render(); },
    mtab(el) { mtab = el.dataset.v; sfx('tab'); render(); },
    mrar(el) { mrar = el.dataset.v; sfx('tick'); render(); },
    mbuy(el) { const x = (Game.S.steam.list || []).find((y) => y.id === el.dataset.id); if (!x) return; confirm('Kaufen?', (x.kind === 'key' ? '1 Schlüssel' : RL(x.rarity) + ' #' + String(x.serial).padStart(5, '0')) + ' für ' + Game.euro(x.price) + '. Du hast ' + Game.euro(Game.S.wallet) + '.', 'Kaufen', () => { const r = Game.steamBuy(x.id); if (!fail(r)) { sfx('coin'); UI.toast('Gekauft: ' + (r.item ? RL(r.item.rarity) + ' #' + ser(r.item) : '1 Schlüssel'), 'gold'); } }); },
    msellkey() { confirm('Schlüssel verkaufen?', '1 Schlüssel für etwa ' + Game.euro(Math.round(RULES.STEAM_PRICE.key * (1 - RULES.STEAM_FEE) * 100) / 100) + ' nach Gebühr.', 'Verkaufen', () => { const r = Game.steamSellKey(); if (!fail(r)) sfx('coin'); }); },
    replay(el) { const g = Game.S.graves[+el.dataset.i]; if (g) Flow.replay(g); },
    closeOv() { hideOv(); },
    dfoc(el) { const i = +el.dataset.i; if (i !== fi) { fi = i; sfx('tick'); render(); } },
    sel(el, e) { const i = +el.dataset.i; if (i === sel) return; sel = i; sfx('tick'); render(); },
  };
  function confirm(t, txt, ok, fn) {
    ov.innerHTML = `<div class="u2-dlg"><h3>${t}</h3><p>${txt}</p><div class="u2-row"><button class="u2-b ghost" data-a="closeOv">Nein</button><button class="u2-b act" data-a="ok">${ok}</button></div></div>`;
    ov.dataset.d = DD(); ov.dataset.skin = SK(); ov.hidden = false; ov.querySelector('[data-a=ok]').onclick = () => { hideOv(); fn(); }; ov.querySelector('[data-a=ok]').focus();
  }
  function hideOv() { ov.hidden = true; ov.innerHTML = ''; delete ov.dataset.det; }
  function showChest(r) {
    const by = {}; r.rows.forEach((x) => { by[x.rarity] = by[x.rarity] || { n: 0, s: 0 }; by[x.rarity].n++; by[x.rarity].s += x.staub; });
    const rows = RAR.filter((k) => by[k]);
    ov.innerHTML = DES[d].chest(rows, by, r); ov.dataset.d = DD(); ov.dataset.skin = SK(); ov.hidden = false;
    const b = ov.querySelector('[data-a=closeOv]'); if (b) b.focus();
    // Zahl hochzählen
    const t = ov.querySelector('[data-count]'); if (t) { const to = +t.dataset.count, t0 = performance.now(); (function f() { const k = Math.min(1, (performance.now() - t0) / 900); t.textContent = '+' + de(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); })(); }
  }

  // ---------- Designs ----------
  const DES = {};
  DES.atlas = {
    fonts: 'family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,800&family=Geist+Mono:wght@400;500&family=Geist:wght@400;500;600',
    main(m) {
      const nav = [['station', 'Station'], ['inv', 'Inventar']].map(([k, n]) => `<a data-a="view" data-v="${k}" class="${view === k ? 'on' : ''}">${n}</a>`).join('') + '<a data-a="graves">Friedhof</a><a data-a="market">Steam-Markt</a>';
      const head = `<header class="mast"><h1>Planeten</h1><span class="mono">LOGBUCH · ${new Date(Game.now()).toLocaleDateString('en-US')} · SEKTOR 7G</span><nav>${nav}</nav></header>
      <div class="sub"><div class="mono">STERNENSTAUB<b class="u2-staub">${de(m.staub)}</b></div><div class="mono">SCHLÜSSEL<b>${m.key}</b></div><div class="mono">PLANETEN<b>${m.S.items.filter((x) => x.t === 'planet').length}</b></div><div class="mono">FÖRDERUNG<b>${dd(m.dustH)}</b> /h</div></div>`;
      return head + body(this, m);
    },
    station(m) {
      const rows = m.slots.map((s) => s.it ? `<div class="row u2-slot ${s.full ? 'full' : ''}"><span class="n">${rom(s.i)}</span>${img(s.it, 'th')}<span class="nm">${RL(s.it.rarity)} Nr. ${ser(s.it)}<small>STUFE ${s.lvl} · ${dd(s.st.dustH)} STAUB/H · ${s.full ? 'STEHT' : 'NÄCHSTE TRUHE IN ' + hm(s.next).toUpperCase()}</small></span>
        <div><div class="tally">${Array.from({ length: 10 }, (_, k) => `<i class="${k < s.ch ? 'f' : ''}"></i>`).join('')}</div><div class="tc">${s.full ? 'VOLL, FÖRDERUNG STEHT' : s.ch + ' VON 10 TRUHEN'}</div></div>
        <span class="ra"><button class="u2-b ${s.full ? 'act' : 'line'} sm" data-a="collect" data-id="${s.id}" ${s.ch ? '' : 'disabled'}>Abholen</button><button class="u2-b line sm" data-a="up" data-id="${s.id}" title="Stufe ${s.lvl + 1}" ${s.up == null ? 'disabled' : ''}>${s.up == null ? 'Max' : '↑ ' + de(s.up)}</button></span></div>`
        : `<div class="row u2-slot empty"><span class="n">${rom(s.i)}</span><span></span><span class="nm"><i>Platz frei</i></span><span class="mono">WARTET AUF EINEN PLANETEN</span><span class="ra"><button class="u2-b act sm" data-a="place" data-id="${s.id}">Planet setzen</button></span></div>`).join('')
        + `<div class="row lock"><span class="n">${rom(m.slots.length)}</span><span></span><span class="nm"><i>Versiegelt</i></span><span class="mono">KOSTET ${m.nextCost} SCHLÜSSEL</span><span class="ra"><button class="u2-b line sm" data-a="unlock">Aufschließen</button></span></div>`;
      const ch = RAR.filter((r) => m.chests[r]).map((r) => `<div>${m.chests[r]}<small><i style="background:${RCOL[r]}"></i>${RL(r)}</small></div>`).join('') || '<p class="mute">Noch keine Truhen. Hol sie an den Plätzen ab.</p>';
      return `<main class="grid"><section class="plate"><div class="lbl mono"><span>TAFEL · NÄCHSTES SIGNAL</span><span>${m.S.online ? 'ONLINE' : 'OFFLINE'}</span></div>
        <figure><span class="sil"></span></figure><h2>${m.sig ? 'Ein Signal<i> wartet</i>' : 'Unbekannt<i>, noch unterwegs</i>'}</h2><p class="mute">${m.sig ? m.sig + (m.sig > 1 ? ' Signale liegen' : ' Signal liegt') + ' bereit. Jede volle Stunde online kommt eins.' : 'Jede volle Stunde online kommt ein Signal mit einem Planeten.'}</p>
        <div class="cd"><div><div class="mono mute">NÄCHSTES IN</div><div class="t" data-t="drop">${mmss(m.dropLeft)}</div></div><button class="u2-b act" data-a="signal" ${m.sig ? '' : 'disabled'}>Signal öffnen <kbd>Enter</kbd></button></div></section>
        <section class="log"><h3><span>Förderplätze · ${m.slots.length} von ${RULES.SLOT_CAP}</span><button class="u2-b line sm" data-a="collectAll">Alles abholen</button></h3><div class="rows">${rows}</div>
        <div class="foot"><div><h3>Truhen im Inventar</h3><div class="chests u2-chests">${ch}</div><button class="u2-b act" data-a="openAll" ${m.nch ? '' : 'disabled'}>Alle öffnen <kbd>A</kbd></button></div>
        <div><h3>Lager</h3><p class="mute" style="margin:8px 0 12px">${m.free.length} ${m.free.length === 1 ? 'Planet' : 'Planeten'} ohne Platz. Verbrennen bringt Staub und vielleicht einen Schlüssel.</p><button class="u2-b line" data-a="view" data-v="inv">Zum Inventar</button></div></div></section></main>${pick ? this.picker(m) : ''}`;
    },
    inv(m) {
      const all = m.S.items.filter((x) => x.t === 'planet');
      const used = new Map(m.slots.filter((s) => s.it).map((s) => [s.it.id, s]));
      return `<main class="inv"><h3><span>Inventar · ${all.length} Planeten</span><span class="mono mute">${m.nch} Truhen · ${m.key} Schlüssel</span></h3><div class="cards">${all.map((it) => { const s = used.get(it.id); return `<div class="pc">${img(it, 'pi')}<div class="nm">${RL(it.rarity)} Nr. ${ser(it)}</div><div class="mono mute">${s ? 'PLATZ ' + rom(s.i) : it.lock === 'start' ? 'ERINNERUNG' : 'FREI'}</div><div class="u2-row">${s ? `<button class="u2-b line sm" data-a="take" data-id="${s.id}">Vom Platz</button>` : `<button class="u2-b line sm" data-a="burn" data-id="${it.id}">Verbrennen</button>${it.lock ? '' : `<button class="u2-b line sm" data-a="sell" data-id="${it.id}">Verkaufen</button>`}`}</div></div>`; }).join('')}</div></main>`;
    },
    picker(m) {
      return `<div class="u2-pick"><div class="u2-dlg wide"><h3>Welcher Planet auf diesen Platz?</h3>${m.free.length ? `<div class="plist">${m.free.map((it) => `<button class="pp" data-a="put" data-id="${it.id}">${img(it, 'pi')}<span>${RL(it.rarity)} Nr. ${ser(it)}<small>${dd(RULES.DUST_H[it.rarity])} Staub/h</small></span></button>`).join('')}</div>` : '<p>Du hast keinen freien Planeten. Öffne ein Signal.</p>'}<div class="u2-row"><button class="u2-b ghost" data-a="cancel">Abbrechen</button></div></div></div>`;
    },
    chest(rows, by, r) {
      return `<div class="u2-dlg bill"><div class="mono mute">ABRECHNUNG · ${r.n} ${r.n > 1 ? 'TRUHEN' : 'TRUHE'} GEÖFFNET</div><h2>Sternenstaub</h2><table>${rows.map((k) => `<tr><td>${by[k].n} × ${RL(k)}-Truhe</td><td>+ ${de(by[k].s)}</td></tr>`).join('')}<tr class="sum"><td>Summe</td><td data-count="${r.staub}">+ 0</td></tr></table><div class="mono mute" style="margin-top:10px">NEUER STAND ${de(Game.S.bag.staub)}</div><div class="u2-row"><button class="u2-b act" data-a="closeOv">Weiter <kbd>Enter</kbd></button></div></div>`;
    },
  };
  DES.knete = {
    fonts: 'family=Lilita+One&family=Nunito:wght@600;800;900',
    main(m) {
      const tabs = [['station', 'Werkbank'], ['inv', 'Regal']].map(([k, n]) => `<button class="tab ${view === k ? 'on' : ''}" data-a="view" data-v="${k}">${n}</button>`).join('') + '<button class="tab" data-a="graves">Friedhof</button><button class="tab" data-a="market">Markt</button>';
      return `<div class="ktop"><span class="logo">PLANETEN!</span><span class="pill u2-staub"><i style="background:#ffc23a">✦</i>${de(m.staub)}</span><span class="pill"><i style="background:#2ec4b6">⚿</i>${m.key}</span><nav class="tabs">${tabs}</nav></div>` + body(this, m);
    },
    station(m) {
      const slots = m.slots.map((s) => s.it ? `<div class="slot u2-slot ${s.full ? 'full' : ''}" style="--rc:${RCOL[s.it.rarity]}">${img(s.it, 'pl')}<div class="pile">${'<i></i>'.repeat(s.ch)}</div><span class="cnt">${s.ch}/10</span>
        <div class="ped"><span><b>${RL(s.it.rarity)}</b><small>#${ser(s.it)} · ${dd(s.st.dustH)}/h</small></span><button class="lv" data-a="up" data-id="${s.id}" title="${s.up == null ? 'Maximum' : 'Aufrüsten für ' + de(s.up) + ' Staub'}">Lv ${s.lvl}${s.up == null ? '' : ' ↑'}</button></div>
        <button class="grab" data-a="collect" data-id="${s.id}" ${s.ch ? '' : 'disabled'}>${s.full ? 'Voll! Abholen' : s.ch ? 'Abholen' : 'in ' + hm(s.next)}</button></div>`
        : `<div class="slot empty"><div class="q">+</div><div class="ped"><span><b>Freier Sockel</b><small>wartet auf Planet</small></span><button class="u2-b s y" data-a="place" data-id="${s.id}">Setzen</button></div></div>`).join('')
        + `<div class="slot lock"><div class="q">?</div><div class="ped"><span><b>Neuer Sockel</b><small>${m.nextCost} Schlüssel</small></span><button class="u2-b s y" data-a="unlock">Öffnen</button></div></div>`;
      const ch = RAR.map((r) => `<div class="chest ${m.chests[r] ? '' : 'none'}" style="--rc:${RCOL[r]}"><div class="bx"></div><b>×${m.chests[r]}</b><small>${RL(r)}</small></div>`).join('');
      return `<div class="kstage"><section class="bench"><h2>Deine Förder-Sockel <span class="sm">· ${m.slots.length} von ${RULES.SLOT_CAP}</span><button class="u2-b s y" style="float:right" data-a="collectAll">Alles abholen</button></h2><div class="slots">${slots}</div></section>
        <aside class="kside"><div class="card sig">${m.sig ? `<span class="badge">${m.sig}</span>` : ''}<h3>${m.sig ? 'Signal da!' : 'Nächstes Signal'}</h3><div class="big" data-t="drop">${mmss(m.dropLeft)}</div><div class="sm2">${m.sig ? 'Knack es auf!' : 'bis zum nächsten · nur online'}</div><button class="u2-b" data-a="signal" ${m.sig ? '' : 'disabled'}>Aufknacken! <span class="k">Enter</span></button></div>
        <div class="card"><h3>Truhen-Stapel</h3><div class="chests u2-chests">${ch}</div><button class="u2-b y wide" data-a="openAll" ${m.nch ? '' : 'disabled'}>Alle aufmachen</button></div></aside></div>${pick ? DES.atlas.picker(m) : ''}`;
    },
    inv(m) {
      const all = m.S.items.filter((x) => x.t === 'planet'), used = new Map(m.slots.filter((s) => s.it).map((s) => [s.it.id, s]));
      return `<div class="regal">${all.map((it) => { const s = used.get(it.id); return `<div class="rc" style="--rc:${RCOL[it.rarity]}">${img(it, 'pl')}<div class="ped"><span><b>${RL(it.rarity)}</b><small>#${ser(it)}${s ? ' · Sockel ' + (s.i + 1) : ''}</small></span></div><div class="u2-row">${s ? `<button class="u2-b s y" data-a="take" data-id="${s.id}">Runter</button>` : `<button class="u2-b s" data-a="burn" data-id="${it.id}">Verbrennen</button>${it.lock ? '' : `<button class="u2-b s y" data-a="sell" data-id="${it.id}">Verkaufen</button>`}`}</div></div>`; }).join('')}</div>`;
    },
    chest(rows, by, r) {
      return `<div class="kpop"><div class="boxes">${rows.map((k, i) => `<div class="ob" style="--rc:${RCOL[k]};--i:${i}"><div class="lid"></div><div class="bdy"><span class="plus">+${de(by[k].s)}</span></div><small>${by[k].n} ${RL(k)}</small></div>`).join('')}</div><div class="tot"><span data-count="${r.staub}">+0</span> ✦</div><div class="sm2">Staub jetzt ${de(Game.S.bag.staub)}</div><button class="u2-b" data-a="closeOv">Juhu, weiter!</button></div>`;
    },
  };

  // ---------- C · FUNKRAUM: Bernstein-Terminal, Tastatur zuerst ----------
  let sel = 0;
  const p2 = (n) => String(n).padStart(2, '0');
  const rbar = (r) => { const k = RAR.indexOf(r) + 1; return '█'.repeat(k) + `<span class="e">${'█'.repeat(Math.max(0, 5 - k))}</span>`; };
  const selSlot = (m) => m.slots[Math.min(sel, m.slots.length - 1)];
  DES.funk = {
    fonts: 'family=VT323&family=IBM+Plex+Mono:wght@400;500;600',
    main(m) {
      const t = [['station', '1', 'KANÄLE'], ['inv', '2', 'LAGER']].map(([k, n, l]) => `<a data-a="view" data-v="${k}" class="${view === k ? 'on' : ''}"><kbd>${n}</kbd>${l}</a>`).join('') + '<a data-a="graves"><kbd>3</kbd>FRIEDHOF</a><a data-a="market"><kbd>4</kbd>MARKT</a>';
      return `<div class="fhead"><span class="vt">PLANETEN//FUNK</span><span>STAUB <b class="u2-staub">${de(m.staub)}</b></span><span>SCHLÜSSEL <b>${m.key}</b></span><span>FÖRDERUNG <b>${dd(m.dustH)}</b>/H</span><nav>${t}</nav></div>` + body(this, m);
    },
    station(m) {
      const rows = m.slots.map((s, i) => s.it ? `<div class="strip u2-slot ${i === sel ? 'sel' : ''} ${s.full ? 'full' : ''}" data-a="sel" data-i="${i}"><span class="no">${p2(i + 1)}</span>${img(s.it, 'fi')}<span class="nm">${RL(s.it.rarity).toUpperCase()} #${ser(s.it)}<small>LV ${s.lvl} · ${dd(s.st.dustH)} STAUB/H</small></span>
        <div><div class="fbar">[${'█'.repeat(s.ch)}<span class="e">${'░'.repeat(Math.max(0, 10 - s.ch))}</span>]</div><div class="st">${s.full ? '!! VOLL – FÖRDERUNG STEHT' : 'NÄCHSTE IN ' + hm(s.next).toUpperCase()}</div></div>
        <span class="acts"><button class="fb ${s.ch ? 'pri' : ''}" data-a="collect" data-id="${s.id}" ${s.ch ? '' : 'disabled'}>[ABHOLEN]</button><button class="fb" data-a="up" data-id="${s.id}" ${s.up == null ? 'disabled' : ''}>${s.up == null ? '[MAX]' : '[LV↑ ' + de(s.up) + ']'}</button></span></div>`
        : `<div class="strip u2-slot empty ${i === sel ? 'sel' : ''}" data-a="sel" data-i="${i}"><span class="no">${p2(i + 1)}</span><span class="dots">· · ·</span><span class="nm">KANAL FREI<small>KEIN SENDER ZUGEWIESEN</small></span><span></span><span class="acts"><button class="fb pri" data-a="place" data-id="${s.id}">[PLANET SETZEN]</button></span></div>`).join('')
        + `<div class="strip lock"><span class="no">${p2(m.slots.length + 1)}</span><span class="dots">· · ·</span><span class="nm">KANAL GESPERRT<small>BENÖTIGT ${m.nextCost} SCHLÜSSEL</small></span><span></span><span class="acts"><button class="fb" data-a="unlock">[AUFSCHLIESSEN]</button></span></div>`;
      const ch = RAR.map((r) => `<tr class="${m.chests[r] ? '' : 'off'}"><td>${RL(r).toUpperCase()}-TRUHE</td><td>×${m.chests[r]}</td></tr>`).join('');
      return `<div class="fwrap"><section class="fch"><h2>&gt; FÖRDERKANÄLE [${p2(m.slots.length)}/${RULES.SLOT_CAP}] · MAX 10 TRUHEN JE KANAL <button class="fb" data-a="collectAll">[ALLES ABHOLEN · E]</button></h2><div class="rows">${rows}</div>
        <div class="hint">&gt; ↑↓ KANAL WÄHLEN · C ABHOLEN · L AUFRÜSTEN · E ALLES · A TRUHEN <span class="cur"></span></div></section>
        <aside class="fr"><div class="box"><h3><span>EINGEHENDES SIGNAL</span><span class="${m.sig ? 'hot' : ''}">${m.sig ? '● ' + m.sig + ' WARTET' : '○ KEIN EMPFANG'}</span></h3><div class="wave ${m.sig ? 'on' : ''}">${'<i></i>'.repeat(40)}</div>
        <div class="cdrow"><div><div class="st">${m.S.online ? 'NÄCHSTES IN' : 'OFFLINE'}</div><div class="cd" data-t="drop">${mmss(m.dropLeft)}</div></div><button class="fb pri big" data-a="signal" ${m.sig ? '' : 'disabled'}>[ENTSCHLÜSSELN ⏎]</button></div></div>
        <div class="box"><h3><span>TRUHEN IM LAGER</span><span>${m.nch} STK</span></h3><table class="tbl u2-chests">${ch}</table><button class="fb pri wide" data-a="openAll" ${m.nch ? '' : 'disabled'}>[ALLE ÖFFNEN · A]</button></div></aside></div>${pick ? DES.atlas.picker(m) : ''}`;
    },
    inv(m) {
      const all = m.S.items.filter((x) => x.t === 'planet'), used = new Map(m.slots.filter((s) => s.it).map((s) => [s.it.id, s]));
      return `<section class="fch finv"><h2>&gt; LAGER · ${all.length} OBJEKTE</h2>${all.map((it, i) => { const s = used.get(it.id); return `<div class="strip"><span class="no">${p2(i + 1)}</span>${img(it, 'fi')}<span class="nm">${RL(it.rarity).toUpperCase()} #${ser(it)}<small>${s ? 'AUF KANAL ' + p2(s.i + 1) : it.lock === 'start' ? 'ERSTER PLANET · GEBUNDEN' : it.lock === 'burn' ? 'ÜBUNGSOBJEKT' : 'FREI'}</small></span><span class="fbar">${rbar(it.rarity)}</span><span class="acts">${s ? `<button class="fb" data-a="take" data-id="${s.id}">[VOM KANAL]</button>` : `<button class="fb" data-a="burn" data-id="${it.id}">[VERBRENNEN]</button>${it.lock ? '' : `<button class="fb" data-a="sell" data-id="${it.id}">[VERKAUFEN]</button>`}`}</span></div>`; }).join('')}</section>`;
    },
    chest(rows, by, r) {
      const L = rows.map((k, i) => `<div style="--i:${i + 1}">&gt; ${(RL(k).toUpperCase() + ' ×' + p2(by[k].n) + ' ').padEnd(22, '.')} <b>+${de(by[k].s)}</b></div>`).join('');
      return `<div class="flog"><div style="--i:0">&gt; ÖFFNE ${r.n} ${r.n > 1 ? 'TRUHEN' : 'TRUHE'} ...</div>${L}<div style="--i:${rows.length + 1}">&gt; ─────────────────────────</div><div class="sum" style="--i:${rows.length + 2}">&gt; SUMME ............. <b data-count="${r.staub}">+0</b></div><div style="--i:${rows.length + 3}">&gt; NEUER STAND ${de(Game.S.bag.staub)} <span class="cur"></span></div><button class="fb pri big" data-a="closeOv" style="--i:${rows.length + 3}">[WEITER ⏎]</button></div>`;
    },
    keys(e) {
      if (pick) return false;
      const m = M(), n = m.slots.length; if (!n) return false;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { sel = (sel + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; sfx('tick'); render(); const el = root.querySelector('.strip.sel'); if (el) el.scrollIntoView({ block: 'nearest' }); return true; }
      const s = selSlot(m);
      if (e.key === 'c' || e.key === 'C') { if (s.it) A.collect({ dataset: { id: s.id } }); else A.place({ dataset: { id: s.id } }); return true; }
      if (e.key === 'l' || e.key === 'L') { if (s.it) A.up({ dataset: { id: s.id } }); return true; }
      if (e.key === '1' || e.key === '2') { view = e.key === '1' ? 'station' : 'inv'; fresh(); sfx('tab'); render(); return true; }
      if (e.key === '3') { A.graves(); return true; } if (e.key === '4') { A.market(); return true; }
      return false;
    },
  };

  // ---------- D · COCKPIT: du sitzt im Schiff, Pult mit Röhren-Ziffern ----------
  const nix = (str) => String(str).split('').map((c) => `<span class="${c === '-' ? 'off' : ''}">${c === '-' ? '8' : c}</span>`).join('');
  DES.cockpit = {
    fonts: 'family=Chakra+Petch:wght@400;600;700&family=Share+Tech+Mono',
    main(m) {
      const t = [['station', 'PULT'], ['inv', 'LADERAUM']].map(([k, n]) => `<button class="${view === k ? 'on' : ''}" data-a="view" data-v="${k}">${n}</button>`).join('') + '<button data-a="graves">FRIEDHOF</button><button data-a="market">MARKT</button>';
      return `<div class="cbar"><span class="lbl">STAUB</span><b class="u2-staub">${de(m.staub)}</b><span class="lbl">SCHLÜSSEL</span><b>${m.key}</b><span class="lbl">NÄCHSTES SIGNAL</span><b data-t="drop">${mmss(m.dropLeft)}</b><nav>${t}</nav></div>` + body(this, m);
    },
    station(m) {
      const s = selSlot(m), tgt = s && s.it;
      const win = `<div class="space"><div class="stars"></div>${tgt ? img(s.it, 'big') : '<span class="cghost"></span>'}<div class="reti"></div>
        <div class="hudl">${tgt ? `ZIEL ERFASST · PLATZ ${p2(s.i + 1)}<b>${RL(s.it.rarity).toUpperCase()} #${ser(s.it)}</b>STUFE ${s.lvl} · ${dd(s.st.dustH)} STAUB/H<br>TRUHEN ${p2(s.ch)}/10 · ${s.full ? '<em>VOLL, FÖRDERUNG STEHT</em>' : 'VOLL IN ' + hm(s.tofull).toUpperCase()}` : s ? `PLATZ ${p2(s.i + 1)}<b>KEIN ZIEL</b>PLANET ZUWEISEN, UM ZU FÖRDERN` : ''}</div>
        <div class="hudr">FÖRDERUNG<b>${dd(m.dustH)}</b>STAUB / H<br>PLÄTZE ${p2(m.slots.length)}/${RULES.SLOT_CAP}</div></div><div class="cframe"></div>`;
      const mods = m.slots.map((s, i) => `<div class="mod u2-slot ${i === sel ? 'sel' : ''}" data-a="sel" data-i="${i}"><i class="screw a"></i><i class="screw b"></i><div class="t"><span>PLATZ ${p2(i + 1)}</span><span class="led ${!s.it ? 'o' : s.full ? 'r' : ''}"></span></div>
        <div class="nix">${nix(s.it ? p2(s.ch) : '--')}<span class="sl">/10</span></div><div class="nm">${s.it ? RL(s.it.rarity) + ' · Lv ' + s.lvl : 'leer'}<small>${s.it ? dd(s.st.dustH) + ' Staub/h' : 'kein Planet'}</small></div>
        ${s.it ? `<div class="sws"><button class="sw ${s.full ? 'hot' : ''}" data-a="collect" data-id="${s.id}" ${s.ch ? '' : 'disabled'}>ENTLADEN</button><button class="sw sm" data-a="up" data-id="${s.id}" title="${s.up == null ? 'Maximum' : 'Stufe ' + (s.lvl + 1) + ' für ' + de(s.up) + ' Staub'}" ${s.up == null ? 'disabled' : ''}>▲</button></div>` : `<button class="sw hot" data-a="place" data-id="${s.id}">ZUWEISEN</button>`}</div>`).join('')
        + `<div class="mod lock"><i class="screw a"></i><i class="screw b"></i><div class="t"><span>PLATZ ${p2(m.slots.length + 1)}</span><span class="led o"></span></div><div class="nix">${nix('--')}</div><div class="nm">versiegelt<small>${m.nextCost} Schlüssel</small></div><button class="sw" data-a="unlock">ENTRIEGELN</button></div>`;
      const ch = RAR.map((r) => `<div><b style="color:${RCOL[r]}">${m.chests[r]}</b><small>${RL(r).slice(0, 3).toUpperCase()}</small></div>`).join('');
      return win + `<div class="pult"><div class="mods">${mods}</div><div class="ctl"><div class="row2"><span class="lbl">SIGNAL · ${m.sig ? m.sig + ' WARTET' : 'KEIN EMPFANG'}</span><span class="led ${m.sig ? 'r' : 'o'}"></span></div>
        <button class="bigbtn ${m.sig ? 'live' : ''}" data-a="signal" ${m.sig ? '' : 'disabled'}>SIGNAL<br>ÖFFNEN</button>
        <div class="cht u2-chests">${ch}</div><div class="sws"><button class="sw" data-a="collectAll">ALLES ENTLADEN</button><button class="sw hot" data-a="openAll" ${m.nch ? '' : 'disabled'}>TRUHEN ÖFFNEN</button></div></div></div>${pick ? DES.atlas.picker(m) : ''}`;
    },
    inv(m) {
      const all = m.S.items.filter((x) => x.t === 'planet'), used = new Map(m.slots.filter((s) => s.it).map((s) => [s.it.id, s]));
      return `<div class="hold">${all.map((it) => { const s = used.get(it.id); return `<div class="mod crate" style="--rc:${RCOL[it.rarity]}"><i class="screw a"></i><i class="screw b"></i><div class="t"><span>${RL(it.rarity).toUpperCase()}</span><span>#${ser(it)}</span></div>${img(it, 'ci')}<div class="nm">${s ? 'auf Platz ' + p2(s.i + 1) : it.lock === 'start' ? 'erster Planet' : it.lock === 'burn' ? 'Übungs-Planet' : 'frei im Laderaum'}</div><div class="sws">${s ? `<button class="sw" data-a="take" data-id="${s.id}">ABZIEHEN</button>` : `<button class="sw" data-a="burn" data-id="${it.id}">VERBRENNEN</button>${it.lock ? '' : `<button class="sw" data-a="sell" data-id="${it.id}">VERKAUFEN</button>`}`}</div></div>`; }).join('')}</div>`;
    },
    chest(rows, by, r) {
      return `<div class="cpop"><div class="big8"><span data-count="${r.staub}">+0</span></div><div class="cl">${r.n} ${r.n > 1 ? 'TRUHEN' : 'TRUHE'} ENTLADEN · ${rows.map((k) => by[k].n + ' ' + RL(k).toUpperCase()).join(' · ')}</div><div class="cl">STAUB JETZT ${de(Game.S.bag.staub)}</div><button class="sw hot" data-a="closeOv">QUITTIEREN ⏎</button></div>`;
    },
    keys(e) { return DES.funk.keys.call(this, e); },
  };

  // ---------- E · ZEITBAND: jede Zeile ein Platz, jede Spalte eine Stunde ----------
  const PAST = 8, FUT = 7;
  DES.zeit = {
    fonts: 'family=Instrument+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500',
    main(m) {
      const t = [['station', 'Zeitband'], ['inv', 'Inventar']].map(([k, n]) => `<a data-a="view" data-v="${k}" class="${view === k ? 'on' : ''}">${n}</a>`).join('') + '<a data-a="graves">Friedhof</a><a data-a="market">Steam-Markt</a>';
      return `<div class="zhead"><h1>Planeten</h1><span class="v">Staub<b class="u2-staub">${de(m.staub)}</b></span><span class="v">Schlüssel<b>${m.key}</b></span><span class="v">Förderung<b>${dd(m.dustH)}</b> /h</span><nav>${t}</nav></div>` + body(this, m);
    },
    station(m) {
      const h0 = new Date(Game.now()).getHours();
      const hrs = '<span></span>' + Array.from({ length: PAST + FUT }, (_, i) => `<span class="${i === PAST ? 'nowh' : ''}">${i === PAST ? 'JETZT' : p2((h0 - PAST + 1 + i + 24) % 24) + ':00'}</span>`).join('') + '<span></span>';
      const cells = (fn) => Array.from({ length: PAST + FUT }, (_, i) => `<div class="cell ${i >= PAST ? 'fut' : ''} ${i === PAST ? 'nowc' : ''}">${fn(i)}</div>`).join('');
      let html = `<div class="lane sig"><div class="who"><span class="sigdot">◉</span><span><b>Signale</b><small>${m.sig ? m.sig + ' bereit' : '1 pro Stunde online'}</small></span></div>${cells((i) => i < PAST ? (i >= PAST - Math.min(m.sig, PAST) ? '<i class="ch"></i>' : '') : (m.S.online ? '<i class="ch"></i>' : ''))}<div class="la"><button class="zb act sm" data-a="signal" ${m.sig ? '' : 'disabled'}>Öffnen</button></div></div>`;
      html += m.slots.map((s) => {
        if (!s.it) return `<div class="lane u2-slot empty"><div class="who"><span class="hole"></span><span><b>Platz ${s.i + 1} frei</b><small>kein Planet</small></span></div><div class="span">Hier entsteht eine Zeile, sobald ein Planet sitzt.</div><div class="la"><button class="zb act sm" data-a="place" data-id="${s.id}">Planet setzen</button></div></div>`;
        const per = Math.max(1, Math.round(60 / Math.max(1, (s.next || 60))));
        return `<div class="lane u2-slot ${s.full ? 'full' : ''}" style="--rc:${RCOL[s.it.rarity]}"><div class="who">${img(s.it, 'zi')}<span><b>${RL(s.it.rarity)} #${ser(s.it)}</b><small>Lv ${s.lvl} · ${dd(s.st.dustH)}/h · ${s.ch}/10</small></span></div>${cells((i) => {
          if (i < PAST) return i >= PAST - s.ch ? '<i class="ch"></i>' : (s.ch > PAST && i === 0 ? '<i class="ch more">+' + (s.ch - PAST + 1) + '</i>' : '');
          const k = i - PAST; return s.ch + k + 1 <= 10 ? '<i class="ch"></i>' : (s.ch + k === 10 ? '<span class="stop">VOLL</span>' : '');
        })}<div class="la"><button class="zb ${s.full ? 'act' : 'gh'} sm" data-a="collect" data-id="${s.id}" ${s.ch ? '' : 'disabled'}>Abholen</button><button class="zb gh sm" data-a="up" data-id="${s.id}" title="${s.up == null ? 'Maximum' : 'Stufe ' + (s.lvl + 1)}" ${s.up == null ? 'disabled' : ''}>${s.up == null ? 'Max' : '↑ ' + de(s.up)}</button></div></div>`;
      }).join('');
      html += `<div class="lane lock"><div class="who"><span class="hole"></span><span><b>Platz ${m.slots.length + 1}</b><small>${m.nextCost} Schlüssel</small></span></div><div class="span"></div><div class="la"><button class="zb gh sm" data-a="unlock">Aufschließen</button></div></div>`;
      const ch = RAR.map((r) => `<div class="${m.chests[r] ? '' : 'off'}" style="--rc:${RCOL[r]}"><i></i><span><b>${m.chests[r]}</b> <span class="mono">${RL(r)}</span></span></div>`).join('');
      return `<div class="band"><div class="hours mono">${hrs}</div><div class="lanes">${html}</div><div class="mono mute leg">Links der grünen Linie ist gefördert und wartet aufs Abholen, rechts ist Vorschau. Bei 10 Truhen steht ein Platz still. Nächstes Signal in <b data-t="drop">${mmss(m.dropLeft)}</b>.</div></div>
        <div class="zfoot"><div><div class="mono mute">TRUHEN IM INVENTAR · ${m.nch}</div><div class="zch u2-chests">${ch}</div></div>
        <div class="zbtns"><button class="zb gh" data-a="collectAll">Alles abholen <kbd>E</kbd></button><button class="zb gh" data-a="openAll" ${m.nch ? '' : 'disabled'}>Truhen öffnen <kbd>A</kbd></button><button class="zb act" data-a="signal" ${m.sig ? '' : 'disabled'}>Signal öffnen <kbd>⏎</kbd></button></div></div>${pick ? DES.atlas.picker(m) : ''}`;
    },
    inv(m) {
      const all = m.S.items.filter((x) => x.t === 'planet'), used = new Map(m.slots.filter((s) => s.it).map((s) => [s.it.id, s]));
      return `<div class="zinv">${all.map((it) => { const s = used.get(it.id); return `<div class="zc" style="--rc:${RCOL[it.rarity]}">${img(it, 'zp')}<div><div class="mono mute">${RL(it.rarity).toUpperCase()} · ${dd(RULES.DUST_H[it.rarity])} STAUB/H</div><b>#${ser(it)}</b><div class="mute">${s ? 'Zeile ' + (s.i + 1) : it.lock === 'start' ? 'Erster Planet' : it.lock === 'burn' ? 'Übungs-Planet' : 'ohne Zeile'}</div><div class="u2-row">${s ? `<button class="zb gh sm" data-a="take" data-id="${s.id}">Aus dem Band</button>` : `<button class="zb gh sm" data-a="burn" data-id="${it.id}">Verbrennen</button>${it.lock ? '' : `<button class="zb gh sm" data-a="sell" data-id="${it.id}">Verkaufen</button>`}`}</div></div></div>`; }).join('')}</div>`;
    },
    chest(rows, by, r) {
      return `<div class="zsum"><div class="mono mute">${r.n} ${r.n > 1 ? 'TRUHEN' : 'TRUHE'} GEÖFFNET</div><div class="zsr">${rows.map((k, i) => `<span style="--rc:${RCOL[k]};--i:${i}"><i></i>${by[k].n} ${RL(k)} <b>+${de(by[k].s)}</b></span>`).join('')}</div><b class="tot" data-count="${r.staub}">+0</b><div class="sub">Staub · neuer Stand ${de(Game.S.bag.staub)}</div><button class="zb act" data-a="closeOv">Weiter <kbd>⏎</kbd></button></div>`;
    },
  };

  // ---------- F · STERNKARTE: Plätze als Umlaufbahnen um deine Station ----------
  const GOLD = 137.5;
  DES.orbit = {
    fonts: 'family=Space+Grotesk:wght@400;500;700&family=Space+Mono',
    main(m) {
      const t = [['station', 'System'], ['inv', 'Hangar']].map(([k, n]) => `<a data-a="view" data-v="${k}" class="${view === k ? 'on' : ''}">${n}</a>`).join('') + '<a data-a="graves">Friedhof</a><a data-a="market">Markt</a>';
      return `<div class="ohead"><b class="oname">◎ Heimatsystem</b><span>Staub <em class="u2-staub">${de(m.staub)}</em></span><span>Schlüssel <em>${m.key}</em></span><span>Förderung <em>${dd(m.dustH)}</em>/h</span><nav>${t}</nav></div>` + body(this, m);
    },
    station(m) {
      const n = m.slots.length, maxR = 46, minR = 12, step = n > 1 ? (maxR - minR) / (n - 1) : 0;
      const s = selSlot(m);
      const rings = m.slots.map((x, i) => {
        const r = minR + step * i, a = (i * GOLD) % 360, dur = 90 + i * 40;
        const moons = Array.from({ length: x.ch }, (_, k) => `<i style="--k:${k}"></i>`).join('');
        return `<div class="ring ${i === sel ? 'sel' : ''} ${x.full ? 'full' : ''}" style="--r:${r.toFixed(1)};--a:${a}deg;--dur:${dur}s"><div class="arm"><button class="body ${x.it ? '' : 'void'}" data-a="sel" data-i="${i}" title="Platz ${i + 1}" style="--rc:${x.it ? RCOL[x.it.rarity] : '#556'}">${x.it ? img(x.it, 'oi') : '+'}<span class="moons">${moons}</span></button></div></div>`;
      }).join('');
      let det = '';
      if (s) det = s.it ? `<div class="okick">BAHN ${s.i + 1} · ${RL(s.it.rarity).toUpperCase()}</div><h2>#${ser(s.it)}</h2><div class="ostat"><div><b>${dd(s.st.dustH)}</b>Staub/h</div><div><b>${s.ch}/10</b>Monde</div><div><b>${s.lvl}</b>Stufe</div></div><p class="omut">${s.full ? 'Voll. Die Bahn steht, bis du abholst.' : 'Nächster Mond in ' + hm(s.next) + ', voll in ' + hm(s.tofull) + '.'}</p><div class="u2-row"><button class="ob pri" data-a="collect" data-id="${s.id}" ${s.ch ? '' : 'disabled'}>Monde einholen</button><button class="ob" data-a="up" data-id="${s.id}" ${s.up == null ? 'disabled' : ''}>${s.up == null ? 'Max' : 'Bahn ↑ ' + de(s.up)}</button></div>`
        : `<div class="okick">BAHN ${s.i + 1}</div><h2>Leere Bahn</h2><p class="omut">Setz einen Planeten, dann kreisen hier Monde: jede Truhe ein Mond.</p><div class="u2-row"><button class="ob pri" data-a="place" data-id="${s.id}">Planet setzen</button></div>`;
      const ch = RAR.map((r) => `<span class="${m.chests[r] ? '' : 'off'}" style="--rc:${RCOL[r]}"><i></i>${m.chests[r]}</span>`).join('');
      return `<div class="osys"><div class="sky"><div class="core"><span>STATION</span></div>${rings}<div class="ohint">← → Bahn wählen · C einholen · L aufrüsten</div></div>
        <aside class="opan"><div class="ocard">${det}</div>
        <div class="ocard"><div class="okick">SIGNAL ${m.sig ? '· ' + m.sig + ' IM ANFLUG' : '· UNTERWEGS'}</div><div class="ocd" data-t="drop">${mmss(m.dropLeft)}</div><button class="ob pri wide" data-a="signal" ${m.sig ? '' : 'disabled'}>Signal einfangen ⏎</button></div>
        <div class="ocard"><div class="okick">TRUHEN · ${m.nch}</div><div class="och u2-chests">${ch}</div><div class="u2-row"><button class="ob" data-a="collectAll">Alle einholen E</button><button class="ob pri" data-a="openAll" ${m.nch ? '' : 'disabled'}>Öffnen A</button></div></div>
        ${(() => { const fe = m.slots.filter((x) => !x.it); return fe.length && s && s.it ? `<div class="ocard"><div class="okick">${fe.length} ${fe.length > 1 ? 'FREIE BAHNEN' : 'FREIE BAHN'}</div><button class="ob wide" data-a="place" data-id="${fe[0].id}">Planet in Bahn ${fe[0].i + 1} setzen</button></div>` : ''; })()}
        <div class="ocard lockc"><div class="okick">NEUE BAHN · ${m.nextCost} SCHLÜSSEL</div><button class="ob wide" data-a="unlock">Bahn erschließen</button></div></aside></div>${pick ? DES.atlas.picker(m) : ''}`;
    },
    inv(m) {
      const all = m.S.items.filter((x) => x.t === 'planet'), used = new Map(m.slots.filter((s) => s.it).map((s) => [s.it.id, s]));
      return `<div class="ohang">${all.map((it) => { const s = used.get(it.id); return `<div class="oh" style="--rc:${RCOL[it.rarity]}">${img(it, 'ohi')}<div class="okick">${RL(it.rarity).toUpperCase()}</div><b>#${ser(it)}</b><div class="omut">${s ? 'Bahn ' + (s.i + 1) : it.lock === 'start' ? 'Heimatplanet' : it.lock === 'burn' ? 'Übungs-Planet' : 'im Hangar'}</div><div class="u2-row">${s ? `<button class="ob" data-a="take" data-id="${s.id}">Aus der Bahn</button>` : `<button class="ob" data-a="burn" data-id="${it.id}">Verbrennen</button>${it.lock ? '' : `<button class="ob" data-a="sell" data-id="${it.id}">Verkaufen</button>`}`}</div></div>`; }).join('')}</div>`;
    },
    chest(rows, by, r) {
      return `<div class="opop"><div class="burst">${rows.map((k, i) => Array.from({ length: Math.min(by[k].n, 12) }, (_, j) => `<i style="--rc:${RCOL[k]};--a:${(i * 97 + j * 31) % 360}deg;--d:${(j * 0.04).toFixed(2)}s"></i>`).join('')).join('')}<b data-count="${r.staub}">+0</b></div><div class="okick">${r.n} ${r.n > 1 ? 'MONDE' : 'MOND'} EINGESCHMOLZEN · ${rows.map((k) => by[k].n + ' ' + RL(k)).join(' · ')}</div><div class="omut">Staub jetzt ${de(Game.S.bag.staub)}</div><button class="ob pri" data-a="closeOv">Weiter ⏎</button></div>`;
    },
    keys(e) { if (e.key === 'ArrowRight') e = { key: 'ArrowDown' }; else if (e.key === 'ArrowLeft') e = { key: 'ArrowUp' }; return DES.funk.keys(e); },
  };

  // ---------- G · KARTENTISCH: Plätze als ausgelegte Karten, Truhen als Packs ----------
  DES.tisch = {
    fonts: 'family=Alegreya+Sans+SC:wght@500;800&family=Alegreya+Sans:wght@500;700;800',
    main(m) {
      const t = [['station', 'Tisch'], ['inv', 'Sammlung']].map(([k, n]) => `<button class="tt ${view === k ? 'on' : ''}" data-a="view" data-v="${k}">${n}</button>`).join('') + '<button class="tt" data-a="graves">Friedhof</button><button class="tt" data-a="market">Markt</button>';
      return `<div class="thead"><span class="tlogo">Planeten</span><span class="chip g"><i></i><b class="u2-staub">${de(m.staub)}</b> Staub</span><span class="chip k"><i></i><b>${m.key}</b> Schlüssel</span><nav>${t}</nav></div>` + body(this, m);
    },
    card(it, inner, cls) {
      return `<div class="pcard ${cls || ''}" style="--rc:${RCOL[it.rarity]}"><div class="cor">${RL(it.rarity).slice(0, 1)}<small>${dd(RULES.DUST_H[it.rarity])}</small></div><div class="art">${img(it, 'ti')}</div><div class="cnm">${RL(it.rarity)}<small>Nr. ${ser(it)}</small></div>${inner || ''}</div>`;
    },
    station(m) {
      const cards = m.slots.map((s, i) => s.it ? `<div class="spot u2-slot ${s.full ? 'full' : ''}" style="--i:${i}">${this.card(s.it, `<div class="tok">${Array.from({ length: 10 }, (_, k) => `<i class="${k < s.ch ? 'f' : ''}"></i>`).join('')}</div><div class="cft">Lv ${s.lvl} · ${s.full ? 'voll!' : 'nächste in ' + hm(s.next)}</div>`, s.full ? 'glow' : '')}<div class="sb"><button class="tb y" data-a="collect" data-id="${s.id}" ${s.ch ? '' : 'disabled'}>Einsammeln ${s.ch ? '(' + s.ch + ')' : ''}</button><button class="tb" data-a="up" data-id="${s.id}" title="Aufwerten" ${s.up == null ? 'disabled' : ''}>${s.up == null ? 'Max' : '★ ' + de(s.up)}</button></div></div>`
        : `<div class="spot empty" style="--i:${i}"><div class="pcard hole"><span>Karte<br>ausspielen</span></div><div class="sb"><button class="tb y" data-a="place" data-id="${s.id}">Ausspielen</button></div></div>`).join('')
        + `<div class="spot lockd"><div class="pcard back"><span>${m.nextCost} ⚿</span></div><div class="sb"><button class="tb" data-a="unlock">Feld öffnen</button></div></div>`;
      const packs = RAR.filter((r) => m.chests[r]).map((r, i) => `<div class="pack" style="--rc:${RCOL[r]};--i:${i}"><span>${RL(r)}</span><b>×${m.chests[r]}</b></div>`).join('') || '<div class="none">Noch keine Packs. Sammle sie auf dem Tisch ein.</div>';
      return `<div class="felt"><div class="table">${cards}</div>
        <aside class="deck"><div class="dk ${m.sig ? 'live' : ''}"><div class="dkst">${'<i></i>'.repeat(Math.min(5, Math.max(1, m.sig)))}</div><div class="dkl">${m.sig ? m.sig + ' Signal' + (m.sig > 1 ? 'e' : '') + ' im Stapel' : 'Stapel leer'}</div><button class="tb y big" data-a="signal" ${m.sig ? '' : 'disabled'}>Karte ziehen ⏎</button><div class="dkt">neue Karte in <b data-t="drop">${mmss(m.dropLeft)}</b></div></div></aside></div>
        <div class="hand"><div class="hl">Deine Packs · ${m.nch}</div><div class="packs u2-chests">${packs}</div><div class="hb"><button class="tb" data-a="collectAll">Alles einsammeln E</button><button class="tb y" data-a="openAll" ${m.nch ? '' : 'disabled'}>Packs aufreißen A</button></div></div>${pick ? DES.atlas.picker(m) : ''}`;
    },
    inv(m) {
      const all = m.S.items.filter((x) => x.t === 'planet'), used = new Map(m.slots.filter((s) => s.it).map((s) => [s.it.id, s]));
      return `<div class="felt album">${all.map((it) => { const s = used.get(it.id); return `<div class="spot">${this.card(it, `<div class="cft">${s ? 'liegt auf Feld ' + (s.i + 1) : it.lock === 'start' ? 'Startkarte' : it.lock === 'burn' ? 'Übungskarte' : 'auf der Hand'}</div>`)}<div class="sb">${s ? `<button class="tb" data-a="take" data-id="${s.id}">Zurücknehmen</button>` : `<button class="tb" data-a="burn" data-id="${it.id}">Verbrennen</button>${it.lock ? '' : `<button class="tb" data-a="sell" data-id="${it.id}">Verkaufen</button>`}`}</div></div>`; }).join('')}</div>`;
    },
    chest(rows, by, r) {
      return `<div class="tpop"><div class="fan">${rows.map((k, i) => `<div class="rev" style="--rc:${RCOL[k]};--i:${i};--n:${rows.length}"><div class="in"><div class="fr"><span>${RL(k)}</span></div><div class="bk"><small>${by[k].n} ${by[k].n > 1 ? 'Packs' : 'Pack'}</small><b>+${de(by[k].s)}</b><small>Staub</small></div></div></div>`).join('')}</div><div class="tsum"><b data-count="${r.staub}">+0</b> Staub</div><div class="tsub">Neuer Stand ${de(Game.S.bag.staub)}</div><button class="tb y big" data-a="closeOv">Einstecken ⏎</button></div>`;
    },
  };

  // ---------- H · DIORAMA: Werkstatt-Regal mit Fördertürmen aus Messing ----------
  DES.regal = {
    fonts: 'family=Bitter:wght@400;600;800&family=Caveat:wght@600;700',
    main(m) {
      const t = [['station', 'Werkstatt'], ['inv', 'Vitrine']].map(([k, n]) => `<a data-a="view" data-v="${k}" class="${view === k ? 'on' : ''}">${n}</a>`).join('') + '<a data-a="graves">Friedhof</a><a data-a="market">Markt</a>';
      return `<div class="rhead"><span class="rplate">PLANETEN-WERKSTATT</span><span class="rjar"><i></i><b class="u2-staub">${de(m.staub)}</b><small>Staub</small></span><span class="rjar k"><i></i><b>${m.key}</b><small>Schlüssel</small></span><nav>${t}</nav></div>` + body(this, m);
    },
    station(m) {
      const towers = m.slots.map((s, i) => s.it ? `<div class="tw u2-slot ${s.full ? 'full' : ''}" style="--rc:${RCOL[s.it.rarity]};--i:${i}"><div class="dome">${img(s.it, 'ri')}</div><div class="mast"><span class="gauge"><i style="height:${s.ch * 10}%"></i></span></div><div class="crates">${Array.from({ length: s.ch }, (_, k) => `<i style="--k:${k}"></i>`).join('')}</div><div class="tag"><b>${RL(s.it.rarity)} #${ser(s.it)}</b><span>${s.full ? 'voll, steht still!' : dd(s.st.dustH) + '/h · Stufe ' + s.lvl}</span></div><div class="rbtns"><button class="rb br" data-a="collect" data-id="${s.id}" ${s.ch ? '' : 'disabled'}>Abholen${s.ch ? ' · ' + s.ch : ''}</button><button class="rb" data-a="up" data-id="${s.id}" title="Stufe ${s.lvl + 1}" ${s.up == null ? 'disabled' : ''}>${s.up == null ? 'max' : '⚙ ' + de(s.up)}</button></div></div>`
        : `<div class="tw empty" style="--i:${i}"><div class="dome void">?</div><div class="mast"></div><div class="tag"><b>Turm ${i + 1}</b><span>wartet auf Planet</span></div><div class="rbtns"><button class="rb br" data-a="place" data-id="${s.id}">Planet einsetzen</button></div></div>`).join('')
        + `<div class="tw lockd"><div class="dome void">⚿</div><div class="mast"></div><div class="tag"><b>Neuer Turm</b><span>${m.nextCost} Schlüssel</span></div><div class="rbtns"><button class="rb" data-a="unlock">Bauen</button></div></div>`;
      const ch = RAR.map((r) => `<div class="cr ${m.chests[r] ? '' : 'off'}" style="--rc:${RCOL[r]}"><i></i><b>${m.chests[r]}</b></div>`).join('');
      return `<div class="rroom"><section class="shelf"><div class="shelfin">${towers}</div></section>
        <aside class="bench"><div class="radio ${m.sig ? 'live' : ''}"><div class="dial"><span class="needle"></span></div><div class="rdl">${m.sig ? m.sig + ' Signal' + (m.sig > 1 ? 'e' : '') + ' empfangen' : 'Empfänger lauscht'}</div><div class="rcd" data-t="drop">${mmss(m.dropLeft)}</div><button class="rb br big" data-a="signal" ${m.sig ? '' : 'disabled'}>Signal auspacken ⏎</button></div>
        <div class="pile"><div class="rdl">Truhen-Kiste · ${m.nch}</div><div class="crs u2-chests">${ch}</div><div class="rbtns"><button class="rb" data-a="collectAll">Alle abholen E</button><button class="rb br" data-a="openAll" ${m.nch ? '' : 'disabled'}>Aufbrechen A</button></div></div></aside></div>${pick ? DES.atlas.picker(m) : ''}`;
    },
    inv(m) {
      const all = m.S.items.filter((x) => x.t === 'planet'), used = new Map(m.slots.filter((s) => s.it).map((s) => [s.it.id, s]));
      return `<div class="rroom vit"><div class="shelfin">${all.map((it) => { const s = used.get(it.id); return `<div class="tw" style="--rc:${RCOL[it.rarity]}"><div class="dome">${img(it, 'ri')}</div><div class="tag"><b>${RL(it.rarity)} #${ser(it)}</b><span>${s ? 'in Turm ' + (s.i + 1) : it.lock === 'start' ? 'Erstfund' : it.lock === 'burn' ? 'Übungsstück' : 'in der Vitrine'}</span></div><div class="rbtns">${s ? `<button class="rb" data-a="take" data-id="${s.id}">Ausbauen</button>` : `<button class="rb" data-a="burn" data-id="${it.id}">Verbrennen</button>${it.lock ? '' : `<button class="rb" data-a="sell" data-id="${it.id}">Verkaufen</button>`}`}</div></div>`; }).join('')}</div></div>`;
    },
    chest(rows, by, r) {
      return `<div class="rpop"><div class="lid"></div><div class="box"><div class="coins">${Array.from({ length: Math.min(18, 4 + r.n) }, (_, k) => `<i style="--k:${k};--x:${((k * 37) % 100) - 50}px"></i>`).join('')}</div></div><div class="rnote"><div class="rdl">${rows.map((k) => by[k].n + '× ' + RL(k)).join(', ')}</div><b data-count="${r.staub}">+0</b><span>Staub · jetzt ${de(Game.S.bag.staub)}</span></div><button class="rb br big" data-a="closeOv">Einsacken ⏎</button></div>`;
    },
  };

  // ---------- I · DECK: Controller zuerst, große Kacheln, nur Fokus ----------
  let fi = 0;
  DES.deck = {
    fonts: 'family=Rubik:wght@400;500;700;800',
    tiles(m) {
      if (view === 'inv') return m.S.items.filter((x) => x.t === 'planet').map((it) => { const s = m.slots.find((x) => x.it && x.it.id === it.id); return { k: 'it', it, s }; });
      return [{ k: 'sig' }, { k: 'ch' }, ...m.slots.map((s) => ({ k: 'slot', s })), { k: 'lock' }];
    },
    main(m) {
      if (view === 'market' || view === 'graves') return `<div class="dhead"><span class="dlb" data-a="view" data-v="station">LB Station</span><span class="dlb" data-a="view" data-v="inv">Inventar RB</span><span class="dlb" data-a="market">Markt</span><span class="dlb" data-a="graves">Friedhof</span><span class="dst">✦ <b class="u2-staub">${de(m.staub)}</b></span><span class="dst">⚿ <b>${m.key}</b></span></div>` + body(this, m);
      const T = this.tiles(m); if (fi >= T.length) fi = T.length - 1; if (fi < 0) fi = 0;
      const tile = (t, i) => {
        const f = i === fi ? 'foc' : '';
        if (t.k === 'sig') return `<div class="dt sigt ${f} ${m.sig ? 'live' : ''}" data-a="dfoc" data-i="${i}"><div class="dk">SIGNAL</div><div class="dbig" data-t="drop">${mmss(m.dropLeft)}</div><div class="dsub">${m.sig ? m.sig + ' bereit zum Öffnen' : 'bis zum nächsten'}</div><button class="db pri" data-p data-a="signal" ${m.sig ? '' : 'disabled'}>Ⓐ Öffnen</button></div>`;
        if (t.k === 'ch') return `<div class="dt cht ${f}" data-a="dfoc" data-i="${i}"><div class="dk">TRUHEN · ${m.nch}</div><div class="dchs u2-chests">${RAR.map((r) => `<span class="${m.chests[r] ? '' : 'off'}" style="--rc:${RCOL[r]}"><i></i>${m.chests[r]}</span>`).join('')}</div><div class="dbs"><button class="db pri" data-p data-a="openAll" ${m.nch ? '' : 'disabled'}>Ⓐ Öffnen</button><button class="db" data-x data-a="collectAll">Ⓧ Abholen</button></div></div>`;
        if (t.k === 'lock') return `<div class="dt lockt ${f}" data-a="dfoc" data-i="${i}"><div class="dk">NEUER PLATZ</div><div class="dbig">⚿ ${m.nextCost}</div><div class="dsub">Schlüssel nötig</div><button class="db" data-p data-a="unlock">Ⓐ Aufschließen</button></div>`;
        if (t.k === 'slot') { const s = t.s; return s.it ? `<div class="dt u2-slot ${f} ${s.full ? 'full' : ''}" style="--rc:${RCOL[s.it.rarity]}" data-a="dfoc" data-i="${i}"><div class="dk">PLATZ ${s.i + 1} · ${RL(s.it.rarity).toUpperCase()}</div>${img(s.it, 'di')}<div class="dmeter"><i style="width:${s.ch * 10}%"></i><span>${s.ch}/10</span></div><div class="dsub">${s.full ? 'Voll, steht still' : dd(s.st.dustH) + ' Staub/h · Lv ' + s.lvl}</div><div class="dbs"><button class="db pri" data-p data-a="collect" data-id="${s.id}" ${s.ch ? '' : 'disabled'}>Ⓐ Abholen</button><button class="db" data-x data-a="up" data-id="${s.id}" ${s.up == null ? 'disabled' : ''}>Ⓧ ${s.up == null ? 'Max' : de(s.up)}</button></div></div>`
          : `<div class="dt u2-slot empty ${f}" data-a="dfoc" data-i="${i}"><div class="dk">PLATZ ${s.i + 1}</div><div class="dvoid">+</div><div class="dsub">frei</div><button class="db pri" data-p data-a="place" data-id="${s.id}">Ⓐ Planet setzen</button></div>`; }
        const it = t.it, s = t.s; return `<div class="dt ${f}" style="--rc:${RCOL[it.rarity]}" data-a="dfoc" data-i="${i}"><div class="dk">${RL(it.rarity).toUpperCase()} #${ser(it)}</div>${img(it, 'di')}<div class="dsub">${s ? 'auf Platz ' + (s.i + 1) : it.lock === 'start' ? 'erster Planet' : it.lock === 'burn' ? 'Übungs-Planet' : 'frei'}</div><div class="dbs">${s ? `<button class="db pri" data-p data-a="take" data-id="${s.id}">Ⓐ Runternehmen</button>` : `<button class="db pri" data-p data-a="burn" data-id="${it.id}">Ⓐ Verbrennen</button>${it.lock ? '' : `<button class="db" data-x data-a="sell" data-id="${it.id}">Ⓧ Verkaufen</button>`}`}</div></div>`;
      };
      return `<div class="dhead"><span class="dlb ${view === 'station' ? 'on' : ''}" data-a="view" data-v="station">LB Station</span><span class="dlb ${view === 'inv' ? 'on' : ''}" data-a="view" data-v="inv">Inventar RB</span><span class="dlb" data-a="market">Markt</span><span class="dlb" data-a="graves">Friedhof</span><span class="dst">✦ <b class="u2-staub">${de(m.staub)}</b></span><span class="dst">⚿ <b>${m.key}</b></span><span class="dst">⏱ <b>${dd(m.dustH)}/h</b></span></div>
        <div class="dgrid">${T.map(tile).join('')}</div>
        <div class="dfoot"><span><kbd>✛</kbd> Bewegen</span><span><kbd>Ⓐ</kbd> Enter</span><span><kbd>Ⓧ</kbd> X</span><span><kbd>Ⓨ</kbd> Y Truhen öffnen</span><span><kbd>Ⓑ</kbd> Esc zurück</span><span><kbd>LB/RB</kbd> Q/R Ansicht</span><span class="pad">${navigator.getGamepads && [...navigator.getGamepads()].some(Boolean) ? '🎮 Controller verbunden' : 'Controller wird erkannt, sobald du eine Taste drückst'}</span></div>${pick ? DES.atlas.picker(m) : ''}`;
    },
    chest(rows, by, r) {
      return `<div class="dpop"><div class="dk">${r.n} ${r.n > 1 ? 'TRUHEN' : 'TRUHE'} GEÖFFNET</div><b data-count="${r.staub}">+0</b><div class="dchs">${rows.map((k) => `<span style="--rc:${RCOL[k]}"><i></i>${by[k].n} ${RL(k)} +${de(by[k].s)}</span>`).join('')}</div><button class="db pri big" data-a="closeOv">Ⓐ Weiter</button></div>`;
    },
    keys(e) {
      if (pick) return false;
      if (view === 'market' || view === 'graves') { if (e.key === 'Escape') { view = 'station'; fi = 0; fresh(); render(); return true; } return false; }
      const T = this.tiles(M()), cols = Math.max(1, Math.round((root.querySelector('.dgrid') || root).clientWidth / 300));
      const mv = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
      if (mv) { fi = Math.max(0, Math.min(T.length - 1, fi + mv)); sfx('tick'); render(); const el = root.querySelector('.dt.foc'); if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return true; }
      const foc = root.querySelector('.dt.foc');
      if (e.key === 'Enter') { const b = foc && foc.querySelector('[data-p]'); if (b && !b.disabled) b.click(); else { shakeBtn(); sfx('tick'); } return true; }
      if (e.key === 'x' || e.key === 'X') { const b = foc && foc.querySelector('[data-x]'); if (b && !b.disabled) b.click(); return true; }
      if (e.key === 'y' || e.key === 'Y') { A.openAll(); return true; }
      if (e.key === 'q' || e.key === 'Q' || e.key === 'r' || e.key === 'R') { view = (e.key === 'q' || e.key === 'Q') ? 'station' : 'inv'; fi = 0; fresh(); sfx('tab'); render(); return true; }
      if (e.key === 'Escape' && view !== 'station') { view = 'station'; fi = 0; fresh(); render(); return true; }
      return false;
    },
  };
  // Echter Controller (Gamepad-API): Steuerkreuz/Stick, A/B/X/Y, LB/RB → dieselben Tasten
  (function pad() {
    const last = {}, MAP = { 0: 'Enter', 1: 'Escape', 2: 'x', 3: 'y', 4: 'q', 5: 'r', 6: '[', 7: ']', 9: 't', 8: 'Select', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' };
    setInterval(() => {
      if (!navigator.getGamepads) return; const g = [...navigator.getGamepads()].find(Boolean); if (!g) return;
      const st = {}; Object.keys(MAP).forEach((b) => { st[b] = g.buttons[b] && g.buttons[b].pressed; });
      const ax = g.axes || [], dz = 0.6; if (ax[0] > dz) st[15] = true; if (ax[0] < -dz) st[14] = true; if (ax[1] > dz) st[13] = true; if (ax[1] < -dz) st[12] = true;
      Object.keys(MAP).forEach((b) => { if (st[b] && !last[b]) document.body.dispatchEvent(new KeyboardEvent('keydown', { key: MAP[b], bubbles: true })); last[b] = st[b]; });
    }, 70);
  })();

  // ---------- J · MUSEUM: deine Plätze sind Exponate in einer Galerie ----------
  const SAAL = ['Saal I', 'Saal II', 'Saal III', 'Saal IV', 'Saal V', 'Saal VI', 'Saal VII', 'Saal VIII', 'Saal IX', 'Saal X'];
  DES.museum = {
    fonts: 'family=Cormorant+Garamond:ital,wght@0,500;0,700;1,500&family=Cormorant+SC:wght@600;700&family=Karla:wght@400;600',
    main(m) {
      const t = [['station', 'Galerie'], ['inv', 'Depot']].map(([k, n]) => `<a data-a="view" data-v="${k}" class="${view === k ? 'on' : ''}">${n}</a>`).join('') + '<a data-a="graves">Gedenkhalle</a><a data-a="market">Auktion</a>';
      return `<div class="mhead"><span class="mlogo">Museum der Planeten</span><span class="mst">Stiftungsvermögen <b class="u2-staub">${de(m.staub)}</b> Staub</span><span class="mst">Schlüssel <b>${m.key}</b></span><nav>${t}</nav></div>` + body(this, m);
    },
    station(m) {
      const ex = m.slots.map((s, i) => s.it ? `<figure class="exh u2-slot ${s.full ? 'full' : ''}" style="--rc:${RCOL[s.it.rarity]}"><div class="spot"></div><div class="frame">${img(s.it, 'mi')}</div>
        <figcaption class="plq"><span class="no">Inv.-Nr. ${p2(i + 1)}</span><b>${RL(s.it.rarity)} No. ${ser(s.it)}</b><i>Förderung ${dd(s.st.dustH)} Staub je Stunde · Stufe ${s.lvl}</i><span class="box">${'<em class="f"></em>'.repeat(s.ch)}${'<em></em>'.repeat(Math.max(0, 10 - s.ch))}</span><span class="st">${s.full ? 'Kasse voll, Ausstellung ruht' : s.ch + ' von 10 · nächste in ' + hm(s.next)}</span></figcaption>
        <div class="mb"><button class="mbt pri" data-a="collect" data-id="${s.id}" ${s.ch ? '' : 'disabled'}>Kasse leeren</button><button class="mbt" data-a="up" data-id="${s.id}" ${s.up == null ? 'disabled' : ''}>${s.up == null ? 'Vollendet' : 'Restaurieren · ' + de(s.up)}</button></div></figure>`
        : `<figure class="exh empty"><div class="spot"></div><div class="frame void"><span>Leihgabe<br>erwartet</span></div><figcaption class="plq"><span class="no">Inv.-Nr. ${p2(i + 1)}</span><b>Leerer Rahmen</b><i>Hier fehlt noch ein Planet.</i></figcaption><div class="mb"><button class="mbt pri" data-a="place" data-id="${s.id}">Exponat hängen</button></div></figure>`).join('')
        + `<figure class="exh lockd"><div class="frame void cord"><span>Neuer Saal</span></div><figcaption class="plq"><b>Erweiterungsbau</b><i>Kostet ${m.nextCost} Schlüssel</i></figcaption><div class="mb"><button class="mbt" data-a="unlock">Saal eröffnen</button></div></figure>`;
      const ch = RAR.map((r) => `<tr class="${m.chests[r] ? '' : 'off'}"><td><i style="background:${RCOL[r]}"></i>${RL(r)}</td><td>${m.chests[r]}</td></tr>`).join('');
      return `<div class="mhall"><section class="wall"><div class="mhl"><span>${SAAL[0]} · Ständige Sammlung</span><span>${m.slots.length} von ${RULES.SLOT_CAP} Rahmen · ${dd(m.dustH)} Staub/h</span></div><div class="exhs">${ex}</div></section>
        <aside class="desk"><div class="crate ${m.sig ? 'live' : ''}"><div class="mk">NEUZUGANG</div><div class="stencil">${m.sig ? m.sig + ' Kiste' + (m.sig > 1 ? 'n' : '') + ' im Lager' : 'Lieferung unterwegs'}</div><div class="mcd" data-t="drop">${mmss(m.dropLeft)}</div><button class="mbt pri wide" data-a="signal" ${m.sig ? '' : 'disabled'}>Kiste öffnen ⏎</button></div>
        <div class="till"><div class="mk">KASSENBUCH · ${m.nch} TRUHEN</div><table class="ctb u2-chests">${ch}</table><div class="mb"><button class="mbt" data-a="collectAll">Alle Kassen E</button><button class="mbt pri" data-a="openAll" ${m.nch ? '' : 'disabled'}>Abrechnen A</button></div></div></aside></div>${pick ? DES.atlas.picker(m) : ''}`;
    },
    inv(m) {
      const all = m.S.items.filter((x) => x.t === 'planet'), used = new Map(m.slots.filter((s) => s.it).map((s) => [s.it.id, s]));
      return `<div class="mhall depot"><section class="wall"><div class="mhl"><span>Depot · ${all.length} Objekte</span><span>Nur was im Depot liegt, lässt sich verbrennen oder versteigern</span></div><div class="exhs">${all.map((it) => { const s = used.get(it.id); return `<figure class="exh" style="--rc:${RCOL[it.rarity]}"><div class="frame">${img(it, 'mi')}</div><figcaption class="plq"><b>${RL(it.rarity)} No. ${ser(it)}</b><i>${s ? 'ausgestellt, Rahmen ' + (s.i + 1) : it.lock === 'start' ? 'Gründungsstück, unverkäuflich' : it.lock === 'burn' ? 'Lehrstück' : 'im Depot'}</i></figcaption><div class="mb">${s ? `<button class="mbt" data-a="take" data-id="${s.id}">Abhängen</button>` : `<button class="mbt" data-a="burn" data-id="${it.id}">Verbrennen</button>${it.lock ? '' : `<button class="mbt" data-a="sell" data-id="${it.id}">Versteigern</button>`}`}</div></figure>`; }).join('')}</div></section></div>`;
    },
    chest(rows, by, r) {
      return `<div class="mpop"><div class="mk">ABRECHNUNG DER KASSEN</div><div class="ledger">${rows.map((k, i) => `<div style="--i:${i}"><span>${by[k].n} × ${RL(k)}</span><span class="dots"></span><b>${de(by[k].s)}</b></div>`).join('')}<div class="sum" style="--i:${rows.length}"><span>Zugang Stiftung</span><span class="dots"></span><b data-count="${r.staub}">+0</b></div></div><div class="seal">✦</div><div class="mnote">Neuer Stand ${de(Game.S.bag.staub)} Staub</div><button class="mbt pri big" data-a="closeOv">Gegenzeichnen ⏎</button></div>`;
    },
  };


  // ---------- K · BOULEVARDBLATT: dein Konto ist die Titelseite ----------
  const HL = ['Sensation im All!', 'Planet schuftet rund um die Uhr', 'Kasse klingelt', 'Staub-Rausch!', 'Leiser Riese', 'Neuer Rekord?', 'Ein Platz, ein Wort', 'Fleißiger Brocken', 'Insider packt aus', 'Ganz Sektor 7 staunt'];
  DES.blatt = {
    fonts: 'family=Playfair+Display:ital,wght@0,700;0,900;1,700&family=Oswald:wght@500;700&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600',
    main(m) {
      const t = [['station', 'Titelseite'], ['inv', 'Archiv']].map(([k, n]) => `<a data-a="view" data-v="${k}" class="${view === k ? 'on' : ''}">${n}</a>`).join('') + '<a data-a="graves">Nachrufe</a><a data-a="market">Kleinanzeigen</a>';
      const dt = new Date(Game.now()).toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      return `<header class="bmast"><div class="bline"><span>${dt}</span><span>Ausgabe Nr. ${(m.S.graves || []).length + m.slots.length * 7 + 101}</span><span>Kasse <b class="u2-staub">${de(m.staub)}</b> Staub · <b>${m.key}</b> Schlüssel</span></div><div class="bname"><span class="red">DER</span> PLANET</div><nav class="bnav">${t}</nav></header>` + body(this, m);
    },
    station(m) {
      const notes = m.slots.map((s, i) => s.it ? `<article class="bn u2-slot ${s.full ? 'full' : ''}" style="--rc:${RCOL[s.it.rarity]}"><div class="kick">${s.full ? 'EILMELDUNG' : 'PLATZ ' + (i + 1)}</div><h3>${s.full ? 'Lager voll! Wer holt ab?' : HL[(ser(s.it) * 7 + i) % HL.length]}</h3><div class="bph">${img(s.it, 'bi')}<span class="cap">${RL(s.it.rarity)} Nr. ${ser(s.it)}</span></div><p><b>Sektor 7.</b> ${RL(s.it.rarity)} Nr. ${ser(s.it)} fördert ${dd(s.st.dustH)} Staub je Stunde, Stufe ${s.lvl}. ${s.ch ? s.ch + (s.ch > 1 ? ' Truhen warten' : ' Truhe wartet') + ' auf Abholung.' : 'Nächste Truhe in ' + hm(s.next) + '.'}</p><div class="bbar">${'<i class="f"></i>'.repeat(s.ch)}${'<i></i>'.repeat(Math.max(0, 10 - s.ch))}</div><div class="bb"><button class="nb pri" data-a="collect" data-id="${s.id}" ${s.ch ? '' : 'disabled'}>Abholen</button><button class="nb" data-a="up" data-id="${s.id}" ${s.up == null ? 'disabled' : ''}>${s.up == null ? 'Höchststufe' : 'Ausbau · ' + de(s.up)}</button></div></article>`
        : `<article class="bn empty"><div class="kick">STELLENANZEIGE</div><h3>Planet gesucht!</h3><p>Freier Förderplatz ${i + 1} sucht fleißigen Himmelskörper. Bewerbung jederzeit.</p><div class="bb"><button class="nb pri" data-a="place" data-id="${s.id}">Planet einstellen</button></div></article>`).join('')
        + `<article class="bn lockd"><div class="kick">BAUSTELLE</div><h3>Neuer Platz geplant</h3><p>Stadtrat fordert ${m.nextCost} Schlüssel für die Genehmigung.</p><div class="bb"><button class="nb" data-a="unlock">Genehmigen</button></div></article>`;
      const ch = RAR.map((r) => `<tr class="${m.chests[r] ? '' : 'off'}"><td>${RL(r)}-Truhe</td><td>${m.chests[r]}</td><td class="${m.chests[r] ? 'up' : ''}">${m.chests[r] ? '▲' : '–'}</td></tr>`).join('');
      return `<div class="bpage"><section class="blead ${m.sig ? 'live' : ''}"><div class="kick">${m.sig ? 'EXKLUSIV' : 'VORSCHAU'}</div><h1>${m.sig ? m.sig + (m.sig > 1 ? ' Signale' : ' Signal') + ' eingetroffen!' : 'Nächstes Signal in'}</h1><div class="bcd" data-t="drop">${mmss(m.dropLeft)}</div><p class="dek">${m.sig ? 'Was steckt drin? Nur wer jetzt öffnet, erfährt es zuerst.' : 'Unsere Reporter lauschen rund um die Uhr. Signale kommen nur, solange du online bist.'}</p><button class="nb pri big" data-a="signal" ${m.sig ? '' : 'disabled'}>Jetzt aufdecken ⏎</button></section>
        <section class="bcols"><div class="bhd"><span>Aus den Förderplätzen</span><span>${m.slots.length} von ${RULES.SLOT_CAP} · ${dd(m.dustH)} Staub/h</span><button class="nb" data-a="collectAll">Alles abholen E</button></div><div class="bgrid">${notes}</div></section>
        <aside class="bmarket"><div class="bhd"><span>Börse</span><span>${m.nch} Truhen</span></div><table class="btb u2-chests"><tr><th>Wert</th><th>Stk</th><th></th></tr>${ch}</table><button class="nb pri wide" data-a="openAll" ${m.nch ? '' : 'disabled'}>Alle öffnen A</button><div class="bad"><b>ANZEIGE</b><span>${m.free.length} ${m.free.length === 1 ? 'Planet' : 'Planeten'} im Archiv ohne Job. Verbrennen bringt Staub!</span><button class="nb" data-a="view" data-v="inv">Zum Archiv</button></div></aside></div>${pick ? DES.atlas.picker(m) : ''}`;
    },
    inv(m) {
      const all = m.S.items.filter((x) => x.t === 'planet'), used = new Map(m.slots.filter((s) => s.it).map((s) => [s.it.id, s]));
      return `<div class="bpage arch"><section class="bcols"><div class="bhd"><span>Archiv · ${all.length} Planeten</span><span>${m.nch} Truhen · ${m.key} Schlüssel</span></div><div class="bgrid">${all.map((it) => { const s = used.get(it.id); return `<article class="bn" style="--rc:${RCOL[it.rarity]}"><div class="kick">${s ? 'IM DIENST · PLATZ ' + (s.i + 1) : it.lock === 'start' ? 'GRÜNDUNGSSTÜCK' : it.lock === 'burn' ? 'ÜBUNGSOBJEKT' : 'ARBEITSLOS'}</div><div class="bph">${img(it, 'bi')}<span class="cap">${RL(it.rarity)} Nr. ${ser(it)}</span></div><div class="bb">${s ? `<button class="nb" data-a="take" data-id="${s.id}">Freistellen</button>` : `<button class="nb" data-a="burn" data-id="${it.id}">Verbrennen</button>${it.lock ? '' : `<button class="nb" data-a="sell" data-id="${it.id}">Verkaufen</button>`}`}</div></article>`; }).join('')}</div></section></div>`;
    },
    chest(rows, by, r) {
      return `<div class="bpop"><div class="kick">SONDERAUSGABE</div><h2>Staub-Regen!</h2><table>${rows.map((k, i) => `<tr style="--i:${i}"><td>${by[k].n} × ${RL(k)}-Truhe</td><td>+ ${de(by[k].s)}</td></tr>`).join('')}<tr class="sum" style="--i:${rows.length}"><td>Gesamt</td><td data-count="${r.staub}">+ 0</td></tr></table><p class="dek">Neuer Kassenstand: ${de(Game.S.bag.staub)} Staub</p><button class="nb pri big" data-a="closeOv">Weiterlesen ⏎</button></div>`;
    },
  };


  // ---------- L · ATLAS+: Atlas-Look, Controller-Bedienung aus I, Belohnungen aus Knetwerk ----------
  // Truhe fliegt vom Platz in den Truhen-Kasten
  function fly(from, n) {
    try {
      const to = root.querySelector('.u2-chests'); if (!from || !to) return; const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
      const e = document.createElement('div'); e.className = 'u2fly'; e.textContent = n > 1 ? '×' + n : ''; document.body.append(e);
      const x0 = a.left + a.width / 2 - 14, y0 = a.top + a.height / 2 - 14, x1 = b.left + b.width / 2 - 14, y1 = b.top + 20, mx = (x0 + x1) / 2, my = Math.min(y0, y1) - 120;
      e.animate([{ transform: `translate(${x0}px,${y0}px) scale(.6)`, opacity: 0 }, { transform: `translate(${mx}px,${my}px) scale(1.3) rotate(-20deg)`, opacity: 1, offset: 0.45 }, { transform: `translate(${x1}px,${y1}px) scale(.8) rotate(10deg)`, opacity: 1 }], { duration: 650, easing: 'cubic-bezier(.3,.7,.4,1)' }).onfinish = () => { e.remove(); bump('.u2-chests'); };
    } catch (x) {}
  }
  const isP = () => d in PSK;
  let away = null, backEl = null;
  function goAway(where) { away = where; root.hidden = true; document.body.classList.remove('ui2-on'); if (tutEl) tutEl.hidden = true; try { UI.go(where); } catch (e) {} if (!backEl) { backEl = document.createElement('div'); backEl.id = 'ui2back'; backEl.setAttribute('role', 'button'); backEl.tabIndex = -1; backEl.onclick = comeBack; document.body.append(backEl); } backEl.dataset.skin = SK(); backEl.hidden = false; document.body.classList.add('ui2-away'); gbar(); clearInterval(goAway.t); goAway.t = setInterval(gbar, 1000); setTimeout(() => dispatchEvent(new Event('resize')), 30); sfx('tab'); }
  function gbar() { if (!backEl || !away) return; const m = M(); backEl.innerHTML = `<b><kbd>Ⓑ</kbd> Station</b><span>Staub <em>${de(m.staub)}</em></span><span>Signal <em>${m.sig ? m.sig + ' bereit' : mmss(m.dropLeft)}</em></span>`; }
  function comeBack() { if (!away) return; away = null; clearInterval(goAway.t); document.body.classList.remove('ui2-away'); setTimeout(() => dispatchEvent(new Event('resize')), 30); if (backEl) backEl.hidden = true; try { UI.go('home'); } catch (e) {} view = 'station'; fresh(); render.k = null; render(); sfx('tab'); root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 }); }
  A.galaxy = () => goAway('galaxy');
  let pz = 1, prm = false; try { pz = +(localStorage.getItem('ui2-zoom') || 1); prm = localStorage.getItem('ui2-rm') === '1'; } catch (e) {}
  let pf = 0, prar = 'all', msel = false; const mset = new Set();
  const fxm = {}; const fxc = (id) => { const f = fxm[id]; return f && Date.now() < f.u ? f.c : ''; };
  function fxScroll() { setTimeout(() => { const e = root.querySelector('.pr.born'); if (e) e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 120); }
  DES.plus = {

    opts(m) {
      const seg = (k, cur, L) => `<div class="oseg">${L.map(([v, n]) => `<button class="u2-b ${String(cur) === String(v) ? 'act' : 'line'} sm" data-a="opt" data-k="${k}" data-v="${v}">${n}</button>`).join('')}</div>`;
      const KB = [['Bewegen', 'Pfeiltasten', '✛ / Stick'], ['Hauptaktion', 'Enter', 'Ⓐ'], ['Zweitaktion', 'X', 'Ⓧ'], ['Details / Truhen öffnen', 'Y oder V', 'Ⓨ'], ['Zurück', 'Esc', 'Ⓑ'], ['Station / Inventar', 'Q / R', 'LB / RB'], ['Seltenheit filtern', '[ ] oder 0–5', 'LT / RT'], ['Look wechseln', 'K', 'Select'], ['Tutorial weiter', 'T', 'Start'], ['Auswahlmodus', 'M', '–'], ['Alles abholen', 'E', 'Ⓧ auf Truhen'], ['Galaxie', 'G', '–'], ['Optionen', 'O', '–']];
      return `<main class="popts"><section><h3>Darstellung</h3>
        <div class="orow"><span>Look</span>${seg('look', d, [['plus', 'Papier'], ['plusk', 'Knete'], ['plusf', 'Funk']])}</div>
        <div class="orow"><span>Licht</span>${seg('theme', theme, [['std', 'Standard'], ['light', 'Hell'], ['dark', 'Dunkel'], ['auto', 'System']])}</div>
        <div class="orow"><span>Textgröße</span>${seg('zoom', pz, [[1, '100 %'], [1.15, '115 %'], [1.3, '130 %']])}</div>
        <div class="orow"><span>Bewegung</span>${seg('rm', prm ? 1 : 0, [[0, 'Alle Animationen'], [1, 'Reduziert']])}</div>
        <div class="orow"><span>Beim Start</span>${seg('start', (() => { try { return localStorage.getItem('ui2-start') || 'last'; } catch (e) { return 'last'; } })(), [['last', 'Zuletzt benutzt'], [d, 'Immer dieser Look'], ['werkzeug', 'Altes Werkzeug']])}</div>
        <h3>Klang</h3><div class="orow"><span>Ton</span>${seg('snd', snd, [['design', 'Design-Klang'], ['game', 'Spiel-Klang'], ['off', 'Aus']])}</div>
        <p class="mute">Alles wird sofort übernommen und auf diesem Gerät gespeichert. <kbd>Ⓑ</kbd> zurück zur Station.</p></section>
        <section><h3>Tastenbelegung</h3><table class="okb"><tr><th>Aktion</th><th>Tastatur</th><th>Controller</th></tr>${KB.map((r) => `<tr><td>${r[0]}</td><td><kbd>${r[1]}</kbd></td><td><kbd>${r[2]}</kbd></td></tr>`).join('')}</table></section></main>`;
    },
    fonts: DES.atlas.fonts,
    main(m) {
      const nav = [['station', 'Station', 'LB'], ['inv', 'Inventar', 'RB']].map(([k, n, b]) => `<a data-a="view" data-v="${k}" class="${view === k ? 'on' : ''}"><kbd>${b}</kbd>${n}</a>`).join('') + '<a data-a="graves">Friedhof</a><a data-a="market">Steam-Markt</a><a data-a="galaxy"><kbd>G</kbd>Galaxie</a><a data-a="mend" class="' + (msel ? 'on' : '') + '"><kbd>M</kbd>Auswahl</a><a data-a="opts" class="' + (view === 'opts' ? 'on' : '') + '"><kbd>O</kbd>Optionen</a>';
      const pad = navigator.getGamepads && [...navigator.getGamepads()].some(Boolean);
      return `<header class="mast"><h1>Planeten</h1><div class="pst"><span>STAUB<b class="u2-staub">${de(m.staub)}</b></span><span>SCHLÜSSEL<b>${m.key}</b></span><span>FÖRDERUNG<b>${dd(m.dustH)}</b>/h</span><span>PROGNOSE<b>~${de(m.dustH * 24)}</b>/Tag</span><span>NÄCHSTE TRUHE<b>${(() => { const L = m.slots.filter((x) => x.it && !x.full); return L.length ? hm(Math.min(...L.map((x) => x.next))) : '–'; })()}</b></span></div><nav>${nav}</nav></header>` + (view === 'opts' ? this.opts(m) : body(this, m))
        + (view === 'market' || view === 'graves' ? `<footer class="pfoot"><span><kbd>✛</kbd>Zeile wählen</span><span><kbd>Ⓐ</kbd>${view === 'market' ? 'Kaufen / Verkaufen' : 'Replay'}</span>${view === 'market' ? '<span><kbd>Ⓧ</kbd>Kaufen ⇄ Verkaufen</span><span><kbd>LT</kbd><kbd>RT</kbd>Seltenheit</span>' : ''}<span><kbd>Ⓑ</kbd>Zurück</span><span><kbd>LB</kbd><kbd>RB</kbd>Station / Inventar</span></footer>` : '') + (view === 'station' || view === 'inv' ? `<footer class="pfoot"><span><kbd>✛</kbd>Bewegen</span><span><kbd>Ⓐ</kbd>Hauptaktion</span><span><kbd>Ⓧ</kbd>Zweitaktion</span><span><kbd>Ⓨ</kbd>Details / Truhen</span><span><kbd>LB</kbd><kbd>RB</kbd>Ansicht</span><span><kbd>K</kbd>Look wechseln</span><span class="pad">${pad ? 'Controller verbunden' : 'Maus, Tastatur oder Controller'}</span></footer>` : '');
    },
    station(m) {
      const n = m.slots.length; if (pf > n + 2) pf = n + 2;
      const f = (i) => i === pf ? 'foc' : '';
      const rows = m.slots.map((s, i) => { const k = i + 2; return s.it ? `<div class="pr u2-slot ${f(k)} ${fxc(s.id)} ${s.full ? 'full' : s.ch ? 'has' : ''} ${msel && mset.has(s.id) ? 'msel' : ''}" data-a="${msel ? 'mtog' : 'pfoc'}" data-id="${s.id}" data-i="${k}" style="--rc:${RCOL[s.it.rarity]}"><span class="n">${s.i + 1}</span>${img(s.it, 'th')}<span class="nm">#${ser(s.it)} <em>${RL(s.it.rarity)}</em><small>Lv ${s.lvl} · ${dd(s.st.dustH)}/h · ${s.full ? 'VOLL' : s.ch ? s.ch + '/10' : hm(s.next)}</small></span><span class="tal">${Array.from({ length: 10 }, (_, q) => `<i class="${q < s.ch ? 'f' : ''}"></i>`).join('')}</span><span class="ra"><button class="u2-b ${s.ch ? 'act' : 'line'} sm" data-p data-a="collect" data-id="${s.id}" ${s.ch ? '' : 'disabled'}>Ⓐ Abholen</button><button class="u2-b line sm" data-x data-a="up" data-id="${s.id}" ${s.up == null ? 'disabled' : ''}>${s.up == null ? 'Max' : 'Ⓧ ↑' + de(s.up)}</button></span></div>`
        : `<div class="pr u2-slot empty ${f(k)} ${fxc(s.id)}" data-a="pfoc" data-i="${k}"><span class="n">${s.i + 1}</span><span class="th0"></span><span class="nm"><i>Platz frei</i><small>wartet auf einen Planeten</small></span><span></span><span class="ra"><button class="u2-b act sm" data-p data-a="place" data-id="${s.id}">Ⓐ Planet setzen</button></span></div>`; }).join('')
        + `<div class="pr lock ${f(n + 2)}" data-a="pfoc" data-i="${n + 2}"><span class="n">+</span><span class="th0"></span><span class="nm"><i>Versiegelt</i><small>kostet ${m.nextCost} Schlüssel</small></span><span></span><span class="ra"><button class="u2-b line sm" data-p data-a="unlock">Ⓐ Aufschließen</button></span></div>`;
      const ch = RAR.map((r) => `<div class="${m.chests[r] ? '' : 'off'}" style="--rc:${RCOL[r]}"><i></i><b>${m.chests[r]}</b><small>${RL(r)}</small></div>`).join('');
      return `<main class="pgrid"><aside class="pleft"><section class="psig ${f(0)} ${m.sig ? 'live' : ''}" data-a="pfoc" data-i="0"><div class="lbl">TAFEL · SIGNAL</div><figure><span class="sil"></span></figure><h2>${m.sig ? m.sig + (m.sig > 1 ? ' Signale<i> warten</i>' : ' Signal<i> wartet</i>') : 'Unterwegs<i> …</i>'}</h2><div class="cd"><span class="t" data-t="drop">${mmss(m.dropLeft)}</span><button class="u2-b act" data-p data-a="signal" ${m.sig ? '' : 'disabled'}>Ⓐ Öffnen</button></div></section>
        <section class="pch ${f(1)}" data-a="pfoc" data-i="1"><div class="lbl">TRUHEN · ${m.nch}</div><div class="pchs u2-chests">${ch}</div><div class="u2-row"><button class="u2-b act" data-p data-a="openAll" ${m.nch ? '' : 'disabled'}>Ⓐ Alle öffnen</button><button class="u2-b line" data-x data-a="collectAll">Ⓧ Alles abholen</button></div></section></aside>
        <section class="plog"><h3><span>Förderplätze · ${n} von ${RULES.SLOT_CAP}</span>${(() => { const st = m.slots.filter((s) => s.full).length; return st ? `<span class="pidle" data-a="collectAll">${st} ${st > 1 ? 'Plätze stehen' : 'Platz steht'} still · jetzt abholen (E)</span>` : `<span class="mute">${m.free.length} Planeten im Lager</span>`; })()}</h3>${msel ? (() => { const S2 = m.slots.filter((x) => x.it && mset.has(x.id)), ch = S2.reduce((a, x) => a + x.ch, 0), up = S2.filter((x) => x.up != null).reduce((a, x) => a + x.up, 0); return `<div class="pmbar"><b>Auswahl: ${S2.length}</b><span>${ch} Truhen bereit · Ausbau ${de(up)} Staub</span><button class="u2-b line sm" data-a="mall">Alle wählen</button><button class="u2-b act sm" data-a="mcol" ${ch ? '' : 'disabled'}>Ⓐ Abholen</button><button class="u2-b line sm" data-a="mup" ${S2.length && up ? '' : 'disabled'}>Ⓧ Ausbauen</button><button class="u2-b line sm" data-a="mend">Ⓑ Fertig</button></div>`; })() : `<div class="pmhint">Taste <kbd>M</kbd> oder <a data-a="mend">Auswahlmodus</a>: mehrere Plätze auf einmal abholen oder ausbauen</div>`}<div class="prows ${msel ? 'msel-on' : ''}">${rows}</div></section></main>${pick ? DES.atlas.picker(m) : ''}`;
    },
    inv(m) {
      const every = m.S.items.filter((x) => x.t === 'planet'), all = prar === 'all' ? every : every.filter((x) => x.rarity === prar), used = new Map(m.slots.filter((s) => s.it).map((s) => [s.it.id, s])); if (pf >= all.length) pf = Math.max(0, all.length - 1);
      const chips = ['all', ...RAR].map((r, i) => { const c = r === 'all' ? every.length : every.filter((x) => x.rarity === r).length; return `<a class="pchip ${prar === r ? 'on' : ''}" data-a="prar" data-v="${r}" style="--rc:${RCOL[r] || 'var(--ink)'}"><kbd>${i}</kbd>${r === 'all' ? 'Alle' : RL(r)} <b>${c}</b></a>`; }).join('');
      return `<main class="pinv"><h3><span>Inventar · ${every.length} Planeten</span><span class="pchips"><kbd>LT</kbd>${chips}<kbd>RT</kbd></span></h3>${all.length ? '' : '<p class="mute">Keine Planeten in dieser Seltenheit.</p>'}<div class="prows">${all.map((it, i) => { const s = used.get(it.id); return `<div class="pr ${i === pf ? 'foc' : ''}" data-a="pfoc" data-i="${i}" style="--rc:${RCOL[it.rarity]}"><span class="n">${i + 1}</span>${img(it, 'th')}<span class="nm">${RL(it.rarity)} <em>#${ser(it)}</em><small>${s ? 'auf Platz ' + (s.i + 1) : it.lock === 'start' ? 'erster Planet, gebunden' : it.lock === 'burn' ? 'Übungs-Planet' : 'frei'}</small></span><span></span><span class="ra">${s || it.lock === 'start' ? '' : (() => { const g = Game.burnGain(it.rarity, it); return `<span class="pgain">🔥 +${de(g.staub)}${g.keyP ? ' · ' + dd(g.keyP) + ' % ⚿' : ''}</span>`; })()}${s ? `<button class="u2-b line sm" data-p data-a="take" data-id="${s.id}">Ⓐ Vom Platz</button>` : `<button class="u2-b line sm" data-p data-a="burn" data-id="${it.id}">Ⓐ Verbrennen</button>${it.lock ? '' : `<button class="u2-b line sm" data-x data-a="sell" data-id="${it.id}">Ⓧ Verkaufen</button>`}`}</span></div>`; }).join('')}</div></main>`;
    },
    chest(rows, by, r) {
      return `<div class="ppop"><div class="lbl">${r.n} ${r.n > 1 ? 'TRUHEN' : 'TRUHE'} GEÖFFNET</div><div class="boxes">${rows.map((k, i) => `<div class="ob" style="--rc:${RCOL[k]};--i:${i}"><div class="lid"></div><div class="bdy"><span class="plus">+${de(by[k].s)}</span></div><small>${by[k].n} × ${RL(k)}</small></div>`).join('')}</div><div class="tot"><span data-count="${r.staub}">+0</span><small>Sternenstaub</small></div><div class="mute">Neuer Stand ${de(Game.S.bag.staub)}</div><div class="conf">${Array.from({ length: 18 }, (_, i) => `<i style="--a:${i * 20}deg;--c:${RCOL[RAR[i % RAR.length]]}"></i>`).join('')}</div><button class="u2-b act" data-a="closeOv">Ⓐ Weiter</button></div>`;
    },
    keys(e) {
      if (pick) return false;
      { const ae = document.activeElement; if (ae && ae.closest && ae.closest('#ui2 .mast nav')) { const L = [...root.querySelectorAll('.mast nav a')], i = L.indexOf(ae); if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const n = L[(i + (e.key === 'ArrowRight' ? 1 : L.length - 1)) % L.length]; n.focus(); sfx('tick'); return true; } if (e.key === 'ArrowDown') { ae.blur(); const f = root.querySelector('.foc[data-i]'); if (f) f.scrollIntoView({ block: 'nearest' }); sfx('tick'); return true; } if (e.key === 'Enter') { ae.click(); return true; } if (e.key === 'Escape') { ae.blur(); return true; } } }
      if (view === 'opts') { if (e.key === 'Escape' || e.key === 'o' || e.key === 'O') { A.opts(); return true; } if ('qQrR'.includes(e.key) && e.key.length === 1) { view = 'qQ'.includes(e.key) ? 'station' : 'inv'; pf = 0; fresh(); render(); return true; } return false; }
      if (view === 'market' || view === 'graves') {
        if (e.key === 'Escape') { view = 'station'; pf = 0; fresh(); render(); return true; }
        const R = [...root.querySelectorAll('.gx .grow')], cur = R.findIndex((r) => r.contains(document.activeElement));
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (!R.length) return true; const i = cur < 0 ? 0 : Math.max(0, Math.min(R.length - 1, cur + (e.key === 'ArrowDown' ? 1 : -1))); const bt = R[i].querySelector('button:last-of-type'); if (bt) { bt.focus(); R[i].scrollIntoView({ block: 'nearest', behavior: 'smooth' }); sfx('tick'); } return true; }
        if ((e.key === '[' || e.key === ']') && view === 'market' && mtab === 'buy') { const F = ['all', ...RAR]; mrar = F[(F.indexOf(mrar) + (e.key === ']' ? 1 : F.length - 1)) % F.length]; sfx('tick'); render(); return true; }
        if ((e.key === 'x' || e.key === 'X') && view === 'market') { mtab = mtab === 'buy' ? 'sell' : 'buy'; sfx('tab'); render(); return true; }
        if ('qQrR'.includes(e.key) && e.key.length === 1) { view = 'qQ'.includes(e.key) ? 'station' : 'inv'; pf = 0; fresh(); sfx('tab'); render(); return true; }
        return false;
      }
      const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key];
      const foc = root.querySelector('.foc[data-i]');
      if (dir) {
        const all = [...root.querySelectorAll('.pgrid [data-i], .pinv [data-i]')]; if (!foc) { pf = 0; render(); return true; }
        const a = foc.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best = null, bs = 1e9;
        all.forEach((el) => { if (el === foc) return; const b = el.getBoundingClientRect(), dx = b.left + b.width / 2 - ax, dy = b.top + b.height / 2 - ay; const main = dx * dir[0] + dy * dir[1]; if (main <= 4) return; const side = Math.abs(dx * dir[1]) + Math.abs(dy * dir[0]); const sc = main + side * 2.5; if (sc < bs) { bs = sc; best = el; } });
        if (!best && dir[1] === -1) { const a0 = root.querySelector('.mast nav a'); if (a0) { a0.focus(); sfx('tick'); } return true; }
        if (best) { pf = +best.dataset.i; sfx('tick'); foc.classList.remove('foc'); best.classList.add('foc'); render.k = null; const el = best; if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } else { sfx('err'); }
        return true;
      }
      if (e.key === 'g' || e.key === 'G') { A.galaxy(); return true; }
      if (e.key === 'o' || e.key === 'O') { A.opts(); return true; }
      if (e.key === 'k' || e.key === 'K' || e.key === 'Select') { const L = Object.keys(PSK), nx = L[(L.indexOf(d) + 1) % L.length]; const keep = { view, pf }; setDesign(nx); view = keep.view; pf = keep.pf; render(); UI.toast('Look: ' + DESIGNS.find((x) => x.k === nx).n, 'gold'); return true; }
      if ((e.key === 'm' || e.key === 'M') && view === 'station') { A.mend(); return true; }
      if (msel && view === 'station') { if (e.key === 'Escape') { A.mend(); return true; } if (e.key === 'x' || e.key === 'X') { A.mup(); return true; } if (e.key === 'Enter') { const fo = root.querySelector('.foc[data-a=mtog]'); if (fo) A.mtog(fo); else { const b = root.querySelector('.foc [data-p]'); if (b && !b.disabled) b.click(); } return true; } if (e.key === 'a' || e.key === 'A') { A.mcol(); return true; } }
      if (e.key === 'Enter') { const b = foc && foc.querySelector('[data-p]'); if (b && !b.disabled) b.click(); else { shakeBtn(); sfx('tick'); } return true; }
      if (e.key === 'x' || e.key === 'X') { const b = foc && foc.querySelector('[data-x]'); if (b && !b.disabled) b.click(); return true; }
      if (e.key === 't' || e.key === 'T') { const g = document.querySelector('#ui2tut:not([hidden]) [data-t=go]'); if (g) { g.click(); return true; } return false; }
      if ('yYvV'.includes(e.key) && e.key.length === 1) { const fo = root.querySelector('.foc[data-i]'), id = fo && (fo.dataset.id || (fo.querySelector('[data-id]') || {}).dataset?.id); let it = null; if (fo && view === 'station') { const sl = Game.S.slots.find((x) => x.id === (fo.dataset.id || (fo.querySelector('[data-a=collect],[data-a=up]') || {}).dataset?.id)); if (sl && sl.pid) it = Game.byId(sl.pid); } else if (fo && view === 'inv') { const L = detList(); it = L[+fo.dataset.i]; } if (it) { detOpen(it); return true; } if (e.key === 'y' || e.key === 'Y') { A.openAll(); return true; } return false; }
      if (view === 'inv') { const F = ['all', ...RAR]; let i = -1; if (/^[0-5]$/.test(e.key)) i = +e.key; else if (e.key === '[' || e.key === ']') i = (F.indexOf(prar) + (e.key === ']' ? 1 : F.length - 1)) % F.length; if (i >= 0) { prar = F[i]; pf = 0; sfx('tick'); render(); return true; } }
      if ('qQrR'.includes(e.key) && e.key.length === 1) { view = 'qQ'.includes(e.key) ? 'station' : 'inv'; pf = 0; fresh(); sfx('tab'); render(); return true; }
      if (e.key === 'Escape' && view !== 'station') { view = 'station'; pf = 0; fresh(); render(); return true; }
      return false;
    },
  };
  DES.plusk = Object.assign(Object.create(DES.plus), { fonts: 'family=Lilita+One&family=Nunito:wght@600;800;900&family=Geist+Mono:wght@500' });
  DES.plusf = Object.assign(Object.create(DES.plus), { fonts: 'family=VT323&family=IBM+Plex+Mono:wght@400;500;600' });

  // Planet-Detail (Runde 22): großes Blatt mit allen Werten, ◀▶ blättert
  let detL = [], detI = 0;
  function detList() { const m = M(); if (view === 'inv') { const every = m.S.items.filter((x) => x.t === 'planet'); return prar === 'all' ? every : every.filter((x) => x.rarity === prar); } return m.slots.filter((x) => x.it).map((x) => x.it); }
  function detOpen(it) { detL = detList(); detI = Math.max(0, detL.findIndex((x) => x.id === it.id)); detShow(); sfx('tab'); }
  function detShow() {
    const it = detL[detI]; if (!it) return; const m = M(), s = m.slots.find((x) => x.it && x.it.id === it.id), g = Game.burnGain(it.rarity, it);
    const steam = it.lock ? 'nicht handelbar' : Game.euro(Game.steamValue(it));
    ov.innerHTML = `<div class="pdet" style="--rc:${RCOL[it.rarity]}"><div class="pdl"><div class="pdimg">${img(it, 'pdi')}</div><div class="pdnav"><button class="u2-b line sm" data-a="detp" ${detL.length > 1 ? '' : 'disabled'}>◀</button><span>${detI + 1} / ${detL.length}</span><button class="u2-b line sm" data-a="detn" ${detL.length > 1 ? '' : 'disabled'}>▶</button></div></div>
      <div class="pdr"><div class="lbl">${RL(it.rarity).toUpperCase()} · PLANET</div><h2>#${ser(it)}</h2><dl>
      <dt>Förderung</dt><dd>${dd(s ? s.st.dustH : RULES.DUST_H[it.rarity])} Staub/h${s ? '' : ' (wenn gesetzt)'}</dd>
      <dt>Platz</dt><dd>${s ? 'Nr. ' + (s.i + 1) + ' · Stufe ' + s.lvl : 'keiner'}</dd>
      ${s ? `<dt>Truhen bereit</dt><dd><span class="tal">${Array.from({ length: 10 }, (_, q) => `<i class="${q < s.ch ? 'f' : ''}"></i>`).join('')}</span> ${s.ch}/10${s.full ? ' · steht still' : ' · nächste in ' + hm(s.next)}</dd>` : ''}
      <dt>Pro Tag</dt><dd>~${de((s ? s.st.dustH : RULES.DUST_H[it.rarity]) * 24)} Staub</dd>
      <dt>Verbrennen</dt><dd>${it.lock === 'start' ? 'nicht möglich (erster Planet)' : '+' + de(g.staub) + ' Staub' + (g.keyP ? ' · ' + dd(g.keyP) + ' % Schlüssel' : '')}</dd>
      <dt>Steam-Wert</dt><dd>${steam}</dd></dl>
      <div class="u2-row">${s ? `<button class="u2-b act" data-a="collect" data-id="${s.id}" ${s.ch ? '' : 'disabled'}>Ⓐ Abholen</button>` : ''}<button class="u2-b line" data-a="closeOv">Ⓑ Schließen</button></div></div></div>`;
    ov.dataset.d = DD(); ov.dataset.skin = SK(); ov.dataset.det = '1'; ov.hidden = false; const b = ov.querySelector('[data-a=closeOv]'); if (b) b.focus();
  }
  A.detp = () => { detI = (detI + detL.length - 1) % detL.length; sfx('tick'); detShow(); };
  A.detn = () => { detI = (detI + 1) % detL.length; sfx('tick'); detShow(); };
  A.opts = () => { view = view === 'opts' ? 'station' : 'opts'; fresh(); sfx('tab'); render(); setTimeout(() => { const b = root.querySelector('.popts .u2-b.act'); if (b) b.focus(); }, 30); };
  A.opt = (el) => { const k = el.dataset.k, v = el.dataset.v; const keepF = [k, v];
    if (k === 'look') { setDesign(v); view = 'opts'; }
    else if (k === 'theme') { theme = v; try { localStorage.setItem('ui2-theme', v); } catch (e) {} const th = sw.querySelector('#ui2th'); if (th) th.value = v; applyTheme(); }
    else if (k === 'zoom') { pz = +v; try { localStorage.setItem('ui2-zoom', v); } catch (e) {} }
    else if (k === 'rm') { prm = v === '1'; try { localStorage.setItem('ui2-rm', v); } catch (e) {} }
    else if (k === 'start') { try { v === 'last' ? localStorage.removeItem('ui2-start') : localStorage.setItem('ui2-start', v); } catch (e) {} UI.toast(v === 'werkzeug' ? 'Beim nächsten Start: altes Werkzeug' : v === 'last' ? 'Beim nächsten Start: zuletzt benutzter Look' : 'Beim nächsten Start: dieser Look', 'gold'); }
    else if (k === 'snd') { snd = v; try { localStorage.setItem('ui2-snd', v); } catch (e) {} const sn = sw.querySelector('#ui2snd'); if (sn) sn.value = v; }
    sfx('tick'); render(); setTimeout(() => { const b = root.querySelector(`[data-a=opt][data-k="${keepF[0]}"][data-v="${keepF[1]}"]`); if (b) b.focus(); }, 20); };

  // Runde 27: Signal-Popup (iframe) bekommt den Atlas+-Look
  const SIGSK = {
    '': '.dlg{border-radius:4px!important;box-shadow:0 0 0 2px #1c1a16,8px 8px 0 #1c1a16!important}.dlg h2{font-family:Fraunces,Georgia,serif!important;letter-spacing:-.02em}.btn.pri{background:#d4402a!important;color:#fff7ee!important;border-radius:3px!important;box-shadow:0 3px 0 #8f2414!important;border:0!important}.btn.pri .k,.btn.pri kbd{color:#fff7ee!important;border-color:#fff7ee!important}',
    knete: '.dlg{border-radius:18px!important;box-shadow:0 10px 0 #1d1530!important;font-family:Nunito,sans-serif!important}.dlg h2{font-family:"Lilita One",sans-serif!important;font-weight:400!important}.btn{border-radius:12px!important;font-family:Nunito,sans-serif!important;font-weight:800!important}.btn.pri{background:#ffc23a!important;color:#1a1423!important;box-shadow:0 4px 0 #b37a10!important;border:0!important}',
    funk: '.dlg{border-radius:0!important;box-shadow:0 0 0 1px #ffb000,0 0 40px #ffb00055!important;font-family:"IBM Plex Mono",monospace!important}.dlg h2{font-family:VT323,monospace!important;font-weight:400!important;font-size:40px!important;color:#ffb000!important}.btn{border-radius:0!important;font-family:"IBM Plex Mono",monospace!important;text-transform:uppercase}.btn.pri{background:#ffb000!important;color:#0b0805!important;box-shadow:none!important;border:0!important}',
  };
  setInterval(() => { try { const f = document.getElementById('sigFrame'), doc = f && f.contentDocument; if (!doc || !doc.head) return; let st = doc.getElementById('u2skin'); const want = isP() && !away ? SIGSK[SK()] : ''; if (!want) { if (st) st.remove(); return; } if (!st) { st = doc.createElement('style'); st.id = 'u2skin'; doc.head.append(st); const fl = doc.createElement('link'); fl.rel = 'stylesheet'; fl.href = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,800&family=Lilita+One&family=Nunito:wght@800&family=VT323&family=IBM+Plex+Mono:wght@500&display=swap'; doc.head.append(fl); } if (st.textContent !== want) st.textContent = want; } catch (e) {} }, 300);
  A.mtog = (el) => { const id = el.dataset.id; if (!Game.S.slots.find((x) => x.id === id && x.pid)) return; mset.has(id) ? mset.delete(id) : mset.add(id); const k = [...root.querySelectorAll('[data-a=mtog]')].indexOf(el); if (k >= 0) pf = k + 2; sfx('tick'); render(); };
  A.mend = () => { msel = !msel; mset.clear(); sfx('tab'); render(); };
  A.mall = () => { Game.S.slots.forEach((x) => { if (x.pid) mset.add(x.id); }); sfx('tick'); render(); };
  A.mcol = () => { let n = 0; mset.forEach((id) => { const r = Game.collect(id); if (r && r.ok !== false && r.n) n += r.n; }); if (n) { sfx('coin'); bump('.u2-chests'); UI.toast(n + ' Truhen abgeholt', 'gold'); } };
  A.mup = () => { const L = Game.S.slots.filter((x) => mset.has(x.id)), m = M(), S2 = m.slots.filter((x) => mset.has(x.id) && x.up != null), cost = S2.reduce((a, x) => a + x.up, 0); confirm('Ausgewählte ausbauen?', S2.length + ' Plätze je eine Stufe höher für zusammen ' + de(cost) + ' Staub. Du hast ' + de(m.staub) + '.', 'Ausbauen', () => { let ok = 0; S2.forEach((x) => { const r = Game.slotUp(x.id); if (r && r.ok !== false) { ok++; fxm[x.id] = { c: 'lvup', u: Date.now() + 800 }; } }); if (ok) { sfx('ok'); UI.toast(ok + ' Plätze ausgebaut', 'gold'); } else { sfx('err'); UI.toast('Nicht genug Staub', 'err'); } render(); }); };
  A.prar = (el) => { prar = el.dataset.v; pf = 0; sfx('tick'); render(); };
  A.pfoc = (el, e) => { const i = +el.dataset.i; if (i !== pf) { pf = i; sfx('tick'); render(); } };

  // ---------- Markt + Friedhof: gemeinsames Gerüst, Look kommt vom Design (Knopf-Klassen K) ----------
  const KIT = { atlas: ['u2-b line sm', 'u2-b act sm'], knete: ['u2-b s', 'u2-b s y'], funk: ['fb', 'fb pri'], cockpit: ['sw', 'sw hot'], zeit: ['zb gh sm', 'zb act sm'], orbit: ['ob', 'ob pri'], tisch: ['tb', 'tb y'], regal: ['rb', 'rb br'], deck: ['db', 'db pri'], museum: ['mbt', 'mbt pri'], blatt: ['nb', 'nb pri'], plus: ['u2-b line sm', 'u2-b act sm'], plusk: ['u2-b line sm', 'u2-b act sm'], plusf: ['u2-b line sm', 'u2-b act sm'] };
  let mtab = 'buy', mrar = 'all';
  const ago = (t) => { const mi = Math.max(0, Math.round((Game.now() - t) / 60000)); return mi < 60 ? mi + ' min' : Math.round(mi / 60) + ' h'; };
  const GX = {
    market(m) {
      const [b, p] = KIT[d] || KIT.atlas, S = m.S, L = S.steam ? S.steam.list : [], w = S.wallet || 0;
      const tabs = `<div class="gtabs"><button class="${mtab === 'buy' ? p : b}" data-a="mtab" data-v="buy">Kaufen</button><button class="${mtab === 'sell' ? p : b}" data-a="mtab" data-v="sell">Verkaufen</button></div>`;
      const head = `<div class="ghead"><div><div class="gk">STEAM-MARKT · SIMULIERT</div><h2 class="gtit">Handeln mit echten Spielern</h2></div>${tabs}<div class="gw"><span class="gk">GUTHABEN</span><b>${Game.euro(w)}</b></div></div>`;
      let body;
      if (mtab === 'buy') {
        const P = L.filter((x) => x.kind === 'planet'), key = L.find((x) => x.kind === 'key');
        const chips = ['all'].concat(RAR).map((r) => `<button class="${mrar === r ? p : b}" data-a="mrar" data-v="${r}">${r === 'all' ? 'Alle' : RL(r)} <small>${r === 'all' ? P.length : P.filter((x) => x.rarity === r).length}</small></button>`).join('');
        const rows = (key && mrar === 'all' ? [key] : []).concat(P.filter((x) => mrar === 'all' || x.rarity === mrar).slice(0, 40));
        body = `<div class="gchips">${chips}</div><div class="gtbl">${rows.map((x) => `<div class="grow"><span class="gball" style="--rc:${x.kind === 'key' ? '#3aa2a0' : RCOL[x.rarity]}">${x.kind === 'key' ? '⚿' : ''}</span><span class="gnm">${x.kind === 'key' ? 'Schlüssel' : RL(x.rarity) + ' #' + String(x.serial).padStart(5, '0')}<small>${x.kind === 'key' ? x.stock + ' auf Lager · 1 Schlüssel = 1 Platz' : dd(RULES.DUST_H[x.rarity]) + ' Staub/h · seit ' + ago(x.at)}</small></span><span class="gpr">${Game.euro(x.price)}</span><button class="${p}" data-a="mbuy" data-id="${x.id}" ${w + 1e-9 < x.price ? 'disabled title="Guthaben reicht nicht"' : ''}>Kaufen</button></div>`).join('') || '<p class="gempty">Gerade keine Angebote in dieser Seltenheit.</p>'}</div><p class="gnote">Preise sind Vermutungen (Grundpreis je Seltenheit). Neue Angebote kommen alle paar Sekunden.</p>`;
      } else {
        const used = new Set(m.slots.filter((s) => s.it).map((s) => s.it.id)), mine = S.items.filter((x) => x.t === 'planet' && !x.lock && !used.has(x.id)), net = (v) => Game.euro(Math.round(v * (1 - RULES.STEAM_FEE) * 100) / 100);
        body = `<div class="gtbl"><div class="grow"><span class="gball" style="--rc:#3aa2a0">⚿</span><span class="gnm">Schlüssel<small>du hast ${m.key}</small></span><span class="gpr">${net(RULES.STEAM_PRICE.key)}</span><button class="${p}" data-a="msellkey" ${m.key ? '' : 'disabled'}>1 verkaufen</button></div>
          ${mine.map((it) => `<div class="grow">${img(it, 'gimg')}<span class="gnm">${RL(it.rarity)} #${ser(it)}<small>${dd(RULES.DUST_H[it.rarity])} Staub/h</small></span><span class="gpr">${net(Game.steamValue(it))}</span><button class="${p}" data-a="sell" data-id="${it.id}">Verkaufen</button></div>`).join('')}</div>
          <p class="gnote">Erlös nach ${RULES.STEAM_FEE * 100} % Gebühr. Planeten auf einem Platz und kontogebundene stehen hier nicht.</p>`;
      }
      return `<div class="gx">${head}${body}</div>`;
    },
    graves(m) {
      const [b] = KIT[d] || KIT.atlas, G = m.S.graves || [], ES = (Gfx.explodeStyles || {});
      const tot = G.reduce((a, g) => a + (g.staub || 0), 0), keys = G.filter((g) => g.key).length;
      return `<div class="gx"><div class="ghead"><div><div class="gk">FRIEDHOF · ${G.length} VERBRANNT</div><h2 class="gtit">Was du gesprengt hast</h2></div><div class="gw"><span class="gk">ERTRAG GESAMT</span><b>+${de(tot)} Staub${keys ? ' · ' + keys + ' ⚿' : ''}</b></div></div>
        ${G.length ? `<div class="gtbl">${G.slice(0, 60).map((g, i) => `<div class="grow">${img(g, 'gimg')}<span class="gnm">${RL(g.rarity)} #${String(g.serial).padStart(5, '0')}<small>${new Date(g.at).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' })} · ${(ES[g.style] || {}).label || g.style || 'Explosion'}</small></span><span class="gpr">+${de(g.staub)}${g.key ? ' · ⚿' : ''}<small>danach ${de(g.aliveAfter || 0)} im Umlauf</small></span><button class="${b}" data-a="replay" data-i="${i}">↻ Replay</button></div>`).join('')}</div>`
        : `<p class="gempty">Noch leer. Verbrenne einen Planeten im Inventar, dann liegt er hier mit Replay.</p>`}</div>`;
    },
  };
  const body = (D, m) => view === 'market' ? GX.market(m) : view === 'graves' ? GX.graves(m) : view === 'inv' ? D.inv(m) : D.station(m);


  // ---------- Signal-Vorspiel: jedes Design empfängt anders, dann das bekannte Popup ----------
  const PRE = {
    atlas: () => `<div class="pre pa"><div class="stamp">EINGANG</div><div class="pk">SIGNAL · ${new Date(Game.now()).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })} · SEKTOR 7G</div></div>`,
    knete: () => `<div class="pre pk2"><div class="blob"></div><div class="pt">Da kommt was!</div></div>`,
    funk: () => `<div class="pre pf"><div style="--i:0">&gt; EMPFANG ${new Date(Game.now()).toLocaleTimeString('en-US')} ... OK</div><div style="--i:1">&gt; ENTSCHLÜSSLE <b>████████████ 100%</b></div><div style="--i:2">&gt; STEAM-ITEM WIRD ERSTELLT ...<span class="cur"></span></div></div>`,
    cockpit: () => `<div class="pre pc"><div class="lock"></div><div class="pt">● NEUER KONTAKT · ZIEL WIRD ERFASST</div></div>`,
    zeit: () => `<div class="pre pz"><div class="ln"></div><div class="pt">JETZT · Signal empfangen</div></div>`,
    orbit: () => `<div class="pre po"><div class="comet"></div><div class="pt">Signal im Anflug</div></div>`,
    tisch: () => `<div class="pre pt2"><div class="cardf"><div class="fa"></div><div class="fb">?</div></div></div>`,
    regal: () => `<div class="pre pr"><div class="dial"><span class="needle"></span></div><div class="pt">Empfänger schlägt aus …</div></div>`,
    plus: () => `<div class="pre pa"><div class="stamp">EINGANG</div><div class="pk">SIGNAL · ${new Date(Game.now()).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })} · SEKTOR 7G</div></div>`,
    blatt: () => `<div class="pre pb"><div class="press"><div class="sheet"><b>EXTRA!</b><span>SIGNAL EMPFANGEN</span></div></div><div class="pt">Druckerpresse läuft …</div></div>`,
    museum: () => `<div class="pre pm"><div class="cratep"><span>FRAGILE · NEUZUGANG</span></div><div class="pt">Kiste wird geöffnet …</div></div>`,
    deck: () => `<div class="pre pd"><div class="ring"></div><div class="pt">Signal wird geöffnet</div></div>`,
  };
  let preT = 0;
  function prelude() {
    if (preT) return; const f = PRE[d]; if (!f) { UI.ACT.openSignal(); return; }
    sfx('tick'); ov.innerHTML = f(); ov.dataset.d = DD(); ov.dataset.skin = SK(); ov.hidden = false; ov.classList.add('pre-on');
    const go = () => { if (!preT) return; clearTimeout(preT); preT = 0; ov.classList.remove('pre-on'); ov.onclick = null; hideOv(); UI.ACT.openSignal(); };
    preT = setTimeout(go, 1150); ov.onclick = go;
  }

  // ---------- Start-Tutorial als Karte im jeweiligen Design ----------
  const TUT2 = [
    { t: 'Deine erste Signal-Karte', d: 'Ein Signal wartet. Öffne es: daraus wird dein erster Planet.', b: 'Signal öffnen', run: () => A.signal() },
    { t: 'Setz deinen Planeten auf einen Platz', d: 'Auf einem Platz legt er jede Stunde eine Truhe ab. Dieser erste Planet ist an dein Konto gebunden.', b: 'Platz wählen', run: () => { view = 'station'; const f = Game.S.slots.find((x) => !x.pid); if (f) { pick = f.id; render(); } } },
    { t: 'Schalte Platz 2 frei', d: 'Mit deinem ersten Planeten kam ein gebundener Schlüssel. Schalte damit Platz 2 frei.', b: 'Platz freischalten', run: () => { view = 'station'; render(); try { A.unlock(); } catch (e) { Game.unlockSlot(); render(); } } },
    { t: 'Verbrenne den Übungs-Planeten', d: 'Verbrennen ist freiwillig: Der Planet ist weg, dafür gibt es Staub und eine Schlüssel-Chance. Der Übungs-Planet gibt sicher einen.', b: 'Übungs-Planet verbrennen', run: () => { const p = Game.S.items.find((x) => x.lock === 'burn'); if (p) Flow.openBurn(p); else { view = 'inv'; render(); } } },
    { t: 'Schalte Platz 3 frei', d: 'Schlüssel kommen aus Signal-Karten und vom Verbrennen. Schalte mit dem zweiten Platz 3 frei.', b: 'Platz freischalten', run: () => { view = 'station'; render(); try { A.unlock(); } catch (e) { Game.unlockSlot(); render(); } } },
    { t: 'Bring einen Platz auf Stufe 2', d: 'Mit den 40 Staub rüstest du einen Platz auf. Jede Stufe bringt mehr Truhen pro Stunde.', b: 'Platz aufrüsten', run: () => { const s = Game.S.slots.find((x) => x.pid); if (s) A.up({ dataset: { id: s.id } }); } },
  ];
  const TSK = { atlas: ['#ece6d8', '#1c1a16', '#d4402a', 'Fraunces,serif', '0'], knete: ['#fff3dc', '#1a1423', '#ff5a3c', '"Lilita One",sans-serif', '20px'], funk: ['#0b0805', '#ffb000', '#ffb000', 'VT323,monospace', '0'], cockpit: ['#2b2e35', '#d9dde4', '#ffb02e', '"Chakra Petch",sans-serif', '4px'], zeit: ['#15171c', '#f1efe9', '#c6f432', '"Instrument Sans",sans-serif', '0'], orbit: ['#0d1130', '#e9ecff', '#7cf3ff', '"Space Grotesk",sans-serif', '10px'], tisch: ['#f6efdf', '#22180f', '#e8b64a', '"Alegreya Sans SC",sans-serif', '8px'], regal: ['#f3e6c8', '#2b1d14', '#d2a64a', 'Caveat,cursive', '2px'], deck: ['#1a2029', '#f2f5f9', '#1a9fff', 'Rubik,sans-serif', '12px'], museum: ['#f4efe4', '#1d1a17', '#8a6a2a', '"Cormorant Garamond",serif', '0'], plus: ['#ece6d8', '#1c1a16', '#d4402a', 'Fraunces,serif', '3px'], plusf: ['#0b0805', '#ffb000', '#ffb000', 'VT323,monospace', '0'], plusk: ['#fff3dc', '#1a1423', '#ff5a3c', '"Lilita One",sans-serif', '14px'], blatt: ['#f1ece0', '#161412', '#d81e1e', '"Source Serif 4",serif', '0'] };
  let tutEl = null, tutMin = false;
  let theme = 'std'; try { theme = localStorage.getItem('ui2-theme') || 'std'; } catch (e) {}
  const NATIVE = { atlas: 'light', blatt: 'light', plus: 'light', plusk: 'dark', plusf: 'dark' };
  function applyTheme() { if (!root) return; const want = theme === 'auto' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : theme; const nat = NATIVE[d] || 'dark'; root.toggleAttribute('data-alt', want !== 'std' && want !== nat); root.dataset.t = want === 'std' ? nat : want; }
  function renderTut() {
    const st = Game.S.tut ? Game.S.tut.step : 99;
    if (d === 'werkzeug' || st >= TUT2.length || view === 'market' || view === 'graves') { if (tutEl) tutEl.hidden = true; return; }
    if (!tutEl) { tutEl = document.createElement('div'); tutEl.id = 'ui2tut'; document.body.append(tutEl); tutEl.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (tutEl.classList.contains('min') && (!b || b.dataset.t !== 'skip')) { tutMin = false; tutEl.classList.remove('min'); return; } if (!b) return; if (b.dataset.t === 'min') { tutMin = true; tutEl.classList.add('min'); return; } if (b.dataset.t === 'skip') { Game.tutSkip(); sfx('tab'); render(); } else { sfx('ok'); TUT2[+tutEl.dataset.k].run(); } }); }
    const k = d + st; tutEl.hidden = false; if (tutEl.dataset.key === k) return; tutEl.dataset.key = k; tutEl.dataset.k = st;
    const [bg, ink, acc, font, rad] = TSK[d] || TSK.atlas, s = TUT2[st];
    tutEl.style.cssText = `--bg:${bg};--ink:${ink};--acc:${acc};--hf:${font};--rad:${rad}`;
    tutEl.innerHTML = `<div class="th"><span>START ${st + 1} / ${TUT2.length}</span><button class="mn" data-t="min" title="Einklappen">–</button><button data-t="skip">Überspringen</button></div><h4>${s.t}</h4><p>${s.d}</p><div class="bar">${TUT2.map((_, i) => `<i class="${i < st ? 'done' : i === st ? 'on' : ''}"></i>`).join('')}</div><button class="go" data-t="go">${isP() ? '<kbd>☰</kbd> ' : ''}${s.b} →</button>`;
    tutEl.classList.toggle('min', tutMin); tutEl.classList.remove('pop'); void tutEl.offsetWidth; tutEl.classList.add('pop');
  }

  // ---------- Pfeil-Navigation für alle Designs (Steam Deck): Fokus springt zum nächsten Knopf in Richtung ----------
  function spatial(e) {
    const dir = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]; if (!dir) return false;
    const scope = (pick && root.querySelector('.u2-pick')) || (!ov.hidden && ov) || root;
    const all = [...scope.querySelectorAll('button:not([disabled]),a[data-a],span.dlb[data-a]')].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight + 400; });
    if (!all.length) return false;
    const cur = scope.contains(document.activeElement) ? document.activeElement : null;
    if (!cur) { all[0].focus(); return true; }
    const c = cur.getBoundingClientRect(), cx = c.left + c.width / 2, cy = c.top + c.height / 2;
    let best = null, bs = 1e9;
    all.forEach((x) => { if (x === cur) return; const r = x.getBoundingClientRect(), dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy, along = dx * dir[0] + dy * dir[1], across = Math.abs(dx * dir[1] + dy * dir[0]); if (along <= 4) return; const sc = along + across * 2.2; if (sc < bs) { bs = sc; best = x; } });
    if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); sfx('tick'); }
    return true;
  }
  // ---------- Rahmen ----------
  function fresh() { if (!root) return; root.classList.add('fresh'); clearTimeout(fresh.t); fresh.t = setTimeout(() => root.classList.remove('fresh'), 700); }
  function render() {
    if (!root) return;
    if (away) { root.hidden = true; return; }
    if (d === 'werkzeug') { root.hidden = true; document.body.classList.remove("ui2-on"); renderTut(); return; }
    root.hidden = false; document.body.classList.add("ui2-on"); root.dataset.d = DD(); root.dataset.skin = SK(); applyTheme(); { const z = isP() && pz !== 1 ? pz : 0; root.style.zoom = z || ''; root.style.width = z ? (100 / z) + 'vw' : ''; root.style.height = z ? (100 / z) + 'vh' : ''; } root.toggleAttribute('data-rm', isP() && prm); ov.toggleAttribute('data-rm', isP() && prm); missingThumb = false;
    { const so = !!(Flow.sigOpen && Flow.sigOpen()); if (isP() && render.so && !so && view === 'station') { const e = Game.S.slots.findIndex((x) => !x.pid); if (e >= 0 && Game.S.items.some((x) => x.t === 'planet' && !Game.S.slots.some((y) => y.pid === x.id))) { pf = e + 2; setTimeout(() => { const el = root.querySelector('.foc[data-i]'); if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 60); } } render.so = so; }
    const h = DES[d].main(M()), key = d + '|' + h.replace(/(data-t="?drop"?[^>]*>)[^<]*/g, '$1');
    if (key !== render.k) { render.k = key; const sx = root.scrollTop, fe = root.contains(document.activeElement) ? document.activeElement : null, fk = fe && fe.dataset ? [fe.dataset.a, fe.dataset.id, fe.dataset.v, fe.dataset.i] : null; root.innerHTML = h; root.scrollTop = sx; if (fk && fk[0]) { const sel2 = '[data-a="' + fk[0] + '"]' + (fk[1] ? '[data-id="' + fk[1] + '"]' : '') + (fk[2] ? '[data-v="' + fk[2] + '"]' : '') + (fk[3] ? '[data-i="' + fk[3] + '"]' : ''); const ne = root.querySelector(sel2); if (ne) { ne.tabIndex = ne.tabIndex < 0 && ne.tagName !== 'BUTTON' ? 0 : ne.tabIndex; ne.focus({ preventScroll: true }); } } root.querySelectorAll('[data-a=market],[data-a=graves]').forEach((e) => e.classList.toggle('on', e.dataset.a === view)); root.querySelectorAll('a[data-a],span.dlb[data-a]').forEach((e) => { e.tabIndex = 0; }); }
    renderTut();
    if (missingThumb && !render.w) render.w = setTimeout(() => { render.w = 0; render(); }, 1200);
  }
  function tickT() { if (!root || root.hidden) return; const m = M(); root.querySelectorAll('[data-t=drop]').forEach((e) => { e.textContent = mmss(m.dropLeft); }); }
  function loadFont(k) { const f = DES[k] && DES[k].fonts; if (!f || document.getElementById('u2f-' + k)) return; const l = document.createElement('link'); l.id = 'u2f-' + k; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?' + f + '&display=swap'; document.head.append(l); }
  function setDesign(k, quiet) {
    if (away) { away = null; clearInterval(goAway.t); document.body.classList.remove('ui2-away'); if (backEl) backEl.hidden = true; }
    d = k; try { localStorage.setItem('ui2-design', k); } catch (e) {}
    loadFont(k); view = 'station'; pick = null; hideOv(); fresh();
    sw.querySelector('select').value = k; sw.dataset.d = k; render();
    if (!quiet) { sfx('tab'); if (k !== 'werkzeug') root.animate([{ opacity: 0, transform: 'scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0,0,.2,1)' }); }
  }
  function init() {
    K.plusk = K.knete; PRE.plusk = PRE.knete; K.plusf = K.funk; PRE.plusf = PRE.funk;
    root = document.createElement('div'); root.id = 'ui2'; root.hidden = true; document.body.append(root);
    ov = document.createElement('div'); ov.id = 'ui2ov'; ov.hidden = true; document.body.append(ov);
    sw = document.createElement('div'); sw.id = 'ui2sw';
    sw.innerHTML = `<label>Design <select aria-label="Design">${DESIGNS.map((x) => `<option value="${x.k}">${x.n}</option>`).join('')}</select></label><label>Light <select aria-label="Light or dark" id="ui2th"><option value="std">Standard</option><option value="light">Light</option><option value="dark">Dark</option><option value="auto">System</option></select></label><label>Sound <select aria-label="Sound" id="ui2snd"><option value="design">Design sound</option><option value="game">Game sound</option><option value="off">Off</option></select></label><label class="wzo">Opening <select aria-label="Opening effect" id="ui2ofx"><optgroup label="Previous"><option value="whole">Whole</option><option value="flash">Flash</option><option value="flip">Flip</option><option value="unfold">Unfold</option><option value="zoom">Zoom</option><option value="steps">Step by step</option></optgroup><optgroup label="Spring (phone feel)"><option value="i1">1 Sheet</option><option value="i2">2 App launch</option><option value="i3">3 Bouncy</option><option value="i4">4 Alert</option><option value="i5">5 Rubber band</option><option value="i6">6 Soft lens</option><option value="i7">7 Island</option><option value="i8">8 Card tilt</option><option value="i9">9 Depth</option><option value="i10">10 Pulse</option></optgroup></select></label><label class="wzo">Buttons <select aria-label="Buttons" id="ui2btn"><option value="sanft">Soft</option><option value="alt">Previous</option></select></label><label class="wzo">Variant <select aria-label="Layout variant" id="ui2wz"></select></label><label class="wzo">Palette <select aria-label="Color palette" id="ui2pal"></select></label><label class="wzo">Sound set <select aria-label="UI sound" id="ui2wsnd"><optgroup label="Soft"><option value="sanft">Soft</option><option value="sanftbass">Soft + bass</option><option value="metall">Soft metallic</option></optgroup><optgroup label="Calm metallic"><option value="metallruhig">Calm metallic 1 · Singing bowl</option><option value="rm2">Calm metallic 2 · Glass bowl</option><option value="rm3">Calm metallic 3 · Tubular bell</option><option value="rm4">Calm metallic 4 · Handpan</option><option value="rm5">Calm metallic 5 · Vibraphone</option><option value="rm6">Calm metallic 6 · Music box</option><option value="rm7">Calm metallic 7 · Wind chime</option><option value="rm8">Calm metallic 8 · Crystal</option><option value="rm9">Calm metallic 9 · Soft gong</option><option value="rm10">Calm metallic 10 · Kalimba</option></optgroup><optgroup label="Blends"><option value="mx1">Soft + Singing bowl 50 %</option><option value="mx2">Soft + Glass bowl 35 %</option><option value="mx3">Soft + Vibraphone 50 %</option><option value="mx4">Soft + Crystal 40 %</option><option value="mx5">Soft + Handpan 60 %</option></optgroup><optgroup label="Old"><option value="mech">Mechanical (previous)</option></optgroup></select></label><label class="wzo">Drop sound <select aria-label="Drop sound" id="ui2dsnd"><option value="wie">same as sound set</option><option value="metallruhig">1 · Singing bowl</option><option value="rm2">2 · Glass bowl</option><option value="rm3">3 · Tubular bell</option><option value="rm4">4 · Handpan</option><option value="rm5">5 · Vibraphone</option><option value="rm6">6 · Music box</option><option value="rm7">7 · Wind chime</option><option value="rm8">8 · Crystal</option><option value="rm9">9 · Soft gong</option><option value="rm10">10 · Kalimba</option></select></label><label class="wzo">Mythic <select aria-label="Mythic lettering" id="ui2myth"><option value="1">1 Red</option><option value="2">2 Red + gold outline</option><option value="3">3 Red + dark outline, glow</option><option value="4">4 Red + rainbow outline</option><option value="5">5 Red-pink gradient</option><option value="6">6 Red + violet outline</option></select></label><label class="wzo">Drop card <select aria-label="Card background on drop" id="ui2cbg"><option value="0">0 Nebula (previous)</option><option value="1">1 Faint at bottom</option><option value="2">2 Glow at bottom</option><option value="3">3 Gradient</option><option value="4">4 Strong nebula</option><option value="5">5 Tinted</option></select></label><button type="button" class="swhide" title="Hide (bring back with the tab bottom left)">Hide</button>`;
    document.body.append(sw); sw.dataset.d = d;
    { // Leiste ausblendbar (Nicolas 06.12.), kleiner Reiter holt sie zurück; nach jeder Auswahl Fokus weg, damit Pfeiltasten/WASD wieder dem Spiel gehören
      const tab = document.createElement('button'); tab.type = 'button'; tab.id = 'ui2swtab'; tab.textContent = 'Design'; document.body.append(tab);
      const setHid = (h) => { sw.hidden = h; tab.hidden = !h; try { localStorage.setItem('ui2-sw-hidden', h ? '1' : '0'); } catch (e) {} };
      let h0 = false; try { h0 = localStorage.getItem('ui2-sw-hidden') === '1'; } catch (e) {} setHid(h0);
      sw.querySelector('.swhide').onclick = () => { setHid(true); Sfx.close && Sfx.close(); };
      tab.onclick = () => { setHid(false); Sfx.open && Sfx.open(); tab.blur(); };
      sw.addEventListener('change', () => setTimeout(() => { const a = document.activeElement; if (a && sw.contains(a)) a.blur(); }, 0));
    }
    { const wz = sw.querySelector('#ui2wz'), pl = sw.querySelector('#ui2pal');
      wz.innerHTML = UI.WZ.map(([k, n]) => `<option value="${k}">${k === '0' ? 'Previous' : k + ' · ' + n}</option>`).join(''); wz.value = document.documentElement.dataset.wz || '1'; wz.onchange = () => UI.setWz(wz.value);
      pl.innerHTML = UI.PALS.map(([k, n, dk]) => `<option value="${k}">${k.toUpperCase()} · ${n}${dk ? '' : ' (light)'}</option>`).join(''); pl.value = UI.palNow(); pl.onchange = () => UI.setPal(pl.value);
      const ws = sw.querySelector('#ui2wsnd'); try { ws.value = localStorage.getItem('wz-snd') || 'sanft'; } catch (e) {} ws.onchange = () => { try { localStorage.setItem('wz-snd', ws.value); } catch (e) {} if (d === 'werkzeug') Sfx.setProfile(ws.value); Sfx.ok(); };
      { const bt = sw.querySelector('#ui2btn'); bt.value = document.documentElement.dataset.btn || 'sanft'; bt.onchange = () => { try { localStorage.setItem('wz-btn', bt.value); } catch (e) {} document.documentElement.dataset.btn = bt.value; Sfx.tab && Sfx.tab(); }; }
      { const of = sw.querySelector('#ui2ofx'); try { of.value = localStorage.getItem('planet-alpha-openfx') || 'i3'; } catch (e) {} of.onchange = () => { try { localStorage.setItem('planet-alpha-openfx', of.value); } catch (e) {} Sfx.tab && Sfx.tab(); }; }
      { const ds = sw.querySelector('#ui2dsnd'); try { ds.value = localStorage.getItem('wz-dropsnd') || 'metallruhig'; } catch (e) {} ds.onchange = () => { try { localStorage.setItem('wz-dropsnd', ds.value); } catch (e) {} if (ds.value !== 'wie') [0, 4, 7, 12].forEach((s, i) => Sfx.voiceAs(ds.value, 523.25 * Math.pow(2, s / 12), 0.12, i * 0.09, 0.8)); }; }
      [['#ui2myth', 'wz-myth', 'myth', '2'], ['#ui2cbg', 'wz-cbg', 'cbg', '2']].forEach(([id, ls, ds, df]) => { const s2 = sw.querySelector(id); s2.value = document.documentElement.dataset[ds] || df; s2.onchange = () => { try { localStorage.setItem(ls, s2.value); } catch (e) {} document.documentElement.dataset[ds] = s2.value; Sfx.tab(); }; });
      new MutationObserver(() => { pl.value = UI.palNow(); wz.value = document.documentElement.dataset.wz || '1'; }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-pal', 'data-wz'] }); }
    sw.querySelector('select').onchange = (e) => setDesign(e.target.value); const th = sw.querySelector('#ui2th'); th.value = theme; th.onchange = () => { theme = th.value; try { localStorage.setItem('ui2-theme', theme); } catch (e) {} applyTheme(); sfx('tab'); root.animate([{ filter: 'brightness(1.6)' }, { filter: 'none' }], { duration: 350 }); }; const sn = sw.querySelector('#ui2snd'); sn.value = snd; sn.onchange = () => { snd = sn.value; try { localStorage.setItem('ui2-snd', snd); } catch (e) {} sfx('ok'); };
    const click = (e) => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; lastBtn = b; const f = A[b.dataset.a]; if (f) { e.preventDefault(); f(b); } };
    root.addEventListener('click', click); ov.addEventListener('click', click);
    addEventListener('keydown', (e) => {
      // Shift+D entfernt (Nicolas 06.12.: wechselte beim Fliegen mit Shift-Nitro + D das Design). Umschalten nur noch mit der Maus.
      if (away) { if (e.key === 'Escape' && !document.querySelector('.modal-bg') && !document.getElementById('modal')) { e.preventDefault(); e.stopPropagation(); comeBack(); } return; }
      if (d === 'werkzeug' || (Flow.sigOpen && Flow.sigOpen()) || document.querySelector('.modal-bg')) return;
      if (!ov.hidden && ov.dataset.det && (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === '[' || e.key === ']')) { e.preventDefault(); e.stopPropagation(); (e.key === 'ArrowLeft' || e.key === '[' ? A.detp : A.detn)(); return; }
      if (!ov.hidden && ov.dataset.det && (e.key === 'y' || e.key === 'Y' || e.key === 'v' || e.key === 'V')) { e.preventDefault(); e.stopPropagation(); hideOv(); return; }
      if (!ov.hidden) { if (spatial(e)) { e.preventDefault(); e.stopPropagation(); return; } if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); const b = ov.querySelector('[data-a=ok]') && e.key === 'Enter' ? ov.querySelector('[data-a=ok]') : null; if (b) b.click(); else hideOv(); } return; }
      if (e.target.matches('input,select,textarea')) return;
      if (DES[d].keys && DES[d].keys(e)) { e.preventDefault(); e.stopPropagation(); return; }
      if (spatial(e)) { e.preventDefault(); e.stopPropagation(); return; }
      if (e.key === 'Enter' && e.target.matches && e.target.matches('a[data-a],span[data-a]')) { e.preventDefault(); e.stopPropagation(); e.target.click(); }
      else if (e.key === 'Enter' && !(e.target.matches && e.target.matches('button'))) { e.preventDefault(); e.stopPropagation(); A.signal(); }
      else if (e.key === 'a' || e.key === 'A') { e.preventDefault(); e.stopPropagation(); A.openAll(); }
      else if (e.key === 'e' || e.key === 'E') { e.preventDefault(); e.stopPropagation(); A.collectAll(); }
      else if (e.key === 'Escape' && pick) { pick = null; render(); }
    }, true);
    Game.on(() => { if (!render.q) { render.q = true; requestAnimationFrame(() => { render.q = false; render(); }); } });
    setInterval(tickT, 1000); setInterval(() => { if (d !== 'werkzeug' && !(Flow.sigOpen && Flow.sigOpen())) render(); }, 20000);
    setDesign(d, true);
  }
  return { init, render, setDesign, get design() { return d; } };
})();
