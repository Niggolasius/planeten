// ================= Kampf-Prototyp (eingefügt in combat-demo.template.html, gleicher Gültigkeitsbereich) =================
// Inhalt: Aliens mit KI, Zauberstab-Schuss, 5 Fähigkeiten, Treffer-Feedback, Loot mit 4 Plätzen, Level, Test-Werkzeuge.
// Regeln aus der AshenHollow-Übergabe: kein Hitstop, nichts Neues bauen im Treffer-Moment (Pools), Kamerawackeln dezent + abschaltbar.

// ---------- Werte ----------
const CB_LVL_SPAN = { common: [1, 20], rare: [15, 40], epic: [35, 65], legendary: [60, 90], mythic: [85, 100] };
const CB_TM = (t) => Math.pow(1.38, t - 1);             // Wertzuwachs pro Tier
const CB_LM = (lvl) => Math.pow(1.38, (lvl - 1) / 10);  // Gegnerzuwachs pro Kampflevel (passt zu Tier)
const cbTier = (lvl) => clamp(Math.ceil(lvl / 10), 1, 10);
const CB_ENEMY = {
  spaeher: { hp: 40, dmg: 8, xp: 10, reach: 1.5, cd: 1.2, wind: 0.35, w: 50 },
  stachler: { hp: 80, dmg: 12, xp: 18, reach: 1.9, cd: 1.4, wind: 0.4, w: 30 },
  waechter: { hp: 170, dmg: 18, xp: 35, reach: 2.4, cd: 1.7, wind: 0.5, w: 15 },
  koloss: { hp: 380, dmg: 30, xp: 80, reach: 3.4, cd: 2.4, wind: 0.8, w: 5, slam: 5 }
};
const CB_ABIL = {
  chain: { name: 'Blitzspeer', cd: [4, 3.5, 3], dmg: [12, 18] },
  hole: { name: 'Schwarzes Loch', cd: 9, dmg: [3, 5], blast: [30, 45] },
  planet: { name: 'Here comes a planet', cd: [22, 28, 40], dmg: [80, 120] },
  boss: { name: 'Boss fight', cd: 30, dmg: [15, 25] },
  bat: { name: 'Baseball!', cd: 12, dmg: [25, 40] },
  hammer: { name: 'Hammer', cd: [7, 8, 9], dmg: [35, 55] }
};
const CB_KINDS = ['chain', 'hole', 'planet', 'boss', 'bat', 'hammer'];
// 3 Stufen für alle Fähigkeiten: Tier 1-3 = Stufe 1, 4-7 = Stufe 2, 8-10 = Stufe 3
const ST_HOLE = { size: [1, 1.35, 1.7], pull: [10, 14, 18], dur: [2.6, 3.0, 3.6], tick: [1, 1.3, 1.6], blast: [8, 11, 14], circle: [4, 5.5, 7] };
const ST_CHAIN = { jumps: [0, 2, 4], range: [0, 2, 4], width: [1, 1.35, 1.8], shock: [0.2, 0.35, 0.55] };
const ST_BOSS = { scale: [1.35, 1.75, 2.2], life: [22, 26, 30], hp: [6, 8, 11], slam: [5.5, 7, 9], dmg: [1, 1.3, 1.7] };
const ST_BAT = { scale: [1, 1.3, 1.65], reach: [4.6, 5.4, 6.2], knock: [26, 40, 58] };   // Rückstoß in m/s je Stufe (x Regler)
const ST_HAM = { scale: [1, 1.5, 2.1], radius: [4.5, 6.5, 9], flat: [1.0, 1.3, 1.7], slow: [2, 2.5, 3], shake: [0.45, 0.7, 1.0] };
const abSt = (ab) => planetStage(ab.tier);
const PL_STYLES = ['supernova', 'asche', 'kristall', 'feuerwerk', 'schwarzloch', 'kette', 'zufall'];
const PL_STYLE_NAME = { supernova: 'Supernova', asche: 'Asche', kristall: 'Kristallbruch', feuerwerk: 'Feuerwerk', schwarzloch: 'Schwarzes Loch', kette: 'Kettenreaktion', zufall: 'Zufall' };
const DEATH_STYLES = ['mix', 'splitter', 'staub', 'partikel', 'glieder', 'sofort'];
const DEATH_NAME = { mix: 'gemischt', splitter: 'zersplittern', staub: 'zu Staub zerbröseln', partikel: 'Partikel-Explosion', glieder: 'Körperteile fallen ab', sofort: 'sofort zerplatzen' };
const COINS = { spaeher: [2, 3], stachler: [3, 5], waechter: [5, 8], koloss: [10, 15] };
const CB_SLOT = { wand: 'Zauberstab', armor: 'Rüstung', ability: 'Fähigkeit', ring: 'Ring' };
const CB_TIERCOL = ['#b9c0d4', '#8fe39a', '#6fd3ff', '#5a8cff', '#b77cff', '#ff7ce0', '#ffb02e', '#ff6a3d', '#ff3d6e', '#ffffff'];
const planetStage = (t) => t <= 3 ? 0 : t <= 7 ? 1 : 2;
const PLANET_R = [1.8, 5, 40], PLANET_FALL = [1.0, 1.5, 3.2], PLANET_H = [40, 70, 420], PLANET_BLAST = [3.5, 9, 46];
// Pool: so viele fertig gebaute Zufallsplaneten je Stufe; benutzte werden in ruhigen Momenten neu gewürfelt
const PLANET_POOL = 3, PLANET_RARS = [['common', 'rare'], ['rare', 'epic', 'legendary'], ['legendary', 'mythic']];
let cbExploder = null, cbXSound = null;

// Regler im Test-Menü
const CBT = {
  // Planet-Fähigkeit
  // Standardwerte = Nicolas' Einstellungen vom 01.12.2026 23:14
  plStyle: 'kristall', plSpeed: 2, plDist: 900, slowK: 0.12, slowDur: 1.5, slowFov: 10, plWave: 2, slowAfter: 0.15, plBoost: 1,
  // Gegner
  aggro: 20, flinch: 3.5, flinchStop: 0.8, flinchPush: 2.5, death: 'glieder', deathLie: 0, deathFly: 0.8, deathUp: 1.3, ragdoll: 2, limbOff: 0.35, gear: true,
  camps: 150, campSize: 8, simDist: 60, lodDist: 35, batKnock: 1, batUp: 0.25, spearSpeed: 62, spearGrav: 8, stunT: 2, rivalAcc: 0.55, rivalSight: 60, fullLoot: true, flinchMax: 1, poiseT: 2,
  propDist: 140, camDist: 4.4, camUp: 0.45, camTilt: 0, holdCast: true,
  boltSpeed: 75, ricoRange: 10, laserTick: 0.07, laserRange: 45, laserW: 1, holeCircle: 1, holeH: 3,
  aimAssist: 1, camSide: 1.2, hitstop: 0, meleeAssist: 2,
  colors: 1, ts: 1, god: false, maxAlive: 34, shake: 0, nums: true, bars: 'hit', chainJumps: 3, chainRange: 8, chainDelay: 0.025, lvlOverride: 0, testTier: 9, freeCd: false };
const CB_TS = () => CBT.ts * (CB && CB.hitstop > 0 ? 0.05 : 1);  // Treffer-Stopp beim Nahkampf: Spiel friert kurz fast ein
let CB = null; // Kampfzustand pro Planet

// ---------- Hangar ----------
function cbPlanetLvl(h) { const [a, b] = CB_LVL_SPAN[h.rarity] || [1, 10]; return a + (h.seed % (b - a + 1)); }
function combatDetail(h, kv, t) {
  const lvl = cbPlanetLvl(h);
  kv.append(el('span', '', 'Kampflevel'), el('b', '', lvl + ' (Tier ' + cbTier(lvl) + ')'));
  t.innerHTML = '<b style="color:#8fd3ff">Kampf-Prototyp.</b> Aliens auf Kampflevel ' + lvl + '. Linke Maus Zauberstab, rechte Maus oder Q Fähigkeit, 1–6 Fähigkeit wechseln, I Inventar.';
  $('#bDef').textContent = 'Kämpfen';
}

// ---------- Farben eines Fundorts ----------
function cbColors(pc, json) {
  const pal = pc.pal.slice().sort((a, b) => { const x = {}, y = {}; a.getHSL(x); b.getHSL(y); return (y.s * (1 - Math.abs(y.l - 0.5))) - (x.s * (1 - Math.abs(x.l - 0.5))); });
  const a = pal[0].clone(), b = (pal[1] || pal[0]).clone();
  const ha = {}; a.getHSL(ha); if (ha.s < 0.25) a.setHSL(pc.hue, 0.6, 0.55);
  const glow = pc.glow ? pc.glow.clone() : a.clone().offsetHSL(0, 0, 0.18);
  const gh = {}; glow.getHSL(gh); glow.setHSL(gh.h, Math.max(0.55, gh.s), clamp(gh.l, 0.55, 0.75));
  // Farbvielfalt: dritte Farbe + Akzent (Farbton am weitesten weg von a) + ganze Palette für Funken
  const hue = (c) => { const o = {}; c.getHSL(o); return o; }, dh = (x, y) => { const d = Math.abs(x - y) % 1; return Math.min(d, 1 - d); };
  const rest = pal.slice(2).filter((x) => hue(x).s > 0.2);
  const c3 = (rest[0] || b.clone().offsetHSL(0.12, 0, 0.05)).clone();
  let acc = null, best = 0.15; for (const x of pal) { const d = dh(hue(x).h, ha.h); if (d > best && hue(x).s > 0.25) { best = d; acc = x.clone(); } }
  if (!acc) acc = new THREE.Color().setHSL((ha.h + 0.45) % 1, 0.65, 0.6);
  const ah = hue(acc); acc.setHSL(ah.h, Math.max(0.55, ah.s), clamp(ah.l, 0.5, 0.7));
  const all = [glow, acc, c3, a, b].map((x) => '#' + x.getHexString());
  return { a: '#' + a.getHexString(), b: '#' + b.getHexString(), glow: '#' + glow.getHexString(), c3: '#' + c3.getHexString(), acc: '#' + acc.getHexString(), all, hue: pc.hue, from: json.name };
}
// Farbvielfalt-Regler (CBT.colors): 0 = bisher (2-3 Farben), 1 = volle Planeten-Palette
function cbK(c, key) {
  const k = CBT.colors, fb = { c3: c.b, acc: c.glow }[key] || c.a; const v = c[key] || fb;
  return k >= 1 ? v : '#' + new THREE.Color(fb).lerp(new THREE.Color(v), k).getHexString();
}
// Funkenfarbe: mal Leuchtfarbe, mal Akzent, mal dritte Farbe
function cbSC(c) { const r = Math.random(); return new THREE.Color(CBT.colors < 0.5 || !c.all ? c.glow : r < 0.45 ? c.glow : r < 0.75 ? c.acc : c.c3); }
const roll = (r) => r[0] + Math.random() * (r[1] - r[0]);
function cbMakeItem(slot, tier, cols, kind) {
  const tm = CB_TM(tier), v = () => 0.88 + Math.random() * 0.24;
  const it = { id: Math.random().toString(36).slice(2, 9), slot, tier, cols, kind: kind || null };
  if (slot === 'wand') it.dmg = [Math.round(8 * tm * v()), Math.round(12 * tm * v())];
  if (slot === 'ring') it.dmg = [Math.round(2 * tm * v()), Math.round(4 * tm * v())];
  if (slot === 'armor') { it.hp = Math.round(80 * tm * v()); it.def = Math.round(6 * tier * v()); }
  if (slot === 'ability') { const A = CB_ABIL[kind]; it.dmg = [Math.round(A.dmg[0] * tm * v()), Math.round(A.dmg[1] * tm * v())]; if (A.blast) it.blast = [Math.round(A.blast[0] * tm * v()), Math.round(A.blast[1] * tm * v())]; }
  if (it.dmg && it.dmg[1] < it.dmg[0]) it.dmg.reverse();
  return it;
}
const cbItemName = (it) => it.slot === 'ability' ? CB_ABIL[it.kind].name : it.slot === 'wand' && it.kind === 'laser' ? 'Laserkanone' : it.slot === 'wand' && it.rico ? 'Zauberstab (Abpraller)' : CB_SLOT[it.slot];

// ---------- Stil-Bausteine für Ausrüstung ----------
function cbWandGeo(c) {
  return mergeGeos([
    at(part(new THREE.CapsuleGeometry(0.028, 0.62, 4, 10), shadeHex(c.a, 0.45).getStyle(), { grad: 0.3 }), 0, 0, 0),
    at(part(new THREE.TorusGeometry(0.04, 0.014, 8, 14), cbK(c, 'c3')), 0, 0.22, 0, Math.PI / 2),
    at(part(new THREE.TorusGeometry(0.033, 0.01, 8, 14), cbK(c, 'acc')), 0, 0.17, 0, Math.PI / 2),
    at(part(new THREE.TorusGeometry(0.036, 0.012, 8, 14), cbK(c, 'c3')), 0, -0.18, 0, Math.PI / 2),
    at(part(new THREE.CylinderGeometry(0.032, 0.032, 0.12, 10, 1), c.b), 0, -0.26, 0),
    at(blob(0.05, 0, 0.05, 1, 0.7, 1, c.b, 3), 0, 0.33, 0),
    at(part(new THREE.ConeGeometry(0.022, 0.1, 6, 1), cbK(c, 'acc')), 0.045, 0.37, 0, 0, 0, -0.6),
    at(part(new THREE.ConeGeometry(0.022, 0.1, 6, 1), cbK(c, 'acc')), -0.045, 0.37, 0, 0, 0, 0.6)
  ]);
}
function cbWandMesh(c, k) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(cbWandGeo(c), toon({ vertexColors: true })); addOutline(body, k); g.add(body);
  const crys = new THREE.Mesh(new THREE.OctahedronGeometry(0.065, 0), toon({ color: c.glow, emissive: new THREE.Color(c.glow), emissiveIntensity: 1.2, roughness: 0.3, flatShading: true }));
  crys.scale.set(0.8, 1.4, 0.8); crys.position.y = 0.43; g.add(crys);
  const halo = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 2), new THREE.MeshBasicMaterial({ color: CBT.colors >= 0.5 ? cbK(c, 'acc') : c.glow, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  halo.position.y = 0.43; g.add(halo);
  g.userData = { crys, halo };
  return g;
}
function cbBatMesh(c, k) {
  const geo = mergeGeos([
    at(part(new THREE.CylinderGeometry(0.2, 0.07, 1.9, 16, 6), c.a, { top: '#' + new THREE.Color(c.a).offsetHSL(0, 0, 0.15).getHexString() }), 0, 1.1, 0),
    at(blob(0.2, 1, 0.03, 1, 0.55, 1, c.a, 2), 0, 2.05, 0),
    at(part(new THREE.CylinderGeometry(0.085, 0.085, 0.45, 12, 2), c.b), 0, 0.2, 0),
    at(part(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12, 1), cbK(c, 'acc')), 0, 0.3, 0), at(part(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12, 1), cbK(c, 'acc')), 0, 0.1, 0),
    at(part(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 14, 1), shadeHex(c.b, 0.6).getStyle()), 0, -0.04, 0),
    at(part(new THREE.TorusGeometry(0.17, 0.035, 8, 18), c.glow), 0, 1.45, 0, Math.PI / 2),
    at(part(new THREE.TorusGeometry(0.15, 0.03, 8, 18), cbK(c, 'acc')), 0, 1.75, 0, Math.PI / 2),
    at(part(new THREE.TorusGeometry(0.19, 0.025, 8, 18), cbK(c, 'c3')), 0, 1.6, 0, Math.PI / 2)
  ]);
  const m = new THREE.Mesh(geo, toon({ vertexColors: true, emissive: new THREE.Color(c.glow), emissiveIntensity: 0.12 })); addOutline(m, k); m.castShadow = true;
  return m;
}
// Riesenhammer: Stiel mit Griffband, Kopf mit Schlagflächen, Leuchtbänder und Planetenstein in der Mitte
function cbHammerMesh(c, k) {
  const dark = shadeHex(c.a, 0.55).getStyle();
  const geo = mergeGeos([
    at(part(new THREE.CylinderGeometry(0.07, 0.085, 1.7, 12, 4), dark, { grad: 0.3 }), 0, 0.85, 0),
    at(part(new THREE.CylinderGeometry(0.095, 0.095, 0.5, 12, 3), c.b), 0, 0.3, 0),
    at(part(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12, 1), cbK(c, 'acc')), 0, 0.58, 0), at(part(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 12, 1), cbK(c, 'acc')), 0, 0.04, 0),
    at(part(new THREE.SphereGeometry(0.12, 12, 8), cbK(c, 'c3')), 0, -0.04, 0),
    // Kopf quer zum Stiel, Schlagflächen zeigen in Schlagrichtung (vorn/hinten)
    at(part(new THREE.BoxGeometry(0.5, 0.5, 0.62, 2, 2, 2), c.a, { grad: 0.25 }), 0, 1.8, 0),
    at(part(new THREE.CylinderGeometry(0.33, 0.33, 0.2, 18, 1), shadeHex(c.a, 0.8).getStyle()), 0, 1.8, 0.4, Math.PI / 2, 0, 0),
    at(part(new THREE.CylinderGeometry(0.33, 0.33, 0.2, 18, 1), shadeHex(c.a, 0.8).getStyle()), 0, 1.8, -0.4, Math.PI / 2, 0, 0),
    at(part(new THREE.TorusGeometry(0.31, 0.035, 8, 20), c.glow), 0, 1.8, 0.3),
    at(part(new THREE.TorusGeometry(0.31, 0.035, 8, 20), c.glow), 0, 1.8, -0.3),
    at(part(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 18, 1), cbK(c, 'acc')), 0, 1.8, 0.52, Math.PI / 2, 0, 0),
    at(part(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 18, 1), cbK(c, 'acc')), 0, 1.8, -0.52, Math.PI / 2, 0, 0),
    at(part(new THREE.OctahedronGeometry(0.16, 0), c.glow), 0.27, 1.8, 0), at(part(new THREE.OctahedronGeometry(0.16, 0), c.glow), -0.27, 1.8, 0)
  ]);
  const m = new THREE.Mesh(geo, toon({ vertexColors: true, emissive: new THREE.Color(c.glow), emissiveIntensity: 0.12 })); addOutline(m, k); m.castShadow = true;
  return m;
}
function cbFriendPal(c) {
  const col = new THREE.Color(c.a), h = {}; col.getHSL(h);
  return { hue: h.h, sat: Math.max(0.5, h.s), body: (off, l) => new THREE.Color().setHSL((h.h + off + 1) % 1, Math.max(0.5, h.s), l), eye: new THREE.Color(c.glow) };
}

// ---------- Effekt-Pools (alles beim Laden gebaut) ----------
function cbAdd(m) { world.scene.add(m); return m; }
const addMat = (col, op) => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op == null ? 1 : op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
// ---------- Bänder (Blitz und Laser): weiche, zur Kamera gedrehte Streifen, Mitte hell, Ränder durchsichtig ----------
const RIB_N = 32;
function cbMakeRibbon(n) {
  n = n || RIB_N;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3 * 3), 3));
  const col = new Float32Array(n * 3 * 4); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const o = (i * 3 + j) * 4; col[o] = col[o + 1] = col[o + 2] = 1; col[o + 3] = j === 1 ? 1 : 0; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 4));
  const idx = []; for (let k = 0; k < n - 1; k++) { const a = k * 3, b = a + 3; idx.push(a, a + 1, b, a + 1, b + 1, b, a + 1, a + 2, b + 1, a + 2, b + 2, b + 1); } g.setIndex(idx);
  const m = cbAdd(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, fog: false })));
  m.frustumCulled = false; m.visible = false;
  return { m, n, pts: Array.from({ length: n }, () => V()) };
}
// Punkte -> Streifen; wfn(k) = Breite an Stelle k (0..1)
function cbRibbonBuild(r, cam, wfn) {
  const pos = r.m.geometry.attributes.position, n = r.n, t = tA, side = tB, toC = tC;
  for (let i = 0; i < n; i++) {
    t.copy(r.pts[Math.min(n - 1, i + 1)]).sub(r.pts[Math.max(0, i - 1)]).normalize(); toC.copy(cam.position).sub(r.pts[i]).normalize();
    side.crossVectors(t, toC); const sl = side.length(); if (sl < 1e-5) side.set(0, 1, 0); else side.divideScalar(sl); side.multiplyScalar(wfn(i / (n - 1)));
    const p = r.pts[i];
    pos.setXYZ(i * 3, p.x + side.x, p.y + side.y, p.z + side.z); pos.setXYZ(i * 3 + 1, p.x, p.y, p.z); pos.setXYZ(i * 3 + 2, p.x - side.x, p.y - side.y, p.z - side.z);
  }
  pos.needsUpdate = true;
}
// Blitzform: großer Bogen + mehrere weiche Wellen + feines Zittern (statt eckiger Zacken). Phasen laufen weiter -> der Strom "fließt".
function cbBoltShape(a, b, amp) {
  const d = V().copy(b).sub(a), p1 = V().crossVectors(d, Math.abs(d.y / (d.length() + 1e-6)) < 0.9 ? V().set(0, 1, 0) : V().set(1, 0, 0)).normalize(), p2 = V().crossVectors(d, p1).normalize();
  const rnd = () => { const q = Math.random() * 6.283; return V().copy(p1).multiplyScalar(Math.cos(q)).addScaledVector(p2, Math.sin(q)); };
  const waves = [0, 1, 2, 3].map((m) => ({ dir: rnd(), f: 1.2 + m * 1.3 + Math.random() * 1.2, ph: Math.random() * 6.283, sp: (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 16), a: amp * (0.55 / (m + 1)) * (0.6 + Math.random() * 0.6) }));
  return { a: a.clone(), b: b.clone(), bow: rnd().multiplyScalar(amp * (0.3 + Math.random() * 0.7)), waves, jit: amp * 0.07, p1, p2 };
}
function cbBoltPts(S, pts, dt, jitter) {
  const n = pts.length;
  for (const w of S.waves) w.ph += w.sp * dt;
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1), env = Math.pow(Math.sin(k * Math.PI), 0.75);
    const p = pts[i].copy(S.a).lerp(S.b, k).addScaledVector(S.bow, Math.sin(k * Math.PI));
    for (const w of S.waves) p.addScaledVector(w.dir, Math.sin(k * w.f * 6.283 + w.ph) * w.a * env);
    if (jitter) p.addScaledVector(S.p1, (Math.random() - 0.5) * S.jit * env).addScaledVector(S.p2, (Math.random() - 0.5) * S.jit * env);
  }
}

function cbMakePools() {
  const P = {};
  // Magie-Geschosse
  P.bolts = [];
  const bg = new THREE.IcosahedronGeometry(0.16, 2), bh = new THREE.IcosahedronGeometry(0.34, 2);
  for (let i = 0; i < 40; i++) { const m = cbAdd(new THREE.Mesh(bg, addMat('#ffffff'))); const h = new THREE.Mesh(bh, addMat('#ffffff', 0.45)); m.add(h); m.visible = false; P.bolts.push({ m, h, on: false, pos: V(), vel: V(), life: 0 }); }
  // Blitzbänder: je Sprung Glühen, Hauptstrang, Nebenstrang, 2 Verästelungen (weiche Bänder)
  P.strands = [];
  for (let i = 0; i < 90; i++) { const r = cbMakeRibbon(); P.strands.push(Object.assign(r, { on: false, life: 0, max: 0, w: 0.06, role: 0, cols: null, shape: null, jt: 0 })); }
  // Laser: Glühen, Mitte, Kern, 2 Spiralen
  // nur das äußere Glühen addiert Licht; Mitte, Kern und Spiralen sind normal gemischt, sonst verschwinden sie vor hellem Boden
  P.laser = { on: false, t: 0, tick: 0, numT: 0, end: V(), from: V(), rib: [0, 1, 2, 3, 4].map((j) => { const r = cbMakeRibbon(40); if (j) r.m.material.blending = THREE.NormalBlending; return r; }), snd: null, acc: new Map() };
  // Schockringe und Lichtblitze
  P.rings = []; const rg = new THREE.TorusGeometry(1, 0.08, 6, 48);
  for (let i = 0; i < 10; i++) { const m = cbAdd(new THREE.Mesh(rg, addMat('#ffffff'))); m.visible = false; P.rings.push({ m, on: false, t: 0, max: 0, r: 1 }); }
  P.flashes = []; const fg = new THREE.IcosahedronGeometry(1, 3);
  for (let i = 0; i < 8; i++) { const m = cbAdd(new THREE.Mesh(fg, addMat('#ffffff'))); m.visible = false; P.flashes.push({ m, on: false, t: 0, max: 0, r: 1 }); }
  // Zielkreise (Planet)
  P.marks = []; const mg = new THREE.RingGeometry(0.9, 1, 64);
  for (let i = 0; i < 3; i++) { const m = cbAdd(new THREE.Mesh(mg, addMat('#ff4d5e', 0.8))); m.material.side = THREE.DoubleSide; m.visible = false; const inner = new THREE.Mesh(new THREE.CircleGeometry(1, 48), addMat('#ff4d5e', 0.15)); inner.material.side = THREE.DoubleSide; m.add(inner); P.marks.push({ m, inner, on: false }); }
  // Schwarzes Loch
  {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), new THREE.MeshBasicMaterial({ color: '#000000', fog: false }));
    const rim = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 3), addMat('#ffffff', 0.3)); rim.material.side = THREE.BackSide;
    const dg = new THREE.RingGeometry(1.25, 3.4, 64, 3); const dc = new Float32Array(dg.attributes.position.count * 3); dg.setAttribute('color', new THREE.BufferAttribute(dc, 3));
    const disk = new THREE.Mesh(dg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
    const disk2 = new THREE.Mesh(dg, disk.material); disk2.scale.setScalar(0.8);
    g.add(core, rim, disk, disk2); g.visible = false; cbAdd(g);
    P.hole = { g, core, rim, disk, disk2, dc, dg, on: false, phase: 'off', t: 0, pos: V(), up: V(), from: V(), it: null, tick: 0 };
  }
  // Wirbel-Teilchen (Instanzen)
  {
    const N = 160, m = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, fog: false }), N);
    m.frustumCulled = false; const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < N; i++) { m.setMatrixAt(i, z); m.setColorAt(i, new THREE.Color(1, 1, 1)); } cbAdd(m);
    P.swirl = { m, N, a: new Float32Array(N), r: new Float32Array(N), y: new Float32Array(N), s: new Float32Array(N), life: new Float32Array(N), next: 0 };
  }
  // Boden-Risse (Hammer): gezackte Strahlen, leuchten und verblassen
  P.cracks = [];
  for (let i = 0; i < 3; i++) {
    const pos = [];
    for (let j = 0; j < 9; j++) { let a = j / 9 * 6.283 + Math.random() * 0.4, x = 0, y = 0; const n = 4 + Math.floor(Math.random() * 3); for (let s2 = 0; s2 < n; s2++) { const L = 0.18 + Math.random() * 0.12, a2 = a + (Math.random() - 0.5) * 0.9, nx = x + Math.cos(a2) * L, ny = y + Math.sin(a2) * L, w = 0.035 * (1 - s2 / n) + 0.008, px = -Math.sin(a2) * w, py = Math.cos(a2) * w; pos.push(x + px, y + py, 0, x - px, y - py, 0, nx, ny, 0); x = nx; y = ny; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const m = cbAdd(new THREE.Mesh(g, addMat('#ffffff', 1))); m.material.side = THREE.DoubleSide; m.visible = false; P.cracks.push({ m, on: false, t: 0 });
  }
  // Scherben (Zersplittern)
  {
    const N = 700, m = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1, 0), toon({ color: '#ffffff', flatShading: true }), N); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < N; i++) { m.setMatrixAt(i, z); m.setColorAt(i, new THREE.Color(1, 1, 1)); } cbAdd(m);
    P.shards = { m, N, next: 0, p: Array.from({ length: N }, () => V()), v: Array.from({ length: N }, () => V()), ax: Array.from({ length: N }, () => V()), w: new Float32Array(N), rot: new Float32Array(N), size: new Float32Array(N), life: new Float32Array(N) };
  }
  // Goldmünzen
  {
    const N = 260, g = new THREE.CylinderGeometry(0.2, 0.2, 0.06, 14); g.rotateX(Math.PI / 2);
    const m = new THREE.InstancedMesh(g, toon({ color: '#ffc83d', emissive: new THREE.Color('#ff9d00'), emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.4 }), N); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < N; i++) m.setMatrixAt(i, z); cbAdd(m);
    P.coins = { m, N, next: 0, p: Array.from({ length: N }, () => V()), v: Array.from({ length: N }, () => V()), t: new Float32Array(N), rot: new Float32Array(N), on: new Uint8Array(N) };
  }
  cbMeleePools(P);
  // Blitzspeere (Glühen + Kern) und Beutel
  P.spears = []; for (let i = 0; i < 8; i++) { const a = cbMakeRibbon(14), b = cbMakeRibbon(14); b.m.material.blending = THREE.NormalBlending; P.spears.push({ on: false, glow: a, core: b, pos: V(), vel: V(), life: 0, owner: null, S: null, crT: 0, cols: null, st: 0, dmg: 0 }); }
  P.bags = []; for (let i = 0; i < 10; i++) {
    const g = new THREE.Group(), sack = new THREE.Mesh(blob(0.42, 1, 0.08, 1, 0.85, 1, '#8a6a4a', 80 + i, { grad: 0.3 }), toon({ vertexColors: true })); sack.position.y = 0.36; sack.castShadow = true; addOutline(sack, 1); g.add(sack);
    const neck = new THREE.Mesh(part(new THREE.CylinderGeometry(0.12, 0.2, 0.22, 12), '#6e5238'), toon({ vertexColors: true })); neck.position.y = 0.42; sack.add(neck);
    const tie = new THREE.Mesh(part(new THREE.TorusGeometry(0.14, 0.035, 6, 16), '#ffb02e'), toon({ vertexColors: true })); tie.rotation.x = Math.PI / 2; tie.position.y = 0.36; sack.add(tie);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.35, 9, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd35a', transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); beam.position.y = 4.5; g.add(beam);
    g.visible = false; cbAdd(g); P.bags.push({ g, sack, beam, on: false, pos: V(), dir: V(), items: [], name: '', t: 0 });
  }
  // Loot-Kristalle
  P.loot = []; const lg = new THREE.OctahedronGeometry(0.32, 0), beamG = new THREE.CylinderGeometry(0.08, 0.2, 7, 8, 1, true);
  for (let i = 0; i < 24; i++) { const g = new THREE.Group(); const gem = new THREE.Mesh(lg, toon({ color: '#ffffff', emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.8, flatShading: true, roughness: 0.3 })); gem.position.y = 0.9; const beam = new THREE.Mesh(beamG, addMat('#ffffff', 0.35)); beam.position.y = 3.5; g.add(gem, beam); g.visible = false; cbAdd(g); P.loot.push({ g, gem, beam, on: false, it: null, dir: V(), t: 0 }); }
  return P;
}
function cbFrom(pool) { for (const x of pool) if (!x.on) return x; return pool[0]; }
function cbRing(pos, up, r, col, life, thick) { const x = cbFrom(CB.P.rings); x.on = true; x.t = 0; x.max = life || 0.45; x.r = r; x.m.visible = true; x.m.position.copy(pos); x.m.quaternion.setFromUnitVectors(tA.set(0, 0, 1), up); x.m.material.color.set(col); x.thick = thick || 1; }
function cbFlash(pos, r, col, life) { const x = cbFrom(CB.P.flashes); x.on = true; x.t = 0; x.max = life || 0.25; x.r = r; x.m.visible = true; x.m.position.copy(pos); x.m.material.color.set(col); }
function cbShake(a) { CB.shake = Math.min(1.5, CB.shake + a * CBT.shake); }

// ---------- Leistung: Deko (Pilze, Bäume, Steine) nur in Sichtweite zeichnen ----------
// Die Deko steckt in wenigen Instanz-Meshes über den ganzen Planeten. Alles hinter dem Horizont ist sowieso verdeckt,
// wird aber trotzdem gezeichnet (samt Umriss und Schatten). Wir zeichnen nur Instanzen im Umkreis CBT.propDist - sieht gleich aus.
function cbPropCullInit() {
  const props = world.props || []; const geos = new Set(props.map((m) => m.geometry));
  const list = []; world.scene.traverse((o) => { if (o.isInstancedMesh && geos.has(o.geometry)) list.push(o); });
  CB.propCull = list.map((m) => {
    const n = m.count, mats = new Float32Array(n * 16), dirs = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { m.getMatrixAt(i, tM); tM.toArray(mats, i * 16); tA.setFromMatrixPosition(tM).normalize(); dirs[i * 3] = tA.x; dirs[i * 3 + 1] = tA.y; dirs[i * 3 + 2] = tA.z; }
    return { m, n, mats, dirs };
  });
  CB.propAt = V(0, 0, 0); CB.propT = 0;
}
function cbPropCull(force) {
  if (!CB.propCull) return;
  const me = tB.copy(game.p.pos).normalize();
  if (!force && me.angleTo(CB.propAt) * R < 3 && CB.propK === CBT.propDist) return;
  CB.propAt.copy(me); CB.propK = CBT.propDist;
  const c = Math.cos(Math.min(Math.PI, CBT.propDist / R));
  for (const P of CB.propCull) {
    const arr = P.m.instanceMatrix.array; let k = 0;
    for (let i = 0; i < P.n; i++) { if (P.dirs[i * 3] * me.x + P.dirs[i * 3 + 1] * me.y + P.dirs[i * 3 + 2] * me.z < c) continue; arr.set(P.mats.subarray(i * 16, i * 16 + 16), k * 16); k++; }
    P.m.count = k; P.m.instanceMatrix.needsUpdate = true;
  }
}

