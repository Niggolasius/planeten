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
  function emptyBag() { const b = { staub: 0, key: 0, sig: 0, sigT: 0, am: 0 }; CHESTS.forEach((c) => { b[c] = 0; }); CRYS.forEach((c) => { b[c] = 0; }); return b; }
  function fresh() {
    const t = Date.now();
    const s = {
      v: 3, created: t, skip: 0, speed: 1, lastTick: t, online: true, dropMs: 0, post: 1,
      bag: emptyBag(), wallet: RULES.WALLET_START, items: [], nextId: 1, slots: [],
      graves: [], log: [], steam: null, ship: null, tut: { step: 0 }, tutV: 3, keyB: 0, bp: [], bpV: 1,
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
    if (!S) { S = fresh(); log('Welcome! Your first Signal Card is ready to collect.', 'info'); }
    if (!S.items.some((x) => x.t === 'ufo')) starterShip(S);
    const b = emptyBag(); for (const k in b) if (S.bag[k] == null) S.bag[k] = 0;
    if (!S.tutV) { if (S.tut && S.tut.step >= 2) S.tut.step++; else if (S.tut && S.tut.step === 1) { S.bag.key++; S.keyB = (S.keyB || 0) + 1; } S.tutV = 2; } if (S.tutV === 2) { if (S.tut && S.tut.step >= 4) S.tut.step++; S.tutV = 3; } // Tutorial-Schritte „Platz 3“ eingefügt
    S.keyB = S.keyB || 0;
    if (S.sigT != null) { const t = Math.min(S.sigT, S.bag.sig); S.bag.sig -= t; S.bag.sigT = (S.bag.sigT || 0) + t; delete S.sigT; } // 08.12.: Händler-Karten eigener Stapel
    if (!S.bpV) { S.bp = S.bp || []; for (const it of S.items) if (it.t === 'planet' && !it.lock) addBp(it); for (const g of S.graves || []) if (!g.lock) addBp(g); S.bpV = 1; } // Blaupausen für schon vorhandene Planeten
    pvpS();
    S.lastTick = now();
    return S;
  }
  let saveT = 0;
  function save(force) { const t = Date.now(); if (!force && t - saveT < 1500) return; saveT = t; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* voll oder blockiert */ } }
  function reset() { S = fresh(); log('Fresh start. Your first Signal Card is ready to collect.', 'info'); save(true); emit({ t: 'reset' }); }

  const now = () => Date.now() + (S ? S.skip : 0);
  const byId = (id) => S.items.find((x) => x.id === id);
  function log(text, kind) { S.log.unshift({ at: now(), text, kind: kind || 'info' }); if (S.log.length > 60) S.log.length = 60; }
  const fail = (msg) => ({ ok: false, msg });

  // ---------- Server (simuliert) ----------
  function starterShip(s) {
    const u = { id: 'u' + (s.nextId++), t: 'ufo', rarity: 'common', seed: 4242 + Math.floor(Math.random() * 999), form: 'rund', serial: 0, name: 'Placeholder UFO', starter: true, got: Date.now() };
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
      if (got) { log(got === 1 ? 'New Signal Card ready to collect' : got + ' new Signal Cards ready to collect', 'drop'); emit({ t: 'post', n: got }); }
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
  const missing = (cost) => Object.keys(cost).filter((k) => (S.bag[k] || 0) < cost[k]).map((k) => (cost[k] - (S.bag[k] || 0)).toLocaleString('en-US') + ' ' + (GOODS[k].short || GOODS[k].label)).join(' and ');

  // ---------- Tutorial ----------
  // 0 Signal öffnen (gebundener Schlüssel) · 1 Start-Planet auf Platz 1 · 2 Platz 2 freischalten · 3 Übungs-Planet verbrennen (gebundener Schlüssel) · 4 Platz 3 freischalten · 5 Platz auf Level 2 · 6 fertig
  function tut(step) {
    if (!S.tut || S.tut.step !== step) return;
    S.tut.step = step + 1;
    if (step === 2) tutLateBurnItem();
    if (S.tut.step >= 6) tutGift();
    emit({ t: 'tut' });
  }
  function tutSkip() {
    if (!S.tut || S.tut.step >= 6) return;
    while (S.tut.step < 6) { const st = S.tut.step; if (st === 0 && (S.post > 0 || S.bag.sig > 0)) { claimSignals(); openPost({ kind: 'sig' }); continue; } if (st === 1) { const p = S.items.find((x) => x.lock === 'start'); const f = S.slots.find((x) => !x.pid); if (p && f && !slotOf(p.id)) { assign(f.id, p.id); continue; } } if ((st === 2 || st === 4) && S.keyB > 0 && unlockSlot().ok) continue; if (st === 3) { S.bag.key++; S.keyB = (S.keyB || 0) + 1; } S.tut.step++; if (st === 2) tutLateBurnItem(); }
    tutGift(); save(true); emit({ t: 'tut' }); emit({ t: 'inv' });
  }
  // Nicolas 07.12.: direkt nach dem Tutorial eine echte Signal-Karte (nicht gebunden). Der Stunden-Takt startet danach neu.
  function tutGift() { if (S.tutGift) return; S.tutGift = 1; S.tutEnd = 0; /* v96: Abschluss-Karte offen (alte Spielstände haben undefined = keine Karte) */ S.post++; S.dropMs = 0; log('Tutorial complete! A bonus Signal Card is ready to collect. After that, a new one arrives every hour while you are online.', 'drop'); emit({ t: 'post', n: 1 }); }
  function tutLateBurnItem() { if (!S.items.some((x) => x.lock === 'burn')) { S.items.push(newPlanetItem(S, 'common', { lock: 'burn' })); log('Practice Planet arrived (for burning only)', 'drop'); emit({ t: 'inv' }); } }

  // ---------- Drop ----------
  function claimSignals() {
    const n = S.post; if (n <= 0) return fail('No new Signal Card');
    S.post = 0; S.bag.sig += n; log('Collected ' + (n > 1 ? n + ' Signal Cards' : 'Signal Card'), 'drop'); save(true); emit({ t: 'bag' }); emit({ t: 'claim', n }); return { ok: true, n };
  }
  // Signal-Karte einlösen: 100 % Planet, dazu Schlüssel-Chance (Topf-Faktor)
  // opt.kind: 'sig' = normale Karte (gibt 1 Antimatter), 'sigT' = Händler-Karte (kein Antimatter); ohne Angabe erst normale
  function openPost(opt) {
    if (S.bag.sig + (S.bag.sigT || 0) <= 0) return fail('No Signal Card in your inventory');
    const want = opt && opt.kind; const trader = want === 'sigT' ? S.bag.sigT > 0 : want === 'sig' ? S.bag.sig <= 0 : S.bag.sig <= 0;
    if (trader) S.bag.sigT--; else S.bag.sig--; emit({ t: 'bag' });
    let it, bonus = null, key = 0;
    if (S.tut && S.tut.step === 0) {
      it = newPlanetItem(S, 'common', { lock: 'start' });
      S.items.push(it); log('Your first planet: Common #' + it.serial, 'drop');
      S.bag.key++; S.keyB = (S.keyB || 0) + 1; key = 1; log('Key found (account-bound)', 'key'); // Tutorial-Schlüssel für Platz 3, zählt nicht zum Umlauf
      tut(0);
    } else {
      const r = Math.random;
      const rarity = (opt && opt.rarity) || rollRarity(r);
      it = newPlanetItem(S, rarity);
      const bonusKind = opt && opt.bonus ? opt.bonus : rollBonus(r);
      if (bonusKind) bonus = newPlanetItem(S, bonusKind);
      S.items.push(it); if (bonus) S.items.push(bonus);
      if (Math.random() * 100 < keyChance(RULES.KEY_SIG)) { key = 1; gotKey(1); log('Key found!', 'key'); }
      log(RAR_LABEL[rarity] + ' Planet #' + it.serial + ' found', 'drop');
    }
    addBp(it); if (bonus) addBp(bonus);
    const am = it.lock || trader ? 0 : 1; // 1 Antimatter je echtem Drop; Tutorial-Planeten (06.12.) und beim Händler gekaufte Karten (07.12.) geben keine
    if (am) { S.bag.am = (S.bag.am || 0) + am; S.stats.am = (S.stats.am || 0) + am; }
    save(true); emit({ t: 'inv' }); emit({ t: 'bag' });
    return { ok: true, item: it, bonus, key, keyB: it.lock === 'start' ? 1 : 0, am };
  }

  // Händler: Antimatter → 1 Signal-Karte (ohne Antimatter beim Öffnen)
  function buyCard() {
    const c = RULES.AM_CARD; if ((S.bag.am || 0) < c) return fail('You need ' + c + ' Antimatter (you have ' + (S.bag.am || 0) + ')');
    S.bag.am -= c; S.bag.sigT = (S.bag.sigT || 0) + 1; S.stats.amSpent = (S.stats.amSpent || 0) + c;
    log('Traded ' + c + ' Antimatter for a Signal Card', 'drop'); save(true); emit({ t: 'bag' }); return { ok: true };
  }

  // ---------- Plätze und Truhen ----------
  const slotById = (id) => S.slots.find((s) => s.id === id);
  const slotOf = (pid) => { const s = S.slots.find((x) => x.pid === pid); return s ? { type: 'mine', slot: s } : null; };
  const nextSlotN = () => S.slots.length + 1;
  const slotCost = (n) => ({ key: RULES.slotKeys(n) });
  // Fortschreiben: jede volle (Platz-)Stunde 1 Truhe. Bei 10 Truhen Pause, der Fortschritt bleibt stehen.
  function advance(sl, t) {
    t = t || now(); const it = sl.pid && byId(sl.pid); const dtH = Math.max(0, (t - sl.at) / H); sl.at = t;
    if (!it || !dtH || !mineChest(it.rarity)) return;
    const cap = chestCap(sl.lvl, it.rarity);
    if (sl.chests >= cap) { sl.prog = 0; return; }
    sl.prog += dtH * slotRate(sl.lvl);
    const ticks = Math.floor(sl.prog + 1e-9), add = Math.min(ticks * chestsPerTick(it.rarity), cap - sl.chests); // Sonne/Loch: mehrere Truhen je Takt, an der Lager-Grenze gekappt
    sl.chests += add; sl.prog -= ticks;
    if (sl.chests >= cap) sl.prog = 0;
  }
  function store(sl) {
    const it = sl.pid && byId(sl.pid); if (!it) return { chests: 0, cap: chestCap(sl.lvl, null), full: false, n: 0 };
    advance(sl); const st = pstats(it, sl.lvl);
    const cap = chestCap(sl.lvl, it.rarity), full = sl.chests >= cap;
    return { it, st, chests: sl.chests, cap, full, n: sl.chests, prog: full ? 1 : sl.prog,
      toNextMin: full ? 0 : (1 - sl.prog) * st.chestMin, toFullMin: full ? 0 : (Math.ceil((cap - sl.chests) / st.per) - sl.prog) * st.chestMin };
  }
  function assign(slotId, itemId) {
    const sl = slotById(slotId); if (!sl) return fail('Slot not found');
    const it = byId(itemId); if (!it) return fail('Planet not found');
    if (it.t !== 'planet' || !mineChest(it.rarity)) return fail('This item cannot mine');
    if (it.lock === 'burn') return fail('The Practice Planet can only be burned');
    if (slotOf(itemId)) return fail('Already on a slot');
    if (sl.pid) return fail('Slot is occupied');
    sl.pid = itemId; sl.chests = 0; sl.prog = 0; sl.at = now();
    if (it.lock === 'start') tut(1);
    save(true); emit({ t: 'slots' }); return { ok: true };
  }
  function unassign(slotId) {
    const sl = slotById(slotId); if (!sl || !sl.pid) return fail('Slot is empty');
    const r = sl.chests ? collect(slotId, true) : null; sl.pid = null; sl.chests = 0; sl.prog = 0;
    save(true); emit({ t: 'slots' }); emit({ t: 'bag' }); return { ok: true, got: r && r.ok ? r.gain : null };
  }
  // Abholen: alle fertigen Truhen des Platzes wandern ins Inventar (stapeln nach Seltenheit)
  function collect(slotId, quiet) {
    const sl = slotById(slotId); if (!sl || !sl.pid) return fail('Slot is empty');
    const s = store(sl), it = s.it;
    if (!s.n) return fail('No chest yet · next in ' + Math.ceil(s.toNextMin) + ' min');
    const k = 'ch_' + mineChest(it.rarity), n = sl.chests;
    S.bag[k] += n; S.stats.chests += n;
    const wasFull = s.full; sl.chests = 0; if (wasFull) { sl.prog = 0; sl.at = now(); }
    const rows = Array.from({ length: n }, (_, i) => ({ h: i + 1, chest: mineChest(it.rarity) }));
    const who = { id: it.id, name: RAR_LABEL[it.rarity] + ' #' + String(it.serial).padStart(5, '0'), rarity: it.rarity, slot: S.slots.indexOf(sl) + 1 };
    if (!quiet) { save(true); emit({ t: 'bag' }); emit({ t: 'slots' }); }
    return { ok: true, n, gain: { [k]: n }, rows, who };
  }
  function collectAll() {
    const g = {}; let n = 0; const parts = [];
    for (const sl of S.slots) { if (!sl.pid || !store(sl).n) continue; const r = collect(sl.id, true); if (r.ok) { n++; parts.push(r); for (const k in r.gain) g[k] = (g[k] || 0) + r.gain[k]; } }
    save(true); emit({ t: 'bag' }); emit({ t: 'slots' }); return { n, gain: g, parts };
  }
  // Truhen öffnen: je Truhe 1 Kristall, Seltenheit nach Truhen-Tabelle (Nicolas 07.12.). kind = 'ch_common' … oder 'all'
  function openChests(kind, n) {
    const kinds = kind === 'all' ? CHESTS.filter((c) => S.bag[c] > 0) : [kind];
    const rows = []; let staub = 0; const got = {};
    for (const c of kinds) {
      if (!GOODS[c] || !GOODS[c].chest) continue;
      const have = S.bag[c], take = n === 'all' || kind === 'all' ? have : Math.min(have, n || 1);
      const r = GOODS[c].chest;
      for (let i = 0; i < take; i++) { const cr = rollCrystal(r); const v = RULES.CRYSTAL_VALUE[cr]; rows.push({ rarity: r, cr, staub: v }); staub += v; got[cr] = (got[cr] || 0) + 1; S.bag['cr_' + cr]++; }
      S.bag[c] -= take;
    }
    if (!rows.length) return fail('No chests to open');
    S.stats.opened += rows.length; S.stats.crystals = S.stats.crystals || {}; for (const k in got) S.stats.crystals[k] = (S.stats.crystals[k] || 0) + got[k];
    if (got.mythic) log('✦ Mythic Crystal found!', 'chest');
    log(rows.length + (rows.length > 1 ? ' chests' : ' chest') + ' opened: ' + RAR.filter((k) => got[k]).map((k) => got[k] + '× ' + RAR_LABEL[k]).join(', ') + ' Crystal', 'chest');
    save(true); emit({ t: 'bag' }); return { ok: true, rows, staub, got, n: rows.length };
  }
  // Kristalle beim NPC in Staub tauschen. kind = 'cr_common' … oder 'all'
  function sellCrystals(kind, n) {
    const kinds = kind === 'all' ? CRYS.filter((c) => S.bag[c] > 0) : [kind]; let staub = 0, cnt = 0;
    for (const c of kinds) { if (!GOODS[c] || !GOODS[c].crystal) continue; const take = n === 'all' || kind === 'all' ? S.bag[c] : Math.min(S.bag[c], n || 1); staub += take * RULES.CRYSTAL_VALUE[GOODS[c].crystal]; cnt += take; S.bag[c] -= take; }
    if (!cnt) return fail('No crystals to sell');
    S.bag.staub += staub; S.stats.dust += staub;
    log(cnt + (cnt > 1 ? ' crystals' : ' crystal') + ' sold to the trader: +' + staub.toLocaleString('en-US') + ' Dust', 'chest');
    save(true); emit({ t: 'bag' }); return { ok: true, staub, n: cnt };
  }
  const crystalCount = () => CRYS.reduce((a, c) => a + (S.bag[c] || 0), 0);
  const crystalValue = () => CRYS.reduce((a, c) => a + (S.bag[c] || 0) * RULES.CRYSTAL_VALUE[GOODS[c].crystal], 0);
  const chestCount = () => CHESTS.reduce((a, c) => a + (S.bag[c] || 0), 0);
  function unlockSlot() {
    const n = nextSlotN(); if (n > RULES.SLOT_CAP) return fail('Maximum of ' + RULES.SLOT_CAP + ' slots');
    const c = slotCost(n); if (!pay(c)) return fail('You need ' + missing(c));
    if (S.keyB > 0) S.keyB--; else usedKey(c.key); // gebundener Schlüssel zuerst, zählt nicht im Topf
    S.slots.push(newSlot(S, now())); log('Slot ' + n + ' unlocked (−1 Key)', 'key');
    if (S.tut && S.tut.step === 4) tut(4); else tut(2);
    save(true); emit({ t: 'slots' }); emit({ t: 'bag' }); return { ok: true, n };
  }
  const lvlCost = (sl) => sl.lvl >= RULES.SLOT_LVL_MAX ? null : RULES.SLOT_LVL_COST[sl.lvl - 1];
  function slotUp(slotId) {
    const sl = slotById(slotId); if (!sl) return fail('Slot not found');
    const c = lvlCost(sl); if (c == null) return fail('Slot is already at level ' + RULES.SLOT_LVL_MAX);
    advance(sl);
    if (!pay({ staub: c })) return fail('You need ' + missing({ staub: c }));
    sl.lvl++; log('Slot ' + (S.slots.indexOf(sl) + 1) + ' upgraded to level ' + sl.lvl + ' (−' + c + ' Dust)', 'slot');
    tut(5);
    save(true); emit({ t: 'slots' }); emit({ t: 'bag' }); return { ok: true, lvl: sl.lvl };
  }

  // ---------- Galaxie-PvP: fremde Planeten looten (Cooldown), Laderaum, Einlagern mit Bonus (Nicolas 06.12.) ----------
  // S.looted[gi] = Zeitpunkt des letzten Lootens. Laderaum = S.pvp.cargo (Liste aus Seltenheiten oder 'key'), bleibt im Schiff gespeichert.
  function pvpS() { if (!S.pvp) S.pvp = { cap: RULES.PVP.CARGO_START, cargo: [], carry: {}, stats: { looted: 0, banked: 0, bonus: 0, lost: 0, rams: 0 } }; return S.pvp; }
  const lootCd = (gi) => { const t = S.looted && S.looted[gi]; return t ? Math.max(0, t + RULES.PVP.LOOT_CD_MIN * MIN - now()) : 0; };
  function looted(gi) { return lootCd(gi) > 0; }
  // Looten: 1 Truhe der Planeten-Seltenheit in den Laderaum, kleine Schlüssel-Chance (Schlüssel liegt ebenfalls im Laderaum)
  function pvpLoot(gi, rarity) {
    if (!RAR.includes(rarity)) return fail('Suns and Black Holes cannot be looted');
    const P = pvpS(); if (lootCd(gi) > 0) return fail('This planet recharges in ' + Math.ceil(lootCd(gi) / 1000) + ' s');
    if (P.cargo.length >= P.cap) return fail('Cargo hold full. Store it at one of your planets.');
    S.looted = S.looted || {}; S.looted[gi] = now(); P.cargo.push(rarity); P.stats.looted++;
    let key = false; if (P.cargo.length < P.cap && Math.random() * 100 < keyChance(RULES.PVP.KEY_PCT)) { P.cargo.push('key'); key = true; }
    save(true); return { ok: true, got: rarity, key };
  }
  function pvpPick(kind) { const P = pvpS(); if (P.cargo.length >= P.cap) return false; P.cargo.push(kind); save(); return true; }
  function pvpDrop() { const P = pvpS(), c = P.cargo.slice(); P.cargo = []; P.stats.lost += c.length; save(true); return c; }
  // Einlagern: Truhen ins Inventar, Bonus nach Seltenheit des Planeten (fest, Rest wird gutgeschrieben), Schlüssel in den Beutel
  function pvpBank(rarity, via) {
    const P = pvpS(), c = P.cargo.slice(); if (!c.length) return fail('Your cargo hold is empty');
    const chests = c.filter((x) => x !== 'key'), keys = c.length - chests.length;
    const rate = RULES.PVP.BANK_BONUS[rarity] || 0, acc = (P.carry[rarity] || 0) + chests.length * rate, nb = Math.floor(acc + 1e-9);
    P.carry[rarity] = acc - nb;
    const bonus = []; for (let i = 0; i < nb; i++) bonus.push(chests[i % chests.length]);
    for (const r of chests.concat(bonus)) S.bag['ch_' + r] += 1;
    if (keys) gotKey(keys);
    P.cargo = []; P.stats.banked += chests.length; P.stats.bonus += nb; S.stats.chests += chests.length + nb;
    log('Cargo stored at a ' + RAR_LABEL[rarity] + ' planet' + (via === 'hole' ? ' (wormhole)' : '') + ': ' + chests.length + ' chests' + (nb ? ' + ' + nb + ' bonus' : '') + (keys ? ', ' + keys + ' Key' + (keys > 1 ? 's' : '') : ''), 'chest');
    save(true); emit({ t: 'bag' }); return { ok: true, chests, bonus, keys, rate };
  }
  function pvpHole() { if ((S.bag.am || 0) < RULES.PVP.HOLE_AM) return fail('You need ' + RULES.PVP.HOLE_AM + ' Antimatter'); S.bag.am -= RULES.PVP.HOLE_AM; save(true); emit({ t: 'bag' }); return { ok: true }; }
  function cargoUp() {
    const P = pvpS(); if (P.cap >= RULES.PVP.CARGO_MAX) return fail('Cargo hold is at the maximum (' + RULES.PVP.CARGO_MAX + ')');
    const k = RULES.PVP.CARGO_KEY; if ((S.bag.key || 0) < k) return fail('You need ' + k + ' Key');
    S.bag.key -= k; if (S.keyB > 0) S.keyB = Math.max(0, S.keyB - k); else usedKey(k);
    P.cap++; log('Cargo hold expanded to ' + P.cap + ' (−' + k + ' Key)', 'key'); save(true); emit({ t: 'bag' }); return { ok: true, cap: P.cap };
  }
  // Blaupausen: jeder Planeten-Drop legt 1 Blaupause in ein eigenes Inventar (Nicolas 06.12.); Nutzung (Kulisse, Fähigkeits-Skins) später
  function addBp(it) { if (!it || it.lock) return; S.bp = S.bp || []; S.bp.unshift({ id: 'b' + (S.nextId++), rarity: it.rarity, seed: it.seed, serial: it.serial, kv: it.kv, at: now() }); }
  // alt (Saugstrahl 1x pro Planet), bleibt für ältere Aufrufe
  function suck(gi, rarity) { const r = pvpLoot(gi, rarity); return r.ok ? { ok: true, gain: { staub: 0 } } : r; }

  // ---------- Verbrennen ----------
  function canBurn(it) {
    if (!it || it.t !== 'planet') return 'Not a planet';
    if (!RAR.includes(it.rarity)) return 'Suns and Black Holes cannot be burned';
    if (slotOf(it.id)) return 'Remove it from its slot first';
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
    log(RAR_LABEL[it.rarity] + ' #' + it.serial + ' burned: +' + res.staub + ' Dust' + (res.key ? ', +1 Key' + (res.keyB ? ' (account-bound)' : '!') : ''), 'burn');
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
    const L = S.steam.list.find((x) => x.id === listId); if (!L) return fail('This listing is gone');
    if (S.wallet + 1e-9 < L.price) return fail('Not enough Steam Wallet funds');
    S.wallet = Math.round((S.wallet - L.price) * 100) / 100;
    let got = null;
    if (L.kind === 'planet') { got = { id: 'p' + (S.nextId++), t: 'planet', rarity: L.rarity, seed: L.seed, serial: L.serial, kv: 'B2', got: now(), bought: true, gi: nextGi(S) }; S.items.push(got); }
    else S.bag[L.kind]++;
    if (L.stock) { L.stock--; if (!L.stock) S.steam.list = S.steam.list.filter((x) => x !== L); }
    else S.steam.list = S.steam.list.filter((x) => x !== L);
    log('Steam Market: bought ' + (got ? RAR_LABEL[got.rarity] + ' #' + got.serial : '1 Key') + ' for ' + euro(L.price), 'steam'); save(true); emit({ t: 'inv' }); emit({ t: 'bag' });
    return { ok: true, item: got };
  }
  function steamSell(itemId) {
    const it = byId(itemId); if (!it || it.t !== 'planet') return fail('Not a planet');
    if (it.lock) return fail('This planet is bound to your account and cannot be traded');
    if (slotOf(itemId)) return fail('Remove it from its slot first');
    const v = Math.round(steamValue(it) * (1 - RULES.STEAM_FEE) * 100) / 100;
    S.items = S.items.filter((x) => x !== it); S.wallet = Math.round((S.wallet + v) * 100) / 100;
    log('Steam Market: sold ' + RAR_LABEL[it.rarity] + ' #' + it.serial + ' for ' + euro(v), 'steam'); save(true); emit({ t: 'inv' }); emit({ t: 'bag' }); return { ok: true, v };
  }
  function steamSellKey() {
    if ((S.bag.key || 0) - (S.keyB || 0) < 1) return fail(S.keyB ? 'Your Key is account-bound (not tradable)' : 'You have no Key');
    const v = Math.round(RULES.STEAM_PRICE.key * (1 - RULES.STEAM_FEE) * 100) / 100;
    S.bag.key--; S.wallet = Math.round((S.wallet + v) * 100) / 100; log('Steam Market: sold 1 Key for ' + euro(v), 'steam'); save(true); emit({ t: 'bag' }); return { ok: true, v };
  }

  // ---------- Test ----------
  function cheat(what) {
    if (what === 'post') { S.post++; emit({ t: 'post', n: 1 }); }
    if (what === 'sig') S.bag.sig += 1;
    if (what === 'sigT') S.bag.sigT = (S.bag.sigT || 0) + 1;
    if (what === 'staub') S.bag.staub += 2000;
    if (what === 'key') gotKey(1);
    if (what === 'chests') CHESTS.forEach((c, i) => { S.bag[c] += [20, 8, 4, 2, 1][i]; });
    if (what === 'wallet') S.wallet += 50;
    if (what === 'planets') { for (let i = 0; i < 5; i++) { const it = newPlanetItem(S, rollRarity(Math.random)); S.items.push(it); addBp(it); } emit({ t: 'inv' }); }
    if (what === 'am') S.bag.am = (S.bag.am || 0) + 5;
    if (what === 'potUp') S.server.pot.circ = Math.round(S.server.pot.circ * 1.3);
    if (what === 'potDown') S.server.pot.circ = Math.round(S.server.pot.circ / 1.3);
    save(true); emit({ t: 'bag' }); emit({ t: 'slots' });
  }

  const euro = (v) => v.toLocaleString('en-US', { style: 'currency', currency: 'EUR' });

  return {
    get S() { return S; }, load, save, reset, now, on: (f) => listeners.add(f), emit, byId, log, interval, tick, skip, setSpeed, setOnline,
    openPost, claimSignals, sigAll: () => S.bag.sig + (S.bag.sigT || 0), slotById, slotOf, nextSlotN, slotCost, assign, unassign, store, collect, collectAll, openChests, sellCrystals, buyCard, crystalCount, crystalValue, chestCount, unlockSlot, slotUp, lvlCost,
    pot, keyChance, canBurn, burnGain, burn, suck, looted, lootCd, pvpS, pvpLoot, pvpPick, pvpDrop, pvpBank, pvpHole, cargoUp, steamBuy, steamSell, steamSellKey, steamValue, supply, cheat, tutSkip, euro, canPay, pay, missing, H, MIN
  };
})();
