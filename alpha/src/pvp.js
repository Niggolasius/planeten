/*
 * Alpha – Galaxie-PvP (Nicolas 06.12.2026): fremde Planeten looten (5 min Cooldown), Laderaum, Rammen mit Wegschleudern,
 * verlorene Kisten schweben im All, Einlagern 5 s an eigenen Planeten (Bonus nach Seltenheit), Wurmloch mit Antimatter (3 s),
 * Nitro ~3 s mit Balken, Spielfeld-Grenzen, NPC-UFOs als simulierte Gegner, 6 Stoß-Varianten zum Testen.
 * Hängt an space.js (CTX). Regeln/Zahlen: RULES.PVP in data.js. Spielstand: Game.pvp*.
 */
const PvP = (() => {
  const V3 = THREE.Vector3, R = () => RULES.PVP;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const $ = (s, el) => (el || document).querySelector(s);
  const kbd = (k) => `<kbd>${k}</kbd>`;
  const RORD = ['common', 'rare', 'epic', 'legendary', 'mythic'];
  const LIM = { y: 70, r: 260 };
  // 3 feste Flughöhen (Nicolas 06.12.): unter den Planeten, auf Planetenhöhe, über den Planeten. Looten nur von oben.
  const LANES = [-18, 0, 18], LANE_N = ['Below', 'Level', 'Above'];      // OFFEN: Höhe/Tiefe ±70, Rand = äußerster Planet + 260
  // OFFEN: alle Feel-Werte
  // Konter (Nicolas 06.12.): kurzes Fenster, in dem ein Treffer abprallt und den Angreifer kurz betäubt. Werte OFFEN.
  const CT = { win: 0.4, cd: 4, stun: 1.0, knock: 55 };
  const T = { dashV: 120, dashT: 0.24, dashCd: 1.1, hitR: 4.6, body: 1.6, stunT: 1.3, invT: 1.8, pickR: 4.4, pickDelay: 0.7, hover: 12.5 };
  const MOODS = [{ id: 'calm', name: 'Calm', hunt: 0 }, { id: 'normal', name: 'Normal', hunt: 90 }, { id: 'aggr', name: 'Aggressive', hunt: 170 }];
  // Stoß-Varianten (Nicolas: viele Arten zum Testen). Taste P wechselt.
  const IMPACTS = [
    { id: 'heavy', name: 'Heavy Slam', d: 'Big shove, short freeze, slow motion', knock: 95, up: 10, spin: 5, rec: 0.12, stop: 0.12, slow: 0.35, shake: 1, stun: 1.3, bounce: 1.15 },
    { id: 'billiard', name: 'Billiard', d: 'Your momentum passes to the target, you stop dead', knock: 0, carry: 1.05, up: 3, spin: 1.5, rec: 0.04, stop: 0.05, slow: 0, shake: 0.55, stun: 1.2, bounce: 1.3 },
    { id: 'pinball', name: 'Pinball', d: 'Fast and bouncy, ricochets off planets', knock: 150, up: 6, spin: 9, rec: 0.3, stop: 0.04, slow: 0, shake: 0.7, stun: 1.1, bounce: 1.9 },
    { id: 'spin', name: 'Spin-Out', d: 'Target spins out of control and drifts', knock: 70, up: 2, spin: 22, rec: 0.2, stop: 0.06, slow: 0, shake: 0.6, stun: 1.9, bounce: 1.2 },
    { id: 'jelly', name: 'Jelly', d: 'Both ships squash and wobble, you bounce back', knock: 85, up: 8, spin: 3, rec: -0.45, stop: 0.08, slow: 0, shake: 0.6, stun: 1.3, bounce: 1.4, wob: 1 },
    { id: 'shock', name: 'Shockwave', d: 'Blast ring, also pushes everyone nearby', knock: 115, up: 12, spin: 6, rec: -0.3, stop: 0.1, slow: 0.25, shake: 1.2, stun: 1.4, bounce: 1.2, ring: 1 }
  ];
  const SET_KEY = 'planet-alpha-pvp';
  let cfg = { imp: 0, bots: 5, mood: 1, shake: 0 };
  try { Object.assign(cfg, JSON.parse(localStorage.getItem(SET_KEY) || '{}')); } catch (e) {}
  const saveCfg = () => { try { localStorage.setItem(SET_KEY, JSON.stringify(cfg)); } catch (e) {} };
  const IMP = () => IMPACTS[cfg.imp % IMPACTS.length];

  let X = null, host = null, shown = true, mounted = false;
  const tmp = new V3(), tmp2 = new V3(), tmp3 = new V3();

  // ---------- Klänge (eigene Synthese, damit sfx.js unberührt bleibt) ----------
  const A = (() => {
    let out = null;
    const c = () => { const x = Sfx.ctx; if (!x || Sfx.muted) return null; if (!out || out.context !== x) { out = x.createGain(); out.gain.value = 0.7; out.connect(x.destination); } return x; };
    let nb = null; const noise = (x) => { if (nb && nb.sampleRate === x.sampleRate) return nb; nb = x.createBuffer(1, x.sampleRate, x.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return nb; };
    function osc(type, f0, f1, dur, lvl, dly) { const x = c(); if (!x) return; const t = x.currentTime + (dly || 0), o = x.createOscillator(), g = x.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(lvl, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05); }
    function nz(f0, f1, q, dur, lvl, dly, type) { const x = c(); if (!x) return; const t = x.currentTime + (dly || 0), s = x.createBufferSource(), bp = x.createBiquadFilter(), g = x.createGain(); s.buffer = noise(x); s.loop = true; bp.type = type || 'bandpass'; bp.Q.value = q; bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(lvl, t + Math.min(0.05, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(bp); bp.connect(g); g.connect(out); s.start(t); s.stop(t + dur + 0.05); }
    // anhaltender Ton für Kanäle (Looten/Einlagern/Wurmloch), abbrechbar
    function hold(kind, D) {
      const x = c(); if (!x) return { stop() {} }; const t = x.currentTime, g = x.createGain(), lp = x.createBiquadFilter(), o1 = x.createOscillator(), o2 = x.createOscillator(), lfo = x.createOscillator(), lg = x.createGain();
      const base = kind === 'loot' ? 40 : kind === 'bank' ? 98 : 55, top = kind === 'loot' ? 64 : kind === 'bank' ? 196 : 220;
      o1.type = kind === 'bank' ? 'triangle' : 'sawtooth'; o2.type = o1.type; o1.frequency.setValueAtTime(base, t); o1.frequency.exponentialRampToValueAtTime(top, t + D); o2.frequency.setValueAtTime(base * 1.012, t); o2.frequency.exponentialRampToValueAtTime(top * 1.01, t + D);
      lp.type = 'lowpass'; lp.Q.value = 5; lp.frequency.setValueAtTime(160, t); lp.frequency.exponentialRampToValueAtTime(kind === 'hole' ? 2600 : 900, t + D);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(kind === 'bank' ? 0.16 : 0.32, t + 0.25);
      lfo.frequency.setValueAtTime(kind === 'hole' ? 5 : 3, t); lfo.frequency.linearRampToValueAtTime(kind === 'hole' ? 18 : 10, t + D); lg.gain.value = 0.12; lfo.connect(lg); lg.connect(g.gain);
      o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(out); [o1, o2, lfo].forEach((o) => o.start(t));
      let done = false; return { stop(cut) { if (done) return; done = true; const t2 = x.currentTime; g.gain.cancelScheduledValues(t2); g.gain.setValueAtTime(g.gain.value, t2); g.gain.exponentialRampToValueAtTime(0.0001, t2 + (cut ? 0.08 : 0.2)); [o1, o2, lfo].forEach((o) => o.stop(t2 + 0.3)); } };
    }
    return {
      hold,
      ram(k) { osc('sine', 150, 38, 0.45, 0.9 * k); nz(2400, 180, 0.8, 0.32, 0.55 * k); osc('square', 420, 180, 0.12, 0.12 * k); [880, 1320, 1980].forEach((f, i) => osc('triangle', f, f * 0.96, 0.5, 0.05 * k, 0.02 + i * 0.015)); },
      bump(k) { osc('sine', 120, 60, 0.18, 0.4 * k); nz(900, 300, 1.2, 0.12, 0.2 * k); },
      dash() { nz(500, 3200, 1.4, 0.22, 0.32); osc('sine', 90, 140, 0.15, 0.25); },
      nitroOn() { nz(300, 2400, 1.1, 0.35, 0.3); osc('sawtooth', 70, 140, 0.3, 0.12); },
      nitroOut() { osc('triangle', 330, 220, 0.12, 0.06); },
      pick(r) { const i = Math.max(0, RORD.indexOf(r)); [784, 988, 1175, 1568, 2093].slice(0, i + 2).forEach((f, n) => osc('triangle', f, 0, 0.12, 0.07, n * 0.045)); },
      loot(r) { const i = Math.max(0, RORD.indexOf(r)); osc('sine', 60, 36, 0.5, 0.55); [523, 659, 784, 1047, 1319].slice(0, i + 2).forEach((f, n) => osc('triangle', f, 0, 0.3, 0.07, 0.05 + n * 0.06)); },
      bank(n) { [392, 523, 659, 784, 1047].forEach((f, i) => osc('triangle', f, 0, 0.35, 0.08, i * 0.07)); for (let i = 0; i < Math.min(8, n); i++) { osc('square', 1568 + i * 70, 0, 0.06, 0.035, 0.4 + i * 0.06); } },
      warp() { nz(200, 6000, 0.9, 0.7, 0.4); osc('sine', 880, 110, 0.7, 0.3); osc('sine', 55, 30, 0.9, 0.6, 0.05); },
      cancel() { osc('triangle', 300, 180, 0.16, 0.08); },
      lost() { osc('sawtooth', 220, 90, 0.5, 0.12); osc('sine', 110, 50, 0.6, 0.3); }
    };
  })();

  // ---------- Szene-Objekte ----------
  let beamMat0 = null, crateGeo = null, ringGeo = null, streaks = null, bounds = null;
  const beamMat = (hue) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uK: { value: 0 }, uC: { value: new THREE.Color(hue || 0x39e6ff) } },
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float uT,uK; uniform vec3 uC; varying vec2 vU;
      void main(){ float stripes=0.5+0.5*sin(vU.y*38.0+uT*16.0); float swirl=0.5+0.5*sin(vU.x*6.2832*3.0+vU.y*12.0-uT*7.0);
        vec3 c=mix(uC,vec3(0.75,0.35,1.0),swirl*0.6); c+=vec3(1.0)*pow(stripes,6.0)*0.6;
        float a=(0.25+0.55*stripes*swirl)*uK*smoothstep(0.0,0.08,vU.y)*smoothstep(1.0,0.9,vU.y); gl_FragColor=vec4(c*1.4,a); }` });
  function glowSprite(color, s, op) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: X.glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: op == null ? 0.6 : op })); m.scale.setScalar(s); return m; }

  // Grenzen: Gitter-Ebenen oben/unten + Zylinderwand am Rand, blenden nur in der Nähe ein
  function makeBounds() {
    const mat = (wall) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 }, uP: { value: new V3() }, uT: { value: 0 } },
      vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform float uK,uT; uniform vec3 uP; varying vec3 vW;
        void main(){ vec2 q=${wall ? 'vec2(atan(vW.z,vW.x)*400.0,vW.y)' : 'vW.xz'}/8.0; vec2 g=abs(fract(q-0.5)-0.5)/fwidth(q); float l=1.0-min(min(g.x,g.y),1.0);
          float d=distance(vW,uP); float f=(1.0-smoothstep(20.0,130.0,d)); float pulse=0.6+0.4*sin(uT*3.0-d*0.15);
          gl_FragColor=vec4(vec3(0.35,0.85,1.0)*(l*0.9+0.08)*pulse, f*uK*(l*0.85+0.12)); }` });
    const pg = new THREE.PlaneGeometry(400, 400); pg.rotateX(-Math.PI / 2);
    const top = new THREE.Mesh(pg, mat(false)), bot = new THREE.Mesh(pg, mat(false)); top.position.y = LIM.y; bot.position.y = -LIM.y;
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, LIM.y * 2, 720, 1, true), mat(true));
    [top, bot, wall].forEach((m) => { m.frustumCulled = false; m.renderOrder = 6; m.visible = false; X.scene.add(m); });
    return { top, bot, wall };
  }
  // Tempo-Striche am Kamerarand (Nitro / Rammen)
  function makeStreaks() {
    const N = 90, p = new Float32Array(N * 6), d = [];
    for (let i = 0; i < N; i++) { const a = Math.random() * 6.283, r = 7 + Math.random() * 9; d.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * 0.62, z: -Math.random() * 60, s: 0.7 + Math.random() * 0.6 }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xbfefff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); l.frustumCulled = false; l.renderOrder = 9;
    X.cam.add(l); return { l, d, p };
  }

  // ---------- Teilnehmer ----------
  // Spieler-Objekt nutzt das Schiff aus space.js (gleiche Vektoren)
  const me = { me: true, name: 'You', lane: 1, ctT: 0, ctCd: 0, dashT: 0, dashCd: 0, stun: 0, inv: 0, spinV: 0, chan: null, nitro: 1, nitroOn: false, nitroLock: 0, wob: 0 };
  Object.defineProperties(me, { p: { get: () => X.ship.p }, v: { get: () => X.ship.v }, yaw: { get: () => X.ship.yaw, set: (v) => { X.ship.yaw = v; } }, cargo: { get: () => Game.pvpS().cargo }, cap: { get: () => Game.pvpS().cap } });
  let bots = [], crates = [], fx = [], banners = [];
  const NAMES = ['Kosmo_Kai', 'Nebula', 'Starfairy', 'Orbitron', 'MiraX', 'Planetarian', 'Lumen', 'Quasar_99', 'Vega', 'Astro-Jo', 'Cometa', 'Zenit'];
  const BOT_COL = ['#ff8a5c', '#7dff9c', '#ffd75c', '#ff6ad5', '#8ab4ff', '#c38bff', '#5cf2e6', '#ff5c7a'];
  function spawnBot(k) {
    const r = Math.random, name = NAMES[(k * 5 + Math.floor(r() * 3)) % NAMES.length];
    const ang = r() * 6.283, d = 160 + r() * 260, p = new V3(X.ship.p.x + Math.cos(ang) * d, 0, X.ship.p.z + Math.sin(ang) * d);
    const b = { me: false, k, name, col: BOT_COL[k % BOT_COL.length], p, v: new V3(), yaw: r() * 6.283, cargo: [], cap: R().CARGO_START, want: 2 + Math.floor(r() * 3),
      lane: Math.floor(r() * 3), ctT: 0, ctCd: 0, dashT: 0, dashCd: 1 + r(), stun: 0, inv: 0, spinV: 0, spin: 0, chan: null, nitro: 1, nitroOn: false, nitroLock: 0, wob: 0, cd: new Map(), home: null, goal: null, think: r() * 0.3, state: 'roam', yawRate: 0, bank: 0 };
    const it = { t: 'ufo', rarity: RORD[Math.min(4, Math.floor(r() * r() * 5))], seed: 9000 + k * 131 + Math.floor(r() * 99), form: ['rund', 'facettiert', 'geknetet'][k % 3] };
    if (['epic', 'legendary', 'mythic'].includes(it.rarity)) it.form = 'rund'; // UFO-Baukasten: facettiert/geknetet ab Epic liefern kaputte Teile (NaN)
    // manche UFO-Seeds liefern im UFO-Baukasten kaputte Geometrie (NaN) → anderen Seed nehmen
    const bad = (g) => { let x = false; g.traverse((o) => { const a = !x && o.geometry && o.geometry.attributes.position && o.geometry.attributes.position.array; if (a) for (let i = 0; i < a.length; i += 3) if (!isFinite(a[i] + a[i + 1] + a[i + 2])) { x = true; break; } }); return x; };
    let u = Gfx.buildUfoGroup(it); for (let n = 0; n < 6 && bad(u); n++) { X.kit.disposePlanet(u); it.seed += 7; u = Gfx.buildUfoGroup(it); }
    const kill = []; u.traverse((o) => { const g = o.geometry; if (!g || !g.attributes.position) return; const q = g.attributes.position.array; for (let i = 0; i < q.length; i++) if (!isFinite(q[i])) { kill.push(o); break; } }); kill.forEach((o) => o.parent && o.parent.remove(o));
    b.g = new THREE.Group(); u.scale.setScalar(0.26); b.g.add(u); b.g.userData.u = u;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.09, 6, 48), new THREE.MeshBasicMaterial({ color: new THREE.Color(b.col), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); ring.rotation.x = Math.PI / 2; ring.position.y = -0.45; b.g.add(ring); b.ring = ring;
    const gl = glowSprite(new THREE.Color(b.col), 2.6, 0.55); gl.position.y = -0.55; b.g.add(gl); b.glow = gl;
    b.g.position.copy(p); X.scene.add(b.g);
    b.el = document.createElement('div'); b.el.className = 'pv-tag'; b.el.style.setProperty('--c', b.col); if (host) $('.pv-tags', host).appendChild(b.el);
    // Heimatplanet: ein fremder Planet in der Nähe, der laut Galaxie diesem Namen gehört (sonst der nächste fremde)
    const cand = X.near(p.x, p.z, 420).filter((i) => { const inf = X.infoOf(i); return !inf.own && !inf.burned && RORD.includes(inf.rarity); });
    b.home = cand.find((i) => X.infoOf(i).owner === name); if (b.home == null) b.home = cand[0] != null ? cand[0] : null;
    return b;
  }
  function killBot(b) { if (b.shield) { X.scene.remove(b.shield); b.shield.geometry.dispose(); b.shield.material.dispose(); } if (b.trail) { X.scene.remove(b.trail.pts); b.trail.pts.geometry.dispose(); b.trail.pts.material.dispose(); } X.scene.remove(b.g); X.kit.disposePlanet(b.g.userData.u); if (b.el) b.el.remove(); if (b.chan) endChan(b, true); }
  function syncBots() { while (bots.length > cfg.bots) killBot(bots.pop()); while (bots.length < cfg.bots) bots.push(spawnBot(bots.length)); }
  const all = () => [me, ...bots];

  // ---------- Kanäle: Looten 3 s / Einlagern 5 s / Wurmloch 3 s ----------
  function hoverAt(i) { const c = X.pAt(i); return c.setY(LANES[2]); }
  function startChan(e, kind, i) {
    if (e.chan || e.stun > 0) return false;
    const D = kind === 'loot' ? R().LOOT_S : kind === 'bank' ? R().BANK_S : R().HOLE_S;
    const ch = { kind, i, t: 0, D, at: kind === 'loot' ? hoverAt(i) : e.p.clone(), objs: [] };
    if (kind === 'loot' || kind === 'bank') {
      // Strahl vom Schiff zum Planeten (beim Einlagern aus jeder Höhe, darum schräg möglich)
      const pc = X.pAt(i), dir = pc.clone().sub(ch.at), len = Math.max(3, dir.length() - 3.2), rad = kind === 'loot' ? 4.8 : 3.2;
      const geo = new THREE.CylinderGeometry(0.55, rad, len, 40, 1, true); geo.translate(0, -len / 2, 0);
      const beam = new THREE.Mesh(geo, beamMat(kind === 'loot' ? 0x39e6ff : 0xffc94d)); beam.position.copy(ch.at); beam.quaternion.setFromUnitVectors(new V3(0, -1, 0), dir.normalize()); beam.renderOrder = 5;
      X.scene.add(beam); ch.beam = beam; ch.objs.push(beam);
      const gl = glowSprite(kind === 'loot' ? 0xb07dff : 0xffc94d, 22, 0); gl.position.copy(pc); X.scene.add(gl); ch.glow = gl; ch.objs.push(gl);
    } else {
      // Wurmloch: wirbelnder Ring ums Schiff
      const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.22, 8, 64), new THREE.MeshBasicMaterial({ color: 0xff6ad5, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.12, 8, 64), ring.material.clone()); ring2.material.color.setHex(0x7d5cff);
      const core = glowSprite(0xff6ad5, 6, 0); X.scene.add(ring, ring2, core); ch.ring = ring; ch.ring2 = ring2; ch.core = core; ch.objs.push(ring, ring2, core);
    }
    if (e.me || e.p.distanceTo(X.ship.p) < 160) ch.snd = A.hold(kind, D);
    e.chan = ch; if (e.me) { X.stopCourse(); renderChan(); }
    return true;
  }
  function endChan(e, cancelled) {
    const ch = e.chan; if (!ch) return; e.chan = null;
    ch.objs.forEach((o) => { X.scene.remove(o); if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    if (ch.snd) ch.snd.stop(cancelled);
    if (e.me) { renderChan(); if (cancelled) X.hud && ($('#spPrompt', X.hud).dataset.k = ''); }
  }
  function stepChan(e, dt) {
    const ch = e.chan; ch.t += dt; const k = Math.min(1, ch.t / ch.D), up = Math.min(1, ch.t / 0.3);
    if (ch.beam) { ch.beam.material.uniforms.uT.value = ch.t; ch.beam.material.uniforms.uK.value = up * (0.8 + 0.3 * Math.sin(ch.t * 20) * k); ch.beam.scale.set(0.6 + 0.4 * up, up, 0.6 + 0.4 * up); }
    if (ch.glow) ch.glow.material.opacity = 0.5 * k;
    if (ch.ring) { ch.ring.position.copy(e.p); ch.ring2.position.copy(e.p); ch.core.position.copy(e.p); ch.ring.rotation.set(Math.PI / 2 + Math.sin(ch.t * 3) * 0.3, ch.t * 6, 0); ch.ring2.rotation.set(Math.PI / 2, -ch.t * 9, Math.cos(ch.t * 2) * 0.4); const s = 1 - 0.55 * k * k; ch.ring.scale.setScalar(s); ch.ring2.scale.setScalar(s * 1.1); ch.ring.material.opacity = 0.9 * up; ch.ring2.material.opacity = 0.7 * up; ch.core.material.opacity = 0.3 + 0.7 * k; ch.core.scale.setScalar(4 + 10 * k); }
    if (e.me) { const b = $('#pvChanBar', host); if (b) b.style.transform = `scaleX(${k.toFixed(3)})`; const tt = $('#pvChanT', host); if (tt) tt.textContent = Math.max(0, ch.D - ch.t).toFixed(1) + ' s'; if (ch.kind === 'hole') shake(0.05 + k * 0.12); }
    if (ch.t >= ch.D) finishChan(e);
  }
  function finishChan(e) {
    const ch = e.chan; endChan(e, false);
    if (ch.kind === 'loot') {
      const inf = X.infoOf(ch.i);
      if (e.me) { const r = Game.pvpLoot(ch.i, inf.rarity); if (!r.ok) { UI.toast(r.msg, 'err'); return; } A.loot(inf.rarity); flyChest(inf.rarity); if (r.key) { banner('key', 'Key found!', 'A Key is in your cargo. Store it before someone rams you.'); A.pick('mythic'); } renderCargo(true); }
      else { e.cd.set(ch.i, performance.now()); if (e.cargo.length < e.cap) e.cargo.push(inf.rarity); }
    } else if (ch.kind === 'bank') {
      const inf = X.infoOf(ch.i);
      if (e.me) bankDone(inf, 'bank'); else { e.cargo = []; e.want = 2 + Math.floor(Math.random() * 3); }
    } else if (ch.kind === 'hole') {
      const tg = ch.tg != null && X.own.has(ch.tg) ? ch.tg : bestHome(); if (tg == null) return;
      const pay = Game.pvpHole(); if (!pay.ok) { UI.toast(pay.msg, 'err'); return; }
      const c = X.pAt(tg), out = c.clone().setY(0).normalize(); if (!isFinite(out.x) || out.lengthSq() < 0.5) out.set(1, 0, 0);
      X.ship.p.copy(c).addScaledVector(out, 14).y += 4; X.ship.v.set(0, 0, 0); X.ship.yaw = Math.atan2(out.x, out.z);
      A.warp(); flash('#ff6ad5', 0.55); shake(0.5);
      const inf = X.infoOf(tg);
      if (me.cargo.length) bankDone(inf, 'hole'); else banner('ok', 'Wormhole', 'Arrived at ' + inf.name + '.');
    }
  }
  function bankDone(inf, via) {
    const r = Game.pvpBank(inf.rarity, via); if (!r.ok) { UI.toast(r.msg, 'err'); return; }
    A.bank(r.chests.length + r.bonus.length); flash('#ffc94d', 0.25);
    const ic = (list, cls) => list.map((x) => `<i class="pv-ch ${cls || ''}" style="--c:${RAR_COLOR[x]}"></i>`).join('');
    banner('bank', 'Cargo stored', `${r.chests.length} chest${r.chests.length === 1 ? '' : 's'}${r.bonus.length ? ` + <b>${r.bonus.length} bonus</b> (${RAR_LABEL[inf.rarity]} planet, +${Math.round(r.rate * 100)} %)` : inf.rarity === 'common' ? ' · store at rarer planets for bonus chests' : ` · bonus progress ${Math.round((Game.pvpS().carry[inf.rarity] || 0) * 100)} %`}${r.keys ? ` · <b>${r.keys} Key${r.keys > 1 ? 's' : ''}</b>` : ''}`, `<div class="pv-chs">${ic(r.chests)}${ic(r.bonus, 'bonus')}</div>`);
    renderCargo(true);
  }
  function bestHome() {
    let best = null, bs = -1, bd = 1e12;
    for (const [gi, it] of X.own) { if (!RORD.includes(it.rarity)) continue; const s = RORD.indexOf(it.rarity), d = X.pAt(gi, tmp).distanceTo(X.ship.p); if (s > bs || (s === bs && d < bd)) { best = gi; bs = s; bd = d; } }
    return best;
  }

  // ---------- Rammen ----------
  let hitStop = 0, slowT = 0, trauma = 0, fovKick = 0;
  function shake(a) { if (cfg.shake) trauma = Math.min(1.2, trauma + a); } // Kamera-Wackeln: Standard aus (Nicolas 06.12.)
  function dash(e) {
    if (e.dashCd > 0 || e.stun > 0) return false;
    if (e.chan) endChan(e, true);
    const f = X.fwd(e.yaw, tmp); const vy = e.v.y;
    const base = Math.max(0, e.v.dot(f));
    e.v.copy(f).multiplyScalar(Math.max(base, 30) + T.dashV * 0.75); e.v.y = vy * 0.5;
    e.dashT = T.dashT; e.dashCd = T.dashCd; e.squash = 1;
    if (e.me) { A.dash(); if (cfg.shake) fovKick = Math.max(fovKick, 9); X.stopCourse(); renderRam(); }
    return true;
  }
  function counter(e) {
    if (e.ctCd > 0 || e.stun > 0) return false;
    e.ctT = CT.win; e.ctCd = CT.cd;
    if (!e.shield) { const m = new THREE.Mesh(new THREE.SphereGeometry(2.6, 24, 16), new THREE.MeshBasicMaterial({ color: 0x9ff3ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); m.renderOrder = 7; X.scene.add(m); e.shield = m; }
    if (e.me) { A.nitroOut(); A.pick('rare'); renderCt(); }
    return true;
  }
  function stepShield(e, dt) {
    e.ctT = Math.max(0, (e.ctT || 0) - dt); e.ctCd = Math.max(0, (e.ctCd || 0) - dt); e.ctFx = Math.max(0, (e.ctFx || 0) - dt * 2.5);
    if (!e.shield) return; const k = e.ctT > 0 ? 1 : e.ctFx; e.shield.visible = shown && k > 0.01; e.shield.position.copy(e.p);
    e.shield.material.opacity = 0.35 * k + (e.ctFx > 0 ? 0.3 * e.ctFx : 0); e.shield.scale.setScalar(1 + (e.ctFx || 0) * 0.6);
  }
  // Treffer in ein offenes Konter-Fenster: Verteidiger bleibt unberührt, Angreifer prallt ab und ist kurz betäubt
  function countered(att, vic) {
    const n = tmp.copy(att.p).sub(vic.p).setY(0); if (n.lengthSq() < 1e-4) n.set(1, 0, 0); n.normalize();
    att.v.copy(n).multiplyScalar(CT.knock); att.dashT = 0; att.squash = 0; att.stun = CT.stun; att.spinV = (Math.random() < 0.5 ? -1 : 1) * 8; att.inv = 0;
    vic.ctT = 0; vic.ctFx = 1; vic.inv = 0.5; vic.v.multiplyScalar(0.3);
    if (att.chan) endChan(att, true);
    const near = att.me || vic.me || att.p.distanceTo(X.ship.p) < 120;
    if (near) { A.bump(1); A.pick('mythic'); spark(vic.p.clone().lerp(att.p, 0.5), { ring: 1 }); if (att.me || vic.me) hitStop = 0.08; }
    if (vic.me) { flash('#9ff3ff', 0.3); banner('hit', 'Countered!', att.name + ' bounced off and is stunned. Ram back now.'); }
    else if (att.me) { flash('#9ff3ff', 0.3); banner('bad', vic.name + ' countered you', 'You are stunned for a moment.'); }
  }
  function ram(att, vic) {
    if (vic.ctT > 0) { countered(att, vic); return; }
    const I = IMP(), n = tmp.copy(vic.p).sub(att.p); n.y *= 0.5; if (n.lengthSq() < 1e-4) n.copy(X.fwd(att.yaw, tmp2)); n.normalize();
    const dir = tmp2.copy(att.v).normalize().lerp(n, 0.55).normalize();
    const sp = att.v.length();
    if (I.carry) vic.v.copy(att.v).multiplyScalar(I.carry).addScaledVector(n, 25); else vic.v.copy(dir).multiplyScalar(I.knock);
    vic.v.y += I.up * (Math.random() < 0.5 ? 1 : 0.4);
    att.v.multiplyScalar(I.rec); if (I.rec < 0) att.v.copy(n).multiplyScalar(I.rec * 60);
    vic.stun = I.stun; vic.inv = T.invT; vic.spinV = (Math.random() < 0.5 ? -1 : 1) * I.spin; vic.wob = I.wob ? 1 : 0; att.wob = I.wob ? 0.6 : 0; vic.bounce = I.bounce;
    att.dashT = 0; att.squash = 0;
    if (vic.chan) { const k = vic.chan.kind; endChan(vic, true); if (vic.me) banner('bad', k === 'hole' ? 'Wormhole collapsed' : k === 'bank' ? 'Storing interrupted' : 'Looting interrupted', ''); }
    // Laderaum fällt raus
    const lost = vic.me ? Game.pvpDrop() : vic.cargo.splice(0);
    lost.forEach((r, k) => spawnCrate(r, vic.p, vic.v, k, lost.length));
    if (att.me || vic.me) Game.pvpS().stats.rams++;
    const near = att.me || vic.me || att.p.distanceTo(X.ship.p) < 120;
    if (near) { const k = att.me || vic.me ? 1 : clamp(1 - att.p.distanceTo(X.ship.p) / 120, 0.15, 0.7); A.ram(k); spark(vic.p.clone().lerp(att.p, 0.5), I); if (att.me || vic.me) { hitStop = I.stop; slowT = I.slow; shake(I.shake); if (cfg.shake) fovKick = Math.max(fovKick, 14); } else shake(I.shake * 0.3 * k); }
    if (I.ring) for (const o of all()) { if (o === att || o === vic) continue; const d = o.p.distanceTo(vic.p); if (d < 18) { o.v.addScaledVector(tmp3.copy(o.p).sub(vic.p).normalize(), 45 * (1 - d / 18)); if (o.chan) endChan(o, true); } }
    if (vic.me) { flash('#ff3d5a', 0.55); banner('bad', 'Rammed by ' + att.name + '!', lost.length ? `You dropped ${lost.length} item${lost.length > 1 ? 's' : ''}. Grab ${lost.length > 1 ? 'them' : 'it'} back before ${att.name} does.` : 'Your cargo was empty, nothing lost.'); if (lost.length) A.lost(); renderCargo(true); }
    else if (att.me) { flash('#ffffff', 0.18); banner('hit', 'Hit! ' + vic.name, lost.length ? `${lost.length} item${lost.length > 1 ? 's' : ''} dropped. Collect ${lost.length > 1 ? 'them' : 'it'} and get away.` : 'Nothing in their cargo.'); }
    void sp;
  }
  function spark(p, I) {
    const N = 26, g = new THREE.BufferGeometry(), pp = new Float32Array(N * 3), vv = []; for (let k = 0; k < N; k++) { const d = new V3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); vv.push(d.multiplyScalar(14 + Math.random() * 26)); pp[k * 3] = p.x; pp[k * 3 + 1] = p.y; pp[k * 3 + 2] = p.z; }
    g.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: X.glowTex, color: 0xfff1c0, size: 1.1, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); pts.frustumCulled = false;
    const gl = glowSprite(0xffffff, 10, 1); gl.position.copy(p);
    X.scene.add(pts, gl); fx.push({ t: 0, D: 0.6, pts, vv, gl, p: p.clone() });
    if (I.ring) { const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.15, 6, 64), new THREE.MeshBasicMaterial({ color: 0x9ff3ff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false })); ring.position.copy(p); ring.rotation.x = Math.PI / 2; X.scene.add(ring); fx.push({ t: 0, D: 0.5, ring }); }
  }
  function stepFx(dt) {
    fx = fx.filter((f) => {
      f.t += dt; const k = f.t / f.D;
      if (f.pts) { const P = f.pts.geometry.attributes.position.array; f.vv.forEach((v, n) => { v.multiplyScalar(Math.exp(-4 * dt)); P[n * 3] += v.x * dt; P[n * 3 + 1] += v.y * dt; P[n * 3 + 2] += v.z * dt; }); f.pts.geometry.attributes.position.needsUpdate = true; f.pts.material.opacity = 1 - k; f.gl.material.opacity = Math.max(0, 1 - k * 3); f.gl.scale.setScalar(10 + 20 * k); }
      if (f.ring) { f.ring.scale.setScalar(1 + 20 * k); f.ring.material.opacity = 1 - k; }
      if (k >= 1) { [f.pts, f.gl, f.ring].forEach((o) => { if (!o) return; X.scene.remove(o); if (o.geometry) o.geometry.dispose(); o.material.dispose(); }); return false; }
      return true;
    });
  }

  // ---------- Nitro-Spur ----------
  function makeTrail(col) {
    const N = 28, g = new THREE.BufferGeometry(), P = new Float32Array(N * 3), A2 = new Float32Array(N);
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aA', new THREE.BufferAttribute(A2, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new THREE.Color(col) }, uMap: { value: X.glowTex } },
      vertexShader: 'attribute float aA; varying float vA; void main(){ vA=aA; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=clamp(90.0*aA/max(-mv.z,0.5),1.0,70.0); gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'uniform vec3 uC; uniform sampler2D uMap; varying float vA; void main(){ vec4 t=texture2D(uMap,gl_PointCoord); gl_FragColor=vec4(mix(uC,vec3(1.0),0.35*vA)*t.rgb, t.a*vA); }' });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 4; X.scene.add(pts);
    return { pts, P, A: A2, N, i: 0, acc: 0 };
  }
  function stepTrail(e, dt) {
    if (!e.trail) e.trail = makeTrail(e.me ? '#ffb35c' : e.col);
    const tr = e.trail, on = e.nitroOn || e.dashT > 0 || (e.stun > 0 && e.v.length() > 40);
    tr.acc += dt; if (on && tr.acc > 0.016) { tr.acc = 0; const k = tr.i % tr.N; tr.P[k * 3] = e.p.x; tr.P[k * 3 + 1] = e.p.y - 0.3; tr.P[k * 3 + 2] = e.p.z; tr.A[k] = e.dashT > 0 ? 1.4 : 1; tr.i++; tr.pts.geometry.attributes.position.needsUpdate = true; }
    for (let k = 0; k < tr.N; k++) tr.A[k] *= Math.exp(-5 * dt);
    tr.pts.geometry.attributes.aA.needsUpdate = true; tr.pts.visible = shown;
  }

  // ---------- Ziel-Anzeige fürs Rammen: Strahl in Flugrichtung, rot wenn ein Gegner im Ramm-Weg ist ----------
  let aim = null;
  function makeAim() {
    const L = 34, g = new THREE.PlaneGeometry(1.1, L, 1, 1); g.rotateX(-Math.PI / 2); g.translate(0, 0, -L / 2 - 1.6);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(0x5fe0ff) }, uA: { value: 0.5 }, uT: { value: 0 } },
      vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 uC; uniform float uA,uT; varying vec2 vU; void main(){ float edge=1.0-abs(vU.x*2.0-1.0); float dash=step(0.45,fract(vU.y*9.0+uT*1.5)); float fade=smoothstep(0.0,0.25,vU.y)*smoothstep(1.0,0.75,vU.y); gl_FragColor=vec4(uC, uA*fade*(0.25+0.75*dash)*smoothstep(0.0,0.5,edge)); }' });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 3; X.scene.add(mesh); return { mesh, L };
  }
  function stepAim(t) {
    if (!aim) aim = makeAim(); const f = X.fwd(me.yaw, tmp);
    let tgt = null; for (const b of bots) { if (Math.abs(b.p.y - me.p.y) > 5 || b.inv > 0) continue; const rel = tmp2.copy(b.p).sub(me.p); const along = rel.x * f.x + rel.z * f.z; if (along < 0 || along > aim.L + 2) continue; const lat = Math.abs(rel.x * f.z - rel.z * f.x); if (lat < T.hitR) { if (!tgt || along < tgt.a) tgt = { b, a: along }; } }
    const ready = me.dashCd <= 0 && me.stun <= 0 && !me.chan;
    aim.mesh.visible = shown && me.stun <= 0 && X.mapK < 0.5; aim.mesh.position.copy(me.p); aim.mesh.position.y -= 0.35; aim.mesh.rotation.set(0, me.yaw, 0);
    const u = aim.mesh.material.uniforms; u.uT.value = t; u.uC.value.setHex(tgt ? (ready ? 0xff3d5a : 0xff9a5c) : 0x5fe0ff); u.uA.value = tgt ? 0.95 : 0.35;
    for (const b of bots) if (b.el) b.el.classList.toggle('lock', !!tgt && tgt.b === b);
    const at = host && $('#pvAim', host); if (at) { at.hidden = !(tgt && ready); }
  }

  // ---------- Kisten ----------
  function spawnCrate(kind, p, v, k, n) {
    if (!crateGeo) crateGeo = new THREE.BoxGeometry(1.1, 1.1, 1.1);
    const key = kind === 'key', col = key ? '#ffffff' : RAR_COLOR[kind];
    const m = new THREE.Mesh(crateGeo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.1, emissive: new THREE.Color(key ? '#ff3030' : col), emissiveIntensity: key ? 0.55 : 0.35, flatShading: true }));
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(crateGeo), new THREE.LineBasicMaterial({ color: key ? 0xff2a2a : 0xffffff, transparent: true, opacity: key ? 1 : 0.55 })); m.add(edge);
    const gl = glowSprite(new THREE.Color(key ? '#ff4a4a' : col), 4.2, 0.6);
    const a = (k / Math.max(1, n)) * 6.283 + Math.random() * 0.6, d = new V3(Math.cos(a), 0, Math.sin(a));
    const c = { kind, p: p.clone(), v: d.multiplyScalar(10 + Math.random() * 8).addScaledVector(tmp2.copy(v).setY(0), 0.25), m, gl, t: 0, rs: new V3(Math.random(), Math.random(), Math.random()).multiplyScalar(2) };
    m.position.copy(c.p); gl.position.copy(c.p); X.scene.add(m, gl); crates.push(c);
  }
  function stepCrates(dt) {
    const life = R().CRATE_LIFE_S;
    crates = crates.filter((c) => {
      c.t += dt; c.v.multiplyScalar(Math.exp(-2.2 * dt)); c.p.addScaledVector(c.v, dt);
      c.m.position.copy(c.p); c.m.position.y += Math.sin(c.t * 2 + c.rs.x * 3) * 0.25; c.m.rotation.x += c.rs.x * dt; c.m.rotation.y += c.rs.y * dt;
      c.gl.position.copy(c.m.position); const blink = c.t > life - 10 ? (Math.sin(c.t * 14) > 0 ? 1 : 0.25) : 1; c.gl.material.opacity = (0.45 + 0.2 * Math.sin(c.t * 4)) * blink; c.m.visible = blink > 0.5 || c.t < life - 10;
      let gone = c.t > life;
      if (!gone && c.t > T.pickDelay) for (const e of all()) {
        if (e.stun > 0 || e.p.distanceTo(c.p) > T.pickR) continue;
        if (e.me) { if (Game.pvpPick(c.kind)) { A.pick(c.kind === 'key' ? 'mythic' : c.kind); renderCargo(true); flyChest(c.kind); gone = true; break; } else if (!c.full) { c.full = true; UI.toast('Cargo hold full', 'err'); } }
        else if (e.cargo.length < e.cap) { e.cargo.push(c.kind); gone = true; break; }
      }
      if (gone) { X.scene.remove(c.m, c.gl); c.m.material.dispose(); c.m.children[0].geometry.dispose(); c.m.children[0].material.dispose(); c.gl.material.dispose(); }
      return !gone;
    });
  }

  // ---------- NPC-Steuerung ----------
  const lootableFor = (b, i) => { const inf = X.infoOf(i); if (inf.burned || !RORD.includes(inf.rarity) || i === b.home) return false; const t = b.cd.get(i); return !t || performance.now() - t > R().LOOT_CD_MIN * 60e3; };
  function botThink(b) {
    const mood = MOODS[cfg.mood] || MOODS[1], dMe = b.p.distanceTo(me.p);
    b.target = null; b.goal = null; b.boost = false; b.state = 'roam';
    // 1. Mit Beute fliehen, wenn der Spieler nahe ist
    if (b.cargo.length && dMe < 55 && me.stun <= 0 && mood.id !== 'aggr') { b.state = 'flee'; b.lane = me.lane === 1 ? (Math.random() < 0.5 ? 0 : 2) : 1; b.goal = b.p.clone().add(tmp.copy(b.p).sub(me.p).setY(0).normalize().multiplyScalar(80)); b.boost = dMe < 35; return; }
    // 2. Genug Beute: nach Hause und einlagern
    if (b.cargo.length >= Math.min(b.cap, b.want) && b.home != null) { b.state = 'home'; b.lane = 2; b.goal = hoverAt(b.home); b.boost = dMe < 70; return; }
    // 3. Jagen: Ziel mit Ladung in Reichweite (Spieler bevorzugt)
    if (mood.hunt && b.cargo.length < b.cap && !(b.huntCd > 0)) {
      let best = null, bs = 0;
      for (const o of all()) { if (o === b || !o.cargo.length || o.inv > 0 || (!o.me && o.cargo.length < 2)) continue; const d = o.p.distanceTo(b.p); if (d > mood.hunt) continue; const s = (o.cargo.length + 1) * (o.me ? 2 : 1) / (d + 20); if (s > bs) { bs = s; best = o; } }
      if (best) { b.state = 'hunt'; b.target = best; b.lane = best.me ? best.lane : best.lane != null ? best.lane : 1; return; }
    }
    // 3. Kisten einsammeln
    if (b.cargo.length < b.cap) { let bc = null, bd = 170; for (const c of crates) { const d = c.p.distanceTo(b.p); if (d < bd) { bd = d; bc = c; } } if (bc) { b.state = 'crate'; b.goal = bc.p; b.boost = bd > 40; return; } }
    // 5. Planeten looten
    if (b.cargo.length < b.cap) {
      let bi = null, bd = 1e9; for (const i of X.near(b.p.x, b.p.z, 300)) { if (!lootableFor(b, i)) continue; const d = X.pAt(i, tmp).distanceTo(b.p) + (X.own.has(i) ? -40 : 0); if (d < bd) { bd = d; bi = i; } }
      if (bi != null) { b.state = 'loot'; b.lane = 2; b.li = bi; b.goal = hoverAt(bi); return; }
    }
    b.goal = me.p.clone().add(new V3(Math.sin(b.k * 7.3) * 120, 0, Math.cos(b.k * 5.1) * 120));
  }
  function stepBot(b, dt) {
    if (b.ctCd <= 0 && b.stun <= 0) for (const o of all()) { if (o === b || o.dashT <= 0) continue; const d = o.p.distanceTo(b.p); if (d < 14 && Math.abs(o.p.y - b.p.y) < 5) { if (!b.ctRoll) { b.ctRoll = 1; if (Math.random() < [0.15, 0.3, 0.45][cfg.mood] && counter(b)) break; } } }
    if (b.dashT <= 0 && !all().some((o) => o.dashT > 0)) b.ctRoll = 0;
    // Jagd nicht endlos: nach 7 s aufgeben, 12 s Pause
    if (b.state === 'hunt') { b.huntT = (b.huntT || 0) + dt; if (b.huntT > 7) { b.huntT = 0; b.huntCd = 12; b.think = 0; } } else b.huntT = 0; if (b.huntCd > 0) b.huntCd -= dt;
    b.think -= dt; if (b.think <= 0 && !b.chan) { b.think = 0.25 + Math.random() * 0.15; botThink(b); }
    const f = X.fwd(b.yaw, tmp2);
    if (b.stun > 0) { b.v.multiplyScalar(Math.exp(-0.55 * dt)); }
    else if (b.chan) { b.v.multiplyScalar(Math.exp(-6 * dt)); b.p.lerp(b.chan.at, 1 - Math.exp(-dt * 4)); }
    else {
      let goal = b.goal;
      if (b.state === 'hunt' && b.target) { const tg = b.target; goal = tmp3.copy(tg.p).addScaledVector(tg.v, Math.min(0.6, tg.p.distanceTo(b.p) / 120)); const d = tg.p.distanceTo(b.p); b.boost = d > 45; const aim = Math.atan2(-(goal.x - b.p.x), -(goal.z - b.p.z)); let da = aim - b.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); if (d < 24 && Math.abs(da) < 0.28 && Math.abs(tg.p.y - b.p.y) < 5 && b.dashCd <= 0 && tg.inv <= 0) dash(b); }
      if (goal) {
        const to = tmp.copy(goal).sub(b.p), d = to.length();
        const aim = Math.atan2(-to.x, -to.z); let da = aim - b.yaw; da = Math.atan2(Math.sin(da), Math.cos(da));
        const want = clamp(da * 3, -2, 2); b.yawRate += (want - b.yawRate) * Math.min(1, dt * 8); b.yaw += b.yawRate * dt;
        const nit = b.boost && b.nitro > 0.2 && Math.abs(da) < 0.4 && d > 30; b.nitroOn = nit;
        const top = nit ? 135 : (MOODS[cfg.mood] || MOODS[1]).id === 'calm' ? 32 : 40, arrive = b.state === 'loot' || b.state === 'home' ? Math.min(1, d / 30) : 1;
        const tgt = top * arrive * Math.max(0, Math.cos(da));
        const fw = b.v.dot(f), lat = tmp3.copy(b.v).addScaledVector(f, -fw); lat.y = 0; b.v.addScaledVector(lat, -(1 - Math.exp(-4 * dt)));
        if (b.dashT <= 0) b.v.addScaledVector(f, (tgt - fw) * (1 - Math.exp(-(nit ? 6 : 3) * dt)));
        // Ankunft: Looten / Einlagern starten
        if (b.state === 'loot' && d < 3.5 && lootableFor(b, b.li)) startChan(b, 'loot', b.li);
        if (b.state === 'home' && d < 3.5) startChan(b, 'bank', b.home);
      }
      // Planeten ausweichen
      for (const i of X.near(b.p.x, b.p.z, 24)) { const c = X.pAt(i, tmp); const off = tmp3.copy(b.p).sub(c), dd = off.length(); if (dd < 10 && dd > 0.01 && !(b.chan)) b.v.addScaledVector(off.normalize(), (10 - dd) * 14 * dt); }
    }
    if (!b.chan) b.v.y += ((LANES[b.lane] - b.p.y) * 5 - b.v.y) * Math.min(1, dt * (b.stun > 0 ? 2 : 6));
    if (b.nitroOn && b.stun <= 0) b.nitro = Math.max(0, b.nitro - dt / R().NITRO_S); else b.nitro = Math.min(1, b.nitro + dt / R().NITRO_REFILL_S);
    b.p.addScaledVector(b.v, dt);
    collidePlanets(b);
    // zu weit weg? hinter dem Spieler neu auftauchen
    if (b.p.distanceTo(me.p) > 900 && !b.chan) { const a = X.ship.yaw + (Math.random() - 0.5) * 1.5; b.p.set(me.p.x + Math.sin(a) * 380, me.p.y, me.p.z + Math.cos(a) * 380); b.v.set(0, 0, 0); b.cargo.length = 0; }
    clampBounds(b);
    // zeichnen
    const sp = b.v.length(); b.bank += (clamp(-b.yawRate * 0.22, -0.6, 0.6) - b.bank) * Math.min(1, dt * 6);
    b.g.position.copy(b.p); b.g.position.y += Math.sin(performance.now() / 600 + b.k) * 0.06;
    b.g.rotation.set(0, b.yaw + b.spin, 0); b.g.rotateZ(b.bank); b.g.rotateX(clamp(-b.v.dot(f) / 220, -0.28, 0.2));
    const sq = b.squash || 0, wb = b.wob ? Math.sin(performance.now() / 45) * b.wob * 0.25 : 0; b.g.scale.set(1 - sq * 0.35 + wb, 1 - sq * 0.35 - wb, 1 + sq * 0.9 + wb);
    X.kit.updatePlanet(b.g.userData.u, curT);
    b.glow.material.opacity = 0.35 + Math.min(0.5, sp / 120) + (b.nitroOn ? 0.4 : 0);
  }
  function collidePlanets(e) {
    for (const i of X.near(e.p.x, e.p.z, 20)) {
      const c = X.pAt(i, tmp); if (X.burned.has(i)) continue; const d = e.p.distanceTo(c), min = 6.6; if (d >= min) continue;
      const nrm = tmp3.copy(e.p).sub(c).normalize(); e.p.copy(c).addScaledVector(nrm, min); const vn = e.v.dot(nrm); if (vn < 0) e.v.addScaledVector(nrm, -vn * (e.stun > 0 ? 1 + (e.bounce || 1.2) * 0.6 : 1.15));
    }
  }
  function clampBounds(e) { if (Math.abs(e.p.y) > LIM.y - 4) { e.p.y = Math.sign(e.p.y) * (LIM.y - 4); e.v.y *= -0.4; } const rr = Math.hypot(e.p.x, e.p.z), rl = X.rLim || 1e9; if (rr > rl) { e.p.x *= rl / rr; e.p.z *= rl / rr; e.v.x *= -0.4; e.v.z *= -0.4; } }

  // ---------- Schiff gegen Schiff ----------
  function collideShips() {
    const L = all();
    for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) {
      const A0 = L[a], B0 = L[b], d = A0.p.distanceTo(B0.p), dh = Math.hypot(A0.p.x - B0.p.x, A0.p.z - B0.p.z), sameLane = Math.abs(A0.p.y - B0.p.y) < 6;
      if (d > T.hitR + 2) continue;
      const aRam = A0.dashT > 0 && B0.inv <= 0, bRam = B0.dashT > 0 && A0.inv <= 0;
      if ((aRam || bRam) && sameLane && dh < T.hitR) { if (aRam && bRam) { if (A0.v.length() >= B0.v.length()) ram(A0, B0); else ram(B0, A0); } else if (aRam) ram(A0, B0); else ram(B0, A0); continue; }
      if (d < T.body * 2) { // weicher Abprall ohne Beuteverlust
        const n = tmp.copy(B0.p).sub(A0.p); if (n.lengthSq() < 1e-4) n.set(1, 0, 0); n.normalize();
        const push = (T.body * 2 - d) / 2; A0.p.addScaledVector(n, -push); B0.p.addScaledVector(n, push);
        const rv = tmp2.copy(B0.v).sub(A0.v).dot(n); if (rv < 0) { A0.v.addScaledVector(n, rv * 0.9); B0.v.addScaledVector(n, -rv * 0.9); if ((A0.me || B0.me) && rv < -8) { A.bump(Math.min(1, -rv / 60)); shake(Math.min(0.3, -rv / 200)); } }
      }
    }
  }

  // ---------- Eingabe (Tastatur + Controller) ----------
  const pad = { turn: 0, thrust: 0, up: 0, nitro: false }, padPrev = {};
  function pollPad() {
    pad.turn = pad.thrust = pad.up = 0; pad.nitro = false;
    const g = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null; if (!g) return;
    const dz = (v) => Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82;
    pad.turn = -dz(g.axes[0] || 0); pad.thrust = -dz(g.axes[1] || 0);
    const bt = (i) => g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.5);
    pad.nitro = bt(7) || bt(10);
    const rx = dz(g.axes[2] || 0), ry = dz(g.axes[3] || 0); if (rx || ry) X.camOrbit(rx * 0.05, ry * 0.035);
    const edge = (i) => { const on = bt(i), was = padPrev[i]; padPrev[i] = on; return on && !was; };
    const near = X.nearest && X.nearest.d < X.ENTER ? X.nearest.i : null;
    if (pickOpen) { if (edge(12)) { pickSel = Math.max(0, pickSel - 1); renderPick(); } if (edge(13)) { pickSel = Math.min(pickList.length - 1, pickSel + 1); renderPick(); } if (edge(2) || edge(0)) pickGo(pickSel); if (edge(1)) pickToggle(false); return; }
    if (edge(6)) key('KeyR', near); if (edge(5)) key('Space', near); if (edge(4)) key('KeyC', near); if (edge(0)) key('KeyF', near); if (edge(2)) key('KeyQ', near); if (edge(3)) X.enterNearest(); if (edge(12)) key('KeyT', near); if (edge(8)) X.toggleMap(); if (edge(13)) key('KeyB', near);
  }
  function pre(dt) {
    pollPad();
    const k = X.keys, typing = X.typing() || !!$('#modal') || bpOpen;
    me.dashCd = Math.max(0, me.dashCd - dt); me.dashT = Math.max(0, me.dashT - dt); me.inv = Math.max(0, me.inv - dt);
    if (me.stun > 0) { me.stun -= dt; X.ship.spin = (X.ship.spin || 0) + me.spinV * dt; me.spinV *= Math.exp(-1.2 * dt); if (me.stun <= 0) { me.stun = 0; } }
    else X.ship.spin = (X.ship.spin || 0) * Math.exp(-8 * dt);
    me.squash = Math.max(0, (me.squash || 0) - dt * 4); X.ship.squash = me.squash + (me.wob ? Math.sin(performance.now() / 45) * me.wob * 0.25 : 0); me.wob = Math.max(0, me.wob - dt * 1.2);
    // Kanal abbrechen durch eigenes Steuern
    if (me.chan && !typing) { const mv = k.KeyW || k.KeyS || k.ArrowUp || k.ArrowDown || Math.abs(pad.thrust) > 0.5; if (mv && me.chan.t > 0.15) { const kd = me.chan.kind; endChan(me, true); A.cancel(); UI.toast(kd === 'loot' ? 'Looting cancelled' : kd === 'bank' ? 'Storing cancelled' : 'Wormhole cancelled', ''); } }
    if (me.chan && me.chan.kind !== 'hole' && me.chan.i != null && X.pAt(me.chan.i, tmp).distanceTo(me.p) > X.ENTER + 6) endChan(me, true);
    // Nitro: ~3 s, füllt sich wieder; leer = kurze Sperre bis 25 %
    const want = !typing && !me.chan && me.stun <= 0 && (k.ShiftLeft || k.ShiftRight || pad.nitro) && X.mapK < 0.5;
    const was = me.nitroOn;
    me.nitroOn = want && me.nitro > 0 && !me.nitroLock;
    if (me.nitroOn) { me.nitro = Math.max(0, me.nitro - dt / R().NITRO_S); if (me.nitro <= 0) { me.nitroLock = 1; A.nitroOut(); nitroEmptyFx(); } }
    else { me.nitro = Math.min(1, me.nitro + dt / R().NITRO_REFILL_S); if (me.nitroLock && me.nitro >= 0.25) me.nitroLock = 0; }
    // kein Start-Schub mehr: Shift-Spammen darf nicht schneller machen als Halten (Nicolas 06.12.)
    if (me.nitroOn && !was && performance.now() - (me.nitroOffAt || 0) > 300) { A.nitroOn(); shake(0.12); }
    if (!me.nitroOn && was) me.nitroOffAt = performance.now();
    return { laneY: LANES[me.lane], stun: me.stun > 0, nitro: me.nitroOn, pad, hold: !!me.chan, holdAt: me.chan ? me.chan.at : null };
  }
  function action(i) {
    if (me.chan) { const kd = me.chan.kind; endChan(me, true); A.cancel(); UI.toast(kd === 'loot' ? 'Looting cancelled' : kd === 'bank' ? 'Storing cancelled' : 'Wormhole cancelled', ''); return; }
    if (i == null) { UI.toast('Fly close to a planet first.', 'err'); return; }
    if (me.stun > 0) return;
    const inf = X.infoOf(i);
    if (inf.own) {
      if (!RORD.includes(inf.rarity)) { UI.toast('Store your cargo at one of your planets (not a star).', 'err'); return; }
      if (!me.cargo.length) { UI.toast('Your cargo hold is empty. Loot other players\' planets first.', 'err'); return; }
      startChan(me, 'bank', i); return;
    }
    if (inf.burned || Gfx.isStar(inf.rarity)) { UI.toast('There is nothing to loot here.', 'err'); return; }
    if (me.lane !== 2) { UI.toast('Loot from above: press Space until you fly above the planets.', 'err'); pulse('#pvLane'); return; }
    const cd = Game.lootCd(i); if (cd > 0) { UI.toast('This planet recharges in ' + fmtCd(cd) + '.', 'err'); return; }
    if (me.cargo.length >= me.cap) { UI.toast('Cargo hold full. Store it at one of your planets.', 'err'); pulse('#pvCargo'); return; }
    startChan(me, 'loot', i);
  }
  function key(code, i) {
    if (code === 'Space' || code === 'KeyC' || code === 'ControlLeft') { setLane(me.lane + (code === 'Space' ? 1 : -1)); return true; }
    if (code === 'KeyQ') { action(i); return true; }
    if (code === 'KeyR') { if (!counter(me)) pulse('#pvCt'); return true; }
    if (code === 'KeyF') { if (!dash(me)) { if (me.dashCd > 0) pulse('#pvRam'); } return true; }
    if (code === 'KeyT') { hole(); return true; }
    if (code === 'KeyB') { bpToggle(); return true; }
    if (code === 'KeyP') { cfg.imp = (cfg.imp + 1) % IMPACTS.length; saveCfg(); renderTest(); UI.toast('Impact: ' + IMP().name + ' · ' + IMP().d, 'ok'); return true; }
    if (code === 'Escape' && bpOpen) { bpToggle(false); return true; }
    return false;
  }
  function setLane(n) {
    n = clamp(n, 0, 2); if (n === me.lane) { pulse('#pvLane'); return; }
    if (me.chan && me.chan.kind === 'loot') { endChan(me, true); A.cancel(); }
    me.lane = n; A.dash(); X.stopCourse(); renderLane();
  }
  function renderLane() { const el = host && $('#pvLane', host); if (!el) return; el.querySelectorAll('[data-l]').forEach((x) => x.classList.toggle('on', +x.dataset.l === me.lane)); $('#pvLaneN', host).textContent = LANE_N[me.lane]; if (X.hud) $('#spPrompt', X.hud).dataset.k = ''; }
  function hole() {
    if (me.chan && me.chan.kind === 'hole') { endChan(me, true); A.cancel(); UI.toast('Wormhole cancelled', ''); return; }
    if (me.chan || me.stun > 0) return;
    if ((Game.S.bag.am || 0) < R().HOLE_AM) { UI.toast('A wormhole needs ' + R().HOLE_AM + ' Antimatter. You get 1 with every planet drop.', 'err'); return; }
    if (bestHome() == null) { UI.toast('You need a planet of your own to jump home.', 'err'); return; }
    pickToggle();
  }
  // Wurmloch-Ziel wählen (Nicolas 06.12.): Liste der eigenen Planeten, 1-9 / Pfeile + Enter / Klick, T oder Enter bestätigt
  let pickOpen = false, pickSel = 0, pickList = [], lastHole = null;
  function homes() {
    const L = []; for (const [gi, it] of X.own) if (RORD.includes(it.rarity)) L.push({ gi, it, d: X.pAt(gi, tmp).distanceTo(X.ship.p) });
    return L.sort((a, b) => RORD.indexOf(b.it.rarity) - RORD.indexOf(a.it.rarity) || a.d - b.d);
  }
  function pickToggle(on) {
    pickOpen = on == null ? !pickOpen : on; const el = host && $('#pvPick', host); if (!el) return; el.hidden = !pickOpen;
    if (!pickOpen) { Sfx.close && Sfx.close(); return; }
    pickList = homes(); pickSel = Math.max(0, pickList.findIndex((x) => x.gi === lastHole)); Sfx.open && Sfx.open(); renderPick();
  }
  function renderPick() {
    const el = host && $('#pvPick', host); if (!el) return; const am = Game.S.bag.am || 0;
    el.innerHTML = `<div class="pvh"><b>Wormhole to</b><span class="muted">costs ${R().HOLE_AM} Antimatter · you have ${am} · opening takes ${R().HOLE_S} s</span></div>
      <div class="pvlist">${pickList.slice(0, 9).map((x, n) => `<button class="pvrow ${n === pickSel ? 'on' : ''}" data-sp="pvpick" data-n="${n}" style="--rc:${RAR_COLOR[x.it.rarity]}"><kbd>${n + 1}</kbd><span class="pic">${Gfx.thumbImg(x.it)}</span><span class="tx"><b>${RAR_LABEL[x.it.rarity]} ${UI.ser(x.it.serial)}</b><small>${R().BANK_BONUS[x.it.rarity] ? '+' + Math.round(R().BANK_BONUS[x.it.rarity] * 100) + ' % bonus' : 'no bonus'} · ${UI.de(Math.round(x.d * 31))} km</small></span></button>`).join('')}</div>
      <div class="pvs">${kbd('1')}–${kbd('9')} or ${kbd('↑')}${kbd('↓')} + ${kbd('Enter')} · ${kbd('Esc')} close</div>`;
  }
  function pickGo(n) {
    const x = pickList[n]; if (!x) return; lastHole = x.gi; pickToggle(false);
    if (me.chan || me.stun > 0) return; if (startChan(me, 'hole', null)) me.chan.tg = x.gi;
  }
  addEventListener('keydown', (e) => {
    if (!pickOpen) return; const k = e.key; let used = true;
    if (/^[1-9]$/.test(k)) pickGo(+k - 1);
    else if (k === 'ArrowDown' || k === 'ArrowUp') { pickSel = clamp(pickSel + (k === 'ArrowDown' ? 1 : -1), 0, Math.min(8, pickList.length - 1)); Sfx.tick && Sfx.tick(); renderPick(); }
    else if (k === 'Enter' || e.code === 'KeyT' || e.code === 'KeyQ') { if (!e.repeat) pickGo(pickSel); }
    else if (k === 'Escape') pickToggle(false);
    else used = false;
    if (used) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  const fmtCd = (ms) => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  // ---------- HUD ----------
  const HTML = `
    <div class="pv-tags"></div>
    <div class="pv-vig" id="pvVig"></div>
    <div class="pv-edge" id="pvEdge" hidden>Edge of the play area</div>
    <div class="pv-banners" id="pvBan"></div>
    <div class="pv-chan" id="pvChan" hidden></div>
    <div class="pv-cargo" id="pvCargo"></div>
    <div class="pv-meter" id="pvMeter">
      <div class="pv-nitro" id="pvNitro"><span class="pvlb">Nitro ${kbd('Shift')}</span><span class="pvbar"><i id="pvNitroBar"></i></span></div>
      <button class="pv-ram" id="pvRam" data-sp="pvram"><span class="pvlb">Ram ${kbd('F')}</span><span class="pvbar"><i id="pvRamBar"></i></span></button>
      <button class="pv-ct" id="pvCt" data-sp="pvct"><span class="pvlb">Counter ${kbd('R')}</span><span class="pvbar"><i id="pvCtBar"></i></span></button>
      <div class="pv-lane" id="pvLane"><span class="pvlb">Height ${kbd('Space')}${kbd('C')}</span><span class="pvlanes"><i data-l="2"></i><i data-l="1"></i><i data-l="0"></i><b id="pvLaneN"></b></span></div>
      <button class="pv-hole" id="pvHole" data-sp="pvhole"><span class="pvlb">Wormhole ${kbd('T')}</span><span class="pvam" id="pvAm"></span></button>
    </div>
    <div class="pv-test" id="pvTest"></div>
    <div class="pv-bp" id="pvBp" hidden></div>
    <div class="pv-pick" id="pvPick" hidden></div>
    <div class="pv-aimtag" id="pvAim" hidden>In range · F</div>`;
  function mount(el) {
    host = el; if (!host) return; host.innerHTML = HTML; mounted = true;
    if (!bounds) bounds = makeBounds(); if (!streaks) streaks = makeStreaks();
    for (const b of bots) $('.pv-tags', host).appendChild(b.el);
    syncBots(); renderCargo(); renderTest(); renderChan(); renderRam(); renderLane();
  }
  function unmount() { if (me.chan) endChan(me, true); mounted = false; host = null; bpOpen = false; pickOpen = false; }
  function show(on) { shown = on; if (host) host.hidden = !on; for (const b of bots) b.g.visible = on; for (const c of crates) { c.m.visible = on; c.gl.visible = on; } }
  function renderCargo(pop) {
    const el = host && $('#pvCargo', host); if (!el) return; const P = Game.pvpS(), c = P.cargo, cap = P.cap;
    const cells = []; for (let i = 0; i < cap; i++) { const x = c[i]; cells.push(x ? `<i class="pv-cell ${x === 'key' ? 'key' : 'on'} ${pop && i === c.length - 1 ? 'pop' : ''}" style="--c:${x === 'key' ? '#fff' : RAR_COLOR[x]}"></i>` : '<i class="pv-cell"></i>'); }
    const full = c.length >= cap;
    el.className = 'pv-cargo' + (cap > 20 ? ' dense' : '') + (full ? ' full' : '');
    el.innerHTML = `<div class="pvh"><b>Cargo</b><span class="pvn">${c.length}/${cap}</span>${full ? '<span class="pvtag">Full</span>' : c.length ? '<span class="muted">store at your planet</span>' : '<span class="muted">empty</span>'}</div>
      <div class="pvcells">${cells.join('')}</div>
      <button class="btn sm" data-sp="pvcap" ${cap >= R().CARGO_MAX ? 'disabled' : ''}>+1 slot · ${R().CARGO_KEY} Key</button>`;
  }
  function renderCt() { const el = host && $('#pvCt', host); if (el) { el.classList.toggle('cd', me.ctCd > 0); el.classList.toggle('on', me.ctT > 0); } }
  function renderRam() { const el = host && $('#pvRam', host); if (el) el.classList.toggle('cd', me.dashCd > 0); }
  function renderChan() {
    const el = host && $('#pvChan', host); if (!el) return; const ch = me.chan; el.hidden = !ch; if (!ch) return;
    const inf = ch.i != null ? X.infoOf(ch.i) : null;
    const title = ch.kind === 'loot' ? `Looting ${UI.esc(inf.name)}` : ch.kind === 'bank' ? `Storing ${me.cargo.length} item${me.cargo.length === 1 ? '' : 's'} at ${UI.esc(inf.name)}` : 'Opening wormhole';
    const sub = ch.kind === 'hole' ? 'Getting rammed now costs your whole cargo' : 'You can be rammed while this runs';
    el.className = 'pv-chan ' + ch.kind;
    el.innerHTML = `<div class="pvt"><b>${title}</b><span id="pvChanT"></span></div><div class="pvbar"><i id="pvChanBar"></i></div><div class="pvs">${sub} · ${kbd('W')} or ${kbd(ch.kind === 'hole' ? 'T' : 'Q')} cancels</div>`;
  }
  function renderTest() {
    const el = host && $('#pvTest', host); if (!el) return; const I = IMP();
    el.innerHTML = `<div class="pvh">PvP test</div>
      <div class="pvr"><span>Impact ${kbd('P')}</span><div class="pvseg"><button class="btn sm" data-sp="pvimp" data-d="-1">‹</button><b title="${UI.esc(I.d)}">${I.name}</b><button class="btn sm" data-sp="pvimp" data-d="1">›</button></div></div>
      <div class="pvr"><span>Rival UFOs</span><div class="pvseg"><button class="btn sm" data-sp="pvbots" data-d="-1">−</button><b>${cfg.bots}</b><button class="btn sm" data-sp="pvbots" data-d="1">+</button></div></div>
      <div class="pvr"><span>Rivals</span><div class="pvseg3">${MOODS.map((m, i) => `<button class="btn sm ${cfg.mood === i ? 'on' : ''}" data-sp="pvmood" data-i="${i}">${m.name}</button>`).join('')}</div></div>
      <div class="pvr"><span>Camera shake</span><div class="pvseg3"><button class="btn sm ${cfg.shake ? '' : 'on'}" data-sp="pvshake" data-v="0">Off</button><button class="btn sm ${cfg.shake ? 'on' : ''}" data-sp="pvshake" data-v="1">On</button></div></div>
      <div class="pvr"><button class="btn sm" data-sp="pvbp">Blueprints ${kbd('B')} <span class="muted">${(Game.S.bp || []).length}</span></button><button class="btn sm" data-sp="pvfill">Fill cargo</button></div>`;
  }
  function click(a, b) {
    if (a === 'pvram') dash(me);
    if (a === 'pvct') { if (!counter(me)) pulse('#pvCt'); }
    if (a === 'pvhole') hole();
    if (a === 'pvimp') { cfg.imp = (cfg.imp + IMPACTS.length + (+b.dataset.d)) % IMPACTS.length; saveCfg(); renderTest(); UI.toast('Impact: ' + IMP().name + ' · ' + IMP().d, 'ok'); }
    if (a === 'pvbots') { cfg.bots = clamp(cfg.bots + (+b.dataset.d), 0, 8); saveCfg(); syncBots(); renderTest(); }
    if (a === 'pvmood') { cfg.mood = +b.dataset.i; saveCfg(); renderTest(); }
    if (a === 'pvshake') { cfg.shake = +b.dataset.v; saveCfg(); renderTest(); }
    if (a === 'pvpick') pickGo(+b.dataset.n);
    if (a === 'pvbp') bpToggle();
    if (a === 'pvbpx') bpToggle(false);
    if (a === 'pvfill') { const P = Game.pvpS(); while (P.cargo.length < P.cap) P.cargo.push(RORD[Math.min(4, Math.floor(Math.random() * Math.random() * 5))]); Game.save(true); renderCargo(true); UI.toast('Test: cargo filled', 'ok'); }
    if (a === 'pvcap') {
      const P = Game.pvpS(); if (P.cap >= R().CARGO_MAX) return;
      if ((Game.S.bag.key || 0) < R().CARGO_KEY) { UI.toast('You need ' + R().CARGO_KEY + ' Key. Keys come from Signal Cards, burning and (rarely) looting.', 'err'); return; }
      UI.confirmBox('Expand cargo hold?', `Spend <b>${R().CARGO_KEY} Key</b> for 1 more cargo slot (${P.cap} → ${P.cap + 1}, maximum ${R().CARGO_MAX}). You have ${Game.S.bag.key} Key${Game.S.bag.key === 1 ? '' : 's'}.`, 'Yes, expand', 'primary', () => { const r = Game.cargoUp(); if (!r.ok) UI.toast(r.msg, 'err'); else { Sfx.unlock(); UI.toast('Cargo hold: ' + r.cap + ' slots', 'ok'); renderCargo(); } });
    }
  }
  function banner(kind, title, text, extra) {
    if (!host) return; const box = $('#pvBan', host); const el = document.createElement('div'); el.className = 'pv-ban ' + kind;
    el.innerHTML = `<b>${UI.esc(title)}</b>${text ? `<span>${text}</span>` : ''}${extra || ''}`; box.prepend(el);
    while (box.children.length > 3) box.lastChild.remove();
    requestAnimationFrame(() => el.classList.add('in'));
    setTimeout(() => { el.classList.remove('in'); el.classList.add('out'); setTimeout(() => el.remove(), 160); }, kind === 'bank' ? 3600 : 2600);
  }
  function flash(col, a) { const v = host && $('#pvVig', host); if (!v) return; v.style.setProperty('--c', col); v.style.transition = 'none'; v.style.opacity = a; requestAnimationFrame(() => { v.style.transition = 'opacity .5s cubic-bezier(.2,.7,.3,1)'; v.style.opacity = 0; }); }
  function pulse(sel) { const el = host && $(sel, host); if (!el) return; el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope'); Sfx.error(); }
  function nitroEmptyFx() { const el = host && $('#pvNitro', host); if (el) { el.classList.remove('empty'); void el.offsetWidth; el.classList.add('empty'); } }
  function flyChest(kind) {
    if (!host) return; const tg = $('#pvCargo .pvcells', host); if (!tg) return;
    const el = document.createElement('i'); el.className = 'pv-fly'; el.style.setProperty('--c', kind === 'key' ? '#fff' : RAR_COLOR[kind]);
    const hr = host.getBoundingClientRect(), r = tg.getBoundingClientRect(); el.style.left = hr.width / 2 + 'px'; el.style.top = hr.height * 0.45 + 'px'; host.appendChild(el);
    requestAnimationFrame(() => { el.style.transform = `translate(${r.left - hr.left + 20 - hr.width / 2}px,${r.top - hr.top + 10 - hr.height * 0.45}px) scale(.5)`; el.style.opacity = 0.2; });
    setTimeout(() => el.remove(), 520);
  }
  function promptBits(i, inf) {
    if (inf.own) {
      if (!RORD.includes(inf.rarity)) return { k: 'star', html: '' };
      const n = me.cargo.length, rate = R().BANK_BONUS[inf.rarity] || 0;
      return n ? { k: 'bank' + n, html: `<button class="sp-enter pv-bankb" data-sp="bank">${kbd('Q')} Store cargo · ${R().BANK_S} s${rate ? ` <small>+${Math.round(rate * 100)} % bonus</small>` : ''}</button>` } : { k: 'bank0', html: '<span class="sp-done">Cargo empty</span>' };
    }
    if (inf.burned || Gfx.isStar(inf.rarity)) return { k: 'none', html: '' };
    const cd = Game.lootCd(i);
    if (cd > 0) return { k: 'cd', html: `<span class="sp-done">Recharging <b data-cd="${i}">${fmtCd(cd)}</b></span>`, live: (pr) => { const b = pr.querySelector('[data-cd]'); if (b) { const c2 = Game.lootCd(i); if (c2 <= 0) pr.dataset.k = ''; else b.textContent = fmtCd(c2); } } };
    if (me.cargo.length >= me.cap) return { k: 'full', html: '<span class="sp-done">Cargo full · store it first</span>' };
    if (me.lane !== 2) return { k: 'lane' + me.lane, html: `<span class="sp-done">Fly above to loot · ${kbd('Space')}</span>` };
    return { k: 'loot', html: `<button class="sp-enter sp-suck" data-sp="suck">${kbd('Q')} Loot · 1 ${RAR_LABEL[inf.rarity]} chest</button>` };
  }
  // Namensschilder über den Rivalen
  function stepTags() {
    if (!host) return; const W2 = host.clientWidth, H2 = host.clientHeight;
    for (const b of bots) {
      tmp.copy(b.p); tmp.y += 2.6; const d = tmp.distanceTo(X.cam.position); tmp.project(X.cam);
      const vis = shown && tmp.z < 1 && Math.abs(tmp.x) < 1.1 && Math.abs(tmp.y) < 1.1 && (d < 420 || X.mapK > 0.5);
      b.el.hidden = !vis; if (!vis) continue;
      const key = b.cargo.join(',') + '|' + b.state + '|' + (b.stun > 0) + '|' + (b.chan ? b.chan.kind : '');
      if (b.el._k !== key) { b.el._k = key; b.el.innerHTML = `<div class="in"><b>${UI.esc(b.name)}</b>${b.cargo.length ? `<span class="cg">${b.cargo.slice(0, 8).map((x) => `<i style="--c:${x === 'key' ? '#fff' : RAR_COLOR[x]}"></i>`).join('')}${b.cargo.length > 8 ? '+' : ''}</span>` : ''}${b.stun > 0 ? '<em>stunned</em>' : b.chan ? `<em>${b.chan.kind === 'loot' ? 'looting' : 'storing'}</em>` : b.state === 'hunt' && b.target === me ? '<em class="hunt">hunting you</em>' : ''}</div>`; b.el.classList.toggle('hunt', b.state === 'hunt' && b.target === me); }
      b.el.style.transform = `translate(${((tmp.x + 1) / 2 * W2).toFixed(1)}px,${((1 - tmp.y) / 2 * H2).toFixed(1)}px) scale(${clamp(1.15 - d / 500, 0.7, 1).toFixed(2)})`;
    }
  }

  // ---------- Blaupausen-Inventar ----------
  addEventListener('keydown', (e) => { if (bpOpen && (e.key === 'Escape' || e.key === 'b' || e.key === 'B')) { e.preventDefault(); e.stopImmediatePropagation(); bpToggle(false); } }, true);
  let bpOpen = false, bpFilter = 'all';
  function bpToggle(on) {
    bpOpen = on == null ? !bpOpen : on; const el = host && $('#pvBp', host); if (!el) return; Sfx[bpOpen ? 'open' : 'close']();
    el.hidden = !bpOpen; if (bpOpen) renderBp();
  }
  function renderBp() {
    const el = host && $('#pvBp', host); if (!el) return; const L = Game.S.bp || [];
    const cnt = {}; L.forEach((b) => { cnt[b.rarity] = (cnt[b.rarity] || 0) + 1; });
    const ord = RAR_ORD2.filter((r) => cnt[r]); const list = (bpFilter === 'all' ? L : L.filter((b) => b.rarity === bpFilter)).slice().sort((a, b) => RAR_ORD2.indexOf(b.rarity) - RAR_ORD2.indexOf(a.rarity) || b.at - a.at).slice(0, 120);
    el.innerHTML = `<div class="pv-bpbox"><div class="pvh"><div><b>Blueprints</b><span class="muted">${L.length} total · 1 per planet drop · later for your backdrop and ability skins</span></div><button class="btn sm" data-sp="pvbpx">Close ${kbd('B')}</button></div>
      <div class="pvfl"><button class="btn sm ${bpFilter === 'all' ? 'on' : ''}" data-bpf="all">All ${L.length}</button>${ord.map((r) => `<button class="btn sm ${bpFilter === r ? 'on' : ''}" data-bpf="${r}" style="--rc:${RAR_COLOR[r]}"><i class="dot"></i>${RAR_LABEL[r]} ${cnt[r]}</button>`).join('')}</div>
      <div class="pvg">${list.map((b) => `<div class="bpc" style="--rc:${RAR_COLOR[b.rarity]}"><span class="pic">${Gfx.thumbImg({ t: 'planet', rarity: b.rarity, seed: b.seed, kv: b.kv })}</span><b>${RAR_LABEL[b.rarity]}</b><small>${UI.ser(b.serial)}</small></div>`).join('') || '<div class="muted" style="padding:16px">No blueprints yet. Every planet you get from a Signal Card adds one.</div>'}</div></div>`;
    el.onclick = (e) => { const f = e.target.closest('[data-bpf]'); if (f) { bpFilter = f.dataset.bpf; Sfx.tab(); renderBp(); } };
  }
  const RAR_ORD2 = ['common', 'rare', 'epic', 'legendary', 'mythic', 'sun', 'blackhole'];

  // ---------- Schleife ----------
  let hudT = 0, edgeY = 0, edgeR = 0;
  let curT = 0;
  function step(dt, t) {
    if (!mounted) return; curT = t;
    syncBots();
    if (me.chan) stepChan(me, dt);
    stepTrail(me, dt); stepAim(t); stepShield(me, dt);
    if (X.shipG) X.shipG.visible = !(me.inv > 0 && me.stun <= 0 && Math.sin(t * 38) < -0.2);
    for (const b of bots) {
      b.dashT = Math.max(0, b.dashT - dt); b.dashCd = Math.max(0, b.dashCd - dt); b.inv = Math.max(0, b.inv - dt); b.squash = Math.max(0, (b.squash || 0) - dt * 4); b.wob = Math.max(0, b.wob - dt * 1.2);
      if (b.stun > 0) { b.stun -= dt; b.spin += b.spinV * dt; b.spinV *= Math.exp(-1.2 * dt); } else b.spin *= Math.exp(-8 * dt);
      if (b.chan) stepChan(b, dt);
      stepBot(b, dt); stepTrail(b, dt); stepShield(b, dt);
    }
    if (me.stun > 0) collidePlanets(me);
    collideShips(); stepCrates(dt); stepFx(dt);
    // Grenzen anzeigen
    if (bounds) {
      const p = X.ship.p; [bounds.top, bounds.bot].forEach((m) => { m.position.x = p.x; m.position.z = p.z; m.material.uniforms.uP.value.copy(p); m.material.uniforms.uT.value = t; });
      bounds.top.material.uniforms.uK.value = p.y > 0 ? edgeY : 0; bounds.bot.material.uniforms.uK.value = p.y < 0 ? edgeY : 0; bounds.top.visible = p.y > 0 && edgeY > 0.01; bounds.bot.visible = p.y < 0 && edgeY > 0.01;
      const rl = X.rLim; bounds.wall.scale.set(rl, 1, rl); bounds.wall.material.uniforms.uP.value.copy(p); bounds.wall.material.uniforms.uT.value = t; bounds.wall.material.uniforms.uK.value = edgeR; bounds.wall.visible = edgeR > 0.01;
      const e = host && $('#pvEdge', host); if (e) e.hidden = Math.max(edgeY, edgeR) < 0.35;
    }
    // Tempo-Striche
    if (streaks) {
      const sp = X.ship.v.length(), k = clamp((sp - 60) / 90, 0, 1) * (1 - X.mapK); streaks.l.material.opacity += (k * 0.32 - streaks.l.material.opacity) * Math.min(1, dt * 6);
      streaks.l.visible = streaks.l.material.opacity > 0.01;
      if (streaks.l.visible) { const P = streaks.p; streaks.d.forEach((s, i) => { s.z += sp * s.s * dt * 0.9; if (s.z > 2) s.z -= 62; const L = 0.8 + sp * 0.014; P[i * 6] = s.x; P[i * 6 + 1] = s.y; P[i * 6 + 2] = s.z; P[i * 6 + 3] = s.x; P[i * 6 + 4] = s.y; P[i * 6 + 5] = s.z - L; }); streaks.l.geometry.attributes.position.needsUpdate = true; }
    }
    // HUD-Werte
    if (host) {
      const nb = $('#pvNitroBar', host); if (nb) { nb.style.transform = `scaleX(${me.nitro.toFixed(3)})`; const ne = $('#pvNitro', host); ne.classList.toggle('on', me.nitroOn); ne.classList.toggle('lock', !!me.nitroLock); }
      const cb = $('#pvCtBar', host); if (cb) { cb.style.transform = `scaleX(${(1 - me.ctCd / CT.cd).toFixed(3)})`; const ce = $('#pvCt', host); if (ce.classList.contains('cd') !== me.ctCd > 0 || ce.classList.contains('on') !== me.ctT > 0) renderCt(); }
      const rb = $('#pvRamBar', host); if (rb) { rb.style.transform = `scaleX(${(1 - me.dashCd / T.dashCd).toFixed(3)})`; const re = $('#pvRam', host); if (re.classList.contains('cd') !== me.dashCd > 0) renderRam(); }
      if (t - hudT > 0.25) { hudT = t; const am = $('#pvAm', host); if (am) { const n = Game.S.bag.am || 0; am.innerHTML = `<i class="amd"></i>${n} Antimatter`; $('#pvHole', host).classList.toggle('no', n < R().HOLE_AM); } }
      stepTags();
    }
  }
  function camFx(cam, dt, k) {
    trauma = Math.max(0, trauma - dt * 1.6); const s = trauma * trauma * k;
    if (s > 0.0001) { cam.position.x += (Math.random() - 0.5) * s * 1.4; cam.position.y += (Math.random() - 0.5) * s * 1.4; cam.rotateZ((Math.random() - 0.5) * s * 0.05); }
    const tgt = me.nitroOn ? 10 : 0; fovKick += (tgt - fovKick) * Math.min(1, dt * (fovKick > tgt ? 3 : 8)); cam.fov += fovKick * k;
  }
  function timeScale(dt) {
    if (hitStop > 0) { hitStop -= dt; return dt * 0.03; }
    if (slowT > 0) { slowT -= dt; return dt * 0.35; }
    return dt;
  }
  function owns(i, b) { return false; }

  return {
    LIM, IMPACTS, attach: (ctx) => { X = ctx; }, mount, unmount, show, pre, step, key, click, camFx, timeScale, owns, promptBits,
    edge: (y, r) => { edgeY = clamp(y, 0, 1); edgeR = clamp(r, 0, 1); }, bump: (k) => { A.bump(k); shake(k * 0.3); },
    get busy() { return !!me.chan; }, get me() { return me; }, get bots() { return bots; }, get crates() { return crates; }, get cfg() { return cfg; }, ram, dash, action
  };
})();