// ---------- Basis: sichere Raumstation über dem Planeten ----------
// R = sofort zur Basis (Sicherheitszone). Teleporter auf dem Deck bringt dich runter, Konsole führt zurück zum Startbildschirm.
const ST = { alt: 38, deckR: 16 };
function cbBuildStation() {
  const g = new THREE.Group(), grey = '#b9bccb', deckC = '#ddd8ce', dk = '#454a66', acc = '#6fd3ff', warm = '#ffb02e';
  const add = (geo, x, y, z, opt) => { const m = new THREE.Mesh(geo, toon(Object.assign({ vertexColors: true }, opt || {}))); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; addOutline(m, 1); g.add(m); return m; };
  const glow = (geo, col, x, y, z, ei) => { const m = new THREE.Mesh(geo, toon({ vertexColors: true, emissive: new THREE.Color(col), emissiveIntensity: ei || 1 })); m.position.set(x, y, z); g.add(m); return m; };
  const R0 = ST.deckR;
  add(part(new THREE.CylinderGeometry(R0, R0 - 0.8, 1.2, 64, 1), deckC, { grad: 0.2 }), 0, -0.6, 0);                      // Deck
  add(blob(R0 - 0.6, 1, 0.02, 1, 0.13, 1, grey, 51, { grad: 0.35 }), 0, -2.3, 0);                                           // Rumpf unten
  add(at(part(new THREE.TorusGeometry(R0, 0.4, 10, 72), dk), 0, 0, 0, Math.PI / 2, 0, 0), 0, -0.05, 0);                    // Kante
  add(at(part(new THREE.TorusGeometry(R0 - 0.6, 0.07, 6, 72), grey), 0, 0, 0, Math.PI / 2, 0, 0), 0, 1.15, 0);             // Geländer
  for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283; add(part(new THREE.CapsuleGeometry(0.07, 1.0, 3, 6), grey), Math.cos(a) * (R0 - 0.6), 0.6, Math.sin(a) * (R0 - 0.6)); glow(blob(0.22, 0, 0.02, 1, 0.6, 1, i % 2 ? acc : warm, 60 + i), Math.cos(a) * (R0 + 0.35), -0.45, Math.sin(a) * (R0 + 0.35), 1.2); }
  // Triebwerke unten
  const flames = [];
  for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + 0.4; const x = Math.cos(a) * 8, z = Math.sin(a) * 8;
    add(part(new THREE.CylinderGeometry(1.3, 1.7, 2.2, 20, 1), dk), x, -4.4, z);
    glow(part(new THREE.CylinderGeometry(1.25, 1.25, 0.15, 20, 1), warm), x, -5.55, z, 2);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.5, 16, 1, true), new THREE.MeshBasicMaterial({ color: warm, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); fl.rotation.x = Math.PI; fl.position.set(x, -7.3, z); g.add(fl); flames.push(fl); }
  // Teleporter zum Planeten
  const pad = new THREE.Vector3(0, 0, 10.5);
  add(part(new THREE.CylinderGeometry(2.0, 2.2, 0.3, 32, 1), dk), pad.x, 0.1, pad.z);
  const padRing = glow(at(part(new THREE.TorusGeometry(1.6, 0.12, 8, 40), acc), 0, 0, 0, Math.PI / 2, 0, 0), acc, pad.x, 0.32, pad.z, 1.8);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, 5, 32, 1, true), new THREE.MeshBasicMaterial({ color: acc, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  beam.position.set(pad.x, 2.7, pad.z); g.add(beam);
  // Konsole zum Startbildschirm
  const con = new THREE.Vector3(-9.5, 0, 6.5);
  add(part(new THREE.BoxGeometry(1.6, 1.1, 0.9, 2, 2, 2), dk), con.x, 0.55, con.z).rotation.y = 0.9;
  const scr = glow(part(new THREE.BoxGeometry(1.5, 0.9, 0.08, 1, 1, 1), acc), acc, con.x + 0.15, 1.45, con.z + 0.1, 1.3); scr.rotation.set(-0.5, 0.9, 0);
  // Schilder schweben über Teleporter und Konsole
  const sign = (text, col) => { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const x = cv.getContext('2d'); x.font = '900 54px Orbitron, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = col; x.shadowBlur = 18; x.fillStyle = '#ffffff'; x.fillText(text, 256, 66);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, toneMapped: false })); sp.scale.set(4.4, 1.1, 1); g.add(sp); return sp; };
  sign('ZUM PLANETEN', acc).position.set(pad.x, 5.6, pad.z);
  sign('STARTBILDSCHIRM', warm).position.set(con.x, 3.0, con.z);
  return { g, pad, con, padRing, beam, flames };
}
function cbStationInit() {
  const S2 = cbBuildStation(), dir = V().copy(BASE_DIR).normalize(), r = world.ground.H(dir.x, dir.y, dir.z) + ST.alt;
  const f = V().set(0, 0, 1); f.addScaledVector(dir, -f.dot(dir)).normalize();
  placeLike(S2.g, dir, f, r); world.scene.add(S2.g); S2.g.updateMatrixWorld(true);
  S2.dir = dir; S2.r = r;
  // die Bodenbasis wandert aufs Deck
  const B = game.base;
  if (B) { placeLike(B.g, dir, f, r - 0.35); B.g.scale.setScalar(0.6); B.g.position.addScaledVector(V().copy(f), -9.5); B.g.updateMatrixWorld(true);
    B.cols = B.colliders.map(([x, z, rr]) => { const wpos = B.g.localToWorld(V().set(x, 0, z)); return { dir: wpos.normalize(), r: rr * 0.6 }; }); }
  S2.padW = S2.g.localToWorld(S2.pad.clone()); S2.conW = S2.g.localToWorld(S2.con.clone());
  CB.st = S2;
}
// Höhe des flachen Decks in Richtung dir (Strahl vom Planetenmittelpunkt trifft die Deckebene)
function cbStationH(x, y, z) {
  const S2 = CB && CB.st; if (!S2) return world.ground.H(x, y, z);
  const c = x * S2.dir.x + y * S2.dir.y + z * S2.dir.z; if (c < 0.98) return world.ground.H(x, y, z);
  return S2.r / c;
}
function cbWarpFx(text) {
  let w = $('#cbWarp'); if (!w) { w = el('div', 'cb-ui'); w.id = 'cbWarp'; w.style.cssText = 'position:absolute;inset:0;pointer-events:none;background:radial-gradient(circle,rgba(255,255,255,.95),rgba(111,211,255,.6) 45%,rgba(8,10,30,.0) 80%);opacity:0;transition:opacity .45s'; $('#game').append(w); }
  w.style.transition = 'none'; w.style.opacity = 1; requestAnimationFrame(() => { requestAnimationFrame(() => { w.style.transition = 'opacity .6s'; w.style.opacity = 0; }); });
  sfx('warp');
}
function cbEnterBase(quiet) {
  const p = game.p, S2 = CB.st; if (!S2) return;
  if (!quiet && !game.inBase) cbFlash(V().copy(p.pos).addScaledVector(V().copy(p.pos).normalize(), 1), 2.5, '#6fd3ff', 0.3);
  game.inBase = true; CB.mel = null; game.mouseDown = false; game.rmbDown = false;
  const f = V().set(0, 0, 1); f.addScaledVector(S2.dir, -f.dot(S2.dir)).normalize();
  const spot = S2.g.localToWorld(V().set(0, 0, 4)).normalize(); p.pos.copy(spot).multiplyScalar(cbStationH(spot.x, spot.y, spot.z));
  p.vel.set(0, 0, 0); p.vr = 0; p.onGround = true; p.hp = 100; if (p.kb) p.kb.set(0, 0, 0); CB.pstun = 0;
  p.f.copy(S2.padW).sub(p.pos); p.f.addScaledVector(spot, -p.f.dot(spot)).normalize();
  for (const x of CB.aliens) x.aggro = false;
  if (!quiet) cbWarpFx();
  banner('Basis', 'Sicherheitszone · Teleporter bringt dich zum Planeten', 2.4);
}
function cbLeaveBase() {
  const p = game.p, S2 = CB.st; game.inBase = false; const pr = $('#cbPrompt'); if (pr) pr.hidden = true;
  // unter der Station absetzen, Blick weg von der Station
  const f = V().copy(S2.padW).normalize().sub(S2.dir); f.addScaledVector(S2.dir, -f.dot(S2.dir)).normalize();
  const d = V().copy(S2.dir).addScaledVector(f, 10 / R).normalize(); p.pos.copy(d).multiplyScalar(world.ground.H(d.x, d.y, d.z) + 0.5);
  p.vel.set(0, 0, 0); p.vr = 0; p.f.copy(f).addScaledVector(d, -f.dot(d)).normalize();
  CB.safeT = 1.5; cbWarpFx(); cbRing(V().copy(p.pos), d, 3, '#6fd3ff', 0.5, 2);
}
function cbUpdStation(dt) {
  const S2 = CB.st; if (!S2) return; const p = game.p;
  S2.padRing.rotation.z += dt * 1.5; S2.beam.material.opacity = 0.16 + Math.sin(CB.t * 4) * 0.08; S2.flames.forEach((fl, i) => { fl.scale.set(1, 0.85 + Math.sin(CB.t * 17 + i) * 0.15, 1); });
  CB.safeT = Math.max(0, (CB.safeT || 0) - dt);
  const pr = $('#cbPrompt');
  if (!game.inBase) { if (pr) pr.hidden = true; return; }
  // Deckrand: nicht herunterfallen
  const up = V().copy(p.pos).normalize(), ang = up.angleTo(S2.dir), maxA = (ST.deckR - 1.2) / S2.r;
  if (ang > maxA) { const ax = V().crossVectors(S2.dir, up).normalize(); const d = V().copy(S2.dir).applyAxisAngle(ax, maxA); p.pos.copy(d).multiplyScalar(cbStationH(d.x, d.y, d.z)); }
  p.hp = 100;
  if (p.pos.distanceTo(S2.padW) < 1.6) { cbLeaveBase(); return; }
  const nearCon = p.pos.distanceTo(S2.conW) < 3;
  if (pr) { pr.hidden = !nearCon; if (nearCon) pr.innerHTML = '<b style="color:#ffb02e">E</b> · Zurück zum Startbildschirm'; }
}
function cbWarpSfx() {
  if (!audio()) return; const t = actx.currentTime;
  const o = actx.createOscillator(), g = actx.createGain(), f = actx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(1300, t + 0.35); f.type = 'lowpass'; f.frequency.setValueAtTime(600, t); f.frequency.exponentialRampToValueAtTime(5000, t + 0.3); env(g, t, 0.02, 0.12, 0.5); o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + 0.6);
  [523, 784, 1046].forEach((fr, i) => { const o2 = actx.createOscillator(), g2 = actx.createGain(); o2.type = 'sine'; o2.frequency.value = fr; const d = 0.12 + i * 0.06; g2.gain.setValueAtTime(0.0001, t + d); g2.gain.exponentialRampToValueAtTime(0.06, t + d + 0.01); g2.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.6); o2.connect(g2).connect(master); o2.start(t + d); o2.stop(t + d + 0.7); });
}

// ---------- Start auf einem Planeten ----------
function combatStart() {
  const h = game.h, pc = world.pc;
  CB = {
    lvl: CBT.lvlOverride || cbPlanetLvl(h), gold: 0, goldPop: 0, mel: null, melHold: 0, hitstop: 0, aliens: [], allies: [], P: cbMakePools(), cols: cbColors(pc, h.json), t: 0, spawnT: 0.5, shake: 0,
    fireCd: 0, cd: 0, cdMax: 1, cast: 0, swingT: 0, chainQ: [], planets: [[], [], []], drops: [], bag: [], inv: false,
    xp: 0, plv: 1, kills: 0, nums: [], bars: [], toasts: [], dying: [], slowK: 1, slowReal: 0, slowMax: 1
  };
  CB.tier = cbTier(CB.lvl);
  // Startausrüstung aus den Farben des eigenen Planeten
  const t0 = Math.max(1, CB.tier - 1);
  CB.eq = { wand: cbMakeItem('wand', t0, CB.cols), armor: cbMakeItem('armor', t0, CB.cols), ability: cbMakeItem('ability', t0, CB.cols, 'chain'), ring: cbMakeItem('ring', t0, CB.cols) };
  CBT.testTier = CB.tier;
  // Planeten für "Here comes a planet": je Stufe 2 Stück, fertig gebaut
  SFX.hammer = cbHammerSfx; SFX.glass = cbGlassSfx; SFX.pop = cbPopSfx; SFX.crumble = cbCrumbleSfx; SFX.coin = cbCoinSfx; SFX.wrench = cbWrenchSfx; SFX.whoosh = cbWhooshSfx; SFX.clink = cbClinkSfx; SFX.ping = cbPingSfx; SFX.warp = cbWarpSfx;
  try { cbExploder = createExploder(THREE, kit); } catch (e) { cbExploder = null; }
  try { cbXSound = createExplodeSound().createPlayer(); } catch (e) { cbXSound = null; }
  for (let s = 0; s < 3; s++) for (let i = 0; i < PLANET_POOL; i++) { const pl = { on: false }; cbBuildDropPlanet(pl, s); CB.planets[s].push(pl); }
  // HUD + Werkzeuge
  cbBuildUi();
  cbEquipVisuals();
  $('#game').classList.add('combat');
  $('#keys').innerHTML = '<b>WASD</b> laufen · <b>Maus</b> zielen · <b>Linke Taste</b> Zauberstab · <b>Rechte Taste / Q</b> Fähigkeit · <b>F / Mittlere Taste</b> Schraubenschlüssel (3er-Kombo) · <b>R</b> zur Basis · <b>N</b> Gegenspieler (Test) · <b>E</b> Beutel · <b>1–6</b> Fähigkeit wechseln · <b>7/8/9</b> Stab / Laser / Abpraller-Stab (Test) · <b>I</b> Inventar · <b>Leertaste</b> springen · <b>Shift</b> rennen · <b>V</b> Ansicht · <b>Esc</b> Pause/Test';
  $('#exN').textContent = h.json.name; $('#exR').textContent = 'Kampflevel ' + CB.lvl + ' · Tier ' + CB.tier;
  // erste Gruppe sofort, damit alles beim Laden kompiliert
  cbMakeCamps();
  cbStationInit(); cbEnterBase(true);
  cbPropCullInit(); cbPropCull(true);
  cbPrecompile();
  banner('Kampf', h.json.name + ' · Kampflevel ' + CB.lvl, 2.6);
}
function cbPrecompile() {
  // Alle Pool-Objekte einmal sichtbar kompilieren, danach verstecken (kein Ruckler beim ersten Einsatz)
  const vis = [];
  const show = (o) => { if (!o.visible) { o.visible = true; vis.push(o); } };
  CB.P.bolts.forEach((b) => show(b.m)); CB.P.strands.forEach((s) => show(s.m)); CB.P.spears.forEach((s) => { show(s.glow.m); show(s.core.m); }); CB.P.bags.forEach((b) => show(b.g)); CB.P.rings.forEach((r) => show(r.m)); CB.P.flashes.forEach((f) => show(f.m));
  CB.P.marks.forEach((m) => show(m.m)); CB.P.cracks.forEach((m) => show(m.m)); CB.P.slashes.forEach((m) => show(m.m)); show(CB.P.shards.m); show(CB.P.coins.m); if (vm.wrench) show(vm.wrench); if (game.astro.wrench) show(game.astro.wrench); show(CB.P.hole.g); CB.P.loot.forEach((l) => show(l.g)); CB.planets.forEach((L) => L.forEach((p) => { show(p.g); if (p.boom) { p.boom.update(p.boom.plan.tDet + 0.3); show(p.boom.object); } }));
  if (CB.boss) show(CB.boss.a.root);
  try { renderer.compile(world.scene, world.cam); renderer.compile(vm.scene, vm.cam); } catch (e) { /* weiter */ }
  vis.forEach((o) => { o.visible = false; });
}

// ---------- Ausrüstung sichtbar machen ----------
function cbEquipVisuals() {
  const c = CB.eq.wand.cols;
  if (vm.wand) vm.scene.remove(vm.wand);
  vm.wand = cbGunMesh(CB.eq.wand, 0.3); vm.wand.scale.setScalar(0.42); vm.scene.add(vm.wand);
  const A = game.astro;
  if (A.wand) A.arm.remove(A.wand);
  A.wand = cbGunMesh(CB.eq.wand, 1); A.wand.rotation.x = Math.PI / 2; A.wand.position.set(0, 0.02, 0.5); A.wand.scale.setScalar(1.6); A.arm.add(A.wand);
  A.gun.visible = false; A.blade.visible = false;
  const ab = CB.eq.ability;
  if (vm.bat) vm.scene.remove(vm.bat); if (A.bat) A.arm.remove(A.bat);
  if (ab.kind === 'bat') {
    vm.bat = cbBatMesh(ab.cols, 0.3); vm.bat.scale.setScalar(0.42 * ST_BAT.scale[abSt(ab)]); vm.bat.visible = false; vm.scene.add(vm.bat);
    A.bat = cbBatMesh(ab.cols, 1); A.bat.rotation.x = Math.PI / 2; A.bat.position.set(0, 0, 0.3); A.bat.scale.setScalar(1.15 * ST_BAT.scale[abSt(ab)]); A.bat.visible = false; A.arm.add(A.bat);
  }
  if (vm.wrench) vm.scene.remove(vm.wrench); if (A.wrench) A.arm.remove(A.wrench);
  vm.wrench = cbWrenchMesh(c, 0.3); vm.wrench.scale.setScalar(0.33); vm.wrench.visible = false; vm.scene.add(vm.wrench);
  A.wrench = cbWrenchMesh(c, 1); A.wrench.rotation.x = Math.PI / 2; A.wrench.position.set(0, 0, 0.25); A.wrench.scale.setScalar(1.1); A.wrench.visible = false; A.arm.add(A.wrench);
  if (vm.hammer) vm.scene.remove(vm.hammer); if (A.hammer) A.arm.remove(A.hammer); vm.hammer = null; A.hammer = null;
  if (ab.kind === 'hammer') {
    const sc = ST_HAM.scale[abSt(ab)];
    vm.hammer = cbHammerMesh(ab.cols, 0.3); vm.hammer.scale.setScalar(0.4 * sc); vm.hammer.visible = false; vm.scene.add(vm.hammer);
    A.hammer = cbHammerMesh(ab.cols, 1); A.hammer.rotation.x = Math.PI / 2; A.hammer.position.set(0, 0, 0.2); A.hammer.scale.setScalar(1.0 * sc); A.hammer.visible = false; A.arm.add(A.hammer);
  }
  // Boss-Kreatur vorbereiten (Farben der Fähigkeit)
  if (CB.boss) { world.scene.remove(CB.boss.a.root); CB.allies = CB.allies.filter((x) => x !== CB.boss); CB.boss = null; }
  if (ab.kind === 'boss') {
    const a = makeAlien('koloss', cbFriendPal(ab.cols)); a.root.visible = false; world.scene.add(a.root);
    const aura = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.6, 48), addMat(ab.cols.glow, 0.7)); aura.rotation.x = -Math.PI / 2; aura.position.y = 0.08; aura.material.side = THREE.DoubleSide; a.root.add(aura);
    a.root.scale.setScalar(1.35);
    CB.boss = { a, aura, T: AT.koloss, on: false, dir: V(), vel: V(), hp: 0, max: 0, life: 0, cd: 0, t: 0, flash: 0, ally: true, slamT: 0 };
  }
  CB.cdMax = cbAbilCd(); CB.cd = Math.min(CB.cd, CB.cdMax);
  cbHudSlots();
}
function cbAbilCd() { const ab = CB.eq.ability, A = CB_ABIL[ab.kind]; return Array.isArray(A.cd) ? A.cd[planetStage(ab.tier)] : A.cd; }
function cbMaxHp() { return 100 + CB.eq.armor.hp; }

// ---------- Gegner-Lager: Gruppen über den ganzen Planeten verteilt ----------
// Lager: viele auf dem ganzen Planeten verteilt, aber nur Lager in der Nähe haben echte Gegner (werden nach und nach erzeugt).
// Weit entfernte Lager merken sich nur, wie viele noch leben. So sind Tausende Gegner auf der Karte, ohne dass alles gleichzeitig rechnet.
function cbMakeCamps() {
  if (CB.camps) CB.camps.forEach((c) => cbCampSleep(c, true));
  CB.camps = []; CB.spawnQ = [];
  const start = V().copy(game.p.pos).normalize();
  const gap = clamp(Math.sqrt(4 * Math.PI * R * R / Math.max(1, CBT.camps)) * 0.62, 9, 34);
  let tries = 0;
  while (CB.camps.length < CBT.camps && tries++ < CBT.camps * 40) {
    const d = V().set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    if (d.angleTo(start) * R < 26) continue;
    if (CB.camps.some((c) => c.dir.angleTo(d) * R < gap)) continue;
    const n = Math.max(3, CBT.campSize + Math.floor(Math.random() * 5) - 2);
    CB.camps.push({ dir: d, n, alive: n, members: [], active: false, respawnT: 0, cleared: false });
  }
  cbUpdCamps(0, true);
}
function cbCampTotal() { let n = 0; for (const c of CB.camps) n += c.active ? c.members.filter((x) => !x.dead).length + CB.spawnQ.filter((q) => q.c === c).length : c.cleared ? 0 : c.alive; return n; }
function cbCampWake(c) {
  c.active = true; c.members = [];
  for (let i = 0; i < c.alive; i++) CB.spawnQ.push({ c, i });
}
function cbCampSleep(c, all) {
  c.alive = c.members.filter((x) => !x.dead).length + CB.spawnQ.filter((q) => q.c === c).length;
  CB.spawnQ = CB.spawnQ.filter((q) => q.c !== c);
  for (const x of c.members) if (!x.dead) { x.dead = true; x.gone = true; world.scene.remove(x.a.root); }
  c.members = []; c.active = false;
}
function cbSpawnCampMember(c, i) {
  const up = c.dir, e1 = V().crossVectors(up, Math.abs(up.y) < 0.9 ? V().set(0, 1, 0) : V().set(1, 0, 0)).normalize(), e2 = V().crossVectors(up, e1);
  // ein Anführer (Wächter/Koloss) pro Lager, Rest gemischt
  const t = i === 0 ? (Math.random() < 0.4 ? 'koloss' : 'waechter') : cbPickType();
  const a = i / c.n * 6.283 + Math.random() * 0.5, rr = i === 0 ? 0 : 3 + Math.random() * (2 + c.n * 0.4);
  const d = V().copy(up).addScaledVector(e1, Math.cos(a) * rr / R).addScaledVector(e2, Math.sin(a) * rr / R).normalize();
  const x = cbSpawn(t, d, true); x.camp = c; x.home = d.clone(); c.members.push(x);
}
function cbUpdCamps(dt, now) {
  const me = V().copy(game.p.pos).normalize(), wake = CBT.simDist + 10, sleep = CBT.simDist + 40;
  for (const c of CB.camps) {
    const dist = c.dir.angleTo(me) * R;
    if (c.cleared) { c.respawnT -= dt; if (c.respawnT <= 0 && dist > 60) { c.cleared = false; c.alive = c.n; } continue; }
    if (!c.active && dist < wake) cbCampWake(c);
    else if (c.active && dist > sleep && !c.members.some((x) => !x.dead && (x.aggro || x.state === 'air'))) cbCampSleep(c);
    if (c.active && c.members.length && c.members.every((x) => x.dead) && !CB.spawnQ.some((q) => q.c === c)) { c.cleared = true; c.active = false; c.respawnT = 30; c.members = []; }
  }
  // Nachladen verteilt über mehrere Bilder (kein Ruckler): nächste Lager zuerst
  if (CB.spawnQ.length) {
    if (CB.spawnQ.length > 1) CB.spawnQ.sort((a, b) => a.c.dir.angleTo(me) - b.c.dir.angleTo(me));
    const n = now ? CB.spawnQ.length : Math.min(CB.spawnQ.length, 6);
    for (const q of CB.spawnQ.splice(0, n)) cbSpawnCampMember(q.c, q.i);
  }
}

// Schwert und Schild für die Gegner (Knete-Stil, Farben vom Planeten). Fliegen beim Tod einzeln weg.
const cbGearCache = {}; let cbGearMat = null;
function cbGearGeo(type) {
  if (cbGearCache[type]) return cbGearCache[type];
  const mp = game.mp, T = AT[type], s = T.h / 2.5, dark = '#' + mp.body(0.03, 0.27).getHexString(), mid = '#' + mp.body(0, 0.45).getHexString(), eye = '#' + mp.eye.getHexString();
  const big = type === 'koloss';
  // Schwert entlang +y gebaut (Griff bei 0), danach nach vorn gedreht
  const L = big ? 1.5 : 1.05;
  const sword = mergeGeos([
    at(part(new THREE.CylinderGeometry(0.045, 0.05, 0.3, 8, 1), dark), 0, 0, 0),
    at(part(new THREE.SphereGeometry(0.07, 8, 6), eye), 0, -0.17, 0),
    at(part(new THREE.BoxGeometry(0.42, 0.07, 0.1, 2, 1, 1), mid, { grad: 0.2 }), 0, 0.17, 0),
    at(part(new THREE.BoxGeometry(0.13, L, 0.035, 1, 4, 1), '#d9dee8', { grad: 0.35 }), 0, 0.2 + L / 2, 0),
    at(part(new THREE.BoxGeometry(0.035, L * 0.8, 0.045, 1, 3, 1), eye), 0, 0.22 + L * 0.42, 0),
    at(part(new THREE.ConeGeometry(0.092, 0.2, 4, 1), '#d9dee8'), 0, 0.3 + L, 0, 0, Math.PI / 4, 0)
  ]);
  sword.scale(s, s, s); sword.rotateX(Math.PI / 2);
  const R0 = big ? 0.62 : 0.42;
  const shield = mergeGeos([
    at(part(new THREE.CylinderGeometry(R0, R0 * 0.95, 0.08, 16, 1), dark, { grad: 0.25 }), 0, 0, 0),
    at(part(new THREE.TorusGeometry(R0, 0.055, 6, 20), '#cfd4de'), 0, 0.03, 0, Math.PI / 2, 0, 0),
    at(part(new THREE.SphereGeometry(R0 * 0.28, 10, 8), eye), 0, 0.06, 0, 0, 0, 0),
    at(part(new THREE.BoxGeometry(R0 * 1.3, 0.03, 0.08), '#cfd4de'), 0, 0.05, 0), at(part(new THREE.BoxGeometry(0.08, 0.03, R0 * 1.3), '#cfd4de'), 0, 0.05, 0)
  ]);
  shield.scale(s, s, s); shield.rotateX(Math.PI / 2);   // Vorderseite zeigt nach vorn (+z)
  return (cbGearCache[type] = { sword, shield });
}
function cbArmAlien(a, type) {
  if (!cbGearMat) cbGearMat = toon({ vertexColors: true, roughness: 0.4, metalness: 0.15 });
  const G = cbGearGeo(type), arm = a.arms[0].children[0].geometry; if (!arm.boundingBox) arm.computeBoundingBox();
  const hy = arm.boundingBox.min.y * 0.88, s = a.T.h / 2.5;
  const sw = new THREE.Mesh(G.sword, cbGearMat); sw.castShadow = true; addOutline(sw, 1); sw.position.set(0, hy, 0.12 * s); sw.rotation.x = -0.35; a.arms[0].add(sw);
  const sh = new THREE.Mesh(G.shield, cbGearMat); sh.castShadow = true; addOutline(sh, 1); sh.position.set(-0.12 * s, hy * 0.62, 0.28 * s); sh.rotation.y = -0.25; a.arms[1].add(sh);
  a.gear = [sw, sh];
}
// ---------- Gegner ----------
function cbPickType() { const tot = Object.values(CB_ENEMY).reduce((s, e) => s + e.w, 0); let x = Math.random() * tot; for (const k in CB_ENEMY) { if ((x -= CB_ENEMY[k].w) < 0) return k; } return 'spaeher'; }
function cbSpawnPack(dist, n) {
  const up = V().copy(game.p.pos).normalize(); const a = Math.random() * 6.283;
  const e1 = V().crossVectors(up, Math.abs(up.y) < 0.9 ? V().set(0, 1, 0) : V().set(1, 0, 0)).normalize(), e2 = V().crossVectors(up, e1);
  const c = V().copy(up).addScaledVector(e1, Math.cos(a) * dist / R).addScaledVector(e2, Math.sin(a) * dist / R).normalize();
  for (let i = 0; i < n; i++) { const d = V().copy(c).addScaledVector(e1, (Math.random() - 0.5) * 8 / R).addScaledVector(e2, (Math.random() - 0.5) * 8 / R).normalize(); cbSpawn(cbPickType(), d); }
}
function cbSpawn(type, dir, quiet) {
  const a = makeAlien(type, game.mp), E = CB_ENEMY[type], lm = CB_LM(CB.lvl);
  if (CBT.gear) cbArmAlien(a, type);
  a.casters = []; a.outs = []; a.root.traverse((o) => { if (o.isMesh && o.castShadow) a.casters.push(o); if (o.name === 'outline') a.outs.push(o); }); a.shOn = true;
  world.scene.add(a.root);
  const al = { a, type, T: a.T, E, dir: dir.clone(), vel: V(), hp: E.hp * lm, max: E.hp * lm, dmg: E.dmg * lm, cd: 1 + Math.random() * 1.5, flash: 0, t: Math.random() * 9, state: 'rise', st: 0, lean: V(), leanV: V(), air: V(), airV: V(), spin: V(), shock: 0, barT: 0, pull: V(), dead: false, aggro: false, wander: V(), wanderT: 0, sq: 0, sqV: 0, react: null, reactT: 0, flatT: 0, slowT: 0, alertT: 0, hitDir: V() };
  if (!quiet) game.fx.burst(V().copy(dir).multiplyScalar(world.ground.H(dir.x, dir.y, dir.z)), game.mp.body(0, 0.5), 4, 2.5, 0.12 + a.T.r * 0.08);
  else { al.state = 'walk'; }
  CB.aliens.push(al); return al;
}
function cbFeet(x, out) { const H = world.ground.H(x.dir.x, x.dir.y, x.dir.z); return out.copy(x.dir).multiplyScalar(H); }
function cbCenter(x, out) { if (x.state === 'air') return out.copy(x.air).addScaledVector(tA.copy(x.air).normalize(), x.T.h * 0.5); cbFeet(x, out); return out.addScaledVector(x.dir, x.T.h * 0.5 * (x.ally ? x.scaleK || 1.35 : 1)); }
// Strahl gegen Gegner (zwei Kugeln übereinander)
function cbRayAlien(o, d, maxD) {
  let best = maxD, hit = null; const c = V(), up = V();
  for (const x of CB.aliens) {
    if (x.dead) continue; cbFeet(x, c); up.copy(x.state === 'air' ? tA.copy(x.air).normalize() : x.dir); if (x.state === 'air') c.copy(x.air);
    const rr = Math.max(x.T.r, x.T.h * 0.24) + 0.15;
    for (const k of [0.3, 0.72]) { const cc = tB.copy(c).addScaledVector(up, x.T.h * k); const t = raySphere(o, d, cc, rr); if (t > 0 && t < best) { best = t; hit = x; } }
  }
  return [hit, best];
}
function cbAssistTarget(aim, cone, maxD) {
  let best = null, bc = Math.cos(cone);
  for (const x of CB.aliens) { if (x.dead || x.far) continue; const c = cbCenter(x, V()).sub(aim.o); const L = c.length(); if (L > maxD || L < 0.5) continue; const k = c.dot(aim.d) / L; if (k > bc) { bc = k; best = x; } }
  return best;
}
function cbAim() {
  const o = V(), d = V(); aimRay(o, d);
  let gd = rayGround(o, d, 180); if (gd < 0) gd = 180;
  const [hit, t] = cbRayAlien(o, d, gd);
  return { o, d, hit, point: V().copy(o).addScaledVector(d, hit ? t : gd), ground: !hit && gd < 180, dist: hit ? t : gd };
}

