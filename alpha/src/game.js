/*
 * Alpha – Spielstand, simulierter Server, simuliertes Steam-Inventar/-Markt (Economy v3 „extrem simpel“).
 * Alles läuft lokal; Spielstand in localStorage. Zeit = echte Zeit + Vorspulen (state.skip).
 * Kreislauf: jede Stunde Signal-Karte (online) → öffnen = Planet (+ Schlüssel-Chance) → Planet auf Platz
 * → jede volle Stunde 1 Truhe seiner Seltenheit (max 10 pro Platz) → abholen → im Inventar öffnen = Staub
 * → Staub in Platz-Level (mehr Truhen). Schlüssel = neuer Platz. Verbrennen = Staub + Schlüssel-Chance.
 */
const Game = (() => {
  const KEY = 'planet-alpha-v3';   // neue Version: alte Spielstände werden nicht übernommen
  const H = 3600e3, MIN = 60e3;
  let S = null;
  const listeners = new Set();
  const emit = (ev) => listeners.forEach((f) => { try { f(ev); } catch (e) { console.error(e); } });

  function newSlot(s, t) { return { id: 's' + (s.nextId++), pid: null, chests: 0, prog: 0, at: t, lvl: 1 }; }
  function emptyBag() { const b = { staub: 0, key: 0, sig: 0, am: 0 }; CHESTS.forEach((c) => { b[c] = 0; }); return b; }
  function fresh() {
    const t = Date.now();
    const s = {
      v: 3, created: t, skip: 0, speed: 1, lastTick: t, online: true, dropMs: 0, post: 1,
      bag: emptyBag(), wallet: RULES.WALLET_START, items: [], nextId: 1, slots: [],
      graves: [], log: [], steam: null, ship: null, tut: { step: 0 }, tutV: 3, keyB: 0,
      stats: { chests: 0, opened: 0, dust: 0, keys: 0, burned: 0 },
      server: { seed: 1048576 + Math.floor(Math.random() * 5000), serial: { common: 18342, rare: 7051, epic: 2256, legendary: 508, mythic: 57, sun: 0, blackhole: 0 },
        burned: { common: 3110, rare: 902, epic: 188, legendary: 31, mythic: 2, sun: 0, blackhole: 0 }, gal: RULES.GALAXY_START,
        pot: { players: 12000, circ: 24000 } }   // simulierter Schlüssel-Umlauf aller Spieler
    };
    for (let i = 0; i < RULES.START_SLOTS; i++) s.slots.push(newSlot(s, t));
    starterShip(s);
    return s;
  }
  function load() {
    try { const raw = localStorage.getItem(KEY); if (raw) { S = JSON.parse(raw); if (S.v !== 3) S = null; } } catch (e) { S = null; }
    if (!S) { S = fresh(); log('Willkommen! Deine erste Signal-Karte wartet aufs Abholen.', 'info'); }
    if (!S.items.some((x) => x.t === 'ufo')) starterShip(S);
    const b = emptyBag(); for (const k in b) if (S.bag[k] == null) S.bag[k] = 0;
    if (!S.tutV) { if (S.tut && S.tut.step >= 2) S.tut.step++; else if (S.tut && S.tut.step === 1) { S.bag.key++; S.keyB = (S.keyB || 0) + 1; } S.tutV = 2; } if (S.tutV === 2) { if (S.tut && S.tut.step >= 4) S.tut.step++; S.tutV = 3; } // Tutorial-Schritte „Platz 3“ eingefügt
    S.keyB = S.keyB || 0;
    S.lastTick = now();
    return S;
  }
  let saveT = 0;
  function save(force) { const t = Date.now(); if (!force && t - saveT < 1500) return; saveT = t; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* voll oder blockiert */ } }
  function reset() { S = fresh(); log('Neu gestartet. Deine erste Signal-Karte wartet aufs Abholen.', 'info'); save(true); emit({ t: 'reset' }); }

  const now = () => Date.now() + (S ? S.skip : 0);
  const byId = (id) => S.items.find((x) => x.id === id);
  function log(text, kind) { S.log.unshift({ at: now(), text, kind: kind || 'info' }); if (S.log.length > 60) S.log.length = 60; }
  const fail = (msg) => ({ ok: false, msg });

  // ---------- Server (simuliert) ----------
  function starterShip(s) {
    const u = { id: 'u' + (s.nextId++), t: 'ufo', rarity: 'common', seed: 4242 + Math.floor(Math.random() * 999), form: 'rund', serial: 0, name: 'Platzhalter-UFO', starter: true, got: Date.now() };
    s.items.push(u); s.ship = u.id; return u;
  }
  function nextGi(s) { s.server.gal = (s.server.gal || RULES.GALAXY_START) + 1 + Math.floor(Math.random() * 12); return s.server.gal - 1; }
  function newPlanetItem(s, rarity, opts) {
    const srv = s.server; srv.seed += 1; // lückenlos: jeder Seed genau einmal (Nicolas 05.12.)
    srv.serial[rarity] = (srv.serial[rarity] || 0) + 1;
    const it = { id: 'p' + (s.nextId++), t: 'planet', rarity, seed: srv.seed, serial: srv.serial[rarity], kv: kvOf(srv.seed), got: now(), gi: nextGi(s) };
    if (opts) Object.assign(it, opts);
    return it;
  }
  function supply(rarity) {
    const srv = S.server, days = (now() - S.created) / (24 * H);
    const grow = { common: 7800, rare: 3000, epic: 960, legendary: 216, mythic: 24, sun: 0, blackhole: 0 }[rarity] || 0;
    const dropped = Math.round(srv.serial[rarity] + grow * days);
    const burned = Math.round(srv.burned[rarity] + grow * 0.35 * days);
    return { dropped, burned, alive: dropped - burned };
  }

  // ---------- Schlüssel-Topf ----------
  // Ziel = aktive Spieler × perPlayer. Umlauf über Ziel → Chancen sinken (quadratisch), darunter steigen sie leicht.
  function pot() {
    const p = S.server.pot, target = p.players * RULES.POT.perPlayer;
    const f = Math.max(RULES.POT.min, Math.min(RULES.POT.max, Math.pow(target / Math.max(1, p.circ), 2)));
    return { circ: p.circ, target, players: p.players, f, sig: RULES.KEY_SIG * f };
  }
  const keyChance = (base) => Math.min(100, base * pot().f);
  function gotKey(n) { S.bag.key += n; S.server.pot.circ += n; S.stats.keys += n; }
  function usedKey(n) { S.server.pot.circ = Math.max(0, S.server.pot.circ - n); }
  // Andere Spieler: pro Stunde finden und verbrauchen sie Schlüssel. Ohne Topf würde der Umlauf langsam steigen.
  function potHour() {
    const p = S.server.pot, pf = pot().f;
    const found = p.players * 0.0105 * pf * (0.9 + Math.random() * 0.2);   // ≈ 1 Signal/h, 10 %, aber nicht jeder ist online
    const used = p.players * 0.0085 * (0.9 + Math.random() * 0.2);        // neue Plätze
    p.circ = Math.max(0, p.circ + found - used);
    p.players = Math.max(1000, Math.round(p.players * (1 + (Math.random() - 0.45) * 0.004)));
  }

  // ---------- Zeit ----------
  const interval = () => RULES.DROP_MIN * MIN;
  function tick() {
    const t = now(); let dt = t - S.lastTick; S.lastTick = t; if (dt < 0) dt = 0;
    if (S.online) {
      S.dropMs += dt; const iv = interval(); let got = 0;
      while (S.dropMs >= iv) { S.dropMs -= iv; S.post++; got++; }
      if (got) { log(got === 1 ? 'Neue Signal-Karte zum Abholen' : got + ' neue Signal-Karten zum Abholen', 'drop'); emit({ t: 'post', n: got }); }
    }
    S.potMs = (S.potMs || 0) + dt; let ph = 0; while (S.potMs >= H && ph < 2000) { S.potMs -= H; potHour(); ph++; }
    let ch = false; for (const sl of S.slots) { const before = sl.chests; advance(sl, t); if (sl.chests !== before) ch = true; }
    if (ch) emit({ t: 'slots' });
    if (!S.steam || !S.steam.v) makeSteam(t);
    save();
    emit({ t: 'tick' });
  }
  function skip(ms) { S.skip += ms; tick(); emit({ t: 'skip', ms }); save(true); }
  function setSpeed(x) { S.speed = x; save(true); }
  function setOnline(on) { tick(); S.online = !!on; save(true); emit({ t: 'online' }); }
  let rt = performance.now();
  setInterval(() => { const p = performance.now(), d = p - rt; rt = p; if (S && S.speed > 1) S.skip += d * (S.speed - 1); if (S) { tick(); marketFlow(d); } }, 250);
  addEventListener('beforeunload', () => { if (S) save(true); });

  // ---------- Kosten ----------
  function canPay(cost) { return Object.keys(cost).every((k) => (S.bag[k] || 0) >= cost[k]); }
  function pay(cost) { if (!canPay(cost)) return false; for (const k in cost) S.bag[k] -= cost[k]; return true; }
  const missing = (cost) => Object.keys(cost).filter((k) => (S.bag[k] || 0) < cost[k]).map((k) => (cost[k] - (S.bag[k] || 0)).toLocaleString('de-DE') + ' ' + (GOODS[k].short || GOODS[k].label)).join(' und ');

  // ---------- Tutorial ----------
  // 0 Signal öffnen (gebundener Schlüssel) · 1 Start-Planet auf Platz 1 · 2 Platz 2 freischalten · 3 Übungs-Planet verbrennen (gebundener Schlüssel) · 4 Platz 3 freischalten · 5 Platz auf Level 2 · 6 fertig
  function tut(step) {
    if (!S.tut || S.tut.step !== step) return;
    S.tut.step = step + 1;
    if (step === 2) tutLateBurnItem();
    if (S.tut.step >= 6) log('Tutorial geschafft. Jede Stunde kommt eine neue Signal-Karte, solange du online bist.', 'info');
    emit({ t: 'tut' });
  }
  function tutSkip() {
    if (!S.tut || S.tut.step >= 6) return;
    while (S.tut.step < 6) { const st = S.tut.step; if (st === 0 && (S.post > 0 || S.bag.sig > 0)) { claimSignals(); openPost(); continue; } if (st === 1) { const p = S.items.find((x) => x.lock === 'start'); const f = S.slots.find((x) => !x.pid); if (p && f && !slotOf(p.id)) { assign(f.id, p.id); continue; } } if ((st === 2 || st === 4) && S.keyB > 0 && unlockSlot().ok) continue; if (st === 3) { S.bag.key++; S.keyB = (S.keyB || 0) + 1; } S.tut.step++; if (st === 2) tutLateBurnItem(); }
    save(true); emit({ t: 'tut' }); emit({ t: 'inv' });
  }
  function tutLateBurnItem() { if (!S.items.some((x) => x.lock === 'burn')) { S.items.push(newPlanetItem(S, 'common', { lock: 'burn' })); log('Übungs-Planet angekommen (nur zum Verbrennen)', 'drop'); emit({ t: 'inv' }); } }

  // ---------- Drop ----------
  function claimSignals() {
    const n = S.post; if (n <= 0) return fail('Keine neue Signal-Karte');
    S.post = 0; S.bag.sig += n; log((n > 1 ? n + ' Signal-Karten' : 'Signal-Karte') + ' abgeholt', 'drop'); save(true); emit({ t: 'bag' }); emit({ t: 'claim', n }); return { ok: true, n };
  }
  // Signal-Karte einlösen: 100 % Planet, dazu Schlüssel-Chance (Topf-Faktor)
  function openPost(opt) {
    if (S.bag.sig <= 0) return fail('Keine Signal-Karte im Inventar');
    S.bag.sig--; emit({ t: 'bag' });
    let it, bonus = null, key = 0;
    if (S.tut && S.tut.step === 0) {
      it = newPlanetItem(S, 'common', { lock: 'start' });
      S.items.push(it); log('Dein erster Planet: Common #' + it.serial, 'drop');
      S.bag.key++; S.keyB = (S.keyB || 0) + 1; key = 1; log('Schlüssel gefunden (an dein Konto gebunden)', 'key'); // Tutorial-Schlüssel für Platz 3, zählt nicht zum Umlauf
      tut(0);
    } else {
      const r = Math.random;
      const rarity = (opt && opt.rarity) || rollRarity(r);
      it = newPlanetItem(S, rarity);
      const bonusKind = opt && opt.bonus ? opt.bonus : rollBonus(r);
      if (bonusKind) bonus = newPlanetItem(S, bonusKind);
      S.items.push(it); if (bonus) S.items.push(bonus);
      if (Math.random() * 100 < keyChance(RULES.KEY_SIG)) { key = 1; gotKey(1); log('Schlüssel gefunden!', 'key'); }
      log(RAR_LABEL[rarity] + '-Planet #' + it.serial + ' gefunden', 'drop');
    }
    S.bag.am = (S.bag.am || 0) + 1; S.stats.am = (S.stats.am || 0) + 1; // 1 Antimatter je Drop
    save(true); emit({ t: 'inv' }); emit({ t: 'bag' });
    return { ok: true, item: it, bonus, key, keyB: it.lock === 'start' ? 1 : 0, am: 1 };
  }

  // ---------- Plätze und Truhen ----------
  const slotById = (id) => S.slots.find((s) => s.id === id);
  const slotOf = (pid) => { const s = S.slots.find((x) => x.pid === pid); return s ? { type: 'mine', slot: s } : null; };
  const nextSlotN = () => S.slots.length + 1;
  const slotCost = (n) => ({ key: RULES.slotKeys(n) });
  // Fortschreiben: jede volle (Platz-)Stunde 1 Truhe. Bei 10 Truhen Pause, der Fortschritt bleibt stehen.
  function advance(sl, t) {
    t = t || now(); const it = sl.pid && byId(sl.pid); const dtH = Math.max(0, (t - sl.at) / H); sl.at = t;
    if (!it || !dtH || !RAR.includes(it.rarity)) return;
    if (sl.chests >= RULES.CHEST_CAP) { sl.prog = 0; return; }
    sl.prog += dtH * slotRate(sl.lvl);
    const add = Math.min(Math.floor(sl.prog + 1e-9), RULES.CHEST_CAP - sl.chests);
    sl.chests += add; sl.prog -= add;
    if (sl.chests >= RULES.CHEST_CAP) sl.prog = 0;
  }
  function store(sl) {
    const it = sl.pid && byId(sl.pid); if (!it) return { chests: 0, cap: RULES.CHEST_CAP, full: false, n: 0 };
    advance(sl); const st = pstats(it, sl.lvl);
    const full = sl.chests >= RULES.CHEST_CAP;
    return { it, st, chests: sl.chests, cap: RULES.CHEST_CAP, full, n: sl.chests, prog: full ? 1 : sl.prog,
      toNextMin: full ? 0 : (1 - sl.prog) * st.chestMin, toFullMin: full ? 0 : ((RULES.CHEST_CAP - sl.chests) - sl.prog) * st.chestMin };
  }
  function assign(slotId, itemId) {
    const sl = slotById(slotId); if (!sl) return fail('Platz fehlt');
    const it = byId(itemId); if (!it) return fail('Planet fehlt');
    if (it.t !== 'planet' || !RAR.includes(it.rarity)) return fail('Sonnen und Schwarze Löcher sind Sammlerstücke und fördern nichts');
    if (it.lock === 'burn') return fail('Der Übungs-Planet ist nur zum Verbrennen da');
    if (slotOf(itemId)) return fail('Schon auf einem Platz');
    if (sl.pid) return fail('Platz belegt');
    sl.pid = itemId; sl.chests = 0; sl.prog = 0; sl.at = now();
    if (it.lock === 'start') tut(1);
    save(true); emit({ t: 'slots' }); return { ok: true };
  }
  function unassign(slotId) {
    const sl = slotById(slotId); if (!sl || !sl.pid) return fail('Platz ist leer');
    const r = sl.chests ? collect(slotId, true) : null; sl.pid = null; sl.chests = 0; sl.prog = 0;
    save(true); emit({ t: 'slots' }); emit({ t: 'bag' }); return { ok: true, got: r && r.ok ? r.gain : null };
  }
  // Abholen: alle fertigen Truhen des Platzes wandern ins Inventar (stapeln nach Seltenheit)
  function collect(slotId, quiet) {
    const sl = slotById(slotId); if (!sl || !sl.pid) return fail('Platz ist leer');
    const s = store(sl), it = s.it;
    if (!s.n) return fail('Noch keine Truhe · nächste in ' + Math.ceil(s.toNextMin) + ' min');
    const k = 'ch_' + it.rarity, n = sl.chests;
    S.bag[k] += n; S.stats.chests += n;
    const wasFull = s.full; sl.chests = 0; if (wasFull) { sl.prog = 0; sl.at = now(); }
    const rows = Array.from({ length: n }, (_, i) => ({ h: i + 1, chest: it.rarity }));
    const who = { id: it.id, name: RAR_LABEL[it.rarity] + ' #' + String(it.serial).padStart(5, '0'), rarity: it.rarity, slot: S.slots.indexOf(sl) + 1 };
    if (!quiet) { save(true); emit({ t: 'bag' }); emit({ t: 'slots' }); }
    return { ok: true, n, gain: { [k]: n }, rows, who };
  }
  function collectAll() {
    const g = {}; let n = 0; const parts = [];
    for (const sl of S.slots) { if (!sl.pid || !store(sl).n) continue; const r = collect(sl.id, true); if (r.ok) { n++; parts.push(r); for (const k in r.gain) g[k] = (g[k] || 0) + r.gain[k]; } }
    save(true); emit({ t: 'bag' }); emit({ t: 'slots' }); return { n, gain: g, parts };
  }
  // Truhen öffnen: Staub je Truhe gewürfelt. kind = 'ch_common' … oder 'all' (alle Sorten)
  function openChests(kind, n) {
    const kinds = kind === 'all' ? CHESTS.filter((c) => S.bag[c] > 0) : [kind];
    const rows = []; let staub = 0;
    for (const c of kinds) {
      if (!GOODS[c] || !GOODS[c].chest) continue;
      const have = S.bag[c], take = n === 'all' || kind === 'all' ? have : Math.min(have, n || 1);
      const r = GOODS[c].chest, base = RULES.DUST_H[r];
      for (let i = 0; i < take; i++) { const d = Math.max(1, Math.round(base * lerp(RULES.CHEST_ROLL, Math.random()))); rows.push({ rarity: r, staub: d }); staub += d; }
      S.bag[c] -= take;
    }
    if (!rows.length) return fail('Keine Truhe da');
    S.bag.staub += staub; S.stats.opened += rows.length; S.stats.dust += staub;
    log(rows.length + (rows.length > 1 ? ' Truhen' : ' Truhe') + ' geöffnet: +' + staub.toLocaleString('de-DE') + ' Staub', 'chest');
    save(true); emit({ t: 'bag' }); return { ok: true, rows, staub, n: rows.length };
  }
  const chestCount = () => CHESTS.reduce((a, c) => a + (S.bag[c] || 0), 0);
  function unlockSlot() {
    const n = nextSlotN(); if (n > RULES.SLOT_CAP) return fail('Höchstens ' + RULES.SLOT_CAP + ' Plätze');
    const c = slotCost(n); if (!pay(c)) return fail('Dir fehlt ' + missing(c));
    if (S.keyB > 0) S.keyB--; else usedKey(c.key); // gebundener Schlüssel zuerst, zählt nicht im Topf
    S.slots.push(newSlot(S, now())); log('Platz ' + n + ' freigeschaltet (−1 Schlüssel)', 'key');
    if (S.tut && S.tut.step === 4) tut(4); else tut(2);
    save(true); emit({ t: 'slots' }); emit({ t: 'bag' }); return { ok: true, n };
  }
  const lvlCost = (sl) => sl.lvl >= RULES.SLOT_LVL_MAX ? null : RULES.SLOT_LVL_COST[sl.lvl - 1];
  function slotUp(slotId) {
    const sl = slotById(slotId); if (!sl) return fail('Platz fehlt');
    const c = lvlCost(sl); if (c == null) return fail('Platz ist schon auf Level ' + RULES.SLOT_LVL_MAX);
    advance(sl);
    if (!pay({ staub: c })) return fail('Dir fehlen ' + missing({ staub: c }));
    sl.lvl++; log('Platz ' + (S.slots.indexOf(sl) + 1) + ' auf Level ' + sl.lvl + ' (−' + c + ' Staub)', 'key');
    tut(5);
    save(true); emit({ t: 'slots' }); emit({ t: 'bag' }); return { ok: true, lvl: sl.lvl };
  }

  // ---------- Saugstrahl: fremden Planeten in der Galaxie einmal plündern (Loot = Platzhalter) ----------
  function looted(gi) { return !!(S.looted && S.looted[gi]); }
  function suck(gi, rarity) {
    if (!RAR.includes(rarity)) return fail('Sonnen und Schwarze Löcher lassen sich nicht aussaugen');
    S.looted = S.looted || {}; if (S.looted[gi]) return fail('Diesen Planeten hast du schon ausgesaugt');
    const g = { staub: Math.max(1, Math.round(RULES.SUCK.staub[rarity] * (0.7 + Math.random() * 0.6))) };
    S.bag.staub += g.staub; S.looted[gi] = now(); S.stats.sucked = (S.stats.sucked || 0) + 1;
    log('Saugstrahl: ' + RAR_LABEL[rarity] + '-Planet ausgesaugt (+' + g.staub + ' Staub)', 'info');
    save(true); emit({ t: 'bag' }); return { ok: true, gain: g };
  }

  // ---------- Verbrennen ----------
  function canBurn(it) {
    if (!it || it.t !== 'planet') return 'Kein Planet';
    if (!RAR.includes(it.rarity)) return 'Sonnen und Schwarze Löcher können nicht verbrannt werden';
    if (slotOf(it.id)) return 'Erst vom Platz nehmen';
    return '';
  }
  const burnGain = (r, it) => ({ staub: it && it.lock === 'burn' ? RULES.TUT_BURN_STAUB : it && it.lock === 'start' ? RULES.START_BURN_STAUB : RULES.BURN_STAUB[r], keyP: it && it.lock ? 0 : keyChance(RULES.KEY_BURN[r]) });
  function burn(itemId, style) {
    const it = byId(itemId), why = canBurn(it); if (why) return fail(why);
    const bg = burnGain(it.rarity, it), key = Math.random() * 100 < bg.keyP ? 1 : 0;
    const res = { staub: bg.staub, key };
    S.bag.staub += res.staub; if (key) gotKey(1);
    if (it.lock === 'burn') { S.bag.key++; S.keyB = (S.keyB || 0) + 1; res.key = 1; res.keyB = 1; } // Übungs-Planet: sicherer gebundener Schlüssel (Tutorial zeigt, woher Schlüssel kommen)
    S.items = S.items.filter((x) => x !== it);
    S.server.burned[it.rarity]++; S.stats.burned++;
    const sp = supply(it.rarity);
    const g = { id: it.id, gi: it.gi, seed: it.seed, rarity: it.rarity, serial: it.serial, kv: it.kv, style, at: now(), staub: res.staub, key: res.key, keyB: res.keyB || 0, aliveAfter: sp.alive, lock: it.lock };
    S.graves.unshift(g); if (S.graves.length > 300) S.graves.length = 300;
    log(RAR_LABEL[it.rarity] + ' #' + it.serial + ' verbrannt: +' + res.staub + ' Staub' + (res.key ? ', +1 Schlüssel' + (res.keyB ? ' (gebunden)' : '!') : ''), 'burn');
    if (it.lock === 'burn') tut(3); if (it.lock === 'start') tut(1);
    save(true); emit({ t: 'inv' }); emit({ t: 'bag' });
    return { ok: true, res, grave: g };
  }

  // ---------- Steam-Markt (simuliert, Guthaben in Euro) ----------
  const valueOf = (rarity) => RULES.STEAM_PRICE.planet[rarity];
  function steamValue(it) { if (it.t !== 'planet' || it.lock) return 0; return valueOf(it.rarity); }
  const MKT_MAX = 220, MKT_W = [['common', 46], ['rare', 28], ['epic', 15], ['legendary', 8], ['mythic', 3]];
  function newListing(r, at) {
    let x = r() * 100, rar = 'common'; for (const [k, w] of MKT_W) { if (x < w) { rar = k; break; } x -= w; }
    const vary = (p) => Math.max(0.03, Math.round(p * (0.8 + r() * 0.45) * 100) / 100);
    return { id: 's' + (S.steam.seq++), kind: 'planet', rarity: rar, seed: 3e7 + Math.floor(r() * 9e7), serial: irange(100, 20000, r), price: vary(valueOf(rar)), at };
  }
  function makeSteam(t) {
    const r = mulberry(((t / H) | 0) ^ 0x77);
    S.steam = { v: 3, seq: 1, list: [] };
    for (let i = 0; i < 160; i++) S.steam.list.push(newListing(r, t - Math.floor(r() * 6 * H)));
    S.steam.list.sort((a, b) => b.at - a.at);
    S.steam.list.push({ id: 'skey', kind: 'key', price: Math.round(RULES.STEAM_PRICE.key * (0.9 + r() * 0.2) * 100) / 100, stock: 40 + Math.floor(r() * 200), at: t });
  }
  let mktNext = 3000, mktAcc = 0;
  function marketFlow(dReal) {
    if (!S.steam || !S.steam.v) return; mktAcc += dReal; if (mktAcc < mktNext) return;
    mktAcc = 0; mktNext = 2500 + Math.random() * 3500;
    const L = S.steam.list, add = newListing(Math.random, now()); L.unshift(add); const gone = [];
    if (Math.random() < 0.45) { const pl = L.filter((x) => x.kind === 'planet' && x !== add); const g = pl[Math.floor(Math.random() * pl.length)]; if (g) { gone.push(g.id); S.steam.list = L.filter((x) => x !== g); } }
    const P = S.steam.list.filter((x) => x.kind === 'planet'); if (P.length > MKT_MAX) { const old = P[P.length - 1]; gone.push(old.id); S.steam.list = S.steam.list.filter((x) => x !== old); }
    save(); emit({ t: 'mkt', add, gone });
  }
  function steamBuy(listId) {
    const L = S.steam.list.find((x) => x.id === listId); if (!L) return fail('Angebot weg');
    if (S.wallet + 1e-9 < L.price) return fail('Steam-Guthaben reicht nicht');
    S.wallet = Math.round((S.wallet - L.price) * 100) / 100;
    let got = null;
    if (L.kind === 'planet') { got = { id: 'p' + (S.nextId++), t: 'planet', rarity: L.rarity, seed: L.seed, serial: L.serial, kv: 'B2', got: now(), bought: true, gi: nextGi(S) }; S.items.push(got); }
    else S.bag[L.kind]++;
    if (L.stock) { L.stock--; if (!L.stock) S.steam.list = S.steam.list.filter((x) => x !== L); }
    else S.steam.list = S.steam.list.filter((x) => x !== L);
    log('Steam-Markt: ' + (got ? RAR_LABEL[got.rarity] + ' #' + got.serial : '1 Schlüssel') + ' gekauft für ' + euro(L.price), 'steam'); save(true); emit({ t: 'inv' }); emit({ t: 'bag' });
    return { ok: true, item: got };
  }
  function steamSell(itemId) {
    const it = byId(itemId); if (!it || it.t !== 'planet') return fail('Kein Planet');
    if (it.lock) return fail('Dieser Planet ist an dein Konto gebunden und nicht handelbar');
    if (slotOf(itemId)) return fail('Erst vom Platz nehmen');
    const v = Math.round(steamValue(it) * (1 - RULES.STEAM_FEE) * 100) / 100;
    S.items = S.items.filter((x) => x !== it); S.wallet = Math.round((S.wallet + v) * 100) / 100;
    log('Steam-Markt: ' + RAR_LABEL[it.rarity] + ' #' + it.serial + ' verkauft für ' + euro(v), 'steam'); save(true); emit({ t: 'inv' }); emit({ t: 'bag' }); return { ok: true, v };
  }
  function steamSellKey() {
    if ((S.bag.key || 0) - (S.keyB || 0) < 1) return fail(S.keyB ? 'Dein Schlüssel ist gebunden (nicht handelbar)' : 'Du hast keinen Schlüssel');
    const v = Math.round(RULES.STEAM_PRICE.key * (1 - RULES.STEAM_FEE) * 100) / 100;
    S.bag.key--; S.wallet = Math.round((S.wallet + v) * 100) / 100; log('Steam-Markt: 1 Schlüssel verkauft für ' + euro(v), 'steam'); save(true); emit({ t: 'bag' }); return { ok: true, v };
  }

  // ---------- Test ----------
  function cheat(what) {
    if (what === 'post') { S.post++; emit({ t: 'post', n: 1 }); }
    if (what === 'sig') S.bag.sig += 1;
    if (what === 'staub') S.bag.staub += 2000;
    if (what === 'key') gotKey(1);
    if (what === 'chests') CHESTS.forEach((c, i) => { S.bag[c] += [20, 8, 4, 2, 1][i]; });
    if (what === 'wallet') S.wallet += 50;
    if (what === 'planets') { for (let i = 0; i < 5; i++) S.items.push(newPlanetItem(S, rollRarity(Math.random))); emit({ t: 'inv' }); }
    if (what === 'potUp') S.server.pot.circ = Math.round(S.server.pot.circ * 1.3);
    if (what === 'potDown') S.server.pot.circ = Math.round(S.server.pot.circ / 1.3);
    save(true); emit({ t: 'bag' }); emit({ t: 'slots' });
  }

  const euro = (v) => v.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });

  return {
    get S() { return S; }, load, save, reset, now, on: (f) => listeners.add(f), emit, byId, log, interval, tick, skip, setSpeed, setOnline,
    openPost, claimSignals, slotById, slotOf, nextSlotN, slotCost, assign, unassign, store, collect, collectAll, openChests, chestCount, unlockSlot, slotUp, lvlCost,
    pot, keyChance, canBurn, burnGain, burn, suck, looted, steamBuy, steamSell, steamSellKey, steamValue, supply, cheat, tutSkip, euro, canPay, pay, missing, H, MIN
  };
})();