// ---------- Schaden und Rückmeldung ----------
function cbDamage(x, dmg, dir, knock, col, big, quiet) {
  if (x.dead) return;
  if (x.shock > 0) dmg *= 1.25;
  if (x.pvp) dmg *= 100 / (100 + x.eq.armor.def);   // Rüstung des Gegenspielers
  if (quiet) { x.hp -= dmg; x.flash = 0.04; x.barT = 3; if (!x.ally && !x.aggro) cbAlert(x); if (x.hp <= 0) cbKill(x); return; }   // Laser-Ticks: ohne Zahl und ohne Zucken
  dmg = Math.round(dmg);
  x.hp -= dmg; x.flash = 0.06; x.barT = 3;
  if (!x.ally && !x.aggro) cbAlert(x);
  // Zurückzucken: Lehnen (Feder) + Stauchen; Stärke über Regler "Zurückzucken"
  // Zurückzucken: nach flinchMax Zuckern kurz unbeirrbar (greift weiter an), dann wieder empfindlich
  const imm = (x.poise || 0) > 0, fl = CBT.flinch * (imm ? 0.25 : 1);
  if (!imm && !x.ally) {
    x.flinchN = (x.flinchN || 0) + 1; x.flinchW = 1.2;
    x.stagger = Math.max(x.stagger || 0, CBT.flinchStop / Math.sqrt(x.T.r));   // kurz stehen bleiben statt weiterzulaufen
    if (x.state === 'wind') { x.state = 'stun'; x.st = 0.4; x.cd = Math.max(x.cd, 0.6); }
    if (x.flinchN >= CBT.flinchMax) { x.poise = CBT.poiseT; x.flinchN = 0; x.poiseFx = 0.3; }
  }
  x.sqV += (big ? 7 : 4.5) * fl / Math.sqrt(x.T.r);
  if (dir) { const up = x.dir; const k = tA.copy(dir).addScaledVector(up, -dir.dot(up)); if (k.lengthSq() > 1e-6) { k.normalize(); x.hitDir.copy(k); x.leanV.addScaledVector(k, Math.min(6, (1.6 + knock * 0.5) * fl) / Math.sqrt(x.T.r)); if (x.state !== 'air' && !imm) x.vel.addScaledVector(k, (knock + 1.5 * fl) * CBT.flinchPush / x.T.r); } }
  cbNum(cbCenter(x, V()).addScaledVector(x.dir, x.T.h * 0.55), dmg, col || (x.shock > 0 ? '#ffe066' : '#ffffff'), big);
  if (x.hp <= 0) cbKill(x);
}
function cbKill(x) {
  x.dead = true;
  let style = CBT.death === 'mix' ? ['splitter', 'staub', 'partikel', 'glieder'][Math.floor(Math.random() * 4)] : CBT.death;
  if (x.ally) style = 'sofort';
  if (x.a.shadow) x.a.shadow.visible = false;
  const pos = x.state === 'air' ? V().copy(x.air) : cbFeet(x, V());
  if (!x.ally) cbKillXp(x);
  if (!x.ally && style !== 'sofort') cbDrops(x, pos);   // Beute fällt sofort, nicht erst nach der Animation
  if (style === 'sofort') { cbBurstPieces(x, null); world.scene.remove(x.a.root); if (!x.ally) cbDrops(x, pos); return; }
  x.a.rag = [0, 1, 2, 3].map(() => ({ ph: Math.random() * 6.3, f: 9 + Math.random() * 8 }));
  // Letzter Treffer: hoch und nach hinten (weg vom Spieler) schleudern, Rückwärtssalto, Aufprall auf dem Rücken
  const up = V().copy(pos).normalize();
  let away = V().copy(pos).sub(game.p.pos); away.addScaledVector(up, -away.dot(up)); if (away.lengthSq() < 1e-4) away.copy(x.hitDir); away.normalize();
  const rk = Math.pow(x.T.r, 0.35), k = CBT.deathFly / rk, ku = CBT.deathUp / rk;
  const vy = 1 + 8 * ku, vh = 1 + 7 * k;
  const vel = V().copy(away).multiplyScalar(vh).addScaledVector(up, vy);
  x.a.root.scale.set(1, 1, 1); x.a.mat.emissiveIntensity = 0;
  placeLike(x.a.root, up, V().copy(away).negate(), pos.length()); const q0 = x.a.root.quaternion.clone();
  if (x.batKill) vel.copy(x.batKill);   // Schläger: Todesflug in Schlagrichtung, so weit wie der Schlag
  const tFly = Math.max(0.35, 2 * Math.max(vy, vel.dot(up)) / 26);
  const d = { x, style, t: 0, pos: pos.clone(), vel, up, away, ax: V().crossVectors(up, away).normalize(), q0, th: 0, om: (Math.PI / 2) / tFly, land: 0, phase: 'fly', lt: 0, limbs: null };
  d.limbs = [];
  if (x.a.gear) d.limbs.push(...cbDetachGear(x, away, up, vel));
  if (style === 'glieder') d.limbs.push(...cbDetachLimbs(x, away, up, k));
  CB.dying.push(d);
}
function cbKillXp(x) { CB.kills++; game.stats.kills++; cbXp(Math.round(x.E.xp * (1 + CB.lvl * 0.1))); }
function cbDrops(x, pos) {
  if (x.pvp) { cbRivalDied(x, pos); return; }
  const [a, b] = COINS[x.type] || [2, 3]; cbDropCoins(pos, a + Math.floor(Math.random() * (b - a + 1)));
  if (Math.random() < 0.22 + (x.type === 'koloss' ? 0.5 : x.type === 'waechter' ? 0.2 : 0)) cbDrop(V().copy(pos).normalize());
}
// Stücke: aufrecht (hd = null) oder liegend in Richtung hd
function cbBurstPieces(x, hd, big) {
  const feet = x.state === 'air' ? V().copy(x.air) : cbFeet(x, V()), up = V().copy(feet).normalize();
  const body = game.mp.body(0, 0.42), dark = game.mp.body(0.03, 0.27);
  const n = Math.round(5 + x.T.h * 3);
  for (let i = 0; i < n; i++) { const p = V().copy(feet); if (hd) p.addScaledVector(hd, (i + 0.5) / n * x.T.h).addScaledVector(up, x.T.r * 0.5); else p.addScaledVector(up, (i + 0.5) / n * x.T.h); game.fx.burst(p, i % 3 ? body : dark, big ? 3 : 2, (2.6 + x.T.r) * (big ? 1.4 : 1), 0.16 + x.T.r * 0.13); }
  game.fx.spark(V().copy(feet).addScaledVector(up, x.T.h * (hd ? 0.2 : 0.6)), game.mp.eye, Math.round(8 + x.T.r * 6), 6, 0.09);
  sfx('squish', Math.max(1, x.T.r));
}
// Ragdoll: Glieder schlackern im Flug frei (Regler "Ragdoll"), nach dem Aufprall fallen sie schlaff zur Seite
function cbRagdoll(x, d, dt, lying) {
  const A = CBT.ragdoll, L = [x.a.arms[0], x.a.arms[1], x.a.legs[0], x.a.legs[1]], k = Math.min(1, dt * (lying ? 8 : 22));
  for (let i = 0; i < 4; i++) {
    const o = L[i]; if (o.parent !== x.a.root) continue;
    const arm = i < 2, side = i % 2 ? -1 : 1, g = x.a.rag ? x.a.rag[i] : { ph: i, f: 12 };
    let tx, tz;
    if (!lying) {
      const w = Math.sin(d.t * g.f + g.ph), w2 = Math.sin(d.t * g.f * 0.63 + g.ph * 1.7);
      tx = (arm ? -1.4 : 0.4) * Math.min(1, A) + A * (arm ? 1.1 : 0.7) * w;
      tz = side * ((arm ? 0.12 : 0) + A * (arm ? 0.7 : 0.3) * (0.6 + 0.4 * w2));
    } else {
      tx = A * (arm ? -0.35 : 0.15) * side; tz = side * ((arm ? 0.12 : 0) + A * (arm ? 1.25 : 0.38));
    }
    o.rotation.x += (tx - o.rotation.x) * k; o.rotation.z += (tz - o.rotation.z) * k;
  }
  if (x.a.dome && x.a.dome.parent === x.a.root && !lying && A > 0) x.a.dome.rotation.z = Math.sin(d.t * 11) * 0.12 * A;
}
function cbDetachSome(x, parts, away, up) {
  return parts.map((o) => {
    world.scene.attach(o);
    const v = V().set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(1.5 + Math.random() * 2); v.addScaledVector(up, -v.dot(up)).addScaledVector(away, 1).addScaledVector(up, 3 + Math.random() * 2.5);
    game.fx.burst(o.getWorldPosition(V()), game.mp.body(0, 0.5), 3, 2, 0.1 + x.T.r * 0.04);
    return { o, v, ax: V().set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), w: 4 + Math.random() * 8, rest: false };
  });
}
// Schwert und Schild lassen los: fliegen mit dem Körper, aber eigene Drehung und eigene Landung
function cbDetachGear(x, away, up, vel) {
  return x.a.gear.map((o, i) => {
    world.scene.attach(o);
    const v = V().copy(vel).multiplyScalar(0.7 + Math.random() * 0.5).addScaledVector(up, 2 + Math.random() * 3).addScaledVector(V().set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), 2.5);
    return { o, v, ax: V().set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), w: 8 + Math.random() * 10, rest: false, gear: true, sp: 0 };
  });
}
// Körperteile an den Gelenken lösen: Arme, Beine, Hirnkuppel fliegen einzeln (eigene Flugbahn, Drehung, Aufprall)
function cbDetachLimbs(x, away, up, k) {
  const parts = [...x.a.arms, ...x.a.legs]; if (x.a.dome) parts.push(x.a.dome);
  return parts.map((o) => {
    world.scene.attach(o);
    const v = V().set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(3 + Math.random() * 4); v.addScaledVector(up, -v.dot(up)).addScaledVector(away, 3 * k + 1).addScaledVector(up, 5 + Math.random() * 5 * k);
    return { o, v, ax: V().set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), w: 6 + Math.random() * 10, rest: false };
  });
}
function cbUpdDying(dt) {
  const L = CB.dying;
  for (let i = L.length - 1; i >= 0; i--) {
    const d = L[i], x = d.x, r = x.a.root; d.t += dt;
    if (d.phase === 'fly') {
      d.vel.addScaledVector(d.up, -26 * dt); d.pos.addScaledVector(d.vel, dt); d.th = Math.min(Math.PI / 2, d.th + d.om * dt);
      const Lp = d.pos.length(), gh = world.ground.H(d.pos.x / Lp, d.pos.y / Lp, d.pos.z / Lp);
      if (Lp <= gh && d.vel.dot(d.up) < 0) {
        d.pos.setLength(gh); const vy = -d.vel.dot(d.up);
        if (!d.land) { d.land = 1; d.th = Math.PI / 2; d.vel.addScaledVector(d.up, -d.vel.dot(d.up)).multiplyScalar(0.35).addScaledVector(d.up, vy * 0.28); const p = V().copy(d.pos).addScaledVector(d.away, x.T.h * 0.5); game.fx.burst(p, game.mp.body(0, 0.55), 6 + Math.round(x.T.r * 4), 3 + x.T.r, 0.15 + x.T.r * 0.08); sfx('dig'); cbShake(0.05 * x.T.r);
          if (CBT.limbOff > 0 && d.style !== 'glieder') { const off = [...x.a.arms, ...x.a.legs].filter((o) => o.parent === x.a.root && Math.random() < CBT.limbOff); if (x.a.dome && Math.random() < CBT.limbOff * 0.6) off.push(x.a.dome); if (off.length) { d.limbs.push(...cbDetachSome(x, off, d.away, d.up)); sfx('squish', x.T.r); } } }
        else { d.vel.set(0, 0, 0); d.phase = 'lie'; d.lt = 0; }
      }
      // Ragdoll: Glieder schlackern frei, hängen der Flugrichtung hinterher (Stärke über Regler)
      cbRagdoll(x, d, dt, false);
    } else if (d.phase === 'lie') {
      d.lt += dt; cbRagdoll(x, d, dt, true);
      if (d.lt >= CBT.deathLie) { d.phase = 'diss'; d.lt = 0; }
    }
    // Lage: aufrecht -> Rücken (Kippen um die Füße), kleiner Nachfeder-Wackler nach dem Aufprall
    const wob = d.land ? Math.sin(Math.min(1, d.t * 3) * Math.PI * 3) * 0.05 * Math.exp(-d.t * 2) : 0;
    r.position.copy(d.pos); r.quaternion.copy(d.q0); r.rotateOnWorldAxis(d.ax, d.th + wob);
    if (d.limbs) for (const l of d.limbs) {
      if (l.rest) continue; l.v.addScaledVector(d.up, -26 * dt); l.o.position.addScaledVector(l.v, dt); l.o.rotateOnWorldAxis(l.ax, l.w * dt);
      const Lp = l.o.position.length(), gh = world.ground.H(l.o.position.x / Lp, l.o.position.y / Lp, l.o.position.z / Lp) + 0.15 * x.T.r;
      if (Lp < gh && l.v.dot(d.up) < 0) { l.o.position.setLength(gh); const vy = -l.v.dot(d.up); if (l.gear && vy > 1) sfx('clink', l.gear); if (vy < 2) { l.rest = true; } else { l.v.addScaledVector(d.up, -l.v.dot(d.up)).multiplyScalar(0.5).addScaledVector(d.up, vy * 0.35); l.w *= 0.5; game.fx.burst(V().copy(l.o.position), game.mp.body(0, 0.55), 2, 2, 0.1); } }
    }
    if (d.phase !== 'diss') continue;
    d.lt += dt; const e = d.lt;
    const mid = V().copy(d.pos).addScaledVector(d.away, x.T.h * 0.45).addScaledVector(d.up, x.T.r * 0.35);
    let done = false;
    if (d.style === 'splitter') { cbShatter(x, d); cbFlash(mid, 0.8 + x.T.r * 0.6, '#ffffff', 0.12); sfx('glass', x.T.r); done = true; }
    else if (d.style === 'partikel') {
      const kk = Math.min(1, e / 0.16); r.scale.setScalar(1 + 0.18 * kk); x.a.mat.emissive.copy(game.mp.eye).lerp(new THREE.Color('#ffffff'), kk * 0.6); x.a.mat.emissiveIntensity = 2.5 * kk;
      if (e >= 0.16) { const ec = game.mp.eye, gc = new THREE.Color(CB.cols.glow); for (let j = 0; j < 3; j++) { game.fx.spark(mid, ec, 18 + Math.round(x.T.r * 8), 9 + x.T.r * 3, 0.1 + x.T.r * 0.03); game.fx.spark(mid, gc, 10, 12, 0.07); } cbFlash(mid, 1.6 + x.T.r, '#' + ec.getHexString(), 0.25); cbRing(mid, d.up, 2.5 + x.T.r * 1.8, '#' + ec.getHexString(), 0.35, 1.5); sfx('pop', x.T.r); done = true; }
    } else if (d.style === 'staub') {
      const T = 0.85, kk = Math.min(1, e / T); r.scale.set(1 + kk * 0.25, Math.max(0.02, 1 - kk), 1 + kk * 0.25);
      if (Math.random() < 0.95) { const q = V().copy(d.pos).addScaledVector(d.away, Math.random() * x.T.h).addScaledVector(d.up, x.T.r * 0.3 * (1 - kk)); game.fx.burst(q, Math.random() < 0.5 ? game.mp.body(0, 0.62) : new THREE.Color('#ddd6cc'), 2, 1.2, 0.08 + x.T.r * 0.04); }
      if (e < dt * 1.5) sfx('crumble', x.T.r);
      if (kk >= 1) { for (let j = 0; j < 6; j++) game.fx.burst(V().copy(d.pos).addScaledVector(d.away, j / 5 * x.T.h).addScaledVector(d.up, 0.3), new THREE.Color('#e7e1d8'), 3, 1.8, 0.2 + x.T.r * 0.05); done = true; }
    } else {
      // glieder: Rumpf und Teile lösen sich in kleinen Staubwölkchen auf
      const kk = Math.min(1, e / 0.45); r.scale.setScalar(Math.max(0.01, 1 - kk)); if (d.limbs) d.limbs.forEach((l) => l.o.scale.setScalar(Math.max(0.01, 1 - kk)));
      if (e < dt * 1.5) { game.fx.burst(mid, game.mp.body(0, 0.6), 6, 2, 0.15); if (d.limbs) d.limbs.forEach((l) => game.fx.burst(V().copy(l.o.position), game.mp.body(0, 0.6), 3, 1.5, 0.1)); }
      if (kk >= 1) done = true;
    }
    if (d.limbs && d.style !== 'glieder' && !done) { const kk = Math.min(1, e / 0.4); d.limbs.forEach((l) => l.o.scale.setScalar(Math.max(0.01, 1 - kk))); }
    if (done && d.limbs && d.style !== 'glieder') d.limbs.forEach((l) => { game.fx.burst(V().copy(l.o.position), game.mp.body(0, 0.6), 2, 1.5, 0.08); });
    if (done) { world.scene.remove(r); if (d.limbs) d.limbs.forEach((l) => world.scene.remove(l.o)); L.splice(i, 1); }
  }
}
// Splitter: echte Scherben (Instanzen) mit Schwerkraft, Abprallen und Ausblenden
function cbShatter(x, d) {
  const S = CB.P.shards, n = Math.round(16 + x.T.r * 16), body = game.mp.body(0, 0.45), dark = game.mp.body(0.03, 0.28), eye = game.mp.eye;
  for (let j = 0; j < n; j++) {
    const i = S.next; S.next = (S.next + 1) % S.N;
    const u = Math.random();
    S.p[i].copy(d.pos).addScaledVector(d.away, u * x.T.h).addScaledVector(d.up, x.T.r * (0.2 + Math.random() * 0.6));
    S.v[i].set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(3 + Math.random() * 5).addScaledVector(d.up, 4 + Math.random() * 4).addScaledVector(d.away, 1.5);
    S.ax[i].set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); S.w[i] = 5 + Math.random() * 12; S.rot[i] = Math.random() * 6;
    S.size[i] = (0.07 + Math.random() * 0.14) * (0.7 + x.T.r * 0.45); S.life[i] = 1.4 + Math.random() * 0.6;
    S.m.setColorAt(i, Math.random() < 0.12 ? eye : Math.random() < 0.4 ? dark : body);
  }
  S.m.instanceColor.needsUpdate = true;
}
function cbUpdShards(dt) {
  const S = CB.P.shards, m4 = tM, q = tQ; let any = false;
  for (let i = 0; i < S.N; i++) {
    if (S.life[i] <= 0) continue; any = true; S.life[i] -= dt;
    if (S.life[i] <= 0) { m4.makeScale(0, 0, 0); S.m.setMatrixAt(i, m4); continue; }
    const up = tA.copy(S.p[i]).normalize(); S.v[i].addScaledVector(up, -20 * dt); S.p[i].addScaledVector(S.v[i], dt); S.rot[i] += S.w[i] * dt;
    const Lp = S.p[i].length(), gh = world.ground.H(up.x, up.y, up.z) + S.size[i] * 0.4;
    if (Lp < gh) { S.p[i].setLength(gh); const vy = S.v[i].dot(up); if (vy < 0) { S.v[i].addScaledVector(up, -vy * 1.35).multiplyScalar(0.55); S.w[i] *= 0.6; } }
    const sc = S.size[i] * Math.min(1, S.life[i] / 0.35);
    q.setFromAxisAngle(S.ax[i], S.rot[i]); m4.compose(S.p[i], q, tB.set(sc, sc * 1.4, sc)); S.m.setMatrixAt(i, m4);
  }
  if (any) S.m.instanceMatrix.needsUpdate = true;
}
// Goldmünzen: springen heraus, dann zum Spieler gezogen
function cbDropCoins(pos, n) {
  const C = CB.P.coins, up = V().copy(pos).normalize();
  for (let j = 0; j < n; j++) {
    const i = C.next; C.next = (C.next + 1) % C.N;
    C.p[i].copy(pos).addScaledVector(up, 0.6); C.v[i].set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(2 + Math.random() * 2.5); C.v[i].addScaledVector(up, -C.v[i].dot(up) + 6 + Math.random() * 3);
    C.t[i] = -Math.random() * 0.15; C.on[i] = 1; C.rot[i] = Math.random() * 6;
  }
}
function cbUpdCoins(dt) {
  const C = CB.P.coins, m4 = tM, q = tQ, chest = V().copy(game.p.pos).addScaledVector(tA.copy(game.p.pos).normalize(), 1.0); let any = false;
  CB.coinComboT = Math.max(0, (CB.coinComboT || 0) - dt); if (CB.coinComboT <= 0) CB.coinCombo = 0;
  for (let i = 0; i < C.N; i++) {
    if (!C.on[i]) continue; any = true; C.t[i] += dt; C.rot[i] += dt * 9;
    const up = tB.copy(C.p[i]).normalize();
    if (C.t[i] < 0.6) {
      C.v[i].addScaledVector(up, -22 * dt); C.p[i].addScaledVector(C.v[i], dt);
      const Lp = C.p[i].length(), gh = world.ground.H(up.x, up.y, up.z) + 0.2; if (Lp < gh) { C.p[i].setLength(gh); const vy = C.v[i].dot(up); if (vy < 0) C.v[i].addScaledVector(up, -vy * 1.5).multiplyScalar(0.6); }
    } else {
      const to = V().copy(chest).sub(C.p[i]); const Ld = to.length(); const sp = 6 + (C.t[i] - 0.6) * 40;
      C.v[i].lerp(to.multiplyScalar(sp / Math.max(0.01, Ld)), Math.min(1, dt * 8)); C.p[i].addScaledVector(C.v[i], dt);
      if (Ld < 0.8 || game.p.dead > 0 && C.t[i] > 3) { C.on[i] = 0; m4.makeScale(0, 0, 0); C.m.setMatrixAt(i, m4); if (game.p.dead <= 0) { CB.gold = (CB.gold || 0) + 1; CB.coinCombo = (CB.coinCombo || 0) + 1; CB.coinComboT = 0.5; sfx('coin', CB.coinCombo); CB.goldPop = 1; } continue; }
    }
    q.setFromAxisAngle(up, C.rot[i]); const s = Math.min(1, (C.t[i] + 0.15) * 6); m4.compose(C.p[i], q, tC.set(s, s, s)); C.m.setMatrixAt(i, m4);
  }
  if (any) C.m.instanceMatrix.needsUpdate = true;
}
// Gegner bemerkt den Spieler: kleiner Satz, Augen blitzen, Gruppe in der Nähe zieht mit
function cbAlert(x, chain) {
  if (x.aggro) return; x.aggro = true; x.alertT = 0.35; if (x.state === 'walk') x.lunge = 0.25;
  if (!chain) { const my = cbFeet(x, V()); for (const o of CB.aliens) if (!o.dead && !o.aggro && cbFeet(o, V()).distanceTo(my) < 10) cbAlert(o, true); }
}
// Reaktion je Fähigkeit: shock = Strom-Zucken, heavy = harter Schlag, pull = Verdrehen im Sog, flat = plattgedrückt
function cbReact(x, type, dur) { if (x.dead || x.ally) return; if (x.poise > 0 && type !== 'flat') return; x.react = type; x.reactT = Math.max(x.reactT, dur); x.reactMax = x.reactT; }
function cbXp(v) {
  CB.xp += v; let need = 100 * Math.pow(1.12, CB.plv - 1);
  while (CB.xp >= need && CB.plv < 100) { CB.xp -= need; CB.plv++; need = 100 * Math.pow(1.12, CB.plv - 1); cbToast('Level ' + CB.plv, '#7cf08a'); sfx('horn'); }
}
function cbHurtPlayer(dmg, src) {
  if (CBT.god || game.p.dead > 0 || game.inBase || CB.safeT > 0) return;
  const d = dmg * 100 / (100 + CB.eq.armor.def);
  game.p.hp -= d / cbMaxHp() * 100; game.p.lastHurt = game.t; game.stats.dmgTaken += d; game.vign = Math.min(1, (game.vign || 0) + 0.6); sfx('hurt');
  if (game.p.hp <= 0) { game.p.hp = 0; game.p.dead = 3; $('#dead').hidden = false; $('#dead').firstChild.textContent = 'ZURÜCK ZUR BASIS IN '; cbPlayerDied(src); }
}

// ---------- Eingabe ----------
function combatMouse(btn) {
  if (CB.inv) return;
  if (game.inBase) return;
  if (btn === 0) game.mouseDown = true;
  if (btn === 2) { game.rmbDown = true; cbCast(); }
  if (btn === 1) cbMeleeInput();
}
function combatKey(code) {
  if (CB.inv) return;
  if (code === 'KeyR' && !game.inBase && game.p.dead <= 0) { cbEnterBase(); return; }   // sofort zur Basis (Sicherheitszone)
  if (code === 'KeyE' && game.inBase && CB.st && game.p.pos.distanceTo(CB.st.conW) < 3) { cbLaserSnd(false); backToHangar(); return; }
  if (code === 'KeyE' && !game.inBase && CB.nearBag) { CB.lootBag = CB.nearBag; cbToggleInv(); return; }
  if (code === 'KeyN') { cbSpawnRivalAhead(); return; }
  if (game.inBase && (code === 'KeyQ' || code === 'KeyF')) { cbToast('Sicherheitszone: hier wird nicht gekämpft', '#6fd3ff'); return; }
  if (code === 'KeyQ') cbCast();
  if (code === 'KeyF') cbMeleeInput();
  // Test: 7 Zauberstab, 8 Laserkanone, 9 Zauberstab mit Abpraller
  const w = ['Digit7', 'Digit8', 'Digit9'].indexOf(code);
  if (w >= 0) { const it = cbMakeItem('wand', CBT.testTier, CB.cols, w === 1 ? 'laser' : null); if (w === 2) it.rico = 3; CB.eq.wand = it; cbEquipVisuals(); cbHudSlots(); cbToast(cbItemName(it) + ' · Tier ' + it.tier, CB.cols.glow); }
  const n = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'].indexOf(code);
  if (n >= 0) { CB.eq.ability = cbMakeItem('ability', CBT.testTier, CB.cols, CB_KINDS[n]); cbEquipVisuals(); CB.cd = 0; cbToast(CB_ABIL[CB_KINDS[n]].name + ' · Tier ' + CBT.testTier + ' · Stufe ' + (planetStage(CBT.testTier) + 1), CB.cols.glow); }
}
function combatKeyAny(e) {
  if (e.code === 'KeyI' || e.code === 'Tab') { e.preventDefault(); cbToggleInv(); return true; }
  if (CB && CB.inv && e.code === 'Escape') { cbToggleInv(); return true; }
  return false;
}

// ---------- Zauberstab ----------
function cbWandTip(out) {
  if (game.view === 1) {
    // Mündung der Bildschirm-Waffe auf den Bildschirm projizieren und in der Welt knapp vor der Kamera ansetzen (Strahl/Schuss kommt sichtbar aus dem Lauf)
    if (vm.wand && vm.wand.userData.crys && vm.cam) { vm.wand.updateMatrixWorld(true); vm.wand.userData.crys.getWorldPosition(out).project(vm.cam); const cam = world.cam; out.z = 0.5; out.unproject(cam).sub(cam.position).normalize().multiplyScalar(0.9).add(cam.position); return out; }
    out.set(0.25, -0.17, -0.75); return world.cam.localToWorld(out);
  }
  return game.astro.wand.userData.crys.getWorldPosition(out);
}
function cbFire() {
  CB.fireCd = 0.25; CB.recoil = 1;
  const aim = cbAim(), from = cbWandTip(V());
  // weiche Zielhilfe: Gegner in einem kleinen Kegel ums Fadenkreuz werden anvisiert, Geschoss lenkt leicht nach
  const tg = aim.hit || cbAssistTarget(aim, 0.012 + 0.075 * CBT.aimAssist, 70);
  const dir = V().copy(tg ? cbCenter(tg, V()) : aim.point).sub(from).normalize();
  const b = cbFrom(CB.P.bolts); b.owner = null; b.cols = null; b.tgt = tg && CBT.aimAssist > 0 ? tg : null; b.on = true; b.life = 2.2 * 75 / Math.max(20, CBT.boltSpeed); b.pos.copy(from); b.vel.copy(dir).multiplyScalar(CBT.boltSpeed); b.rico = CB.eq.wand.rico || 0; b.hits = b.hits || new Set(); b.hits.clear();
  b.m.visible = true; b.m.position.copy(from); b.m.material.color.set('#ffffff'); b.h.material.color.set(CB.eq.wand.cols.glow);
  b.dmg = roll(CB.eq.wand.dmg) + roll(CB.eq.ring.dmg);
  sfx('zap', 1.25 + Math.random() * 0.15);
}
function cbUpdBolts(dt) {
  const c = V(), seg = V(), up = V();
  for (const b of CB.P.bolts) {
    if (!b.on) continue;
    b.life -= dt; const p0 = V().copy(b.pos);
    if (b.tgt && !b.tgt.dead) { const sp = b.vel.length(), want = cbCenter(b.tgt, V()).sub(b.pos).normalize().multiplyScalar(sp); b.vel.lerp(want, Math.min(1, dt * 7 * CBT.aimAssist)).setLength(sp); }
    b.pos.addScaledVector(b.vel, dt); b.m.position.copy(b.pos);
    b.h.scale.setScalar(0.9 + Math.random() * 0.3);
    if (Math.random() < 0.6) game.fx.spark(b.pos, cbSC(b.cols || CB.eq.wand.cols), 1, 1.5, 0.05);
    let hit = null;
    if (b.owner) {   // Schuss eines Gegenspielers: trifft nur dich
      const L0 = b.pos.length(), gh0 = world.ground.H(b.pos.x / L0, b.pos.y / L0, b.pos.z / L0), pc = V().copy(game.p.pos).addScaledVector(V().copy(game.p.pos).normalize(), 1.0);
      const st0 = b.pos.distanceTo(p0), d0 = V().copy(b.pos).sub(p0).normalize(), t0 = game.p.dead > 0 || game.inBase ? -1 : raySphere(p0, d0, pc, 0.6), hp = t0 >= 0 && t0 <= st0;
      if (hp || L0 < gh0 || b.life <= 0) { b.on = false; b.m.visible = false; game.fx.spark(b.pos, new THREE.Color(b.cols.glow), hp ? 9 : 5, hp ? 7 : 4, 0.08); if (hp) cbHurtPlayer(b.dmg, b.owner); }
      continue;
    }
    const step = b.pos.distanceTo(p0), dn = seg.copy(b.pos).sub(p0).normalize();
    for (const x of CB.aliens) {
      if (x.dead || x.far || b.hits.has(x)) continue; up.copy(x.state === 'air' ? tA.copy(x.air).normalize() : x.dir); if (x.state === 'air') c.copy(x.air); else cbFeet(x, c);
      const rr = Math.max(x.T.r, x.T.h * 0.24) + 0.2;
      for (const k of [0.3, 0.72]) { const t = raySphere(p0, dn, tB.copy(c).addScaledVector(up, x.T.h * k), rr); if (t >= 0 && t <= step) { hit = x; break; } }
      if (hit) break;
    }
    const L = b.pos.length(), gh = world.ground.H(b.pos.x / L, b.pos.y / L, b.pos.z / L);
    if (hit && b.rico > 0) {
      // Abpraller: Schuss springt zum nächsten Gegner in der Nähe weiter
      cbDamage(hit, b.dmg, dn, 1.6); sfx('hit'); hitMark(); b.hits.add(hit);
      const hp = cbCenter(hit, V()); let nb = null, nd = CBT.ricoRange || 10;
      for (const o of CB.aliens) { if (o.dead || o.far || b.hits.has(o)) continue; const dd = cbCenter(o, V()).distanceTo(hp); if (dd < nd) { nd = dd; nb = o; } }
      game.fx.spark(b.pos, cbSC(CB.eq.wand.cols), 10, 7, 0.08); game.fx.spark(b.pos, new THREE.Color('#ffffff'), 4, 5, 0.05);
      if (nb) { b.rico--; b.dmg *= 0.8; b.tgt = nb; b.pos.copy(hp); b.vel.copy(cbCenter(nb, V())).sub(hp).normalize().multiplyScalar(CBT.boltSpeed); b.life = 1.2; sfx('ping', b.rico); continue; }
      b.on = false; b.m.visible = false; continue;
    }
    if (hit || L < gh || b.life <= 0) {
      b.on = false; b.m.visible = false;
      const col = new THREE.Color(CB.eq.wand.cols.glow);
      game.fx.spark(b.pos, col, hit ? 9 : 5, hit ? 7 : 4, 0.08); game.fx.spark(b.pos, new THREE.Color('#ffffff'), 3, 5, 0.06);
      if (hit) { cbDamage(hit, b.dmg, dn, 1.6); sfx('hit'); hitMark(); }
    }
  }
}

// ---------- Laserkanone: Strahl durchdringt alle Gegner auf der Linie, Schaden in schnellen Ticks ----------
function cbLaserGeo(c) {
  const dark = shadeHex(c.a, 0.45).getStyle(), mid = c.b;
  return mergeGeos([
    at(part(new THREE.CylinderGeometry(0.035, 0.04, 0.2, 10, 1), dark, { grad: 0.3 }), 0, -0.24, 0),
    at(blob(0.07, 0, 0.05, 1, 1.6, 1, c.a, 7), 0, 0.02, 0),
    at(part(new THREE.CylinderGeometry(0.038, 0.05, 0.26, 12, 2), mid, { grad: 0.25 }), 0, 0.24, 0),
    at(part(new THREE.TorusGeometry(0.052, 0.013, 8, 16), cbK(c, 'c3')), 0, 0.16, 0, Math.PI / 2),
    at(part(new THREE.TorusGeometry(0.048, 0.012, 8, 16), cbK(c, 'acc')), 0, 0.25, 0, Math.PI / 2),
    at(part(new THREE.TorusGeometry(0.044, 0.011, 8, 16), cbK(c, 'c3')), 0, 0.33, 0, Math.PI / 2),
    at(part(new THREE.BoxGeometry(0.16, 0.12, 0.02, 1, 1, 1), dark), 0, 0.02, 0, 0, 0, 0),
    at(part(new THREE.BoxGeometry(0.02, 0.12, 0.16, 1, 1, 1), dark), 0, 0.02, 0),
    at(part(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 10, 1), cbK(c, 'acc')), 0, 0.39, 0)
  ]);
}
function cbGunMesh(it, k) {
  if (it.kind !== 'laser') return cbWandMesh(it.cols, k);
  const c = it.cols, g = new THREE.Group();
  const body = new THREE.Mesh(cbLaserGeo(c), toon({ vertexColors: true, metalness: 0.15, roughness: 0.45 })); addOutline(body, k); g.add(body);
  const crys = new THREE.Mesh(new THREE.IcosahedronGeometry(0.04, 1), toon({ color: c.glow, emissive: new THREE.Color(c.glow), emissiveIntensity: 1.4, roughness: 0.3 }));
  crys.position.y = 0.43; g.add(crys);
  const halo = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 2), new THREE.MeshBasicMaterial({ color: CBT.colors >= 0.5 ? cbK(c, 'acc') : c.glow, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  halo.position.y = 0.43; g.add(halo);
  g.userData = { crys, halo };
  return g;
}
function cbLaserCols(c) {
  const K = CBT.colors >= 0.5;
  return { glow: new THREE.Color(K ? cbK(c, 'c3') : c.glow), mid: new THREE.Color(c.glow), core: new THREE.Color(c.glow).lerp(new THREE.Color('#ffffff'), 0.75), h1: new THREE.Color(K ? cbK(c, 'acc') : c.glow), h2: new THREE.Color(K ? cbK(c, 'c3') : '#ffffff') };
}
function cbLaserUpd(dt, cam) {
  const Lz = CB.P.laser, p = game.p, it = CB.eq.wand;
  const want = it.kind === 'laser' && game.mouseDown && p.dead <= 0 && !CB.inv && !CB.mel && !(CB.pstun > 0);
  if (!want) { if (Lz.on) { Lz.on = false; Lz.rib.forEach((r) => { r.m.visible = false; }); cbLaserSnd(false); } return; }
  if (!Lz.on) { Lz.on = true; Lz.t = 0; Lz.tick = 0; Lz.cols = cbLaserCols(it.cols); cbLaserSnd(true); }
  Lz.t += dt; CB.recoil = Math.max(CB.recoil, 0.35);
  // Strahl: vom Lauf bis zum Boden bzw. maximaler Reichweite, durch alle Gegner hindurch
  const o = V(), d = V(); aimRay(o, d); let gd = rayGround(o, d, CBT.laserRange); if (gd < 0) gd = CBT.laserRange;
  const from = cbWandTip(Lz.from), end = Lz.end.copy(o).addScaledVector(d, gd);
  const dir = V().copy(end).sub(from), len = dir.length(); dir.divideScalar(len);
  const hits = [];
  for (const x of CB.aliens) {
    if (x.dead || x.far) continue; const up = x.state === 'air' ? V().copy(x.air).normalize() : x.dir, c = x.state === 'air' ? V().copy(x.air) : V().copy(x.fp || cbFeet(x, V()));
    const rr = Math.max(x.T.r, x.T.h * 0.24) + 0.15;
    for (const k of [0.3, 0.72]) { const t = raySphere(from, dir, V().copy(c).addScaledVector(up, x.T.h * k), rr); if (t >= 0 && t <= len) { hits.push([x, t]); break; } }
  }
  Lz.tick -= dt; const tick = Lz.tick <= 0; if (tick) Lz.tick += CBT.laserTick;
  Lz.numT -= dt; const showNum = Lz.numT <= 0; if (showNum) Lz.numT = 0.3;
  for (const [x, t] of hits) {
    const hp = V().copy(from).addScaledVector(dir, t);
    if (Math.random() < 0.5) game.fx.spark(hp, Math.random() < 0.5 ? Lz.cols.h1 : Lz.cols.mid, 2, 5, 0.06);
    if (tick) {
      const dmg = (roll(it.dmg) + roll(CB.eq.ring.dmg)) * 0.32 * (CBT.laserTick / 0.07);
      Lz.acc.set(x, (Lz.acc.get(x) || 0) + dmg); cbDamage(x, dmg, null, 0, null, false, true);
    }
    if (showNum && Lz.acc.get(x)) { cbNum(cbCenter(x, V()).addScaledVector(x.dir, x.T.h * 0.55), Math.round(Lz.acc.get(x)), '#' + Lz.cols.h1.getHexString(), false); Lz.acc.set(x, 0); if (!x.dead) { x.leanV.addScaledVector(dir, 1.2 / Math.sqrt(x.T.r)); x.sqV += 1.5; } }
  }
  if (showNum) for (const k of Lz.acc.keys()) if (k.dead || !hits.some((h) => h[0] === k)) Lz.acc.delete(k);
  if (tick && hits.length) hitMark();
  // Einschlag am Ende
  if (Math.random() < 0.8) game.fx.spark(end, Math.random() < 0.5 ? Lz.cols.mid : Lz.cols.h2, 3, 6, 0.07);
  if (Math.random() < 0.15) game.fx.burst(end, game.mp.body(0, 0.5), 1, 1.5, 0.08);
  // Bänder
  const W = CBT.laserW, n = Lz.rib[0].n, puls = 1 + Math.sin(Lz.t * 38) * 0.08, e1 = V().crossVectors(dir, Math.abs(dir.y) < 0.9 ? V().set(0, 1, 0) : V().set(1, 0, 0)).normalize(), e2 = V().crossVectors(dir, e1);
  const grow = Math.min(1, Lz.t / 0.06);
  Lz.rib.forEach((r, j) => {
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1), pt = r.pts[i].copy(from).addScaledVector(dir, len * k * grow);
      if (j >= 3) { const a = k * len * 2.2 - Lz.t * 28 + (j === 4 ? Math.PI : 0), rad = 0.11 * W * (0.4 + 0.6 * Math.min(1, k * 6)); pt.addScaledVector(e1, Math.cos(a) * rad).addScaledVector(e2, Math.sin(a) * rad); }
    }
    const base = [0.34, 0.12, 0.04, 0.03, 0.03][j] * W * (j < 2 ? puls : 1);
    cbRibbonBuild(r, cam, (u) => base * Math.min(1, 0.3 + u * len / 5) * (j === 0 ? 1 + 0.25 * Math.sin(u * 40 - Lz.t * 30) : 1));
    r.m.material.color.copy([Lz.cols.glow, Lz.cols.mid, Lz.cols.core, Lz.cols.h1, Lz.cols.h2][j]); r.m.material.opacity = [0.6, 0.85, 1, 0.9, 0.8][j];
    r.m.visible = true;
  });
  // Teilchen fließen am Strahl entlang
  if (Math.random() < 0.7) game.fx.spark(V().copy(from).addScaledVector(dir, Math.random() * len), Math.random() < 0.5 ? Lz.cols.h1 : Lz.cols.h2, 1, 1.5, 0.04);
}
// Laser-Klang: tiefes Brummen + helles Singen mit Flattern, solange gedrückt
function cbLaserSnd(on) {
  const Lz = CB.P.laser;
  if (!on) { if (Lz.snd) { const S2 = Lz.snd, t = actx.currentTime; S2.g.gain.cancelScheduledValues(t); S2.g.gain.setTargetAtTime(0.0001, t, 0.03); S2.nodes.forEach((n) => { try { n.stop(t + 0.2); } catch (e) { /* schon aus */ } }); Lz.snd = null; } return; }
  if (!audio()) return; const t = actx.currentTime, g = actx.createGain(), f = actx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2600; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16, t + 0.04); g.connect(master); f.connect(g);
  const o1 = actx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 92; const g1 = actx.createGain(); g1.gain.value = 0.5; o1.connect(g1).connect(f);
  const o2 = actx.createOscillator(); o2.type = 'square'; o2.frequency.value = 740; const g2 = actx.createGain(); g2.gain.value = 0.12; o2.connect(g2).connect(f);
  const o3 = actx.createOscillator(); o3.type = 'sine'; o3.frequency.value = 1480; const g3 = actx.createGain(); g3.gain.value = 0.15; o3.connect(g3).connect(f);
  const lfo = actx.createOscillator(); lfo.frequency.value = 23; const lg = actx.createGain(); lg.gain.value = 40; lfo.connect(lg).connect(o2.frequency);
  const n = noise(), nf = actx.createBiquadFilter(), ng = actx.createGain(); nf.type = 'bandpass'; nf.frequency.value = 3500; nf.Q.value = 1.2; ng.gain.value = 0.25; n.connect(nf).connect(ng).connect(f);
  // kurzer Zündknall
  { const o = actx.createOscillator(), gg = actx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(1800, t); o.frequency.exponentialRampToValueAtTime(300, t + 0.08); env(gg, t, 0.002, 0.12, 0.08); o.connect(gg).connect(master); o.start(t); o.stop(t + 0.12); }
  const nodes = [o1, o2, o3, lfo, n]; nodes.forEach((x) => x.start(t));
  Lz.snd = { g, nodes };
}
function cbPingSfx(k) {
  if (!audio()) return; const t = actx.currentTime, fr = 1400 + (3 - Math.min(3, k || 0)) * 260;
  const o = actx.createOscillator(), g = actx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(fr, t); o.frequency.exponentialRampToValueAtTime(fr * 1.6, t + 0.08); env(g, t, 0.002, 0.07, 0.12); o.connect(g).connect(master); o.start(t); o.stop(t + 0.16);
}

// ---------- Fähigkeiten ----------
function cbCast() {
  if (game.p.dead > 0 || CB.pstun > 0) return;
  if (CB.cd > 0 && !CBT.freeCd) { sfx('over'); return; }
  const ab = CB.eq.ability; let ok = true;
  if (ab.kind === 'chain') cbSpearCast(ab);
  else if (ab.kind === 'hole') cbHoleCast(ab);
  else if (ab.kind === 'planet') ok = cbPlanetCast(ab);
  else if (ab.kind === 'boss') cbBossCast(ab);
  else if (ab.kind === 'bat') cbBatCast(ab);
  else if (ab.kind === 'hammer') cbHammerCast(ab);
  if (ok) { CB.cdMax = cbAbilCd(); CB.cd = CBT.freeCd ? 0.15 : CB.cdMax; CB.cast = 1; }
}
const abilDmg = (ab, k) => roll(k || ab.dmg) + roll(CB.eq.ring.dmg);

// 1) Kettenblitz: Zwillingsstränge, Sprünge nacheinander mit kleiner Verzögerung, Tonhöhe steigt
function cbChainCols(c) { const a = new THREE.Color(cbK(c, 'c3')), g = new THREE.Color(c.glow), x = new THREE.Color(cbK(c, 'acc')); return { dark: a.clone().multiplyScalar(0.55), mid: g.clone().lerp(x, 0.5 * CBT.colors), hot: g.clone().lerp(new THREE.Color('#ffffff'), 0.65) }; }
function cbChainCast(ab) {
  const aim = cbAim(), from = cbWandTip(V());
  let first = aim.hit;
  if (!first) { // Zielhilfe: Gegner im kleinen Kegel um das Fadenkreuz
    let best = Math.cos(0.17 + 0.08 * CBT.aimAssist); for (const x of CB.aliens) { if (x.dead || x.far) continue; const c = cbCenter(x, V()); const dd = c.sub(aim.o); const L = dd.length(); if (L > 45) continue; const k = dd.dot(aim.d) / L; if (k > best) { best = k; first = x; } }
  }
  const cols = cbChainCols(ab.cols);
  sfx('zap', 0.7);
  if (!first) { cbStrandSeg(from, aim.dist < 30 ? aim.point : V().copy(aim.o).addScaledVector(aim.d, 30), cols); game.fx.spark(aim.point, cols.mid, 6, 4, 0.07); return; }
  const chain = [first], used = new Set([first]), st = abSt(ab);
  for (let j = 0; j < CBT.chainJumps + ST_CHAIN.jumps[st]; j++) {
    const last = chain[chain.length - 1], lc = cbCenter(last, V()); let nb = null, nd = CBT.chainRange + ST_CHAIN.range[st];
    for (const x of CB.aliens) { if (x.dead || used.has(x)) continue; const d = cbCenter(x, V()).distanceTo(lc); if (d < nd) { nd = d; nb = x; } }
    if (!nb) break; chain.push(nb); used.add(nb);
  }
  cols.w = ST_CHAIN.width[st]; chain.forEach((x, i) => { CB.chainQ.push({ at: CB.t + i * CBT.chainDelay, from: i === 0 ? from.clone() : null, x, i, ab, cols, st }); });
}
function cbChainStep(q) {
  const x = q.x; if (x.dead && q.i > 0) return;
  const to = cbCenter(x, V());
  const from = q.from || CB.lastChainPos || to;
  cbStrandSeg(from, to, q.cols);
  CB.lastChainPos = to.clone();
  game.fx.spark(to, q.cols.hot, 8, 6, 0.07);
  sfx('zap', 1 + q.i * 0.22);
  if (Math.random() < ST_CHAIN.shock[q.st || 0]) x.shock = 3;
  cbDamage(x, abilDmg(q.ab), V().copy(to).sub(from).normalize(), 0.3 * 3, null);
  cbReact(x, 'shock', 0.45 + 0.15 * (q.st || 0));
  hitMark();
}
function cbStrandSeg(a, b, cols) {
  const life = 0.3, L = a.distanceTo(b), amp = Math.min(1.1, 0.15 + L * 0.06);
  const main = cbBoltShape(a, b, amp), second = cbBoltShape(a, b, amp * 1.2);
  const roles = [[0, main], [1, main], [2, second]];
  // 2 Verästelungen: zweigen vom Hauptweg ab und verzischen schneller
  for (let f = 0; f < 2; f++) { const k = 0.25 + Math.random() * 0.5, st = V().copy(a).lerp(b, k).addScaledVector(main.bow, Math.sin(k * Math.PI)); const dir = V().copy(b).sub(a).normalize().multiplyScalar(0.6).add(V().set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize()).normalize(); roles.push([3, cbBoltShape(st, V().copy(st).addScaledVector(dir, L * (0.2 + Math.random() * 0.2) + 0.8), amp * 0.5)]); }
  for (const [role, shape] of roles) {
    const s = cbFrom(CB.P.strands); s.m.material.blending = role === 0 ? THREE.AdditiveBlending : THREE.NormalBlending; s.on = true; s.life = role === 3 ? life * 0.6 : life; s.max = s.life; s.role = role; s.cols = cols; s.shape = shape; s.jt = 0;
    s.w = (role === 0 ? 0.42 : role === 1 ? 0.075 : role === 2 ? 0.05 : 0.035) * (cols.w || 1); s.m.visible = true; cbBoltPts(shape, s.pts, 0, true);
  }
}
function cbUpdStrands(dt, cam) {
  for (const s of CB.P.strands) {
    if (!s.on) continue;
    s.life -= dt; if (s.life <= 0) { s.on = false; s.m.visible = false; continue; }
    // ab und zu neu verbiegen, dazwischen fließen die Wellen weiter
    s.jt -= dt; if (s.jt <= 0) { s.jt = 0.06 + Math.random() * 0.04; if (s.role !== 0) { const sh = s.shape; sh.bow.lerp(V().set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(sh.bow.length() + 0.05), 0.5); } }
    cbBoltPts(s.shape, s.pts, s.role === 0 ? 0 : dt, s.role !== 0);
    const k = s.life / s.max, fl = 0.75 + Math.random() * 0.25, w = s.w * (0.55 + 0.45 * k) * fl;
    cbRibbonBuild(s, cam, (u) => w * (0.35 + 0.65 * Math.pow(Math.sin(Math.min(1, u * 1.15 + 0.04) * Math.PI), 0.4)));
    const c = s.m.material.color;
    if (s.role === 0) { c.copy(s.cols.mid); s.m.material.opacity = 0.45 * k; }
    else if (s.role === 1) { c.copy(s.cols.hot).lerp(s.cols.dark, 1 - k); s.m.material.opacity = 1; }
    else if (s.role === 2) { c.copy(s.cols.mid).lerp(s.cols.dark, 1 - k); s.m.material.opacity = 0.9; }
    else { c.copy(s.cols.hot).lerp(s.cols.mid, 1 - k); s.m.material.opacity = 0.8 * k; }
  }
}

// 2) Schwarzes Loch: fliegt zum Ziel, zieht zusammen (Tick-Schaden), dann Explosion
function cbHoleCast(ab) {
  const H = CB.P.hole, aim = cbAim(); const from = cbWandTip(V());
  let tgt = aim.point; if (aim.dist > 32) tgt = V().copy(aim.o).addScaledVector(aim.d, 32);
  const L = tgt.length(), up = V().copy(tgt).normalize(); const gh = world.ground.H(up.x, up.y, up.z);
  tgt.copy(up).multiplyScalar(Math.max(L, gh) + CBT.holeH);
  H.on = true; H.phase = 'fly'; H.t = 0; H.from.copy(from); H.pos.copy(tgt); H.center = tgt.clone(); H.up.copy(up); H.it = ab; H.tick = 0; H.st = abSt(ab); H.size = ST_HOLE.size[H.st];
  H.e1 = V().crossVectors(up, Math.abs(up.y) < 0.9 ? V().set(0, 1, 0) : V().set(1, 0, 0)).normalize(); H.e2 = V().crossVectors(up, H.e1);
  // Farben der Scheibe aus der Fähigkeit
  const a = new THREE.Color(ab.cols.glow), b = new THREE.Color(cbK(ab.cols, 'acc')).lerp(new THREE.Color(ab.cols.a), 1 - 0.6 * CBT.colors), w = new THREE.Color('#ffffff'), p = H.dg.attributes.position;
  for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getY(i)), k = clamp((r - 1.25) / 2.15, 0, 1); const c = w.clone().lerp(a, Math.min(1, k * 3)).lerp(b, Math.max(0, k * 1.6 - 0.5)).multiplyScalar((1 - k * 0.9) * 0.75); H.dc.set([c.r, c.g, c.b], i * 3); }
  H.dg.attributes.color.needsUpdate = true; H.rim.material.color.set(ab.cols.glow);
  H.g.visible = true; H.g.position.copy(from); H.g.scale.setScalar(0.15);
  sfx('spit');
}
function cbUpdHole(dt) {
  const H = CB.P.hole; if (!H.on) return;
  H.t += dt;
  H.disk.rotation.z += dt * 3.2; H.disk2.rotation.z -= dt * 2.1;
  if (H.phase === 'fly') {
    const k = Math.min(1, H.t / 0.32); H.g.position.copy(H.from).lerp(H.pos, k); H.g.scale.setScalar((0.15 + k * 0.25) * H.size);
    if (k >= 1) { H.phase = 'pull'; H.t = 0; sfx('big'); cbShake(0.15); }
  } else if (H.phase === 'pull') {
    const dur = ST_HOLE.dur[H.st], k = Math.min(1, H.t / 0.35), PR = ST_HOLE.pull[H.st];
    // Stufe 3: zieht eine Kreisbahn um den Zielpunkt und sammelt Gegner ein
    const cr = ST_HOLE.circle[H.st] * CBT.holeCircle;
    if (cr > 0) { const ramp = Math.min(1, H.t / 0.6) * Math.min(1, (dur - H.t) / 0.5), a = H.t * 2.4; H.pos.copy(H.center).addScaledVector(H.up, Math.sin(H.t * 3.1) * 0.5 * ramp).addScaledVector(H.e1, Math.cos(a) * cr * ramp).addScaledVector(H.e2, Math.sin(a) * cr * ramp); }
    H.g.position.copy(H.pos); H.g.scale.setScalar((0.4 + 0.6 * k + Math.sin(H.t * 18) * 0.03) * H.size);
    tQ.setFromUnitVectors(tA.set(0, 1, 0), H.up); H.g.quaternion.copy(tQ); H.disk.rotation.x = -Math.PI / 2 + 0.35; H.disk2.rotation.x = -Math.PI / 2 - 0.2;
    // Teilchen spiralen hinein
    const S2 = CB.P.swirl;
    for (let i = 0; i < 5; i++) { const j = S2.next; S2.next = (S2.next + 1) % S2.N; S2.a[j] = Math.random() * 6.283; S2.r[j] = (8 + Math.random() * 3) * H.size; S2.y[j] = (Math.random() - 0.5) * 3 * H.size; S2.s[j] = 0.08 + Math.random() * 0.1; S2.life[j] = 1; S2.m.setColorAt(j, new THREE.Color(Math.random() < 0.5 ? H.it.cols.glow : H.it.cols.a)); }
    S2.m.instanceColor.needsUpdate = true;
    // Ziehen + Tick-Schaden
    H.tick -= dt; const doTick = H.tick <= 0; if (doTick) H.tick = 0.25;
    for (const x of CB.aliens) {
      if (x.dead || x.state === 'air') continue; const c = cbCenter(x, V()); const d = V().copy(H.pos).sub(c); const L = d.length();
      if (L > PR) continue; const tn = d.addScaledVector(x.dir, -d.dot(x.dir)); const tl = tn.length(); if (tl > 0.5) x.pull.copy(tn).multiplyScalar(Math.min(1, PR / (tl + 2)) * (9 + H.st * 3) / tl);
      if (doTick && L < PR - 1) { cbDamage(x, abilDmg(H.it) * ST_HOLE.tick[H.st], null, 0, '#c9a7ff'); cbReact(x, 'pull', 0.3); }
    }
    if (H.t >= dur) { H.phase = 'boom'; H.t = 0; cbHoleBoom(); }
  } else if (H.phase === 'boom') {
    H.g.scale.setScalar(Math.max(0.01, 1 - H.t / 0.12)); if (H.t > 0.12) { H.on = false; H.g.visible = false; H.phase = 'off'; }
  }
}
function cbHoleBoom() {
  const H = CB.P.hole, col = H.it.cols.glow;
  const BR = ST_HOLE.blast[H.st], sz = H.size;
  cbFlash(H.pos, 7.5 * sz, col, 0.35); cbFlash(H.pos, 4 * sz, '#ffffff', 0.16);
  cbRing(H.pos, H.up, BR * 1.25, col, 0.5, 1.6 + H.st); cbRing(H.pos, H.up, BR * 0.75, CBT.colors >= 0.5 ? cbK(H.it.cols, 'acc') : '#ffffff', 0.32);
  game.fx.burst(H.pos, new THREE.Color(H.it.cols.a), 20, 10, 0.22); game.fx.spark(H.pos, cbSC(H.it.cols), 24, 14, 0.12); game.fx.spark(H.pos, cbSC(H.it.cols), 24, 14, 0.12);
  sfx('slam'); sfx('big'); cbShake(0.55 + H.st * 0.2);
  for (const x of CB.aliens) {
    if (x.dead) continue; const c = cbCenter(x, V()); const d = V().copy(c).sub(H.pos); const L = d.length(); if (L > BR) continue;
    const dmg = abilDmg(H.it, H.it.blast) * (1 - 0.4 * L / BR) * (1 + 0.25 * H.st); const dir = d.normalize();
    cbDamage(x, dmg, dir, 6, '#e6d2ff', true); if (!x.dead) cbLaunch(x, dir, (9 + H.st * 3) * (1 - L / (BR + 2)), 7 + H.st * 2);
  }
}

// 3) Here comes a planet
// Baut einen komplett zufälligen Planeten samt fertiger Supernova (Burn-Explosion aus explode.js) für einen Pool-Platz
function cbBuildDropPlanet(pl, s) {
  if (pl.g) { world.scene.remove(pl.g); pl.g.traverse((x) => { if (x.geometry) x.geometry.dispose(); }); }
  if (pl.boom) { world.scene.remove(pl.boom.object); pl.boom.dispose(); }
  const rs = PLANET_RARS[s], rar = rs[Math.floor(Math.random() * rs.length)];
  const j = kit.randomPlanet((Math.random() * 1e9) | 0, rar); j.shatter = null; j.atmosphere = null;
  const g = kit.buildPlanet(j); toonify(g, true); g.scale.setScalar(PLANET_R[s] / (j.shape.radius || 5)); g.visible = false; cbAdd(g);
  // ohne Nebel: man soll ihn schon von weit weg klar sehen
  g.traverse((o) => { if (o.isMesh) { o.castShadow = s < 2; (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.fog = false; }); } });
  const KS = PL_STYLES.filter((x) => x !== 'zufall'), style = CBT.plStyle === 'zufall' ? KS[Math.floor(Math.random() * KS.length)] : CBT.plStyle;
  pl.g = g; pl.json = j; pl.st = s; pl.boom = null; pl.dirty = false; pl.style = style;
  if (cbExploder) {
    const b = cbExploder.explodePlanet(j, g, { style, power: 1 + s * 0.25 });
    // Punktlicht raus: ein- und ausgeblendete Lichter würden alle Shader neu kompilieren (Ruckler)
    const lights = []; b.object.traverse((o) => { if (o.isLight) lights.push(o); }); lights.forEach((l) => l.parent.remove(l));
    b.object.visible = false; b.object.traverse((o) => { o.frustumCulled = false; }); cbAdd(b.object);
    pl.boom = b;
  }
}
// In ruhigen Momenten (keine Gegner nah, nichts fällt) einen benutzten Pool-Planeten neu würfeln
function cbRefillPlanets(dt) {
  CB.refillT = (CB.refillT || 0) - dt; if (CB.refillT > 0) return;
  let pl = null, st = 0; CB.planets.forEach((L, s) => L.forEach((x) => { if (!pl && x.dirty && !x.on) { pl = x; st = s; } })); if (!pl) return;
  if (CB.planets.some((L) => L.some((x) => x.on))) return;
  const pp = game.p.pos; if (CB.aliens.some((x) => !x.dead && cbFeet(x, V()).distanceTo(pp) < 22)) return;
  CB.refillT = 1.5; cbBuildDropPlanet(pl, st);
}
// Explosionsart geändert: alle freien Pool-Planeten sofort neu bauen (nur im Test-Menü, darf kurz haken)
function cbRebuildPlanets() { CB.planets.forEach((L, s) => L.forEach((pl) => { if (!pl.on) cbBuildDropPlanet(pl, s); })); cbPrecompile(); }
// Slow-Mo kurz vor dem Einschlag
function cbSlowStart() {
  CB.slowK = CBT.slowK; CB.slowReal = CBT.slowDur; CB.slowMax = CBT.slowDur;
  cbSlowSfx(CBT.slowDur);
}
function cbSlowEnd() {
  CB.slowK = 1; CB.slowReal = 0;
  if (actx && master) { const t = actx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(CTRL.vol, t, 0.02); }
}
// Klang: alles andere wird leiser, tiefer Absturz, Sog-Rauschen steigt, dunkler Mollklang schwillt an, harter Schnitt beim Einschlag
function cbHammerSfx(sc) {
  if (!audio()) return; const t = actx.currentTime, k = sc || 1;
  { const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(110 / Math.sqrt(k), t); o.frequency.exponentialRampToValueAtTime(28, t + 0.5); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7); o.connect(g).connect(master); o.start(t); o.stop(t + 0.75); }
  [233, 349, 523].forEach((fr, i) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = 'square'; o.frequency.value = fr / Math.sqrt(k); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06 / (i + 1), t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25 + i * 0.05); o.connect(g).connect(master); o.start(t); o.stop(t + 0.4); });
  { const n = noise(), f = actx.createBiquadFilter(), g = actx.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(2400, t); f.frequency.exponentialRampToValueAtTime(180, t + 0.45); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.7, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55); n.connect(f).connect(g).connect(master); n.start(t); n.stop(t + 0.6); }
}
function cbSlowSfx(dur) {
  if (!audio()) return;
  const t = actx.currentTime, end = t + dur, out = actx.createGain(); out.gain.value = CTRL.vol * 1.1; out.connect(actx.destination);
  master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(CTRL.vol * 0.25, t, 0.04);
  // Herzschlag-Doppelstoß
  [0, 0.26].forEach((d, i) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(70, t + d); o.frequency.exponentialRampToValueAtTime(34, t + d + 0.35); g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(i ? 0.5 : 0.75, t + d + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.5); o.connect(g).connect(out); o.start(t + d); o.stop(t + d + 0.55); });
  // Sub-Absturz
  { const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(30, end); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.55, end - 0.05); g.gain.linearRampToValueAtTime(0.0001, end + 0.02); o.connect(g).connect(out); o.start(t); o.stop(end + 0.05); }
  // Sog-Rauschen
  { const n = noise(), f = actx.createBiquadFilter(), g = actx.createGain(); f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(140, t); f.frequency.exponentialRampToValueAtTime(3200, end); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, end - 0.03); g.gain.linearRampToValueAtTime(0.0001, end + 0.01); n.connect(f).connect(g).connect(out); n.start(t); n.stop(end + 0.05); }
  // dunkler Mollklang
  [55, 65.4, 82.4].forEach((fr, i) => { const o = actx.createOscillator(), f = actx.createBiquadFilter(), g = actx.createGain(); o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = (i - 1) * 8; f.type = 'lowpass'; f.frequency.setValueAtTime(160, t); f.frequency.exponentialRampToValueAtTime(1400, end); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, end - 0.05); g.gain.linearRampToValueAtTime(0.0001, end + 0.01); o.connect(f).connect(g).connect(out); o.start(t); o.stop(end + 0.05); });
}
function cbPlanetCast(ab) {
  const st = planetStage(ab.tier), aim = cbAim();
  // Mindestabstand: so nah wie möglich, ohne dass die Kamera im Planeten steckt (Mitte sitzt 0,55 r über dem Boden)
  const r0 = PLANET_R[st], minD = [3, 7.5, Math.sqrt(Math.pow(r0 + 2.5, 2) - Math.pow(r0 * 0.55 - 1.6, 2))][st], maxD = [45, 70, 140][st];
  let d = clamp(aim.ground || aim.hit ? aim.dist : maxD, minD, maxD);
  // Bodenpunkt in Blickrichtung auf Abstand d
  const f = V().copy(aim.d); const p0 = V().copy(game.p.pos), up0 = V().copy(p0).normalize(); f.addScaledVector(up0, -f.dot(up0)).normalize();
  const hd = Math.sqrt(Math.max(1, d * d - 2.6)); const tgtDir = V().copy(p0).addScaledVector(f, hd).normalize();
  const gh = world.ground.H(tgtDir.x, tgtDir.y, tgtDir.z); const tgt = V().copy(tgtDir).multiplyScalar(gh);
  const free = CB.planets[st].filter((x) => !x.on); if (!free.length) return false;
  const pl = free[Math.floor(Math.random() * free.length)];
  pl.on = true; pl.slowDone = false; pl.g.position.set(0, 0, 0); pl.g.quaternion.identity(); pl.t = 0; pl.st = st; pl.dir = tgtDir.clone(); pl.f = f.clone(); pl.tgt = tgt; pl.it = ab; pl.phase = 'fall'; pl.spin = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
  pl.g.visible = true;
  const mk = CB.P.marks.find((m) => !m.on) || CB.P.marks[0]; mk.on = true; pl.mark = mk; mk.m.visible = true;
  mk.m.position.copy(tgt).addScaledVector(tgtDir, 0.15); mk.m.quaternion.setFromUnitVectors(tA.set(0, 0, 1), tgtDir); mk.m.scale.setScalar(PLANET_BLAST[st]);
  mk.m.material.color.set(ab.cols.glow); mk.inner.material.color.set(ab.cols.glow);
  sfx('horn');
  return true;
}
function cbUpdPlanets(dt) {
  for (const L of CB.planets) for (const pl of L) {
    if (!pl.on) continue; const st = pl.st, r = PLANET_R[st];
    // Zeit des Planeten: normal, im Slow-Mo langsam, danach schneller (Schwung bis zum Aufprall)
    pl.t += dt * (pl.phase !== 'fall' ? 1 : CB.slowReal > 0 ? CB.slowK : pl.slowDone ? CBT.plBoost : 1);
    if (pl.phase === 'fall') {
      // kommt schräg von vorn (25° über dem Horizont) aus der Ferne, wird schneller
      const T = PLANET_FALL[st] / CBT.plSpeed, k = Math.min(1, pl.t / T), D0 = CBT.plDist * [0.12, 0.3, 1][st], rem = D0 * (1 - (0.35 * k + 0.65 * k * k));
      pl.g.position.copy(pl.tgt).addScaledVector(pl.dir, r * 0.55 + rem * 0.42).addScaledVector(pl.f, rem * 0.9);
      // Slow-Mo beginnt so früh, dass danach noch slowAfter Sekunden (echte Zeit) schneller Flug bis zum Aufprall bleiben
      if (!pl.slowDone && CBT.slowK < 0.99 && T - pl.t <= CBT.slowDur * CBT.slowK + CBT.slowAfter * CBT.plBoost) { pl.slowDone = true; cbSlowStart(); }
      pl.g.rotateOnWorldAxis(pl.spin, dt * (2.5 - st * 0.7));
      pl.mark.m.material.opacity = 0.5 + 0.4 * Math.sin(pl.t * 20); pl.mark.inner.material.opacity = 0.08 + 0.18 * k;
      if (Math.random() < 0.8) game.fx.spark(V().copy(pl.g.position).addScaledVector(pl.dir, r * 0.8), cbSC(pl.it.cols), 2 + st * 3, 3, 0.1 + st * 0.15);
      if (k >= 1) { pl.phase = pl.boom ? 'boom' : 'sink'; pl.t = 0; cbPlanetImpact(pl); }
    } else if (pl.phase === 'boom') {
      // Supernova: startet kurz vor dem Knall, Brocken kommen aus dem echten Planeten-Mesh
      const b = pl.boom, P = b.plan, t = P.tDet - 0.06 + pl.t;
      const sh = b.shake(t); if (sh && (sh.x || sh.y)) CB.shake = Math.max(CB.shake, Math.min(1.2, Math.hypot(sh.x, sh.y, sh.z) * 4 * CBT.shake));
      if (t >= P.tDet) pl.g.visible = false; else pl.g.position.copy(pl.tgt).addScaledVector(pl.dir, r * 0.55 - pl.t * r * 0.4);
      b.update(t);
      if (t >= P.duration) { b.object.visible = false; pl.on = false; pl.dirty = true; }
    } else if (pl.phase === 'sink') {
      const T = 1.6 + st * 1.4, k = Math.min(1, pl.t / T);
      pl.g.position.copy(pl.tgt).addScaledVector(pl.dir, r * 0.55 - k * k * r * 2.4);
      if (k >= 1) { pl.on = false; pl.g.visible = false; pl.dirty = true; }
    }
  }
}
// Burn-Klang mitten im Plan starten: Zeiten vor dem Start werden auf "jetzt" geklemmt (Web Audio verbietet negative Zeiten)
async function cbPlayBoom(plan, from) {
  if (!cbXSound) return;
  const AP = AudioParam.prototype, SN = AudioScheduledSourceNode.prototype, keep = {};
  const ok = (t) => Math.max(0, t || 0);
  ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime'].forEach((k) => { keep[k] = AP[k]; AP[k] = function (v, t) { return keep[k].call(this, v, ok(t)); }; });
  keep.st = AP.setTargetAtTime; AP.setTargetAtTime = function (v, t, c) { return keep.st.call(this, v, ok(t), c); };
  keep.sc = AP.setValueCurveAtTime; AP.setValueCurveAtTime = function (v, t, d) { return keep.sc.call(this, v, ok(t), d); };
  keep.start = SN.start; SN.start = function (t, o, d) { return d == null ? (o == null ? keep.start.call(this, ok(t)) : keep.start.call(this, ok(t), o)) : keep.start.call(this, ok(t), o, d); };
  keep.stop = SN.stop; SN.stop = function (t) { return keep.stop.call(this, ok(t)); };
  try { await cbXSound.play(plan, from); } catch (e) { /* ohne Ton weiter */ }
  finally { ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime'].forEach((k) => { AP[k] = keep[k]; }); AP.setTargetAtTime = keep.st; AP.setValueCurveAtTime = keep.sc; SN.start = keep.start; SN.stop = keep.stop; }
}
function cbPlanetImpact(pl) {
  const st = pl.st, B = PLANET_BLAST[st] * CBT.plWave, col = pl.it.cols.glow, up = pl.dir;
  if (CB.slowReal > 0) cbSlowEnd();
  // Druckwelle am Boden: mehrere Ringe nacheinander, Staubkranz
  const dust = game.mp.body(0, 0.55);
  cbRing(pl.tgt, up, B * 2.2, '#ffffff', 0.9 + st * 0.3, 1 + st); cbRing(pl.tgt, up, B * 1.8, cbK(pl.it.cols, 'acc'), 1.1 + st * 0.3, 2 + st);
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; const e1 = V().crossVectors(up, Math.abs(up.y) < 0.9 ? V().set(0, 1, 0) : V().set(1, 0, 0)).normalize(), e2 = V().crossVectors(up, e1); const q = V().copy(pl.tgt).addScaledVector(e1, Math.cos(a) * B * 0.6).addScaledVector(e2, Math.sin(a) * B * 0.6); game.fx.burst(q, dust, 3 + st * 2, 6 + st * 6, 0.25 + st * 0.35); }
  if (pl.boom) {
    cbToast(PL_STYLE_NAME[pl.style] || '', pl.it.cols.glow);
    const o = pl.boom.object; o.position.copy(pl.g.position); o.quaternion.copy(pl.g.quaternion); o.scale.copy(pl.g.scale); o.visible = true;
    pl.boom.setView(innerHeight, world.cam.fov); pl.boom.update(pl.boom.plan.tDet - 0.06);
    cbPlayBoom(pl.boom.plan, pl.boom.plan.tDet - 0.06);
  }
  pl.mark.on = false; pl.mark.m.visible = false;
  cbFlash(pl.tgt, B * 0.8, col, 0.45); cbFlash(pl.tgt, B * 0.45, '#ffffff', 0.2);
  cbRing(pl.tgt, up, B * 1.6, col, 0.6 + st * 0.25, 2 + st); cbRing(pl.tgt, up, B * 1.1, CBT.colors >= 0.5 ? cbK(pl.it.cols, 'acc') : '#ffffff', 0.4, 1.5 + st);
  const pcol = new THREE.Color(pl.json.color.palette[0]);
  game.fx.burst(pl.tgt, pcol, 18 + st * 22, 8 + st * 8, 0.3 + st * 0.6); game.fx.burst(pl.tgt, new THREE.Color(pl.json.color.palette[1] || pl.json.color.palette[0]), 12 + st * 16, 6 + st * 7, 0.25 + st * 0.5);
  game.fx.spark(pl.tgt, cbSC(pl.it.cols), 40 + st * 40, 12 + st * 10, 0.14 + st * 0.12);
  sfx('slam'); sfx('big'); if (st > 0) setTimeout(() => sfx('slam'), 90);
  cbShake(0.5 + st * 0.5);
  const dmgK = [1, 1.6, 2.5][st];
  for (const x of CB.aliens) {
    if (x.dead) continue; const c = cbCenter(x, V()); const d = V().copy(c).sub(pl.tgt); const L = d.length(); if (L > B) continue;
    const dir = d.normalize(); cbDamage(x, abilDmg(pl.it) * dmgK * (1 - 0.5 * L / B), dir, 8, '#ffb02e', true);
    if (!x.dead) cbLaunch(x, dir, 10 + st * 5, 10 + st * 4);
  }
  // Spieler zu nah dran? Nur Schubs, kein Schaden
  const pd = game.p.pos.distanceTo(pl.tgt); if (pd < B * 1.2) { const k = V().copy(game.p.pos).sub(pl.tgt); k.addScaledVector(game.p.pos.clone().normalize(), -k.dot(game.p.pos.clone().normalize())).normalize(); game.p.vel.addScaledVector(k, 10); game.p.vr = 6; game.p.onGround = false; }
}

// 4) Boss fight: große Kreatur kämpft mit, zieht Aggro
function cbBossCast(ab) {
  const B = CB.boss; if (!B) return;
  const aim = cbAim(); const f = V().copy(aim.d); const up0 = V().copy(game.p.pos).normalize(); f.addScaledVector(up0, -f.dot(up0)).normalize();
  B.dir.copy(game.p.pos).addScaledVector(f, 5 + 3 * ST_BOSS.scale[abSt(ab)]).normalize();
  const st = abSt(ab); B.stage = st; B.scaleK = ST_BOSS.scale[st]; B.a.root.scale.setScalar(B.scaleK);
  B.on = true; B.hp = B.max = cbMaxHp() * ST_BOSS.hp[st]; B.life = ST_BOSS.life[st]; B.cd = 1; B.t = 0; B.flash = 0; B.st = 0; B.state = 'rise'; B.vel.set(0, 0, 0); B.dead = false;
  B.lean = V(); B.leanV = V(); B.pull = V(); B.air = V(); B.shock = 0; B.barT = 0; B.E = { reach: 4 };
  B.a.root.visible = true; if (!CB.allies.includes(B)) CB.allies.push(B);
  const feet = cbFeet(B, V());
  cbRing(feet, B.dir, 7, ab.cols.glow, 0.6, 2); cbFlash(V().copy(feet).addScaledVector(B.dir, 2), 4, ab.cols.glow, 0.35);
  game.fx.spark(feet, cbSC(ab.cols), 24, 10, 0.12); game.fx.spark(feet, cbSC(ab.cols), 24, 10, 0.12);
  sfx('horn'); cbShake(0.3); cbToast('Boss fight!', ab.cols.glow);
}
function cbUpdBoss(dt) {
  const B = CB.boss; if (!B || !B.on) return;
  B.t += dt; B.life -= dt; B.cd -= dt;
  const ab = CB.eq.ability;
  if (B.life <= 0 || B.hp <= 0) { B.on = false; const c = cbCenter(B, V()); game.fx.burst(c, new THREE.Color(ab.cols.a), 30, 8, 0.4); game.fx.spark(c, new THREE.Color(ab.cols.glow), 40, 10, 0.12); B.a.root.visible = false; CB.allies = CB.allies.filter((x) => x !== B); sfx('squish', 4); return; }
  // Ziel: nächster Gegner
  let tgt = null, td = 40; const my = cbFeet(B, V());
  for (const x of CB.aliens) { if (x.dead) continue; const d = cbFeet(x, V()).distanceTo(my); if (d < td) { td = d; tgt = x; } }
  const want = V();
  if (B.slamT > 0) { B.slamT -= dt; if (B.slamT <= 0) cbBossSlam(B, ab); }
  else if (tgt) {
    const to = cbFeet(tgt, V()).sub(my); to.addScaledVector(B.dir, -to.dot(B.dir));
    if (td > 2.6 * (B.scaleK || 1.35) + tgt.T.r) want.copy(to).normalize().multiplyScalar(5.5 + (B.stage || 0)); else if (B.cd <= 0) { B.slamT = 0.55; B.cd = 1.4; }
    B.face = to;
  } else { const to = V().copy(game.p.pos).sub(my); to.addScaledVector(B.dir, -to.dot(B.dir)); if (to.length() > 8) want.copy(to).normalize().multiplyScalar(5); B.face = to; }
  B.vel.lerp(want, 1 - Math.exp(-4 * dt)); B.vel.addScaledVector(B.dir, -B.vel.dot(B.dir));
  B.dir.addScaledVector(B.vel, dt / R).normalize();
  const H = world.ground.H(B.dir.x, B.dir.y, B.dir.z), rise = Math.min(1, B.t * 2);
  placeLike(B.a.root, B.dir, B.face && B.face.lengthSq() > 1e-6 ? B.face : V().set(0, 0, 1), H - (1 - rise) * 5);
  animAlien(B.a, B.t, B.vel.length());
  if (B.slamT > 0) { B.a.arms[0].rotation.x = B.a.arms[1].rotation.x = -2.4 * (1 - B.slamT / 0.55); }
  B.a.mat.emissive.set(B.flash > 0 ? '#ffffff' : ab.cols.glow); B.a.mat.emissiveIntensity = B.flash > 0 ? 0.6 : 0.12 + 0.06 * Math.sin(B.t * 4); B.flash -= dt;
  B.aura.material.opacity = 0.4 + 0.3 * Math.sin(B.t * 5);
}
function cbBossSlam(B, ab) {
  const st = B.stage || 0, SR = ST_BOSS.slam[st], sk = B.scaleK || 1.35;
  const my = cbFeet(B, V()); const f = B.face ? V().copy(B.face).normalize() : V(); const p = V().copy(my).addScaledVector(f, 2.2 * sk);
  cbRing(p, B.dir, SR * 1.1, ab.cols.glow, 0.45, 2 + st); game.fx.burst(p, game.mp.body(0, 0.35), 14 + st * 8, 7 + st * 2, 0.2 + st * 0.08); sfx('slam'); cbShake(0.25 + st * 0.12);
  for (const x of CB.aliens) { if (x.dead) continue; const c = cbFeet(x, V()); const d = V().copy(c).sub(p); const L = d.length(); if (L > SR) continue; const dir = d.normalize(); cbDamage(x, abilDmg(ab) * ST_BOSS.dmg[st], dir, 5, null, st > 0); if (!x.dead) cbLaunch(x, dir, 6 + st * 2, 6 + st * 2); }
}

// 5) Baseball!: Rundumschlag, schleudert weg
// Baseball: 3 Drehungen pro Einsatz (Nicolas 01.12.2026). Drehung 1 und 2 treffen und halten fest, Drehung 3 schleudert weg.
const BAT_T = 0.66, BAT_WIND = 0.26, BAT_HIT = 0.34;   // einmal ausholen, ein Schlag (Treffer bei BAT_HIT)
function cbBatCast(ab) { CB.swingT = BAT_T; CB.batHit = 0; CB.batW = false; }
function cbLaunch(x, dir, out, upV) {
  if (x.ally) return;
  if (x.pvp) { x.jh = 0; x.jv = 0; x.batT = 0; }
  const feet = cbFeet(x, V()); x.state = 'air'; x.air.copy(feet).addScaledVector(x.dir, 0.2);
  x.airV.copy(dir).multiplyScalar(out).addScaledVector(x.dir, upV); x.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(6 + Math.random() * 6);
}

// 6) Hammer: ausholen, mit voller Wucht vor sich auf den Boden, Rundumschaden, plattdrücken + verlangsamen
const HAM_T = 0.7, HAM_HIT = 0.36;
function cbHammerCast(ab) { CB.hamT = HAM_T; CB.hamHit = false; sfx('swing'); }
function cbHammerHit(ab) {
  const st = abSt(ab), sc = ST_HAM.scale[st], RR = ST_HAM.radius[st], p = game.p;
  const up = V().copy(p.pos).normalize(), f = V().copy(p.f); f.addScaledVector(up, -f.dot(up)).normalize();
  const dirC = V().copy(p.pos).addScaledVector(f, 1.8 + 1.1 * sc).normalize(); const c = V().copy(dirC).multiplyScalar(world.ground.H(dirC.x, dirC.y, dirC.z));
  const glow = ab.cols.glow, acc = cbK(ab.cols, 'acc');
  cbFlash(V().copy(c).addScaledVector(dirC, 0.3), 1.2 + sc, '#ffffff', 0.14); cbFlash(c, RR * 0.55, glow, 0.3);
  cbRing(V().copy(c).addScaledVector(dirC, 0.15), dirC, RR * 1.15, glow, 0.5, 2 + st); cbRing(V().copy(c).addScaledVector(dirC, 0.15), dirC, RR * 0.75, acc, 0.38, 1.5 + st); cbRing(V().copy(c).addScaledVector(dirC, 0.3), dirC, RR * 1.5, '#ffffff', 0.7, 1);
  const e1 = V().crossVectors(dirC, Math.abs(dirC.y) < 0.9 ? V().set(0, 1, 0) : V().set(1, 0, 0)).normalize(), e2 = V().crossVectors(dirC, e1), dust = game.mp.body(0, 0.55);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; game.fx.burst(V().copy(c).addScaledVector(e1, Math.cos(a) * RR * 0.45).addScaledVector(e2, Math.sin(a) * RR * 0.45), dust, 2 + st, 4 + st * 2, 0.16 + st * 0.08); }
  game.fx.spark(c, cbSC(ab.cols), 26 + st * 14, 9 + st * 3, 0.1); game.fx.spark(c, new THREE.Color('#ffffff'), 10, 6, 0.06);
  const ck = cbFrom(CB.P.cracks); ck.on = true; ck.t = 0; ck.m.visible = true; ck.m.position.copy(c).addScaledVector(dirC, 0.06); ck.m.quaternion.setFromUnitVectors(tA.set(0, 0, 1), dirC); ck.m.rotateZ(Math.random() * 6.283); ck.m.scale.setScalar(RR * 1.1); ck.m.material.color.set(glow);
  sfx('hammer', sc); cbShake(ST_HAM.shake[st]); CB.recoil = 1.4;
  let n = 0;
  for (const x of CB.aliens) {
    if (x.dead || x.state === 'air') continue; const d = cbFeet(x, V()).sub(c); const L = d.length() - x.T.r * 0.6; if (L > RR) continue;
    const dir = d.addScaledVector(dirC, -d.dot(dirC)).normalize();
    cbDamage(x, abilDmg(ab) * (1 - 0.35 * Math.max(0, L) / RR) * (1 + 0.3 * st), dir, 2, '#ffd35a', true);
    if (!x.dead) { x.flatT = x.flatMax = ST_HAM.flat[st]; x.slowT = ST_HAM.flat[st] + ST_HAM.slow[st]; x.state = 'walk'; x.sqV = 0; x.sq = 0; }
    n++;
  }
  if (n) hitMark();
}

// ---------- Nahkampf: Schraubenschlüssel, 3er-Kombo (Inspiration: Gefühl von Ratchet & Clank, eigene Umsetzung) ----------
// Schlag 1 von rechts nach links, Schlag 2 zurück, Schlag 3 von oben: schleudert weg. Eingabe wird gepuffert, kurzer Ausfallschritt zum nächsten Gegner.
const MEL = { dur: [0.3, 0.3, 0.5], hit: [0.36, 0.36, 0.44], reach: [3.1, 3.1, 3.6], dmg: [1.0, 1.0, 2.2], cone: [0.15, 0.15, 0.35] };
function cbWrenchMesh(c, k) {
  const dark = shadeHex(c.a, 0.55).getStyle(), metal = shadeHex(c.b, 1.1).getStyle();
  const parts = [
    at(part(new THREE.CylinderGeometry(0.065, 0.075, 1.15, 10, 3), dark, { grad: 0.3 }), 0, 0.55, 0),
    at(part(new THREE.CylinderGeometry(0.085, 0.085, 0.36, 10, 2), c.b), 0, 0.12, 0),
    at(part(new THREE.SphereGeometry(0.1, 10, 8), cbK(c, 'c3')), 0, -0.07, 0),
    at(part(new THREE.CylinderGeometry(0.09, 0.09, 0.04, 10, 1), cbK(c, 'acc')), 0, 0.32, 0),
    // Kopf: offenes Maul (Dreiviertel-Ring), dicke Backen
    at(part(new THREE.TorusGeometry(0.27, 0.11, 8, 18, Math.PI * 1.45), metal, { grad: 0.25 }), 0, 1.32, 0, 0, 0, Math.PI * 0.77),
    at(part(new THREE.BoxGeometry(0.2, 0.2, 0.2, 1, 1, 1), metal), 0, 1.1, 0),
    at(part(new THREE.OctahedronGeometry(0.11, 0), c.glow), 0, 1.1, 0.12), at(part(new THREE.OctahedronGeometry(0.11, 0), c.glow), 0, 1.1, -0.12)
  ];
  const m = new THREE.Mesh(mergeGeos(parts), toon({ vertexColors: true, emissive: new THREE.Color(c.glow), emissiveIntensity: 0.1, metalness: 0.2, roughness: 0.45 })); addOutline(m, k); m.castShadow = true;
  return m;
}
function cbMeleePools(P) {
  // Schlagspur: Sichel (Teilring), additiv, verblasst schnell
  P.slashes = []; const g = new THREE.RingGeometry(0.55, 1, 28, 1, 0, Math.PI * 0.95);
  for (let i = 0; i < 4; i++) { const m = cbAdd(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, toneMapped: false, fog: false }))); m.visible = false; P.slashes.push({ m, on: false, t: 0 }); }
}
function cbMeleeInput() {
  if (game.p.dead > 0 || CB.inv || CB.pstun > 0) return;
  const M = CB.mel;
  if (!M) { cbMeleeStart(0); return; }
  if (M.t > M.dur * 0.25) M.buf = true;     // Puffer: nächster Schlag folgt direkt
}
function cbMeleeStart(step) {
  const p = game.p, up = V().copy(p.pos).normalize(), f = V().copy(p.f).addScaledVector(up, -p.f.dot(up)).normalize();
  CB.mel = { step, t: 0, dur: MEL.dur[step], hit: false, buf: false, lv: null };
  CB.melIdle = 0; CB.fireCd = Math.max(CB.fireCd, 0.12);
  // Ausfallschritt zum nächsten Gegner vor mir (Stärke über Regler "Nahkampf-Zielhilfe")
  const A = CBT.meleeAssist;
  if (A > 0) {
    let best = null, bd = 1e9;
    for (const x of CB.aliens) {
      if (x.dead || x.far) continue; const d = cbFeet(x, V()).sub(p.pos); d.addScaledVector(up, -d.dot(up)); const L = d.length();
      if (L > 4 + 4 * A || L < 0.01) continue; const dot = d.dot(f) / L; if (dot < 0.75 - 0.35 * A) continue;
      const sc = L * (1.6 - dot); if (sc < bd) { bd = sc; best = { d: d.normalize(), L: L - x.T.r }; }
    }
    if (best && best.L > MEL.reach[step] * 0.55) { const go = Math.min(best.L - MEL.reach[step] * 0.5, 3.5 * A); CB.mel.lv = best.d.multiplyScalar(go / 0.11); CB.mel.lt = 0.11; }
  }
  sfx('swing'); sfx('whoosh', step);
}
function cbUpdMelee(dt) {
  const M = CB.mel;
  if (!M) { CB.melIdle = (CB.melIdle || 0) + dt; return; }
  M.t += dt; const k = M.t / M.dur, p = game.p;
  if (M.lv && M.lt > 0) { const s = Math.min(dt, M.lt); M.lt -= s; p.pos.addScaledVector(M.lv, s); if (p.onGround) { const u = tA.copy(p.pos).normalize(); p.pos.setLength(world.ground.H(u.x, u.y, u.z)); } }
  if (!M.hit && k >= MEL.hit[M.step]) { M.hit = true; cbMeleeHit(M.step); }
  // Kombo: gepufferter Schlag beginnt schon im Ausschwingen
  if (M.buf && k >= 0.72) { cbMeleeStart((M.step + 1) % 3); return; }
  if (k >= 1) { CB.mel = null; CB.melHold = 0.25; }
}
function cbMeleeHit(step) {
  const p = game.p, up = V().copy(p.pos).normalize(), f = V().copy(p.f).addScaledVector(up, -p.f.dot(up)).normalize(), r = V().crossVectors(f, up).normalize();
  const c = V().copy(p.pos).addScaledVector(up, 1.0), R = MEL.reach[step], last = step === 2, col = CB.eq.wand.cols;
  // Schlagspur
  const sl = cbFrom(CB.P.slashes); sl.on = true; sl.t = 0; sl.m.visible = true; sl.m.material.color.set(CBT.colors >= 0.5 ? [col.glow, cbK(col, 'acc'), '#ffffff'][step] : col.glow);
  sl.m.position.copy(c).addScaledVector(f, 0.4); sl.m.scale.setScalar(R * 0.9);
  // Ebene der Spur: waagrecht (Schlag 1+2) oder senkrecht (Schlag 3)
  if (last) tM.makeBasis(f, up, r); else tM.makeBasis(r, f, up);
  sl.m.quaternion.setFromRotationMatrix(tM);
  if (!last) sl.m.rotateZ(step === 0 ? -0.05 : 0.05 + 0.0); if (step === 1) sl.m.rotateX(Math.PI);
  if (last) { sl.m.rotateOnWorldAxis(f, 0.6); }   // schräg, damit die Spur nicht von der Kante gesehen wird
  let n = 0; const hp = V();
  for (const x of CB.aliens) {
    if (x.dead || x.far) continue; const ctr = cbCenter(x, V()); const d = V().copy(ctr).sub(c); const L = d.length() - x.T.r;
    if (L > R) continue; const fl = V().copy(d).addScaledVector(up, -d.dot(up)); const Lf = fl.length(); if (Lf > 0.3 && fl.dot(f) / Lf < MEL.cone[step] - 0.1 * CBT.meleeAssist) continue;
    const dir = Lf > 0.01 ? fl.normalize() : f.clone();
    const dmg = (roll(CB.eq.wand.dmg) + roll(CB.eq.ring.dmg)) * 1.4 * MEL.dmg[step];
    cbDamage(x, dmg, dir, last ? 6 : 3.2, last ? '#ffd35a' : '#ffffff', last);
    cbReact(x, 'heavy', last ? 0.35 : 0.2);
    if (!x.dead && last) cbLaunch(x, dir, 12 / Math.sqrt(x.T.r), 9 / Math.sqrt(x.T.r));
    hp.copy(ctr).addScaledVector(dir, -x.T.r * 0.7);
    game.fx.spark(hp, cbSC(col), last ? 22 : 12, last ? 10 : 7, 0.08); game.fx.spark(hp, new THREE.Color('#ffffff'), 6, 6, 0.05);
    cbFlash(hp, last ? 1.3 : 0.8, '#ffffff', 0.1);
    n++;
  }
  if (n) {
    CB.hitstop = CBT.hitstop * (last ? 1.8 : 1) * (n > 2 ? 1.25 : 1);
    sfx('wrench', last ? 2 : 1); cbShake(last ? 0.32 : 0.14); hitMark(); CB.recoil = 1;
    if (last) cbRing(V().copy(c).addScaledVector(f, 1.6), up, 2.8, col.glow, 0.3, 2);
  }
}
function cbUpdSlashes(dt) {
  for (const s of CB.P.slashes) { if (!s.on) continue; s.t += dt; const k = s.t / 0.16; if (k >= 1) { s.on = false; s.m.visible = false; continue; } s.m.material.opacity = 0.75 * (1 - k * k); }
}
// Pose der Bildschirm-Waffe je Schlag: k = 0..1 (Ausholen bis 0.3, Durchziehen bis ~0.5, Ausschwingen)
function cbMeleePose(step, k) {
  const wind = Math.min(1, k / 0.3), sw = clamp((k - 0.3) / 0.2, 0, 1), rec = clamp((k - 0.5) / 0.5, 0, 1);
  const e = 1 - Math.pow(1 - sw, 3), back = rec * rec * (3 - 2 * rec);
  if (step === 2) { // von oben: hoch über den Kopf, dann nach vorn unten durchziehen
    const pitch = -0.9 + wind * 1.1 - e * 2.0 + back * 0.7;
    return { x: 0.22 - e * 0.08, y: -0.32 + wind * 0.1 - e * 0.1 + back * 0.04, z: -0.56 - e * 0.06, pitch, yaw: 0.1, roll: 0 };
  }
  const s = step === 0 ? 1 : -1;   // 0: von rechts nach links, 1: zurück
  const yaw = s * (-0.35 - wind * 0.75 + e * 2.0 - back * 0.9);
  return { x: 0.2 - Math.sin(yaw) * 0.22, y: -0.33 + wind * 0.04, z: -0.44 - e * 0.06, pitch: -1.2, yaw, roll: s * (0.5 - e * 0.9) };
}
function cbMeleeRender(dt) {
  const g = game, M = CB.mel, ego = g.view === 1 && g.p.dead <= 0, on = !!M || (CB.melHold || 0) > 0, A = g.astro;
  if (CB.melHold > 0) CB.melHold -= dt;
  if (vm.wrench) {
    vm.wrench.visible = ego && on;
    if (M) { const P = cbMeleePose(M.step, Math.min(1, M.t / M.dur)); vm.wrench.position.set(P.x, P.y, P.z); vm.wrench.rotation.set(P.pitch, P.yaw, P.roll, 'YXZ'); }
  }
  if (A.wrench) {
    A.wrench.visible = on && g.view === 3;
    if (M && g.view === 3) {
      const k = Math.min(1, M.t / M.dur), wind = Math.min(1, k / 0.3), e = 1 - Math.pow(1 - clamp((k - 0.3) / 0.22, 0, 1), 3);
      if (M.step === 2) { A.arm.rotation.x = -0.4 - wind * 2.5 + e * 3.1; A.arm.rotation.y = 0; }
      else { const s = M.step === 0 ? 1 : -1; A.arm.rotation.x = -1.35; A.arm.rotation.y = s * (-1.3 * wind + 2.6 * e); A.g.rotateY(s * (0.35 * wind - 0.7 * e)); }
    }
  }
  return on;
}
// Klänge: Zerfall, Münzen, Schlüssel-Treffer
function cbGlassSfx(k) {
  if (!audio()) return; const t = actx.currentTime;
  for (let i = 0; i < 7; i++) { const o = actx.createOscillator(), gg = actx.createGain(), d = Math.random() * 0.12; o.type = 'sine'; o.frequency.value = 1800 + Math.random() * 4200; gg.gain.setValueAtTime(0.0001, t + d); gg.gain.exponentialRampToValueAtTime(0.05, t + d + 0.003); gg.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.12 + Math.random() * 0.25); o.connect(gg).connect(master); o.start(t + d); o.stop(t + d + 0.4); }
  const n = noise(), f = actx.createBiquadFilter(), g2 = actx.createGain(); f.type = 'highpass'; f.frequency.value = 2500; env(g2, t, 0.002, 0.22, 0.18); n.connect(f).connect(g2).connect(master); n.start(t); n.stop(t + 0.25);
  const o = actx.createOscillator(), g3 = actx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(160 / Math.sqrt(k || 1), t); o.frequency.exponentialRampToValueAtTime(50, t + 0.2); env(g3, t, 0.004, 0.3, 0.2); o.connect(g3).connect(master); o.start(t); o.stop(t + 0.25);
}
function cbPopSfx(k) {
  if (!audio()) return; const t = actx.currentTime, s = 1 / Math.sqrt(k || 1);
  const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(700 * s, t); o.frequency.exponentialRampToValueAtTime(70 * s, t + 0.16); env(g, t, 0.002, 0.4, 0.18); o.connect(g).connect(master); o.start(t); o.stop(t + 0.22);
  const n = noise(), f = actx.createBiquadFilter(), g2 = actx.createGain(); f.type = 'bandpass'; f.Q.value = 0.8; f.frequency.setValueAtTime(3000, t); f.frequency.exponentialRampToValueAtTime(400, t + 0.3); env(g2, t, 0.002, 0.3, 0.3); n.connect(f).connect(g2).connect(master); n.start(t); n.stop(t + 0.35);
  for (let i = 0; i < 5; i++) { const d = 0.03 + Math.random() * 0.2, o2 = actx.createOscillator(), g4 = actx.createGain(); o2.type = 'triangle'; o2.frequency.value = 1200 + Math.random() * 1800; g4.gain.setValueAtTime(0.0001, t + d); g4.gain.exponentialRampToValueAtTime(0.03, t + d + 0.002); g4.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.06); o2.connect(g4).connect(master); o2.start(t + d); o2.stop(t + d + 0.08); }
}
function cbCrumbleSfx(k) {
  if (!audio()) return; const t = actx.currentTime, D = 0.7;
  const n = noise(), f = actx.createBiquadFilter(), g = actx.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(1600, t); f.frequency.exponentialRampToValueAtTime(300, t + D); g.gain.setValueAtTime(0.0001, t);
  // körniges Rieseln: viele kleine Lautstärke-Spitzen
  for (let i = 0; i < 26; i++) { const d = t + i / 26 * D + Math.random() * 0.02; g.gain.setValueAtTime(0.0001, d); g.gain.exponentialRampToValueAtTime(0.18 * (1 - i / 30), d + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, d + 0.03); }
  n.connect(f).connect(g).connect(master); n.start(t); n.stop(t + D + 0.1);
  const o = actx.createOscillator(), g2 = actx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.4); env(g2, t, 0.01, 0.2, 0.4); o.connect(g2).connect(master); o.start(t); o.stop(t + 0.5);
}
function cbCoinSfx(n) {
  if (!audio()) return; const t = actx.currentTime, st = Math.min(n || 1, 14), base = 1320 * Math.pow(2, st / 24);
  [base, base * 1.5].forEach((fr, i) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = fr; const d = i * 0.05; g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(0.045, t + d + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.2); o.connect(g).connect(master); o.start(t + d); o.stop(t + d + 0.25); });
}
function cbWhooshSfx(step) {
  if (!audio()) return; const t = actx.currentTime, big = step === 2, D = big ? 0.28 : 0.17;
  const n = noise(), f = actx.createBiquadFilter(), g = actx.createGain(); f.type = 'bandpass'; f.Q.value = 2.2; f.frequency.setValueAtTime(big ? 300 : 600, t); f.frequency.exponentialRampToValueAtTime(big ? 1800 : 3200, t + D * 0.6); f.frequency.exponentialRampToValueAtTime(700, t + D);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(big ? 0.35 : 0.25, t + D * 0.55); g.gain.exponentialRampToValueAtTime(0.0001, t + D); n.connect(f).connect(g).connect(master); n.start(t); n.stop(t + D + 0.05);
}
function cbClinkSfx() {
  if (!audio()) return; const t = actx.currentTime;
  [1850, 2900, 4300].forEach((fr, i) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = fr * (0.93 + Math.random() * 0.14); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.035 / (i + 1), t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18 / (1 + i * 0.4)); o.connect(g).connect(master); o.start(t); o.stop(t + 0.22); });
}
function cbWrenchSfx(k) {
  if (!audio()) return; const t = actx.currentTime, big = k >= 2;
  // metallisches Klonk: unharmonische Teiltöne + dumpfer Schlag + Knack
  [520, 1290, 2130, 3010].forEach((fr, i) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.value = fr * (big ? 0.8 : 1) * (0.98 + Math.random() * 0.04); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09 / (i + 1), t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + (big ? 0.45 : 0.25) / (1 + i * 0.3)); o.connect(g).connect(master); o.start(t); o.stop(t + 0.5); });
  const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(big ? 140 : 190, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.18); env(g, t, 0.002, big ? 0.8 : 0.5, big ? 0.3 : 0.16); o.connect(g).connect(master); o.start(t); o.stop(t + 0.4);
  const n = noise(), f = actx.createBiquadFilter(), g2 = actx.createGain(); f.type = 'lowpass'; f.frequency.value = big ? 2500 : 4000; env(g2, t, 0.001, 0.45, 0.05); n.connect(f).connect(g2).connect(master); n.start(t); n.stop(t + 0.08);
}

// ---------- Update ----------
function combatUpdate(dt) {
  if (!CB) return;
  if (CB.hitstop > 0) { const real = dt / CB_TS(); CB.hitstop -= real; }
  if (CB.slowReal > 0) { CB.slowReal -= dt / CB_TS(); if (CB.slowReal <= 0) cbSlowEnd(); }  // nur der Planet ist langsam, das Spiel läuft normal weiter
  CB.t += dt; CB.fireCd -= dt; if (CB.cd > 0) CB.cd -= dt; CB.cast = Math.max(0, CB.cast - dt * 4); CB.recoil = Math.max(0, (CB.recoil || 0) - dt * 8);
  const p = game.p;
  cbUpdStation(dt); cbUpdBags(dt); cbUpdMelee(dt); cbUpdSlashes(dt);
  CB.pstun = Math.max(0, (CB.pstun || 0) - dt); { const so = $('#cbStun'); if (so) so.style.opacity = CB.pstun > 0 ? 1 : 0; } if (CB.pstun > 0 && Math.random() < 0.5) game.fx.spark(V().copy(p.pos).addScaledVector(V().copy(p.pos).normalize(), 1 + Math.random()), new THREE.Color(Math.random() < 0.5 ? '#ffffff' : '#ffe066'), 1, 3, 0.05);
  // Fähigkeit gedrückt halten: feuert sofort wieder, sobald die Abklingzeit vorbei ist
  if (CBT.holdCast && (keys.KeyQ || game.rmbDown) && CB.cd <= 0 && p.dead <= 0 && !CB.inv && !game.inBase && !(CB.pstun > 0)) cbCast();
  if (game.mouseDown && CB.fireCd <= 0 && p.dead <= 0 && !CB.inv && !CB.mel && !(CB.pstun > 0) && CB.eq.wand.kind !== 'laser') cbFire();
  // Kettenblitz-Warteschlange
  while (CB.chainQ.length && CB.t >= CB.chainQ[0].at) { const q = CB.chainQ.shift(); if (q.i === 0) CB.lastChainPos = null; cbChainStep(q); }
  // Baseball
  if (CB.swingT > 0) { CB.swingT -= dt; const tt = BAT_T - CB.swingT; if (!CB.batW && tt >= BAT_WIND) { CB.batW = true; sfx('swing'); } if (!CB.batHit && tt >= BAT_HIT) { CB.batHit = 1; cbBatHit(); } }
  // Hammer
  if (CB.hamT > 0) { CB.hamT -= dt; if (!CB.hamHit && HAM_T - CB.hamT >= HAM_HIT) { CB.hamHit = true; cbHammerHit(CB.eq.ability); } }
  cbUpdCamps(dt); cbPropCull();
  cbUpdAliens(dt); cbUpdDying(dt); cbUpdShards(dt); cbUpdCoins(dt); cbUpdBolts(dt); cbUpdSpears(dt); cbUpdHole(dt); cbUpdPlanets(dt); cbRefillPlanets(dt); cbUpdBoss(dt); cbUpdLoot(dt);
  // Pools
  for (const r of CB.P.rings) { if (!r.on) continue; r.t += dt; const k = r.t / r.max; if (k >= 1) { r.on = false; r.m.visible = false; continue; } const s = r.r * (0.15 + 0.85 * (1 - Math.pow(1 - k, 3))); r.m.scale.set(s, s, r.thick * (1 + k * 4)); r.m.material.opacity = 0.9 * (1 - k); }
  for (const c of CB.P.cracks) { if (!c.on) continue; c.t += dt; const k = c.t / 1.6; if (k >= 1) { c.on = false; c.m.visible = false; continue; } c.m.material.opacity = k < 0.1 ? 1 : 1 - (k - 0.1) / 0.9; }
  for (const f of CB.P.flashes) { if (!f.on) continue; f.t += dt; const k = f.t / f.max; if (k >= 1) { f.on = false; f.m.visible = false; continue; } f.m.scale.setScalar(f.r * (0.3 + 0.7 * Math.sqrt(k))); f.m.material.opacity = (1 - k) * 0.85; }
  const S2 = CB.P.swirl, m4 = tM, H = CB.P.hole; let anyS = false;
  for (let j = 0; j < S2.N; j++) {
    if (S2.life[j] <= 0) continue; anyS = true; S2.life[j] -= dt * 0.9; S2.r[j] -= dt * (4 + 14 / (S2.r[j] + 0.5)); S2.a[j] += dt * (2 + 10 / (S2.r[j] + 0.6));
    if (S2.life[j] <= 0 || S2.r[j] < 0.9 || !H.on) { S2.life[j] = 0; m4.makeScale(0, 0, 0); S2.m.setMatrixAt(j, m4); continue; }
    tQ.setFromUnitVectors(tA.set(0, 1, 0), H.up); const lp = tB.set(Math.cos(S2.a[j]) * S2.r[j], S2.y[j] * S2.r[j] / 10, Math.sin(S2.a[j]) * S2.r[j]).applyQuaternion(tQ).add(H.pos);
    const s = S2.s[j]; m4.makeScale(s, s, s); m4.setPosition(lp); S2.m.setMatrixAt(j, m4);
  }
  if (anyS) S2.m.instanceMatrix.needsUpdate = true;
  // Leben nach Tod: Respawn-Text
  if (p.dead > 0) $('#dead').firstChild.textContent = 'ZURÜCK ZUR BASIS IN ';
}
function cbUpdAliens(dt) {
  const p = game.p, ppos = V().copy(p.pos), up0 = V().copy(ppos).normalize();
  const list = CB.aliens;
  for (let i = list.length - 1; i >= 0; i--) if (list[i].dead) list.splice(i, 1);
  for (const x of list) {
    // weit weg: nicht zeichnen, nicht rechnen (spart viel bei vielen Lagern)
    const far = !x.pvp && x.dir.angleTo(up0) * R > CBT.simDist && !x.aggro && x.state !== 'air';
    if (far !== !!x.far) { x.far = far; x.a.root.visible = !far; }
    if (far) continue;
    { const dd = x.dir.angleTo(up0) * R; setAlienLod(x.a, CBT.lodDist > 0 && dd > CBT.lodDist + (x.a.lodLo ? -2 : 2)); }   // Fern-Modell ab lodDist (2 m Puffer gegen Flackern)
    // Schatten und Umriss nur in der Nähe (spart bei vielen Gegnern über die Hälfte der Zeichenarbeit)
    const shw = x.dir.angleTo(up0) * R < 38; if (shw !== x.a.shOn) { x.a.shOn = shw; for (const m of x.a.casters) m.castShadow = shw; for (const m of x.a.outs) m.visible = shw && S.outline > 0; }
    x.t += dt; x.cd -= dt; x.st += dt; x.poise = Math.max(0, (x.poise || 0) - dt); x.flinchW = Math.max(0, (x.flinchW || 0) - dt); if (x.flinchW <= 0) x.flinchN = 0; x.shock = Math.max(0, x.shock - dt); x.barT -= dt;
    // Ziel: Boss-Kreatur zieht Aggro, sonst Spieler
    const my = cbFeet(x, x.fp || (x.fp = V()));
    let tgt = ppos, tgtR = 0.5, isBoss = false;
    // Sichtweite: erst angreifen, wenn der Spieler nah genug ist (oder getroffen hat); weit weg verlieren sie das Interesse
    const pd = my.distanceTo(ppos);
    if (game.inBase) x.aggro = false;
    else if (!x.aggro && pd < CBT.aggro && p.dead <= 0 && x.state !== 'rise') cbAlert(x);
    if (x.aggro && pd > CBT.aggro * 2.5) x.aggro = false;
    if (!x.aggro) tgt = null;
    if (CB.boss && CB.boss.on) { const bp = cbFeet(CB.boss, V()); if (bp.distanceTo(my) < 26) { tgt = bp; tgtR = 2.2 * (CB.boss.scaleK || 1.35) / 1.35; isBoss = true; } }
    if (p.dead > 0 && !isBoss) tgt = null;
    if (x.pvp) tgt = null;
    x.reactT = Math.max(0, x.reactT - dt); x.flatT = Math.max(0, x.flatT - dt); x.slowT = Math.max(0, x.slowT - dt); x.alertT = Math.max(0, x.alertT - dt);
    if (x.state === 'air') {
      // geschleudert: Flugbahn, Drehung, Landung
      const u = V().copy(x.air).normalize(); x.airV.addScaledVector(u, -26 * dt); x.air.addScaledVector(x.airV, dt);
      const L = x.air.length(), gh = world.ground.H(x.air.x / L, x.air.y / L, x.air.z / L);
      x.a.root.position.copy(x.air); x.a.root.rotateOnWorldAxis(tA.copy(x.spin).normalize(), x.spin.length() * dt);
      if (L <= gh && x.airV.dot(u) < 0) { const fall = Math.max(0, -x.airV.dot(u) - 14); x.dir.copy(x.air).normalize(); x.state = 'stun'; x.st = 0; x.vel.set(0, 0, 0); if (fall > 0) cbDamage(x, x.max * Math.min(0.25, fall * 0.006), null, 0, '#bbbbbb'); game.fx.burst(V().copy(x.dir).multiplyScalar(gh), game.mp.body(0, 0.35), 6, 4, 0.14 + x.T.r * 0.08); sfx('hit'); cbDamage(x, x.max * 0.04, null, 0, '#bbbbbb'); }
      cbFlashMat(x, dt); continue;
    }
    const mu = x.dir;
    let want = V(), dist = 1e9;
    if (x.pvp) want.copy(cbRivalThink(x, dt, ppos, p));
    if (tgt) { const to = V().copy(tgt).sub(my); dist = to.length(); to.addScaledVector(mu, -to.dot(mu)); const tl = to.length(); if (tl > 1e-4) to.divideScalar(tl); x.face = to.clone();
      const reach = x.E.reach + x.T.r * 0.5 + tgtR;
      if (x.state === 'walk' && dist > reach) want.copy(to).multiplyScalar(x.T.speed * (dist > 45 ? 0.5 : 1) * (x.slowT > 0 ? 0.4 : 1));
      if (x.state === 'walk' && dist <= reach + 0.3 && x.cd <= 0 && !(x.stagger > 0)) { x.state = 'wind'; x.st = 0; }
      if (x.state === 'wind' && x.st >= x.E.wind) { x.state = 'walk'; x.cd = x.E.cd * (0.8 + Math.random() * 0.4); x.lunge = 0.25;
        if (x.E.slam) { const sp = V().copy(my).addScaledVector(to, 2); cbRing(sp, mu, x.E.slam, '#' + game.mp.eye.getHexString(), 0.4, 1.5); game.fx.burst(sp, game.mp.body(0, 0.35), 10, 6, 0.2); sfx('slam'); if (!isBoss && ppos.distanceTo(sp) < x.E.slam + 0.5 && p.onGround) cbHurtPlayer(x.dmg); else if (isBoss) cbHurtBoss(x.dmg); }
        else if (dist <= reach + 0.9) { if (isBoss) cbHurtBoss(x.dmg); else cbHurtPlayer(x.dmg); }
      }
    }
    if (!tgt && !x.pvp && x.state === 'walk') {
      // Umherstreifen ohne Ziel
      x.wanderT -= dt; if (x.wanderT <= 0) { x.wanderT = 2 + Math.random() * 4; if (Math.random() < 0.4) x.wander.set(0, 0, 0); else { x.wander.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5); if (x.home && x.home.angleTo(x.dir) * R > 7) x.wander.copy(x.home).sub(x.dir); x.wander.addScaledVector(mu, -x.wander.dot(mu)).normalize().multiplyScalar(x.T.speed * 0.3); } }
      want.copy(x.wander); if (x.wander.lengthSq() > 1e-4) x.face = x.wander.clone().normalize();
    }
    x.stagger = Math.max(0, (x.stagger || 0) - dt);
    if (x.flatT > 0 || x.stagger > 0 || (x.react === 'shock' && x.reactT > 0 && !x.poise)) want.set(0, 0, 0);
    if (x.state === 'rise') { if (x.st > 0.7) x.state = 'walk'; }
    if (x.state === 'stun') { want.set(0, 0, 0); if (x.st > 0.7) x.state = 'walk'; }
    // Abstand zu anderen
    for (const o of list) { if (o === x || o.far || o.state === 'air' || !o.fp) continue; if (o.fp.distanceToSquared(my) > 36) continue; const d = V().copy(o.fp).sub(my); const dl = d.length(), mn = (x.T.r + o.T.r) * 0.9; if (dl < mn && dl > 1e-4) want.addScaledVector(d, -(mn - dl) / dl * 5); }
    if (x.pull.lengthSq() > 0) { want.add(x.pull); x.pull.set(0, 0, 0); }
    x.vel.lerp(want, 1 - Math.exp(-6 * dt)); x.vel.addScaledVector(mu, -x.vel.dot(mu));
    const gr = world.ground.H(mu.x, mu.y, mu.z); x.dir.addScaledVector(x.vel, dt / gr).normalize();
    // Lehnen (Feder) bei Treffern
    x.leanV.addScaledVector(x.lean, -70 * dt).multiplyScalar(Math.exp(-9 * dt)); x.lean.addScaledVector(x.leanV, dt); x.lean.addScaledVector(x.dir, -x.lean.dot(x.dir));
    const H = world.ground.H(x.dir.x, x.dir.y, x.dir.z);
    const rise = x.state === 'rise' ? Math.min(1, x.st / 0.7) : 1;
    let yOff = -(1 - rise) * x.T.h; if (x.pvp) yOff += x.jh; if (x.lunge > 0) { x.lunge -= dt; yOff += Math.sin(x.lunge / 0.25 * Math.PI) * 0.25; }
    placeLike(x.a.root, x.dir, x.face || V().set(0, 0, 1), H + yOff);
    // Lehnen anwenden (um die Füße)
    const lf = x.lean.length(); if (lf > 1e-4) { const ax = V().crossVectors(x.dir, x.lean).normalize(); x.a.root.rotateOnWorldAxis(ax, Math.min(1.1, lf)); }
    // Stauchen (Feder) + plattgedrückt
    x.sqV += (-x.sq * 160 - x.sqV * 14) * dt; x.sq += x.sqV * dt;
    let sy = 1 - x.sq * 0.22, sxz = 1 + x.sq * 0.16;
    if (x.flatT > 0) { const fm = x.flatMax || 1, e = x.flatT / fm; const pop = e < 0.15 ? 1 - e / 0.15 : 0; sy = 0.22 + 0.78 * pop * (1 + Math.sin(pop * Math.PI) * 0.25); sxz = 1.35 - 0.35 * pop; }
    x.a.root.scale.set(sxz, Math.max(0.15, sy), sxz);
    if (x.pvp) { cbRivalPose(x, dt); cbFlashMat(x, dt); continue; }
    if (x.react === 'shock' && x.reactT > 0) { const e = x.reactT / x.reactMax; x.a.root.rotateOnWorldAxis(tA.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), (Math.random() - 0.5) * 0.25 * e); }
    if (x.react === 'pull' && x.reactT > 0) x.a.root.rotateOnWorldAxis(x.dir, Math.sin(x.t * 25) * 0.15);
    if (x.state === 'wind') { const k = Math.min(1, x.st / x.E.wind); const ax = cbSideAxis(x); if (ax) x.a.root.rotateOnWorldAxis(ax, -0.35 * k); x.a.arms[0].rotation.x = x.a.arms[1].rotation.x = -2.2 * k; }
    else animAlien(x.a, x.t, x.vel.length());
    // Seitendrehung der Glieder zurücksetzen (sonst bleiben Arme nach dem Strom-Zucken verdreht)
    if (!(x.react === 'shock' && x.reactT > 0)) { x.a.arms[0].rotation.z = 0.12; x.a.arms[1].rotation.z = -0.12; x.a.legs[0].rotation.z = 0; x.a.legs[1].rotation.z = 0; }
    if (x.react === 'shock' && x.reactT > 0) { for (const a of x.a.arms) { a.rotation.x = (Math.random() - 0.5) * 2.2; a.rotation.z += (Math.random() - 0.5) * 1.2; } for (const l of x.a.legs) l.rotation.x = (Math.random() - 0.5) * 0.8; if (Math.random() < 0.35) game.fx.spark(cbCenter(x, V()), Math.random() < 0.5 ? new THREE.Color('#ffffff') : new THREE.Color(CB.eq.ability.cols.glow), 1, 3, 0.05); }
    if (x.state === 'walk' && !tgt && x.vel.lengthSq() < 0.05) x.a.body.position.y = Math.sin(x.t * 2.2) * 0.012 * x.T.h;
    if (x.state === 'stun') { const ax = cbSideAxis(x); if (ax) x.a.root.rotateOnWorldAxis(ax, 0.5 * (1 - x.st / 0.7)); }
    cbFlashMat(x, dt);
  }
}
function cbSideAxis(x) { if (!x.face) return null; const ax = V().crossVectors(x.dir, x.face); return ax.lengthSq() > 1e-8 ? ax.normalize() : null; }
function cbFlashMat(x, dt) {
  if (x.flash > 0) { x.flash -= dt; x.a.mat.emissive.setRGB(1, 1, 1); x.a.mat.emissiveIntensity = 1.4; }
  else if (x.state === 'wind') { x.a.mat.emissive.copy(game.mp.eye); x.a.mat.emissiveIntensity = 0.3 + 0.3 * Math.sin(x.t * 30); }
  else if (x.react === 'shock' && x.reactT > 0) { x.a.mat.emissive.set(Math.random() < 0.5 ? '#ffffff' : (CB.eq.ability.cols.glow)); x.a.mat.emissiveIntensity = 0.4 + Math.random() * 0.8; }
  else if (x.poiseFx > 0) { x.poiseFx -= dt; x.a.mat.emissive.set('#ff9a3d'); x.a.mat.emissiveIntensity = 1.2 * x.poiseFx / 0.3; }
  else if (x.alertT > 0) { x.a.mat.emissive.copy(game.mp.eye); x.a.mat.emissiveIntensity = 0.7 * x.alertT / 0.35; }
  else if (x.shock > 0) { x.a.mat.emissive.set('#ffe066'); x.a.mat.emissiveIntensity = 0.18 + 0.12 * Math.sin(x.t * 40); }
  else x.a.mat.emissiveIntensity = 0;
}
function cbHurtBoss(d) { const B = CB.boss; if (!B || !B.on) return; B.hp -= d; B.flash = 0.06; }

// ---------- Loot ----------
function cbDrop(dir) {
  const L = CB.P.loot.find((l) => !l.on); if (!L) return;
  const slots = ['wand', 'armor', 'ability', 'ring']; const slot = slots[Math.floor(Math.random() * 4)];
  const it = cbMakeItem(slot, CB.tier, CB.cols, slot === 'ability' ? CB_KINDS[Math.floor(Math.random() * CB_KINDS.length)] : slot === 'wand' && Math.random() < 0.35 ? 'laser' : null);
  if (slot === 'wand' && !it.kind && Math.random() < 0.3) it.rico = 1 + Math.floor(Math.random() * 3);   // seltenes Upgrade: Abpraller
  L.on = true; L.it = it; L.dir.copy(dir); L.t = 0; L.g.visible = true;
  const tc = CB_TIERCOL[it.tier - 1]; L.gem.material.color.set(it.cols.glow); L.gem.material.emissive.set(it.cols.glow); L.beam.material.color.set(tc);
  placeOnGround(L.g, dir, V().set(0, 0, 1), 0);
}
function cbUpdLoot(dt) {
  const pp = game.p.pos;
  for (const L of CB.P.loot) {
    if (!L.on) continue; L.t += dt; L.gem.rotation.y += dt * 2; L.gem.position.y = 0.9 + Math.sin(L.t * 3) * 0.15; L.beam.material.opacity = 0.25 + 0.12 * Math.sin(L.t * 4);
    // nach kurzer Zeit fliegt der Loot zum Spieler
    if (L.t > 0.7 && game.p.dead <= 0) { const chest = V().copy(pp).addScaledVector(tA.copy(pp).normalize(), 0.4), to = chest.sub(L.g.position), Ld = to.length(); L.g.position.addScaledVector(to, Math.min(1, dt * (2 + (L.t - 0.7) * 6))); }
    if (L.g.position.distanceTo(pp) < 1.6 && game.p.dead <= 0) {
      L.on = false; L.g.visible = false; CB.bag.unshift(L.it); if (CB.bag.length > 40) CB.bag.pop();
      cbToast(cbItemName(L.it) + ' · Tier ' + L.it.tier + ' gefunden', L.it.cols.glow); sfx('zap', 2);
    }
  }
}

// ---------- Kamera, Bildschirm-Waffe ----------
function combatRender(dt, cam) {
  if (!CB) return;
  const g = game, p = g.p;
  // Kamerawackeln (dezent, abschaltbar)
  CB.shake = clamp(CB.shake - Math.max(0, dt) * 2.2, 0, 1.5);
  if (CB.slowReal > 0) { const k = 1 - CB.slowReal / CB.slowMax, env = Math.sin(Math.min(1, k * 1.3) * Math.PI / 2); cam.fov += CBT.slowFov * env; cam.updateProjectionMatrix(); CB.shake = Math.max(CB.shake, 0.12 * env); }
  if (CB.shake > 0.001) { const s = CB.shake * CB.shake * 0.35; cam.position.x += (Math.random() - 0.5) * s; cam.position.y += (Math.random() - 0.5) * s; cam.position.z += (Math.random() - 0.5) * s; }
  cam.updateMatrixWorld();
  cbUpdStrands(dt, cam); cbLaserUpd(dt, cam); cbSpearRender(dt, cam);
  // Zauberstab im Bild
  const sp = p.vel.length() / 7, bx = Math.sin(p.bob * 0.8) * 0.012 * sp, by = Math.abs(Math.cos(p.bob * 0.8)) * 0.012 * sp;
  const W = vm.wand, ego = g.view === 1 && p.dead <= 0;
  const batOn = CB.swingT > 0 && CB.eq.ability.kind === 'bat', hamOn = CB.hamT > 0 && CB.eq.ability.kind === 'hammer';
  const melOn = cbMeleeRender(dt);
  W.visible = ego && !batOn && !hamOn && !melOn;
  W.position.set(0.24 + bx, -0.3 - by - CB.cast * 0.03, -0.62 + CB.recoil * 0.05 - CB.cast * 0.08);
  W.rotation.set(-0.95 - CB.recoil * 0.12 - CB.cast * 0.35, 0.12, -0.18);
  const glowK = 1 + CB.recoil * 1.5 + CB.cast * 2;
  W.userData.crys.material.emissiveIntensity = 1.2 * glowK * S.glow; W.userData.halo.scale.setScalar(1 + CB.recoil * 0.6 + CB.cast); W.userData.crys.rotation.y += dt * 2;
  const A = g.astro; A.wand.visible = !batOn && !hamOn && !melOn;
  if (vm.hammer) {
    vm.hammer.visible = ego && hamOn;
    if (hamOn) {
      // ausholen (hoch über die Schulter), zuschlagen (nach vorn unten), kurz nachfedern
      const tt = HAM_T - CB.hamT, up = Math.min(1, tt / 0.26), sm = clamp((tt - 0.26) / (HAM_HIT - 0.26), 0, 1), rec = clamp((tt - HAM_HIT) / (HAM_T - HAM_HIT), 0, 1);
      const ang = 0.4 + up * 1.5 - sm * sm * 3.3 + rec * 0.5;
      vm.hammer.position.set(0.34 - sm * 0.2, -0.6 + up * 0.2 - sm * 0.15, -0.8 - sm * 0.25);
      vm.hammer.rotation.set(ang, 0.15, 0.1);
    }
  }
  if (A.hammer) {
    A.hammer.visible = hamOn;
    if (hamOn && g.view === 3) { const tt = HAM_T - CB.hamT, up = Math.min(1, tt / 0.26), sm = clamp((tt - 0.26) / (HAM_HIT - 0.26), 0, 1); A.arm.rotation.x = -0.3 - up * 2.6 + sm * sm * 2.4; A.arm.rotation.y = 0; }
  } A.wand.userData.crys.material.emissiveIntensity = 1.2 * glowK * S.glow;
  if (A.bat) A.bat.visible = batOn;
  if (vm.bat) {
    vm.bat.visible = ego && batOn;
    if (batOn) { const a = cbBatPose(BAT_T - CB.swingT).a; vm.bat.position.set(Math.cos(a) * 0.55, -0.25, -0.45 + Math.sin(a) * 0.35); vm.bat.rotation.set(-Math.PI / 2 + 0.25, 0, 0); vm.bat.rotation.y = -a + Math.PI / 2; vm.bat.rotateZ(-1.2); }
  }
  // Schulter: Rundumschlag dreht die Figur
  if (g.view === 3 && batOn) { const P = cbBatPose(BAT_T - CB.swingT); A.g.rotateY(P.twist); A.arm.rotation.x = -p.pitch * 0.6 - 0.25; A.arm.rotation.y = P.armY; }
  else if (g.view === 3 && CB.cast > 0 && !CB.mel) A.arm.rotation.x -= CB.cast * 0.6;
}

// ---------- Oberfläche ----------
function cbBuildUi() {
  if (!$('#cbStyle')) {
    const st = el('style'); st.id = 'cbStyle';
    st.textContent = `
#game.combat .cross{display:none!important}
#cbCross{position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none;--g:7px;--c:#fff}
#cbCross i{position:absolute;background:var(--c);box-shadow:0 0 2px rgba(0,0,0,.9);border-radius:1px;transition:background .08s}
#cbCross i:nth-child(1){left:-1px;top:calc(-1 * var(--g) - 9px);width:2px;height:9px}
#cbCross i:nth-child(2){left:-1px;top:var(--g);width:2px;height:9px}
#cbCross i:nth-child(3){top:-1px;left:calc(-1 * var(--g) - 9px);height:2px;width:9px}
#cbCross i:nth-child(4){top:-1px;left:var(--g);height:2px;width:9px}
#cbCross b{position:absolute;left:-2px;top:-2px;width:4px;height:4px;border-radius:50%;background:var(--c);box-shadow:0 0 2px rgba(0,0,0,.9)}
#cbCross.lock i{background:#ff4d5e}#cbCross.lock b{background:#ff4d5e}
#cbCross.lock::after{content:'';position:absolute;left:-15px;top:-15px;width:26px;height:26px;border:2px solid rgba(255,77,94,.55);border-radius:50%}
.cb-gold{display:flex;align-items:center;gap:6px;font:900 17px Orbitron,sans-serif;color:#ffd35a;text-shadow:0 1px 3px #000;transform-origin:left center}
.cb-gold i{width:16px;height:16px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff3b0,#ffc83d 45%,#c97a00);box-shadow:0 0 6px rgba(255,200,61,.7)}
#game.combat #radar{display:block}
.cb-bl{position:absolute;left:18px;bottom:18px;display:grid;gap:7px;width:280px}
.cb-lv{display:flex;align-items:baseline;gap:8px;font-size:12.5px;color:#cfd7f0}
.cb-lv b{font:900 20px Orbitron,sans-serif;color:#fff}
.cb-xp .t b{background:#b77cff!important}
.cb-br{position:absolute;right:18px;bottom:18px;display:flex;gap:10px;align-items:flex-end}
.cb-slot{position:relative;width:74px;height:74px;border-radius:14px;border:2px solid rgba(255,255,255,.25);background:rgba(8,10,24,.6);overflow:hidden}
.cb-slot canvas{width:100%;height:100%;display:block}
.cb-slot .cd{position:absolute;inset:0;background:conic-gradient(rgba(0,0,0,.72) var(--p,0%),transparent 0);}
.cb-slot .k{position:absolute;left:5px;bottom:3px;font-size:11px;font-weight:800;color:#fff;text-shadow:0 1px 2px #000}
.cb-slot .s{position:absolute;right:6px;top:3px;font:800 16px Orbitron,sans-serif;color:#fff;text-shadow:0 1px 3px #000}
.cb-slot.big{width:92px;height:92px}
.cb-name{font-size:12px;color:#dfe6ff;text-align:center;max-width:92px}
.cb-num{position:absolute;left:0;top:0;font:800 15px "Hanken Grotesk",sans-serif;color:#fff;text-shadow:0 0 3px #000,0 1px 2px #000;pointer-events:none;white-space:nowrap;will-change:transform}
.cb-num.big{font-size:21px}
.cb-bar{position:absolute;left:0;top:0;width:46px;height:4px;background:rgba(0,0,0,.6);border-radius:2px;overflow:hidden;pointer-events:none}
.cb-bar b{display:block;height:100%;background:#ff5a64}
.cb-toasts{position:absolute;left:50%;top:22%;transform:translateX(-50%);display:grid;gap:6px;justify-items:center}
.cb-toast{background:rgba(8,10,24,.75);border:1px solid rgba(255,255,255,.2);border-radius:10px;padding:6px 14px;font-weight:800;font-size:14px;transition:opacity .4s}
#cbInv{position:absolute;inset:0;background:rgba(4,5,14,.78);backdrop-filter:blur(3px);display:grid;place-items:center;overflow:auto;padding:16px}
#cbInv .box{width:min(860px,100%)}
.cb-eq{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.cb-bag{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;max-height:46vh;overflow:auto}
.cb-card{display:grid;grid-template-columns:56px 1fr;gap:8px;align-items:center;background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:6px;text-align:left;cursor:pointer;color:inherit}
.cb-card:hover{border-color:#3a4570}
.cb-card canvas{width:56px;height:56px;border-radius:8px}
.cb-card b{display:block;font-size:12.5px}
.cb-card span{display:block;font-size:11.5px;color:var(--muted)}
.cb-card .up{color:#7cf08a}.cb-card .dn{color:#ff8a95}
.cb-tools{display:grid;gap:8px}
.cb-tools .row{align-items:center}
`;
    document.head.append(st);
  }
  const hudEl = $('#hud');
  hudEl.querySelectorAll('.cb-ui').forEach((e) => e.remove());
  const bl = el('div', 'cb-bl cb-ui');
  bl.innerHTML = '<div class="cb-lv"><b id="cbLv">1</b><span>Level</span><span style="flex:1"></span><span id="cbKills">0 besiegt</span></div><div class="cb-gold" id="cbGoldW"><i></i><span id="cbGold">0</span></div><div class="meter cb-xp"><div class="t"><b id="cbXp" style="width:0"></b></div></div><div class="meter"><span>Leben <b id="cbHpN"></b></span><div class="t"><b id="cbHp"></b></div></div>';
  const br = el('div', 'cb-br cb-ui');
  br.innerHTML = '<div style="display:grid;gap:4px;justify-items:center"><div class="cb-slot" id="cbSW"><canvas width="128" height="128"></canvas><span class="k">LMT</span></div><div class="cb-name" id="cbNW"></div></div><div style="display:grid;gap:4px;justify-items:center"><div class="cb-slot big" id="cbSA"><canvas width="128" height="128"></canvas><div class="cd" id="cbCd"></div><span class="k">RMT / Q</span><span class="s" id="cbCdN"></span></div><div class="cb-name" id="cbNA"></div></div>';
  const fx = el('div', 'cb-ui'); fx.id = 'cbFx';
  const toasts = el('div', 'cb-toasts cb-ui'); toasts.id = 'cbToasts';
  const prm = el('div', 'cb-ui'); prm.id = 'cbPrompt'; prm.hidden = true; prm.style.cssText = 'position:absolute;left:50%;top:62%;transform:translateX(-50%);background:rgba(8,10,24,.8);border:1px solid rgba(255,176,46,.6);border-radius:10px;padding:8px 16px;font-weight:800;font-size:15px'; prm.innerHTML = '<b style="color:#ffb02e">E</b> · Zurück zum Startbildschirm'; hudEl.append(prm);
  const cr = el('div', 'cb-ui'); cr.id = 'cbCross'; cr.innerHTML = '<i></i><i></i><i></i><i></i><b></b>';
  hudEl.append(bl, br, fx, toasts, cr);
  CB.nums = []; for (let i = 0; i < 48; i++) { const d = el('div', 'cb-num'); d.hidden = true; fx.append(d); CB.nums.push({ d, on: false, pos: V(), t: 0, vx: 0 }); }
  CB.barEls = []; for (let i = 0; i < 40; i++) { const d = el('div', 'cb-bar'); d.innerHTML = '<b></b>'; d.hidden = true; fx.append(d); CB.barEls.push(d); }
  // Inventar
  if (!$('#cbInv')) { const inv = el('div', 'cb-ui'); inv.id = 'cbInv'; inv.hidden = true; $('#game').append(inv); }
  // Test-Werkzeuge im Pausenmenü
  if (!$('#cbTools')) {
    const d = el('details'); d.open = true; d.innerHTML = '<summary>Kampf-Test</summary><div class="cb-tools" id="cbTools"></div>';
    $('#pause .box').insertBefore(d, $('#pause .box details'));
  }
  cbBuildTools();
}
function cbBuildTools() {
  const box = $('#cbTools'); box.textContent = '';
  const row = () => { const r = el('div', 'row'); box.append(r); return r; };
  const btn = (r, label, fn) => { const b = el('button', 'btn', label); b.type = 'button'; b.onclick = () => { fn(b); }; r.append(b); return b; };
  const slider = (label, key, min, max, step, fmt, on) => {
    const l = el('label', 'sl'); const s = el('input'); s.type = 'range'; s.min = min; s.max = max; s.step = step; s.value = CBT[key]; const o = el('output', '', fmt(CBT[key]));
    s.oninput = () => { CBT[key] = +s.value; o.textContent = fmt(CBT[key]); if (on) on(); }; l.append(el('span', '', label), s, o); box.append(l);
  };
  let r = row();
  btn(r, 'Gruppe spawnen', () => cbSpawnPack(18, 5));
  ['spaeher', 'stachler', 'waechter', 'koloss'].forEach((t) => btn(r, AT[t].label, () => { const up = V().copy(game.p.pos).normalize(); const f = V().copy(game.p.f); cbSpawn(t, V().copy(up).addScaledVector(f, 14 / R).normalize()); }));
  r = row();
  btn(r, 'Unverwundbar: ' + (CBT.god ? 'an' : 'aus'), (b) => { CBT.god = !CBT.god; b.textContent = 'Unverwundbar: ' + (CBT.god ? 'an' : 'aus'); });
  btn(r, 'Ohne Abklingzeit: ' + (CBT.freeCd ? 'an' : 'aus'), (b) => { CBT.freeCd = !CBT.freeCd; b.textContent = 'Ohne Abklingzeit: ' + (CBT.freeCd ? 'an' : 'aus'); });
  btn(r, 'Zahlen: ' + (CBT.nums ? 'an' : 'aus'), (b) => { CBT.nums = !CBT.nums; b.textContent = 'Zahlen: ' + (CBT.nums ? 'an' : 'aus'); });
  btn(r, 'Lebensbalken: ' + (CBT.bars === 'hit' ? 'bei Treffer' : 'immer'), (b) => { CBT.bars = CBT.bars === 'hit' ? 'always' : 'hit'; b.textContent = 'Lebensbalken: ' + (CBT.bars === 'hit' ? 'bei Treffer' : 'immer'); });
  btn(r, 'Alle Gegner weg', () => { CB.aliens.forEach((x) => { x.dead = true; world.scene.remove(x.a.root); }); });
  const f2 = (v) => (+v).toFixed(2).replace('.', ',');
  const cyc = (r, label, key, opts, names, on) => btn(r, label + ': ' + names[CBT[key]], (b) => { CBT[key] = opts[(opts.indexOf(CBT[key]) + 1) % opts.length]; b.textContent = label + ': ' + names[CBT[key]]; if (on) on(); });
  const head = (t) => box.append(el('div', 'hint', t));
  head('Spieler gegen Spieler (Test)');
  r = row();
  btn(r, 'Gegenspieler spawnen (N)', () => cbSpawnRivalAhead());
  btn(r, 'Alle Gegenspieler weg', () => { CB.aliens.forEach((x) => { if (x.pvp) { x.dead = true; world.scene.remove(x.a.root); } }); });
  btn(r, 'Ausrüstung fällt beim Tod: ' + (CBT.fullLoot ? 'an' : 'aus'), (b) => { CBT.fullLoot = !CBT.fullLoot; b.textContent = 'Ausrüstung fällt beim Tod: ' + (CBT.fullLoot ? 'an' : 'aus'); });
  slider('Treffsicherheit Gegenspieler', 'rivalAcc', 0, 1, 0.05, f2);
  slider('Gegenspieler greifen an ab m', 'rivalSight', 10, 120, 5, (v) => String(v));
  head('Baseballschläger');
  slider('Rückstoß (x)', 'batKnock', 0.2, 3, 0.05, f2);
  slider('Mindest-Steigung (0 = nur Blickwinkel)', 'batUp', 0, 1, 0.05, f2);
  head('Blitzspeer');
  slider('Wurfgeschwindigkeit m/s', 'spearSpeed', 20, 140, 2, (v) => String(v));
  slider('Schwerkraft (Bogen)', 'spearGrav', 0, 30, 0.5, f2);
  slider('Betäubung s', 'stunT', 0, 4, 0.1, f2);
  head('Planet-Fähigkeit');
  r = row();
  cyc(r, 'Explosion', 'plStyle', PL_STYLES, PL_STYLE_NAME, () => cbRebuildPlanets());
  slider('Fluggeschwindigkeit', 'plSpeed', 0.3, 3, 0.05, f2);
  slider('Sichtbar ab Entfernung m (Stufe 3)', 'plDist', 150, 2500, 25, (v) => String(v));
  slider('Slow-Mo Stärke (1 = aus)', 'slowK', 0.03, 1, 0.01, f2);
  slider('Slow-Mo Dauer s (echte Zeit)', 'slowDur', 0.2, 3, 0.05, f2);
  slider('Slow-Mo Zoom', 'slowFov', 0, 25, 1, (v) => String(v));
  slider('Nach Slow-Mo bis Aufprall s (0 = Slow-Mo bis zum Aufprall)', 'slowAfter', 0, 1.5, 0.05, f2);
  slider('Tempo nach Slow-Mo (x normal)', 'plBoost', 1, 6, 0.1, f2);
  slider('Druckwelle Reichweite', 'plWave', 0.5, 2, 0.05, f2);
  head('Gegner');
  r = row();
  cyc(r, 'Tod', 'death', DEATH_STYLES, DEATH_NAME);
  slider('Sichtweite (greifen erst an ab) m', 'aggro', 5, 80, 1, (v) => String(v));
  slider('Zurückzucken', 'flinch', 0, 4, 0.1, f2);
  slider('Zurückschieben beim Zucken', 'flinchPush', 0, 4, 0.1, f2);
  slider('Beim Zucken stehen bleiben s', 'flinchStop', 0, 1.5, 0.05, f2);
  slider('Liegen vor dem Zerfallen s', 'deathLie', 0, 3, 0.05, f2);
  slider('Zuckt so oft, dann kurz unbeirrbar', 'flinchMax', 1, 8, 1, (v) => String(v));
  slider('Unbeirrbar für s', 'poiseT', 0, 4, 0.1, f2);
  slider('Wegschleudern beim letzten Treffer (Weite)', 'deathFly', 0, 2.5, 0.05, f2);
  slider('Hochschleudern beim letzten Treffer (Höhe)', 'deathUp', 0, 3, 0.05, f2);
  slider('Ragdoll im Flug (0 = steif)', 'ragdoll', 0, 2, 0.05, f2);
  slider('Körperteile fallen nach Aufprall ab (Chance)', 'limbOff', 0, 1, 0.05, f2);
  r = row(); btn(r, 'Schwert + Schild: ' + (CBT.gear ? 'an' : 'aus') + ' (neue Gegner)', (b) => { CBT.gear = !CBT.gear; b.textContent = 'Schwert + Schild: ' + (CBT.gear ? 'an' : 'aus') + ' (neue Gegner)'; });
  head('Waffen');
  slider('Zauberstab: Schussgeschwindigkeit', 'boltSpeed', 20, 200, 5, (v) => String(v));
  slider('Abpraller: Sprungweite m', 'ricoRange', 3, 20, 0.5, f2);
  slider('Laser: Tick alle s', 'laserTick', 0.03, 0.2, 0.01, f2);
  slider('Laser: Reichweite m', 'laserRange', 15, 90, 1, (v) => String(v));
  slider('Laser: Dicke', 'laserW', 0.3, 3, 0.05, f2);
  slider('Schwarzes Loch: Kreis-Radius', 'holeCircle', 0, 2.5, 0.05, f2);
  slider('Schwarzes Loch: Höhe über Boden m', 'holeH', 0.5, 8, 0.1, f2);
  head('Steuerung');
  slider('Zielhilfe Zauberstab', 'aimAssist', 0, 1, 0.05, f2);
  slider('Nahkampf: zum Gegner ziehen', 'meleeAssist', 0, 2, 0.05, f2);
  slider('Treffer-Stopp Nahkampf s', 'hitstop', 0, 0.15, 0.01, f2);
  slider('Schulter-Kamera seitlich', 'camSide', 0, 3, 0.05, f2);
  slider('Schulter-Kamera Höhe', 'camUp', -0.5, 4, 0.05, f2);
  slider('Schulter-Kamera Abstand', 'camDist', 2, 10, 0.1, f2);
  slider('Schulter-Kamera nach unten neigen', 'camTilt', -0.3, 0.6, 0.01, f2);
  r = row(); btn(r, 'Fähigkeit halten = Dauerfeuer: ' + (CBT.holdCast ? 'an' : 'aus'), (b) => { CBT.holdCast = !CBT.holdCast; b.textContent = 'Fähigkeit halten = Dauerfeuer: ' + (CBT.holdCast ? 'an' : 'aus'); });
  head('Allgemein');
  slider('Farbvielfalt (0 = bisher)', 'colors', 0, 1, 0.1, f2, () => { cbEquipVisuals(); cbHudSlots(); });
  slider('Spieltempo (nur zum Testen)', 'ts', 0.1, 1, 0.05, f2);
  slider('Kamerawackeln', 'shake', 0, 2, 0.1, f2);
  slider('Lager auf dem Planeten (nach Ändern: neu verteilen)', 'camps', 0, 600, 10, (v) => String(v));
  slider('Gegner pro Lager (±2)', 'campSize', 3, 25, 1, (v) => String(v));
  r = row(); btn(r, 'Lager neu verteilen', () => { CB.aliens.forEach((x) => { x.dead = true; world.scene.remove(x.a.root); }); cbMakeCamps(); });
  slider('Gegner aktiv bis Entfernung m (mehr = schwerer für den PC)', 'simDist', 40, 200, 5, (v) => String(v));
  slider('Vereinfachtes Monster-Modell ab m (0 = aus)', 'lodDist', 0, 100, 5, (v) => v ? String(v) : 'aus');
  slider('Deko gezeichnet bis m (hinter dem Horizont unsichtbar)', 'propDist', 60, 480, 10, (v) => String(v));
  slider('Test-Tier für Tasten 1–6 (1–3 Stufe 1, 4–7 Stufe 2, 8–10 Stufe 3)', 'testTier', 1, 10, 1, (v) => String(v));
  slider('Kettenblitz Sprünge', 'chainJumps', 0, 8, 1, (v) => String(v));
  slider('Kettenblitz Reichweite m', 'chainRange', 3, 16, 0.5, f2);
  slider('Kettenblitz Verzögerung s', 'chainDelay', 0, 0.12, 0.005, (v) => (+v).toFixed(3).replace('.', ','));
  slider('Kampflevel (0 = Planet)', 'lvlOverride', 0, 100, 1, (v) => String(v), () => { CB.lvl = CBT.lvlOverride || cbPlanetLvl(game.h); CB.tier = cbTier(CB.lvl); $('#exR').textContent = 'Kampflevel ' + CB.lvl + ' · Tier ' + CB.tier; });
  r = row();
  const hint = el('div', 'hint', 'Tasten 1–6 rüsten die Fähigkeiten mit dem Test-Tier aus: 1 Kettenblitz, 2 Schwarzes Loch, 3 Here comes a planet, 4 Boss fight, 5 Baseball!, 6 Hammer. Jede Fähigkeit hat 3 Stufen: Tier 1–3, 4–7, 8–10.');
  box.append(hint);
}
function cbHudSlots() {
  const w = $('#cbSW canvas'), a = $('#cbSA canvas'); if (!w) return;
  cbIcon(w, CB.eq.wand); cbIcon(a, CB.eq.ability);
  $('#cbNW').textContent = 'Zauberstab T' + CB.eq.wand.tier; $('#cbNA').textContent = CB_ABIL[CB.eq.ability.kind].name + ' T' + CB.eq.ability.tier;
}
function cbToast(text, col) {
  const box = $('#cbToasts'); if (!box) return; const d = el('div', 'cb-toast', text); d.style.color = col || '#fff'; d.style.borderColor = col || ''; box.append(d);
  setTimeout(() => { d.style.opacity = 0; }, 1800); setTimeout(() => d.remove(), 2300);
  while (box.children.length > 4) box.firstChild.remove();
}
function cbNum(pos, v, col, big) {
  if (!CBT.nums) return; const n = CB.nums.find((x) => !x.on) || CB.nums[0];
  n.on = true; n.t = 0; n.pos.copy(pos); n.vx = (Math.random() - 0.5) * 40; n.d.textContent = v; n.d.style.color = col; n.d.className = 'cb-num' + (big ? ' big' : ''); n.d.hidden = false;
}
const cbProj = new THREE.Vector3();
function combatHud() {
  if (!CB) return;
  const cam = world.cam, W = innerWidth, H = innerHeight, nowT = performance.now(), dt = Math.min(0.1, (nowT - (CB.numT || nowT)) / 1000) * CBT.ts; CB.numT = nowT;
  for (const n of CB.nums) {
    if (!n.on) continue; n.t += dt; if (n.t > 0.8) { n.on = false; n.d.hidden = true; continue; }
    cbProj.copy(n.pos).addScaledVector(tA.copy(n.pos).normalize(), n.t * 1.4).project(cam);
    if (cbProj.z > 1) { n.d.style.opacity = 0; continue; }
    const x = (cbProj.x * 0.5 + 0.5) * W + n.vx * n.t, y = (-cbProj.y * 0.5 + 0.5) * H; const sc = n.t < 0.08 ? 1.5 - n.t / 0.08 * 0.5 : 1;
    n.d.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-50%) scale(' + sc.toFixed(2) + ')'; n.d.style.opacity = n.t > 0.55 ? (0.8 - n.t) / 0.25 : 1;
  }
  // Fadenkreuz: weitet sich beim Schießen, rot über Gegner (auch über Zielhilfe-Ziel)
  { const cr = $('#cbCross'); if (cr) { const gap = 6 + (CB.recoil || 0) * 7 + (CB.mel ? 5 : 0) + Math.min(6, game.p.vel.length() * 0.5); cr.style.setProperty('--g', gap.toFixed(1) + 'px');
    if (nowT - (CB.crossT || 0) > 60) { CB.crossT = nowT; let on = false; if (game.p.dead <= 0) { const aim = cbAim(); on = !!(aim.hit || (CBT.aimAssist > 0 && cbAssistTarget(aim, 0.012 + 0.075 * CBT.aimAssist, 70))); } cr.classList.toggle('lock', on); }
    cr.hidden = game.p.dead > 0 || CB.inv; } }
  { const gw = $('#cbGoldW'); if (gw) { CB.goldPop = Math.max(0, (CB.goldPop || 0) - dt * 5); gw.style.transform = 'scale(' + (1 + CB.goldPop * 0.25).toFixed(3) + ')'; $('#cbGold').textContent = CB.gold || 0; } }
  let bi = 0;
  for (const x of CB.aliens) {
    if (x.dead || bi >= CB.barEls.length) continue; if (CBT.bars === 'hit' && x.barT <= 0) continue;
    const top = cbCenter(x, V()).addScaledVector(x.state === 'air' ? tA.copy(x.air).normalize() : x.dir, x.T.h * 0.62); cbProj.copy(top).project(cam);
    if (cbProj.z > 1 || Math.abs(cbProj.x) > 1.1 || Math.abs(cbProj.y) > 1.1) continue;
    const d = CB.barEls[bi++]; d.hidden = false; const w = 30 + x.T.r * 16; d.style.width = w + 'px';
    d.style.transform = 'translate(' + ((cbProj.x * 0.5 + 0.5) * W - w / 2).toFixed(1) + 'px,' + ((-cbProj.y * 0.5 + 0.5) * H).toFixed(1) + 'px)'; d.firstChild.style.width = Math.max(0, x.hp / x.max * 100) + '%';
  }
  for (; bi < CB.barEls.length; bi++) CB.barEls[bi].hidden = true;
  const now = performance.now(); if (now - (CB.hudT || 0) < 80) return; CB.hudT = now;
  $('#cbLv').textContent = CB.plv; if (now - (CB.totT || 0) > 500) { CB.totT = now; CB.tot = cbCampTotal(); } $('#cbKills').textContent = CB.kills + ' besiegt · ' + CB.tot + ' auf dem Planeten';
  $('#cbXp').style.width = (CB.xp / (100 * Math.pow(1.12, CB.plv - 1)) * 100) + '%';
  const mh = cbMaxHp(); $('#cbHp').style.width = game.p.hp + '%'; $('#cbHpN').textContent = Math.ceil(game.p.hp / 100 * mh) + ' / ' + mh; $('#cbHp').style.background = game.p.hp < 30 ? '#ff4d5e' : '#7cf08a';
  const k = CB.cd > 0 ? CB.cd / CB.cdMax : 0; $('#cbCd').style.setProperty('--p', (k * 100).toFixed(1) + '%'); $('#cbCdN').textContent = CB.cd > 0.05 ? (CB.cd < 3 ? CB.cd.toFixed(1).replace('.', ',') : Math.ceil(CB.cd)) : '';
}

// ---------- Symbole (2D) in den Farben des Fundorts ----------
function cbIcon(cv, it) {
  const x = cv.getContext('2d'), W = cv.width, c = it.cols, tc = CB_TIERCOL[it.tier - 1];
  x.clearRect(0, 0, W, W);
  const K = CBT.colors >= 0.5, C3 = cbK(c, 'c3'), AC = cbK(c, 'acc');
  const bg = x.createRadialGradient(W / 2, W / 2, 4, W / 2, W / 2, W * 0.7); bg.addColorStop(0, shadeHex(c.a, 0.45).getStyle()); bg.addColorStop(1, '#090b18'); x.fillStyle = bg; x.fillRect(0, 0, W, W);
  if (K) { const g2 = x.createRadialGradient(W * 0.85, W * 0.15, 2, W * 0.85, W * 0.15, W * 0.6); g2.addColorStop(0, shadeHex(C3, 0.55).getStyle()); g2.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g2; x.fillRect(0, 0, W, W); }
  x.strokeStyle = tc; x.lineWidth = W * 0.04; x.strokeRect(W * 0.02, W * 0.02, W * 0.96, W * 0.96);
  x.save(); x.translate(W / 2, W / 2); x.lineCap = 'round'; x.lineJoin = 'round';
  const glow = (col, r) => { x.shadowColor = col; x.shadowBlur = r; };
  if (it.slot === 'wand' && it.kind === 'laser') {
    // Laserkanone: Strahl in 3 Farben, Lauf mit Ringen
    x.rotate(-0.75);
    [[c.glow, 0.16, 0.5], [K ? C3 : c.glow, 0.09, 0.9], ['#ffffff', 0.035, 1]].forEach(([col, w, al]) => { x.globalAlpha = al; glow(col, W * 0.15); x.strokeStyle = col; x.lineWidth = W * w; x.beginPath(); x.moveTo(0, -W * 0.12); x.lineTo(0, -W * 0.5); x.stroke(); }); x.globalAlpha = 1; x.shadowBlur = 0;
    if (K) { x.strokeStyle = AC; x.lineWidth = W * 0.02; x.beginPath(); for (let i = 0; i <= 12; i++) { const yy = -W * 0.12 - i * W * 0.03; x.lineTo(Math.sin(i * 1.3) * W * 0.06, yy); } x.stroke(); }
    const g = x.createLinearGradient(-W * 0.1, 0, W * 0.1, 0); g.addColorStop(0, shadeHex(c.a, 0.55).getStyle()); g.addColorStop(1, new THREE.Color(c.a).offsetHSL(0, 0, 0.1).getStyle());
    x.fillStyle = g; x.beginPath(); x.ellipse(0, W * 0.1, W * 0.1, W * 0.16, 0, 0, 6.283); x.fill();
    x.fillStyle = c.b; x.fillRect(-W * 0.06, -W * 0.14, W * 0.12, W * 0.16); x.fillStyle = shadeHex(c.a, 0.45).getStyle(); x.fillRect(-W * 0.04, W * 0.22, W * 0.08, W * 0.16);
    [[K ? C3 : c.glow, -0.1], [K ? AC : c.glow, -0.04]].forEach(([col, yy]) => { x.fillStyle = col; x.fillRect(-W * 0.075, W * yy, W * 0.15, W * 0.025); });
  } else if (it.slot === 'wand') {
    if (it.rico) { x.save(); glow(c.glow, W * 0.1); x.strokeStyle = K ? AC : c.glow; x.lineWidth = W * 0.025; x.setLineDash([W * 0.04, W * 0.03]); x.beginPath(); x.moveTo(-W * 0.3, -W * 0.36); x.lineTo(-W * 0.05, -W * 0.2); x.lineTo(W * 0.12, -W * 0.38); x.lineTo(W * 0.36, -W * 0.18); x.stroke(); x.setLineDash([]); [[-0.05, -0.2], [0.12, -0.38], [0.36, -0.18]].forEach(([u, v]) => { x.fillStyle = '#ffffff'; x.beginPath(); x.arc(W * u, W * v, W * 0.025, 0, 6.283); x.fill(); }); x.restore(); }
    x.rotate(-0.75); x.strokeStyle = shadeHex(c.a, 0.5).getStyle(); x.lineWidth = W * 0.08; x.beginPath(); x.moveTo(0, W * 0.36); x.lineTo(0, -W * 0.12); x.stroke();
    x.strokeStyle = K ? C3 : c.b; x.lineWidth = W * 0.1; x.beginPath(); x.moveTo(-W * 0.07, -W * 0.14); x.lineTo(W * 0.07, -W * 0.14); x.stroke();
    if (K) { x.strokeStyle = AC; x.lineWidth = W * 0.035; [[0.06], [0.2]].forEach(([y]) => { x.beginPath(); x.moveTo(-W * 0.055, W * y); x.lineTo(W * 0.055, W * y); x.stroke(); }); x.strokeStyle = c.b; x.lineWidth = W * 0.05; x.beginPath(); x.moveTo(0, W * 0.28); x.lineTo(0, W * 0.36); x.stroke(); }
    glow(c.glow, W * 0.2); x.fillStyle = c.glow; x.beginPath(); x.moveTo(0, -W * 0.38); x.lineTo(W * 0.08, -W * 0.24); x.lineTo(0, -W * 0.16); x.lineTo(-W * 0.08, -W * 0.24); x.closePath(); x.fill();
  } else if (it.slot === 'armor') {
    const g = x.createLinearGradient(0, -W * 0.3, 0, W * 0.3); g.addColorStop(0, new THREE.Color(c.a).offsetHSL(0, 0, 0.12).getStyle()); g.addColorStop(1, shadeHex(c.a, 0.55).getStyle());
    x.fillStyle = g; x.beginPath(); x.moveTo(-W * 0.3, -W * 0.24); x.quadraticCurveTo(0, -W * 0.34, W * 0.3, -W * 0.24); x.lineTo(W * 0.24, W * 0.12); x.quadraticCurveTo(0, W * 0.38, -W * 0.24, W * 0.12); x.closePath(); x.fill();
    if (K) { x.strokeStyle = C3; x.lineWidth = W * 0.035; x.beginPath(); x.moveTo(-W * 0.3, -W * 0.24); x.quadraticCurveTo(0, -W * 0.34, W * 0.3, -W * 0.24); x.lineTo(W * 0.24, W * 0.12); x.quadraticCurveTo(0, W * 0.38, -W * 0.24, W * 0.12); x.closePath(); x.stroke(); x.fillStyle = c.b; [[-0.2, -0.18], [0.2, -0.18], [-0.17, 0.08], [0.17, 0.08]].forEach(([a, b]) => { x.beginPath(); x.arc(W * a, W * b, W * 0.025, 0, 6.283); x.fill(); }); }
    glow(c.glow, W * 0.12); x.strokeStyle = c.glow; x.lineWidth = W * 0.035; x.beginPath(); x.moveTo(0, -W * 0.22); x.lineTo(0, W * 0.2); x.stroke(); x.beginPath(); x.arc(0, -W * 0.02, W * 0.07, 0, 6.283); x.stroke();
    if (K) { x.fillStyle = AC; x.beginPath(); x.arc(0, -W * 0.02, W * 0.04, 0, 6.283); x.fill(); }
  } else if (it.slot === 'ring') {
    x.strokeStyle = new THREE.Color(c.b).lerp(new THREE.Color('#f2c14e'), 0.4).getStyle(); x.lineWidth = W * 0.08; x.beginPath(); x.arc(0, W * 0.06, W * 0.24, 0, 6.283); x.stroke();
    if (K) { x.strokeStyle = C3; x.lineWidth = W * 0.025; x.beginPath(); x.arc(0, W * 0.06, W * 0.24, 0.3, 2.84); x.stroke(); x.fillStyle = AC; [-1, 1].forEach((sd) => { x.beginPath(); x.arc(sd * W * 0.13, -W * 0.13, W * 0.045, 0, 6.283); x.fill(); }); }
    glow(c.glow, W * 0.2); x.fillStyle = c.glow; x.beginPath(); x.arc(0, -W * 0.2, W * 0.1, 0, 6.283); x.fill();
    if (K) { x.shadowBlur = 0; x.fillStyle = 'rgba(255,255,255,0.8)'; x.beginPath(); x.arc(-W * 0.03, -W * 0.23, W * 0.03, 0, 6.283); x.fill(); }
  } else {
    const k = it.kind;
    if (k === 'chain') { glow(c.glow, W * 0.18); (K ? [AC, c.glow, '#ffffff'] : [c.glow, '#ffffff']).forEach((col, j) => { if (K && j === 0) { x.save(); x.translate(-W * 0.05, W * 0.03); } else if (K && j === 1) x.restore(); x.strokeStyle = col; x.lineWidth = W * (j ? 0.025 : 0.05); x.beginPath(); x.moveTo(-W * 0.3, -W * 0.3); x.lineTo(-W * 0.02 + j * 6, -W * 0.08); x.lineTo(-W * 0.12, W * 0.02 - j * 4); x.lineTo(W * 0.1 + j * 3, W * 0.14); x.lineTo(0, W * 0.2); x.lineTo(W * 0.32, W * 0.32); x.stroke(); }); }
    else if (k === 'hole') { glow(c.glow, W * 0.2); x.strokeStyle = c.glow; x.lineWidth = W * 0.06; x.beginPath(); x.ellipse(0, 0, W * 0.36, W * 0.12, -0.35, 0, 6.283); x.stroke(); x.strokeStyle = K ? AC : c.a; x.lineWidth = W * 0.03; x.beginPath(); x.ellipse(0, 0, W * 0.28, W * 0.08, -0.35, 0, 6.283); x.stroke(); if (K) { x.strokeStyle = C3; x.lineWidth = W * 0.02; x.beginPath(); x.ellipse(0, 0, W * 0.43, W * 0.15, -0.35, 0, 6.283); x.stroke(); } x.shadowBlur = 0; x.fillStyle = '#000'; x.beginPath(); x.arc(0, 0, W * 0.15, 0, 6.283); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.stroke(); }
    else if (k === 'planet') { x.strokeStyle = c.glow; x.globalAlpha = 0.7; x.lineWidth = W * 0.03; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(-W * 0.38 + i * W * 0.1, -W * 0.38); x.lineTo(-W * 0.12 + i * W * 0.1, -W * 0.12); x.stroke(); } x.globalAlpha = 1; const g = x.createRadialGradient(-W * 0.04, -W * 0.04, 2, W * 0.06, W * 0.06, W * 0.26); g.addColorStop(0, new THREE.Color(c.a).offsetHSL(0, 0, 0.2).getStyle()); g.addColorStop(1, shadeHex(c.a, 0.5).getStyle()); x.fillStyle = g; x.beginPath(); x.arc(W * 0.06, W * 0.06, W * 0.22, 0, 6.283); x.fill(); if (K) { x.save(); x.beginPath(); x.arc(W * 0.06, W * 0.06, W * 0.22, 0, 6.283); x.clip(); x.fillStyle = C3; x.fillRect(-W * 0.2, W * 0.0, W * 0.5, W * 0.05); x.fillStyle = shadeHex(c.b, 0.9).getStyle(); x.fillRect(-W * 0.2, W * 0.12, W * 0.5, W * 0.04); x.fillStyle = AC; x.beginPath(); x.arc(W * 0.12, -W * 0.05, W * 0.04, 0, 6.283); x.fill(); x.restore(); } glow(c.glow, W * 0.1); x.strokeStyle = K ? AC : c.b; x.lineWidth = W * 0.035; x.beginPath(); x.ellipse(W * 0.06, W * 0.06, W * 0.34, W * 0.08, -0.4, 0.2, 3.5); x.stroke(); }
    else if (k === 'boss') { const g = x.createLinearGradient(0, -W * 0.3, 0, W * 0.3); g.addColorStop(0, new THREE.Color(c.a).offsetHSL(0, 0, 0.1).getStyle()); g.addColorStop(1, shadeHex(c.a, 0.5).getStyle()); x.fillStyle = g; x.beginPath(); x.ellipse(0, W * 0.04, W * 0.3, W * 0.28, 0, 0, 6.283); x.fill(); if (K) { x.fillStyle = C3; x.beginPath(); x.ellipse(0, W * 0.16, W * 0.17, W * 0.09, 0, 0, 6.283); x.fill(); } glow(c.glow, W * 0.15); x.fillStyle = c.glow; for (let i = 0; i < 5; i++) { if (K) x.fillStyle = i % 2 ? AC : c.glow; x.beginPath(); x.moveTo(-W * 0.22 + i * W * 0.11, -W * 0.18); x.lineTo(-W * 0.18 + i * W * 0.11, -W * 0.38); x.lineTo(-W * 0.14 + i * W * 0.11, -W * 0.18); x.fill(); } x.shadowBlur = 0; x.fillStyle = '#120e1c'; [-1, 1].forEach((s) => { x.beginPath(); x.ellipse(s * W * 0.1, 0, W * 0.06, W * 0.09, s * 0.5, 0, 6.283); x.fill(); }); }
    else if (k === 'hammer') { x.rotate(-0.6); const g = x.createLinearGradient(0, W * 0.4, 0, -W * 0.1); g.addColorStop(0, shadeHex(c.a, 0.5).getStyle()); g.addColorStop(1, shadeHex(c.a, 0.8).getStyle()); x.fillStyle = g; x.fillRect(-W * 0.04, -W * 0.12, W * 0.08, W * 0.5); x.fillStyle = c.b; x.fillRect(-W * 0.05, W * 0.2, W * 0.1, W * 0.16); const h = x.createLinearGradient(0, -W * 0.36, 0, -W * 0.1); h.addColorStop(0, new THREE.Color(c.a).offsetHSL(0, 0, 0.15).getStyle()); h.addColorStop(1, shadeHex(c.a, 0.6).getStyle()); x.fillStyle = h; x.fillRect(-W * 0.26, -W * 0.36, W * 0.52, W * 0.26); x.fillStyle = K ? AC : c.b; x.fillRect(-W * 0.3, -W * 0.38, W * 0.05, W * 0.3); x.fillRect(W * 0.25, -W * 0.38, W * 0.05, W * 0.3); glow(c.glow, W * 0.15); x.fillStyle = c.glow; x.beginPath(); x.moveTo(0, -W * 0.33); x.lineTo(W * 0.06, -W * 0.23); x.lineTo(0, -W * 0.13); x.lineTo(-W * 0.06, -W * 0.23); x.closePath(); x.fill(); }
    else if (k === 'bat') { x.rotate(-0.8); const g = x.createLinearGradient(0, W * 0.36, 0, -W * 0.36); g.addColorStop(0, shadeHex(c.a, 0.6).getStyle()); g.addColorStop(1, new THREE.Color(c.a).offsetHSL(0, 0, 0.12).getStyle()); x.fillStyle = g; x.beginPath(); x.moveTo(-W * 0.03, W * 0.38); x.lineTo(W * 0.03, W * 0.38); x.lineTo(W * 0.09, -W * 0.3); x.quadraticCurveTo(0, -W * 0.42, -W * 0.09, -W * 0.3); x.closePath(); x.fill(); x.fillStyle = c.b; x.fillRect(-W * 0.045, W * 0.18, W * 0.09, W * 0.16); if (K) { x.fillStyle = AC; x.fillRect(-W * 0.05, W * 0.2, W * 0.1, W * 0.025); x.fillRect(-W * 0.05, W * 0.28, W * 0.1, W * 0.025); x.strokeStyle = C3; x.lineWidth = W * 0.02; x.beginPath(); x.moveTo(-W * 0.085, -W * 0.18); x.lineTo(W * 0.085, -W * 0.18); x.stroke(); } glow(c.glow, W * 0.12); x.strokeStyle = c.glow; x.lineWidth = W * 0.025; x.beginPath(); x.moveTo(-W * 0.08, -W * 0.1); x.lineTo(W * 0.08, -W * 0.1); x.stroke(); }
  }
  x.restore();
  if (K && c.all) { x.shadowBlur = 0; [[0.18, 0.2, c.acc], [0.8, 0.3, c.glow], [0.24, 0.78, c.c3]].forEach(([u, v, col]) => { x.fillStyle = col; x.beginPath(); const r = W * 0.025; x.moveTo(W * u, W * v - r * 2); x.lineTo(W * u + r * 0.6, W * v); x.lineTo(W * u, W * v + r * 2); x.lineTo(W * u - r * 0.6, W * v); x.closePath(); x.fill(); }); }
  x.fillStyle = tc; x.font = '800 ' + Math.round(W * 0.17) + 'px Orbitron, sans-serif'; x.textAlign = 'right'; x.fillText('T' + it.tier, W * 0.93, W * 0.95);
}

// ---------- Inventar ----------
function cbStatLine(it) {
  if (it.slot === 'armor') return it.hp + ' Leben · ' + it.def + ' Abwehr';
  if (it.slot === 'ability') { const A = CB_ABIL[it.kind]; const cd = Array.isArray(A.cd) ? A.cd[planetStage(it.tier)] : A.cd; return it.dmg[0] + '–' + it.dmg[1] + (it.kind === 'hole' ? ' pro Tick, Explosion ' + it.blast[0] + '–' + it.blast[1] : ' Schaden') + ' · ' + cd + ' s'; }
  if (it.slot === 'wand' && it.kind === 'laser') return it.dmg[0] + '–' + it.dmg[1] + ' Schaden · Dauerstrahl, durchdringt';
  if (it.slot === 'wand' && it.rico) return it.dmg[0] + '–' + it.dmg[1] + ' Schaden · prallt ' + it.rico + 'x ab';
  return it.dmg[0] + '–' + it.dmg[1] + ' Schaden';
}
function cbScore(it) { return it.slot === 'armor' ? it.hp + it.def * 8 : (it.dmg[0] + it.dmg[1]) / 2; }
function cbToggleInv() {
  if (!CB) return;
  CB.inv = !CB.inv; const inv = $('#cbInv'); if (!CB.inv) CB.lootBag = null;
  if (CB.inv) { game.paused = true; game.mouseDown = false; if (document.pointerLockElement) document.exitPointerLock(); cbRenderInv(); inv.hidden = false; $('#pause').hidden = true; }
  else { inv.hidden = true; game.paused = false; last = performance.now(); requestLock(); }
}
function cbCard(it, onClick, cmp) {
  const b = el('button', 'cb-card'); b.type = 'button'; const cv = el('canvas'); cv.width = cv.height = 112; cbIcon(cv, it);
  const t = el('div'); const n = el('b', '', cbItemName(it) + ' · T' + it.tier); n.style.color = CB_TIERCOL[it.tier - 1]; t.append(n, el('span', '', cbStatLine(it)), el('span', '', 'von ' + it.cols.from));
  if (cmp) { const d = cbScore(it) - cbScore(cmp); if (it.slot !== 'ability' || it.kind === cmp.kind) { const s = el('span', d >= 0 ? 'up' : 'dn', (d >= 0 ? '▲ besser' : '▼ schwächer') + ' als ausgerüstet'); t.append(s); } }
  b.append(cv, t); if (onClick) b.onclick = onClick; return b;
}
function cbRenderInv() {
  const inv = $('#cbInv'); inv.textContent = '';
  const box = el('div', 'box'); box.append(el('h2', '', 'INVENTAR'));
  if (CB.lootBag) {
    const B = CB.lootBag; box.append(el('div', 'hint', cbBagTitle(B) + ' (' + B.items.length + ') · Klick nimmt einen Gegenstand in deinen Beutel'));
    const lb = el('div', 'cb-bag'); if (!B.items.length) lb.append(el('div', 'hint', 'Leer.'));
    B.items.forEach((it, i) => lb.append(cbCard(it, () => { B.items.splice(i, 1); CB.bag.unshift(it); sfx('coin', 1); if (!B.items.length) cbBagEmpty(B); cbRenderInv(); }, CB.eq[it.slot])));
    box.append(lb);
    if (B.items.length) { const rr = el('div', 'row'); const all = el('button', 'btn pri', 'Alles nehmen'); all.type = 'button'; all.onclick = () => { CB.bag.unshift(...B.items); cbBagEmpty(B); sfx('coin', 3); cbRenderInv(); }; rr.append(all); box.append(rr); }
  }
  box.append(el('div', 'hint', 'Klick auf einen Gegenstand im Beutel rüstet ihn aus, der alte wandert in den Beutel. I oder Esc schließt.'));
  const eq = el('div', 'cb-eq');
  ['wand', 'armor', 'ability', 'ring'].forEach((s) => { const w = el('div'); w.append(el('div', 'hint', CB_SLOT[s])); w.append(cbCard(CB.eq[s])); eq.append(w); });
  box.append(eq);
  box.append(el('div', 'hint', 'Beutel (' + CB.bag.length + ')'));
  const bag = el('div', 'cb-bag');
  if (!CB.bag.length) bag.append(el('div', 'hint', 'Noch leer. Besiegte Aliens lassen manchmal Gegenstände fallen (Lichtsäule am Boden), drüberlaufen hebt sie auf.'));
  CB.bag.forEach((it, i) => bag.append(cbCard(it, () => { const old = CB.eq[it.slot]; CB.eq[it.slot] = it; CB.bag.splice(i, 1, old); if (it.slot === 'wand' || it.slot === 'ability') cbEquipVisuals(); cbRenderInv(); }, CB.eq[it.slot])));
  box.append(bag);
  const r = el('div', 'row'); const c = el('button', 'btn pri', 'Weiter kämpfen'); c.type = 'button'; c.onclick = cbToggleInv; r.append(c); box.append(r);
  inv.append(box);
}

// ================= Spieler gegen Spieler (Test): Gegenspieler als NPC, Blitzspeer, Beutel =================
// Später echte Spieler über den Server; hier spielt ein NPC denselben Ablauf durch (bis 8 + du = 9 pro Planet).
const RIVAL_NAMES = ['Nova', 'Kiro', 'Vex', 'Luma', 'Tarn', 'Iska', 'Brix', 'Oro'];
const RIVAL_COLS = ['#ff8a7a', '#8fe39a', '#ffd35a', '#b77cff', '#6fd3ff', '#ff7ce0', '#ffb02e', '#9fb4ff'];
const AT_RIVAL = { h: 1.95, r: 0.5, speed: 7, label: 'Spieler' };
const E_RIVAL = { hp: 100, dmg: 10, xp: 120, reach: 3, cd: 1, wind: 0.3, w: 0 };
const cbRivals = () => CB.aliens.filter((x) => x.pvp && !x.dead);
const cbBagTitle = (B) => B.name === 'dir' ? 'Dein Beutel' : 'Beutel von ' + B.name;
function cbRivalCols(hex, name) {
  const a = new THREE.Color(hex), h = {}; a.getHSL(h); const mk = (dh, s, l) => '#' + new THREE.Color().setHSL((h.h + dh + 1) % 1, s, l).getHexString();
  const c = { a: mk(0, 0.6, 0.5), b: mk(0.06, 0.5, 0.4), glow: mk(0, 0.8, 0.65), c3: mk(0.12, 0.6, 0.55), acc: mk(0.45, 0.65, 0.6), hue: h.h, from: name + 's Planet' };
  c.all = [c.glow, c.acc, c.c3, c.a, c.b]; return c;
}
function cbStarterEq() {
  const m = (s, k) => Object.assign(cbMakeItem(s, 1, CB.cols, k), { starter: true });
  return { wand: m('wand'), armor: m('armor'), ability: m('ability', 'chain'), ring: m('ring') };
}
function cbNameTag(text, col) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const x = cv.getContext('2d');
  x.font = '800 34px "Hanken Grotesk", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 6; x.strokeStyle = 'rgba(0,0,0,.7)'; x.strokeText(text, 128, 32); x.fillStyle = col; x.fillText(text, 128, 32);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, toneMapped: false })); sp.scale.set(1.6, 0.4, 1); return sp;
}
function cbSpawnRival(dir) {
  if (cbRivals().length >= 8) { cbToast('Höchstens 9 Spieler pro Planet (du + 8)', '#ffb02e'); return null; }
  const used = new Set(cbRivals().map((x) => x.name)); let ni = RIVAL_NAMES.findIndex((n) => !used.has(n)); if (ni < 0) ni = 0;
  const name = RIVAL_NAMES[ni], col = RIVAL_COLS[ni];
  const A = makeAstronaut2(), mat = toon({ vertexColors: true, emissive: new THREE.Color(0, 0, 0) }); mat.color.set(col).lerp(new THREE.Color('#ffffff'), 0.35);
  A.g.traverse((o) => { if (o.isMesh && o.name !== 'outline' && o.material && o.material.vertexColors && o.material.emissive && o.material.emissive.getHex() === 0) o.material = mat; });
  const arm2 = A.g.children.find((o) => o.isMesh && o.position.x < -0.4 && o.position.y > 1.2) || A.arm;
  const body = A.g.children.find((o) => o.isMesh && o.material === mat);
  const shadow = A.g.children.find((o) => o.isMesh && o.material && o.material.transparent && !o.material.vertexColors) || null;
  const tier = clamp(CB.tier + Math.floor(Math.random() * 3) - 1, 1, 10), cols = cbRivalCols(col, name);
  const eq = { wand: cbMakeItem('wand', tier, cols), armor: cbMakeItem('armor', tier, cols), ability: cbMakeItem('ability', tier, cols, Math.random() < 0.5 ? 'chain' : 'bat'), ring: cbMakeItem('ring', tier, cols) };
  const W = cbGunMesh(eq.wand, 1); W.rotation.x = Math.PI / 2; W.position.set(0, 0.02, 0.5); W.scale.setScalar(1.6); A.arm.add(W); A.gun.visible = false; A.blade.visible = false;
  let Bt = null; if (eq.ability.kind === 'bat') { Bt = cbBatMesh(eq.ability.cols, 1); Bt.rotation.x = Math.PI / 2; Bt.position.set(0, 0, 0.3); Bt.scale.setScalar(1.15 * ST_BAT.scale[abSt(eq.ability)]); Bt.visible = false; A.arm.add(Bt); }
  const tag = cbNameTag(name + ' · T' + tier, col); tag.position.y = 2.45; A.g.add(tag);
  const a = { root: A.g, body, mat, dome: null, arms: [A.arm, arm2], legs: A.legs, type: 'spieler', T: AT_RIVAL, shadow, astro: A };
  a.casters = []; a.outs = []; A.g.traverse((o) => { if (o.isMesh && o.castShadow) a.casters.push(o); if (o.name === 'outline') a.outs.push(o); }); a.shOn = true;
  world.scene.add(A.g);
  const hp = 100 + eq.armor.hp;
  const x = { a, type: 'spieler', T: AT_RIVAL, E: E_RIVAL, dir: dir.clone().normalize(), vel: V(), hp, max: hp, dmg: 0, cd: 0, flash: 0, t: 0, state: 'rise', st: 0, lean: V(), leanV: V(), air: V(), airV: V(), spin: V(), shock: 0, barT: 0, pull: V(), dead: false, aggro: true, wander: V(), wanderT: 0, sq: 0, sqV: 0, react: null, reactT: 0, flatT: 0, slowT: 0, alertT: 0, hitDir: V(),
    pvp: true, name, col, tier, eq, loot: [], fireCd: 1.2, abCd: 2 + Math.random() * 2, strafe: 1, strafeT: 0, jh: 0, jv: 0, batT: 0, batHit: false, wandM: W, batM: Bt, aimP: 0, bob: 0, recoil: 0, fighting: false };
  const pos = V().copy(x.dir).multiplyScalar(world.ground.H(x.dir.x, x.dir.y, x.dir.z));
  cbRing(pos, x.dir, 3, col, 0.5, 2); cbFlash(V().copy(pos).addScaledVector(x.dir, 1), 2, col, 0.3); sfx('warp');
  CB.aliens.push(x); cbToast(name + ' ist gelandet · Tier ' + tier + ' · ' + CB_ABIL[eq.ability.kind].name, col);
  return x;
}
function cbSpawnRivalAhead() {
  const up = V().copy(game.p.pos).normalize(), f = V().copy(game.p.f).addScaledVector(up, -game.p.f.dot(up)).normalize();
  const a = (22 + Math.random() * 8) / R, side = V().crossVectors(f, up).multiplyScalar((Math.random() - 0.5) * 0.6);
  return cbSpawnRival(V().copy(up).multiplyScalar(Math.cos(a)).addScaledVector(f.add(side).normalize(), Math.sin(a)).normalize());
}
// Gegenspieler: Kampf auf Abstand (Seitwärts, Sprünge), Zauberstab, Blitzspeer oder Schläger-Sturm; ohne Kampf Beutel plündern
function cbRivalThink(x, dt, ppos, p) {
  const mu = x.dir, my = x.fp; x.fireCd -= dt; x.abCd -= dt; x.strafeT -= dt; x.recoil = Math.max(0, x.recoil - dt * 6);
  if (x.jh > 0 || x.jv > 0) { x.jv -= 24 * dt; x.jh += x.jv * dt; if (x.jh <= 0) { x.jh = 0; x.jv = 0; } }
  const want = V();
  if (x.state === 'stun' || x.state === 'rise') { x.batT = 0; return want; }
  const to = V().copy(ppos).sub(my), pd = to.length(); to.addScaledVector(mu, -to.dot(mu)); const tl = to.length(); if (tl > 1e-4) to.divideScalar(tl); else to.copy(x.face || V().set(0, 0, 1));
  const side = V().crossVectors(mu, to), sp = AT_RIVAL.speed;
  x.aimP = Math.atan2((ppos.length() + 1) - (my.length() + 1.35 + x.jh), Math.max(1, tl));
  x.fighting = p.dead <= 0 && !game.inBase && pd < CBT.rivalSight;
  if (x.batT > 0) {
    x.batT -= dt; const tt = BAT_T - x.batT; x.face = to.clone(); want.copy(to).multiplyScalar(sp * 0.45);
    if (tt >= BAT_WIND && !x.batW) { x.batW = true; sfx('swing'); }
    if (!x.batHit && tt >= BAT_HIT) { x.batHit = true; const ab = x.eq.ability, st = abSt(ab);
      if (pd < ST_BAT.reach[st] + 1 && p.dead <= 0 && !game.inBase) { const up = V().copy(ppos).normalize(); const dir = V().copy(to).addScaledVector(up, 0.5 + Math.random() * 0.4).normalize();
        cbHurtPlayer(roll(ab.dmg) * 1.4 + roll(x.eq.ring.dmg), x); cbKnockPlayer(dir.multiplyScalar(ST_BAT.knock[st] * CBT.batKnock * 0.7)); sfx('slam'); sfx('hit'); cbFlash(V().copy(ppos).addScaledVector(up, 1), 1.4, '#ffffff', 0.12); } }
    return want;
  }
  if (x.fighting) {
    x.face = to.clone();
    const ab = x.eq.ability, bat = ab.kind === 'bat';
    if (x.fireCd <= 0 && pd < 50) { x.fireCd = 0.42 + Math.random() * 0.35; cbRivalFire(x, ppos, p); }
    if (bat && x.abCd <= 0 && pd < 18) {
      if (pd < ST_BAT.reach[abSt(ab)] - 0.6) { x.batT = BAT_T; x.batHit = false; x.batW = false; x.abCd = CB_ABIL.bat.cd * (0.5 + Math.random() * 0.4); }
      want.copy(to).multiplyScalar(sp * 1.55); return want;
    }
    const ideal = 11 + (x.name.charCodeAt(0) % 4) * 1.5;
    if (x.strafeT <= 0) { x.strafeT = 0.6 + Math.random() * 1.2; x.strafe = Math.random() < 0.5 ? -1 : 1; if (Math.random() < 0.3 && x.jh <= 0) x.jv = 8.5; }
    want.copy(to).multiplyScalar(clamp((pd - ideal) / 4, -1, 1) * sp).addScaledVector(side, x.strafe * sp * 0.75);
    if (!bat && x.abCd <= 0 && pd < 40) { x.abCd = 4 + Math.random() * 3; cbRivalSpear(x, ppos, p); }
    return want;
  }
  // nicht im Kampf: nächsten Beutel plündern
  let bag = null, bd = 40; for (const B of CB.P.bags) { if (!B.on) continue; const d = B.pos.distanceTo(my); if (d < bd) { bd = d; bag = B; } }
  if (bag) { const tb = V().copy(bag.pos).sub(my); tb.addScaledVector(mu, -tb.dot(mu)); if (tb.lengthSq() > 1e-6) tb.normalize(); x.face = tb.clone(); want.copy(tb).multiplyScalar(sp); if (bd < 1.6) cbBagTake(bag, x); return want; }
  // sonst: Kampf suchen
  if (pd < 160 && p.dead <= 0 && !game.inBase) { x.face = to.clone(); want.copy(to).multiplyScalar(sp * 0.6); return want; }
  x.wanderT -= dt; if (x.wanderT <= 0) { x.wanderT = 2 + Math.random() * 3; x.wander.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5); x.wander.addScaledVector(mu, -x.wander.dot(mu)).normalize().multiplyScalar(sp * 0.4); }
  want.copy(x.wander); if (x.wander.lengthSq() > 1e-4) x.face = x.wander.clone().normalize();
  return want;
}
function cbRivalMuzzle(x) {
  const up = x.dir, f = x.face || V().set(0, 0, 1), r = V().crossVectors(f, up).normalize();
  return cbFeet(x, V()).addScaledVector(up, 1.35 + x.jh).addScaledVector(f, 0.75).addScaledVector(r, 0.45);
}
function cbRivalFire(x, ppos, p) {
  const from = cbRivalMuzzle(x), tgt = V().copy(ppos).addScaledVector(V().copy(ppos).normalize(), 1.0);
  tgt.addScaledVector(p.vel, from.distanceTo(tgt) / 55 * Math.random());
  const k = (1 - CBT.rivalAcc) * 0.22, dir = tgt.sub(from).normalize().add(V().set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(k)).normalize();
  const b = cbFrom(CB.P.bolts); b.owner = x; b.cols = x.eq.wand.cols; b.tgt = null; b.on = true; b.life = 1.4; b.pos.copy(from); b.vel.copy(dir).multiplyScalar(55); b.rico = 0; b.hits = b.hits || new Set(); b.hits.clear();
  b.m.visible = true; b.m.position.copy(from); b.m.material.color.set('#ffffff'); b.h.material.color.set(x.eq.wand.cols.glow);
  b.dmg = roll(x.eq.wand.dmg) + roll(x.eq.ring.dmg); x.recoil = 1;
  if (from.distanceTo(p.pos) < 40) sfx('zap', 1.05 + Math.random() * 0.1);
}
function cbRivalSpear(x, ppos, p) {
  const ab = x.eq.ability, from = cbRivalMuzzle(x), up = V().copy(ppos).normalize(), tgt = V().copy(ppos).addScaledVector(up, 1.0);
  const t = from.distanceTo(tgt) / CBT.spearSpeed; tgt.addScaledVector(p.vel, t * 0.85).addScaledVector(up, 0.5 * CBT.spearGrav * t * t);
  const k = (1 - CBT.rivalAcc) * 0.12, dir = tgt.sub(from).normalize().add(V().set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(k)).normalize();
  const cols = cbChainCols(ab.cols); cols.w = ST_CHAIN.width[abSt(ab)];
  cbSpearThrow(from, dir, x, (roll(ab.dmg) + roll(x.eq.ring.dmg)) * 1.6, cols, abSt(ab)); x.recoil = 1.5;
}
// Pose: Laufen, Zielen mit dem Stab, Schlag mit dem Schläger, Zucken bei Betäubung
function cbRivalPose(x, dt) {
  const A = x.a.astro, sp = x.vel.length(); x.bob += sp * dt;
  A.legs[0].rotation.x = Math.sin(x.bob * 1.6) * 0.6 * Math.min(1, sp / 6); A.legs[1].rotation.x = -A.legs[0].rotation.x;
  if (x.jh > 0.05) { A.legs[0].rotation.x = -0.5; A.legs[1].rotation.x = 0.35; }
  const batOn = x.batT > 0;
  if (x.wandM) x.wandM.visible = !batOn; if (x.batM) x.batM.visible = batOn;
  if (batOn) { const P = cbBatPose(BAT_T - x.batT); x.a.root.rotateY(P.twist); A.arm.rotation.set(-0.25, P.armY, 0); }
  else A.arm.rotation.set(x.fighting ? -x.aimP - x.recoil * 0.25 : 1.1, 0, 0);
  A.helm.rotation.x = x.fighting ? -x.aimP * 0.4 : 0;
  if (x.state === 'stun') { const ax = cbSideAxis(x); if (ax) x.a.root.rotateOnWorldAxis(ax, 0.35 * clamp(1 - x.st / 0.7, 0, 1)); }
  if (x.react === 'shock' && x.reactT > 0) { const e = x.reactT / x.reactMax; x.a.root.rotateOnWorldAxis(tA.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), (Math.random() - 0.5) * 0.2 * e); A.arm.rotation.x += (Math.random() - 0.5) * 1.5; if (Math.random() < 0.4) game.fx.spark(cbCenter(x, V()), Math.random() < 0.5 ? new THREE.Color('#ffffff') : new THREE.Color('#ffe066'), 1, 3, 0.05); }
}
// Schläger: einmal ausholen, ein Schlag. Winkel für Bildschirm-Modell (a), Arm und Oberkörper der Figur
function cbBatPose(tt) {
  const w = clamp(tt / BAT_WIND, 0, 1), s = clamp((tt - BAT_WIND) / 0.14, 0, 1), r = clamp((tt - BAT_WIND - 0.14) / (BAT_T - BAT_WIND - 0.14), 0, 1);
  const ew = 1 - Math.pow(1 - w, 3), es = s * s * (3 - 2 * s), er = 1 - Math.pow(1 - r, 2);
  if (tt < BAT_WIND) return { a: -0.6 + 1.5 * ew, armY: -1.5 * ew, twist: -0.5 * ew };
  if (s < 1) return { a: 0.9 - 4.5 * es, armY: -1.5 + 3.2 * es, twist: -0.5 + 1.3 * es };
  return { a: -3.6 + 0.6 * er, armY: 1.7 - 0.8 * er, twist: 0.8 - 0.8 * er };
}
function cbBatDir(look, up) { const d = V().copy(look); const u = d.dot(up); if (u < CBT.batUp) d.addScaledVector(up, CBT.batUp - u); return d.normalize(); }
function cbBatHit() {
  const ab = CB.eq.ability, st = abSt(ab), p = game.p, up = V().copy(p.pos).normalize(), c = V().copy(p.pos).addScaledVector(up, 1);
  const o = V(), look = V(); aimRay(o, look);
  const flat = V().copy(look).addScaledVector(up, -look.dot(up)); if (flat.lengthSq() < 1e-4) flat.copy(p.f); flat.normalize();
  const dir = cbBatDir(look, up), pow = ST_BAT.knock[st] * CBT.batKnock, reach = ST_BAT.reach[st];
  let n = 0;
  for (const x of CB.aliens) {
    if (x.dead || x.far || x.ally) continue; const tc = cbCenter(x, V()), d = V().copy(tc).sub(c); if (d.length() - x.T.r > reach) continue;
    const df = V().copy(d).addScaledVector(up, -d.dot(up)), dl = df.length(); if (dl > 1.3 && df.dot(flat) / dl < 0.3) continue;   // nur vorne (etwa 145°)
    const spd = pow / Math.sqrt(Math.max(0.6, x.T.r));
    x.batKill = V().copy(dir).multiplyScalar(spd * 0.9);
    cbDamage(x, abilDmg(ab) * 1.4, dir, 6, '#ffd35a', true);
    if (!x.dead) cbLaunchV(x, V().copy(dir).multiplyScalar(spd));
    x.batKill = null; game.fx.spark(tc, new THREE.Color('#ffffff'), 10, 9, 0.08); n++;
  }
  const hp = V().copy(c).addScaledVector(flat, 2.2);
  cbRing(hp, flat, reach * 0.55, ab.cols.glow, 0.22, 2);
  if (n) { sfx('slam'); sfx('hit'); cbFlash(hp, 1.4, '#ffffff', 0.12); cbShake(0.4); hitMark(); }
}
function cbLaunchV(x, v) {
  if (x.ally) return;
  const feet = x.state === 'air' ? V().copy(x.air) : cbFeet(x, V()); x.state = 'air'; x.air.copy(feet).addScaledVector(V().copy(feet).normalize(), 0.25 + (x.jh || 0));
  x.airV.copy(v); x.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(4 + v.length() * 0.25);
  if (x.pvp) { x.jh = 0; x.jv = 0; x.batT = 0; }
}
// Spieler: Rückstoß und Betäubung
function cbKnockPlayer(v) {
  const p = game.p, up = V().copy(p.pos).normalize(), vu = v.dot(up);
  p.kb = (p.kb || V()).copy(v).addScaledVector(up, -vu);
  if (vu > 0) { p.vr = Math.max(p.vr, vu); p.onGround = false; p.pos.addScaledVector(up, 0.05); }
}
function cbStunPlayer(t) {
  if (CBT.god || game.inBase) return;
  CB.pstun = Math.max(CB.pstun || 0, t); game.mouseDown = false; CB.mel = null;
  let s = $('#cbStun'); if (!s) { s = el('div', 'cb-ui'); s.id = 'cbStun'; s.style.cssText = 'position:absolute;inset:0;pointer-events:none;box-shadow:inset 0 0 120px rgba(255,224,102,.55);display:flex;align-items:flex-start;justify-content:center;padding-top:22vh;font:900 28px Orbitron,sans-serif;letter-spacing:.2em;color:#ffe066;text-shadow:0 0 12px #ffb02e;opacity:0;transition:opacity .15s'; s.textContent = 'BETÄUBT'; $('#game').append(s); }
  sfx('zap', 0.5);
}
// Blitzspeer: Skillshot mit leichtem Bogen, Treffer betäubt
function cbSpearCast(ab) {
  const aim = cbAim(), from = cbWandTip(V()), dir = V().copy(aim.point).sub(from).normalize();
  const cols = cbChainCols(ab.cols); cols.w = ST_CHAIN.width[abSt(ab)];
  cbSpearThrow(from, dir, null, abilDmg(ab) * 1.6, cols, abSt(ab));
}
function cbSpearThrow(from, dir, owner, dmg, cols, st) {
  const s = cbFrom(CB.P.spears); s.on = true; s.pos.copy(from); s.vel.copy(dir).normalize().multiplyScalar(CBT.spearSpeed); s.life = 1.8; s.owner = owner; s.dmg = dmg; s.cols = cols; s.st = st || 0; s.crT = 0.03; s.trav = 0;
  s.S = cbBoltShape(V().copy(from).addScaledVector(dir, -2.6), from, 0.16); s.glow.m.visible = s.core.m.visible = true;
  s.glow.m.material.color.copy(cols.mid); s.core.m.material.color.copy(cols.hot);
  sfx('zap', 0.55); sfx('swing');
}
function cbStunX(x, t) {
  if (x.dead || x.ally) return;
  if (x.state !== 'air') { x.state = 'stun'; x.st = 0.7 - t; }
  x.react = 'shock'; x.reactT = t; x.reactMax = t; x.cd = Math.max(x.cd, 0.6); x.batT = 0;
}
function cbUpdSpears(dt) {
  const c = V(), upx = V();
  for (const s of CB.P.spears) {
    if (!s.on) continue;
    s.life -= dt; const p0 = V().copy(s.pos), up = V().copy(s.pos).normalize();
    s.vel.addScaledVector(up, -CBT.spearGrav * dt); s.pos.addScaledVector(s.vel, dt);
    const step = s.pos.distanceTo(p0), dn = V().copy(s.pos).sub(p0).normalize(); s.trav += step;
    // knistern: kurze Funkenbögen rund um den Speer
    s.crT -= dt; if (s.crT <= 0 && s.trav > 4) { s.crT = 0.08 + Math.random() * 0.05; const q = V().copy(s.pos).addScaledVector(dn, -Math.random() * 2); cbStrandSeg(q, V().copy(q).add(V().set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(1.6)), s.cols); }
    let hit = null, hitP = false;
    if (!s.owner) {
      for (const x of CB.aliens) {
        if (x.dead || x.far || x.ally) continue; upx.copy(x.state === 'air' ? tA.copy(x.air).normalize() : x.dir); if (x.state === 'air') c.copy(x.air); else cbFeet(x, c);
        if (x.pvp && x.jh) c.addScaledVector(upx, x.jh);
        const rr = Math.max(x.T.r, x.T.h * 0.24) + 0.3;
        for (const k of [0.3, 0.72]) { const t = raySphere(p0, dn, tB.copy(c).addScaledVector(upx, x.T.h * k), rr); if (t >= 0 && t <= step) { hit = x; break; } }
        if (hit) break;
      }
    } else if (game.p.dead <= 0 && !game.inBase) {
      const pc = V().copy(game.p.pos).addScaledVector(V().copy(game.p.pos).normalize(), 1.0), t = raySphere(p0, dn, pc, 0.75); hitP = t >= 0 && t <= step;
    }
    const L = s.pos.length(), gh = world.ground.H(s.pos.x / L, s.pos.y / L, s.pos.z / L);
    if (hit || hitP || L < gh || s.life <= 0) {
      s.on = false; s.glow.m.visible = s.core.m.visible = false;
      game.fx.spark(s.pos, s.cols.hot, hit || hitP ? 14 : 8, 8, 0.08); game.fx.spark(s.pos, s.cols.mid, 8, 6, 0.07);
      if (hit) {
        const hc = cbCenter(hit, V()); cbStrandSeg(p0, hc, s.cols); cbFlash(hc, 1.3, '#ffffff', 0.14);
        cbDamage(hit, s.dmg, dn, 1.5, '#ffe066', true); cbStunX(hit, CBT.stunT); sfx('zap', 0.8); sfx('hit'); hitMark();
        // Stufe 2/3: Blitz springt auf Gegner in der Nähe über (ohne Betäubung)
        let from = hc; const used = new Set([hit]);
        for (let j = 0; j < ST_CHAIN.jumps[s.st]; j++) { let nb = null, nd = 7; for (const o of CB.aliens) { if (o.dead || o.far || o.ally || used.has(o)) continue; const d = cbCenter(o, V()).distanceTo(from); if (d < nd) { nd = d; nb = o; } } if (!nb) break; used.add(nb); const to = cbCenter(nb, V()); cbStrandSeg(from, to, s.cols); cbDamage(nb, s.dmg * 0.4, V().copy(to).sub(from).normalize(), 0.6, null); cbReact(nb, 'shock', 0.4); from = to; }
      } else if (hitP) { cbHurtPlayer(s.dmg, s.owner); cbStunPlayer(CBT.stunT); cbStrandSeg(p0, V().copy(game.p.pos).addScaledVector(up, 1), s.cols); }
      else { const g0 = V().copy(s.pos).setLength(gh); cbStrandSeg(p0, g0, s.cols); cbRing(g0, V().copy(g0).normalize(), 1.6, '#' + s.cols.mid.getHexString(), 0.3, 1.5); }
    }
  }
}
function cbSpearRender(dt, cam) {
  for (const s of CB.P.spears) {
    if (!s.on) continue;
    const head = s.pos, n = V().copy(s.vel).normalize(); s.S.a.copy(head).addScaledVector(n, -2.6); s.S.b.copy(head);
    cbBoltPts(s.S, s.core.pts, dt, true); for (let i = 0; i < s.core.n; i++) s.glow.pts[i].copy(s.core.pts[i]);
    const w = (s.cols.w || 1) * clamp(s.trav / 5, 0.35, 1), fl = 0.8 + Math.random() * 0.2, sh = (u) => (0.25 + 0.75 * u) * (u > 0.9 ? (1 - u) / 0.1 * 0.8 + 0.2 : 1);
    cbRibbonBuild(s.glow, cam, (u) => 0.34 * w * fl * sh(u)); cbRibbonBuild(s.core, cam, (u) => 0.08 * w * sh(u));
    s.glow.m.material.opacity = 0.55; s.core.m.material.opacity = 1;
  }
}
// Beutel: komplette Ausrüstung eines besiegten Spielers, jeder darf ihn plündern
function cbDropBag(dir, items, name) {
  let B = CB.P.bags.find((b) => !b.on); if (!B) B = CB.P.bags.reduce((a, b) => (a.t > b.t ? a : b));
  B.on = true; B.items = items.slice(); B.name = name; B.t = 0; B.dir.copy(dir).normalize(); B.pos.copy(B.dir).multiplyScalar(world.ground.H(B.dir.x, B.dir.y, B.dir.z));
  placeOnGround(B.g, B.dir, V().set(0, 0, 1), 0); B.g.visible = true; B.beam.material.color.set(name === 'dir' ? '#6fd3ff' : '#ffd35a');
  cbRing(B.pos, B.dir, 2.5, '#ffd35a', 0.5, 2); game.fx.burst(V().copy(B.pos).addScaledVector(B.dir, 0.4), new THREE.Color('#8a6a4a'), 6, 3, 0.12);
}
function cbBagEmpty(B) { B.on = false; B.g.visible = false; B.items = []; if (CB.nearBag === B) CB.nearBag = null; }
function cbBagTake(B, x) {
  const n = B.items.length; x.loot.push(...B.items); const was = cbBagTitle(B); cbBagEmpty(B);
  if (n) cbToast(x.name + ' hat ' + (was === 'Dein Beutel' ? 'deinen Beutel' : was) + ' geplündert (' + n + ')', x.col);
}
function cbUpdBags(dt) {
  let near = null; const p = game.p;
  for (const B of CB.P.bags) {
    if (!B.on) continue; B.t += dt; B.beam.material.opacity = 0.22 + 0.1 * Math.sin(B.t * 3.5); B.sack.rotation.y = Math.sin(B.t * 1.3) * 0.15;
    if (B.t > 300) { cbBagEmpty(B); continue; }
    if (!near && !game.inBase && p.dead <= 0 && B.pos.distanceTo(p.pos) < 2.4) near = B;
  }
  CB.nearBag = near;
  const pr = $('#cbPrompt');
  if (pr && !game.inBase) { if (near) { pr.innerHTML = '<b style="color:#ffb02e">E</b> · ' + cbBagTitle(near) + ' öffnen (' + near.items.length + ')'; pr.hidden = false; } else pr.hidden = true; }
}
function cbPlayerDied(src) {
  const p = game.p, dir = V().copy(p.pos).normalize(); let n = 0;
  cbLaserSnd(false); CB.pstun = 0;
  if (CBT.fullLoot) { const items = ['wand', 'armor', 'ability', 'ring'].map((s) => CB.eq[s]).filter((it) => !it.starter); n = items.length; if (n) cbDropBag(dir, items, 'dir'); CB.eq = cbStarterEq(); cbEquipVisuals(); cbHudSlots(); }
  cbToast((src && src.name ? src.name + ' hat dich besiegt. ' : 'Besiegt. ') + (n ? 'Deine Ausrüstung liegt im Beutel am Boden.' : ''), '#ff5a64');
}
function cbRivalDied(x, pos) {
  const items = [x.eq.wand, x.eq.armor, x.eq.ability, x.eq.ring, ...x.loot];
  cbDropBag(V().copy(pos).normalize(), items, x.name); cbDropCoins(pos, 12 + Math.floor(Math.random() * 8));
  cbToast('Du hast ' + x.name + ' besiegt · Beutel mit ' + items.length + ' Gegenständen liegt am Boden', x.col);
}
