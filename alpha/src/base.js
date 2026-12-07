/*
 * Alpha – eigene Base: Asteroiden-Insel aus Sechseck-Bodenplatten (Nicolas 07.12.2026).
 * Blueprints (Game.S.bp) auf Sockeln platzieren, Test-Möbel aus DecoKit-Generatoren, Bodenplatten für Staub kaufen,
 * Ruhe-Ansicht (AFK): Oberfläche blendet aus, Kamera kreist langsam um die Insel. Rein kosmetisch, kein Gameplay-Vorteil.
 * Spielstand: Game.S.base { plates:[[q,r]], objs:[{id,k:'bp'|'f',ref,type,seed,x,z,rot}], nid, bought, fseed:{}, afk }.
 */
const Base = (() => {
  const T = THREE, V3 = T.Vector3;
  const $ = (s, el) => (el || document).querySelector(s);
  // OFFEN (von mir gewählt, nicht von Nicolas bestätigt): Plattenpreis, Ruhe-Ansicht-Zeit, Startgröße
  const CFG = { HR: 6.2, PLATE_COST: (n) => 100 + 50 * n, AFK_SEC: 60, MAX_PLATES: 61 };
  const AX = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
  const START = [[0, 0], ...AX];
  const D = CFG.HR * Math.sqrt(3) + 0.04, AP = D / 2 + 0.02; // Innen-Test lückenlos über Plattenfugen
  const hp = (q, r) => [q * D + r * D / 2, r * D * 0.866];
  const RCOL = { common: '#a9b2c4', rare: '#4f8dff', epic: '#b45cff', legendary: '#ffb02e', mythic: '#ff4f6d', sun: '#ffcf4a', blackhole: '#c59aff' };
  const RLAB = { common: 'Common', rare: 'Rare', epic: 'Epic', legendary: 'Legendary', mythic: 'Mythic', sun: 'Sun', blackhole: 'Black Hole' };
  const SKY = { R: 210, SIZES: [7, 11, 16, 23, 32], DEF: 2 }; // Himmel-Kugel um die Insel, Planeten-Radien S..XXL
  const ease = { outBack: (t) => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }, out: (t) => 1 - Math.pow(1 - t, 3) };

  function st() { const S = Game.S; if (!S.base) S.base = { plates: START.map((p) => p.slice()), objs: [], nid: 1, bought: 0, fseed: {}, afk: true };
    const B = S.base; B.fseed = B.fseed || {}; if (B.afk == null) B.afk = true; return B; }
  const save = () => { Game.save(true); };
  const bpById = (id) => (Game.S.bp || []).find((b) => b.id === id);
  const plateCost = () => CFG.PLATE_COST(st().bought);
  const typeName = (t) => (DecoKit.TYPES.find((x) => x.id === t) || { name: t }).name;

  // ---------- Szene ----------
  let ro = null, R = null, scene, cam, key, world, platesG, objsG, ghostsG, prevG, ring, host = null, root = null, raf = 0, last = 0, time = 0;
  const view = { yaw: 0.35, pitch: 0.62, dist: 48, target: new V3(0, 0, 0), auto: 0 };
  const nodes = new Map(); const anims = [];
  let mode = 'view', selId = null, hold = null, hover = null, afkOn = false;

  function skyTex() { const W = 2560, H = 1600, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); // nur weicher Nebel, Sterne sind scharfe Punkte in 3D
    g.fillStyle = '#0a0b1a'; g.fillRect(0, 0, W, H);
    for (const [x, y, r, col, a] of [[2000, 360, 1040, '#7a3cff', 0.55], [500, 240, 760, '#ff4f9a', 0.3], [1400, 1300, 1000, '#1fa3c9', 0.35]]) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a; g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; }
  let haloTex = null;
  function halo(c, size, op) { if (!haloTex) { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); haloTex = new T.CanvasTexture(cv); }
    const s = new T.Sprite(new T.SpriteMaterial({ map: haloTex, color: c, transparent: true, opacity: op || 0.5, depthWrite: false, blending: T.AdditiveBlending })); s.scale.setScalar(size); s.raycast = () => {}; return s; }

  function init() {
    if (R) return;
    R = new T.WebGLRenderer({ antialias: true }); R.outputEncoding = T.sRGBEncoding; R.setPixelRatio(Math.min(2, Math.max(1.5, devicePixelRatio || 1))); // auch auf 1x-Bildschirmen überabgetastet (schärfere Kanten)
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.domElement.className = 'base-cv';
    scene = new T.Scene(); scene.background = skyTex();
    cam = new T.PerspectiveCamera(38, 1, 0.5, 1400); scene.add(cam);
    key = new T.DirectionalLight('#ffe6c8', 2.1); key.castShadow = true; key.shadow.mapSize.set(4096, 4096); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; scene.add(key, key.target);
    scene.add(new T.HemisphereLight('#9fb2d9', '#2a2238', 0.55)); const rim = new T.DirectionalLight('#7fa8ff', 0.7); rim.position.set(10, 3, -12); scene.add(rim);
    // Sterne als Punkte, damit sich beim Drehen etwas bewegt
    for (const [n, sz, col, sd] of [[1400, 1.4, '#aab4e0', 9], [380, 2.2, '#e6ebff', 19], [60, 3.2, '#ffffff', 29]]) { const g = new T.BufferGeometry(), p = new Float32Array(n * 3), r = DecoKit.rng(sd); for (let i = 0; i < n; i++) { const t = r() * 6.283, u = r() * 2 - 1, k = Math.sqrt(1 - u * u); p.set([Math.cos(t) * k * 600, u * 600, Math.sin(t) * k * 600], i * 3); }
      g.setAttribute('position', new T.BufferAttribute(p, 3)); scene.add(new T.Points(g, new T.PointsMaterial({ color: col, size: sz, sizeAttenuation: false }))); }
    world = new T.Group(); platesG = new T.Group(); objsG = new T.Group(); ghostsG = new T.Group(); prevG = new T.Group(); world.add(platesG, objsG, ghostsG, prevG); scene.add(world);
    ring = new T.Mesh(new T.RingGeometry(0.85, 1, 32), new T.MeshBasicMaterial({ color: '#5fe08a', transparent: true, opacity: 0.8, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.16; ring.visible = false; world.add(ring);
    const cv = R.domElement;
    cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerup', onUp); cv.addEventListener('pointerleave', () => { if (hold) { prevG.visible = false; ring.visible = false; } });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); if (hold && hold.k === 'sky') { sizeStep(e.deltaY > 0 ? -1 : 1); return; } view.dist = Math.min(95, Math.max(14, view.dist * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: false });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    ro = new ResizeObserver(() => size()); ro.observe(document.body);
    buildPlates(); syncObjs();
  }
  function size() { if (!R || !R.domElement.parentElement) return; const p = R.domElement.parentElement; const w = p.clientWidth || 1, h = p.clientHeight || 1; R.setSize(w, h, false); R.domElement.style.width = w + 'px'; R.domElement.style.height = h + 'px'; cam.aspect = w / h; const off = afkOn || w < 700 ? 0 : -Math.min(170, w * 0.14); if (off) cam.setViewOffset(w, h, off, 0, w, h); else cam.clearViewOffset(); cam.updateProjectionMatrix(); }
  function islandR() { let m = 0; for (const [q, r] of st().plates) { const [x, z] = hp(q, r); m = Math.max(m, Math.hypot(x, z)); } return m + CFG.HR; }

  // ---------- Platten ----------
  const COLS = ['#a7836a', '#ad8a6f', '#a07c64', '#b08d72'];
  function plateMesh(q, r, i) { const g = new T.Group(); const [x, z] = hp(q, r); const salt = q * 31 + r * 17;
    const top = new T.Mesh(DecoKit.clay(new T.CylinderGeometry(CFG.HR + 0.12, CFG.HR - 0.2, 0.9, 6), 0.3, salt), DecoKit.M(COLS[((q * 7 + r * 3) % 4 + 4) % 4])); top.position.y = -0.45; top.receiveShadow = true; top.castShadow = true; g.add(top);
    const rk = new T.Mesh(DecoKit.clay(new T.IcosahedronGeometry(CFG.HR * 0.9, 1), 0.9, salt + 5), DecoKit.M('#6b4f6e')); rk.scale.set(1, 0.55 + (((q * 5 + r * 3) % 4 + 4) % 4) * 0.08, 1); rk.position.y = -3.2 - (((q + r * 2) % 3 + 3) % 3) * 0.4; rk.castShadow = true; g.add(rk);
    // ein paar Grasflecken für Leben
    const rr = DecoKit.rng(salt * 13 + 7); if (rr() < 0.55) { const gm = new T.Mesh(DecoKit.clay(new T.CylinderGeometry(1.6 + rr() * 1.6, 1.8 + rr() * 1.6, 0.16, 9), 0.15, salt + 9), DecoKit.M('#4fa57a')); gm.position.set((rr() - 0.5) * 5, 0.04, (rr() - 0.5) * 5); gm.receiveShadow = true; g.add(gm); }
    g.position.set(x, 0, z); g.userData.plate = [q, r]; return g; }
  function buildPlates() { platesG.clear(); st().plates.forEach(([q, r], i) => platesG.add(plateMesh(q, r, i))); fitShadow(); }
  function fitShadow() { const e = islandR() + 4; Object.assign(key.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 1, far: e * 4 }); key.shadow.camera.updateProjectionMatrix(); }
  function freeSpots() { const B = st(), has = new Set(B.plates.map(([q, r]) => q + ',' + r)), out = new Map();
    for (const [q, r] of B.plates) for (const [a, b] of AX) { const k = (q + a) + ',' + (r + b); if (!has.has(k)) out.set(k, [q + a, r + b]); } return [...out.values()]; }
  function showGhosts(on) { ghostsG.clear(); if (!on) return; const geo = new T.CylinderGeometry(CFG.HR - 0.3, CFG.HR - 0.3, 0.1, 6), eg = new T.EdgesGeometry(geo);
    for (const [q, r] of freeSpots()) { const [x, z] = hp(q, r); const g = new T.Group(); g.position.set(x, -0.05, z); g.userData.spot = [q, r];
      const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: '#7fd8ff', transparent: true, opacity: 0.1, depthWrite: false })); g.add(m);
      const l = new T.LineSegments(eg, new T.LineBasicMaterial({ color: '#7fd8ff', transparent: true, opacity: 0.6 })); l.position.y = 0.05; g.add(l);
      const pm = new T.MeshBasicMaterial({ color: '#7fd8ff' }); const p1 = new T.Mesh(new T.BoxGeometry(0.5, 0.1, 1.6), pm), p2 = new T.Mesh(new T.BoxGeometry(1.6, 0.1, 0.5), pm); p1.position.y = p2.position.y = 0.15; g.add(p1, p2); ghostsG.add(g); } }
  function inIsland(x, z, r) { const P = st().plates.map(([q, rr]) => hp(q, rr)); const inside = (px, pz) => P.some(([cx, cz]) => { const dx = Math.abs(px - cx), dz = Math.abs(pz - cz); return dx <= AP && dx * 0.5 + dz * 0.866 <= AP; });
    if (!inside(x, z)) return false; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; if (!inside(x + Math.cos(a) * r * 0.8, z + Math.sin(a) * r * 0.8)) return false; } return true; }

  // ---------- Objekte ----------
  function makeNode(o) { const g = new T.Group(); g.userData.oid = o.id;
    if (o.k === 'sky') { const b = bpById(o.ref); const c = RCOL[b ? b.rarity : 'common']; const rad = SKY.SIZES[o.s == null ? SKY.DEF : o.s];
      const h = halo(c, rad * 3.4, 0.22); g.add(h); g.userData.halo = h; g.userData.r = rad; g.userData.sky = 1;
      if (b) Gfx.build({ t: 'planet', rarity: b.rarity, seed: b.seed, kv: b.kv }).then((p) => { if (!nodes.has(o.id) && o.id !== -1) return; p.scale.setScalar(rad / 5); p.userData.spin = 1; g.add(p); g.userData.planet = p; });
      place(g, o); return g; }
    if (o.k === 'bp') { const b = bpById(o.ref); const c = RCOL[b ? b.rarity : 'common'];
      const ped = new T.Mesh(DecoKit.clay(new T.CylinderGeometry(0.5, 0.66, 0.9, 7), 0.03, 3), DecoKit.M('#efe6d8')); ped.position.y = 0.45; ped.castShadow = ped.receiveShadow = true; g.add(ped);
      const top = new T.Mesh(new T.CylinderGeometry(0.58, 0.58, 0.07, 7), DecoKit.M(c, { emissive: c, emissiveIntensity: 1.4 })); top.position.y = 0.93; g.add(top);
      const h = halo(c, 2.4, 0.35); h.position.y = 2.2; g.add(h); g.userData.r = 0.75;
      if (b) Gfx.build({ t: 'planet', rarity: b.rarity, seed: b.seed, kv: b.kv }).then((p) => { if (!nodes.has(o.id)) return; p.scale.setScalar(1.05 / 5); p.position.y = 2.2; p.traverse((m) => { if (m.isMesh) m.castShadow = true; }); p.userData.spin = 1; g.add(p); g.userData.planet = p; });
    } else { const d = DecoKit.build(o.type, o.seed); g.add(d); g.userData.r = d.userData.r; g.userData.anim = d.userData.anim;
      const L = d.userData.light; if (L) { const h = halo(L.c, 1.6 + (L.i || 1), 0.5 * (L.i || 1)); h.position.set(0, L.y, L.z || 0); g.add(h); } }
    g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    place(g, o); return g; }
  function place(g, o) { if (o.k === 'sky') { g.position.set(o.x, o.y, o.z); return; } g.position.set(o.x, 0, o.z); g.rotation.y = o.rot || 0; }
  function syncObjs() { const B = st(), ids = new Set(B.objs.map((o) => o.id));
    for (const [id, g] of nodes) if (!ids.has(id)) { objsG.remove(g); nodes.delete(id); }
    for (const o of B.objs) { let g = nodes.get(o.id); if (!g || g.userData.sig !== sig(o)) { if (g) objsG.remove(g); g = makeNode(o); g.userData.sig = sig(o); nodes.set(o.id, g); objsG.add(g); } else place(g, o); }
    markSel(); }
  const sig = (o) => o.k + ':' + (o.ref || '') + ':' + (o.type || '') + ':' + (o.seed || 0) + ':' + (o.s == null ? '' : o.s);
  let selRing = null;
  function markSel() { if (!selRing) { selRing = new T.Mesh(new T.RingGeometry(0.9, 1.02, 40), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false })); selRing.rotation.x = -Math.PI / 2; selRing.position.y = 0.16; world.add(selRing); }
    for (const n of nodes.values()) if (n.userData.halo) n.userData.halo.material.opacity = n.userData.oid === selId ? 0.55 : 0.22;
    const g = selId && nodes.get(selId); selRing.visible = !!g && mode === 'view' && !g.userData.sky; if (g) { const r = g.userData.r || 1; selRing.scale.setScalar(r + 0.3); selRing.position.x = g.position.x; selRing.position.z = g.position.z; } }

  // ---------- Platzieren ----------
  function startHold(spec) { hold = Object.assign({ rot: 0 }, spec); if (hold.k === 'sky' && hold.s == null) hold.s = SKY.DEF; if (hold.k === 'sky' && view.dist < 60) view.dist = 60; mode = 'place'; prevG.clear(); showGhosts(false);
    const o = hold.k === 'sky' ? { id: -1, k: 'sky', ref: hold.ref, x: 0, y: 40, z: -SKY.R, s: hold.s } : hold.k === 'bp' ? { id: -1, k: 'bp', ref: hold.ref, x: 0, z: 0 } : { id: -1, k: 'f', type: hold.type, seed: hold.seed, x: 0, z: 0 };
    const g = makeNode(o); if (hold.k !== 'sky') g.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = Math.min(m.material.opacity, 0.75); m.castShadow = false; } });
    nodes.delete(-1); g.userData.oid = null; prevG.add(g); prevG.visible = false; hold.r = g.userData.r || 1; hold.g = g;
    if (hold.from) { const n = nodes.get(hold.from); if (n) n.visible = false; } Sfx.tab(); panel(); }
  function endHold() { if (hold && hold.from) { const n = nodes.get(hold.from); if (n) n.visible = true; } hold = null; prevG.clear(); ring.visible = false; mode = 'view'; panel(); }
  function validAt(x, z, y) { if (hold.k === 'sky') { const rad = SKY.SIZES[hold.s]; for (const o of st().objs) { if (o.k !== 'sky' || o.id === hold.from) continue; if (Math.hypot(o.x - x, o.y - y, o.z - z) < (rad + SKY.SIZES[o.s == null ? SKY.DEF : o.s]) * 1.05) return 'sky'; } return ''; }
    if (!inIsland(x, z, hold.r)) return 'off'; for (const o of st().objs) { if (o.id === hold.from) continue; const g = nodes.get(o.id); const r2 = g ? g.userData.r || 1 : 1; if (Math.hypot(o.x - x, o.z - z) < (hold.r + r2) * 0.8) return 'busy'; } return ''; }
  function commit(x, z, y) { const B = st(); const why = validAt(x, z, y);
    if (why) { Sfx.error(); UI.toast(why === 'off' ? 'Place it on your island.' : why === 'sky' ? 'Another planet is already there. Move a bit further.' : 'Too close to something else. Pick a free spot.', 'err'); return; }
    if (hold.from) { const o = B.objs.find((q) => q.id === hold.from); if (o) { o.x = x; o.z = z; o.rot = hold.rot; if (o.k === 'sky') { o.y = y; o.s = hold.s; } } selId = hold.from; }
    else { const o = { id: B.nid++, k: hold.k, x, z, rot: hold.rot }; if (hold.k === 'sky') { o.y = y; o.s = hold.s; o.ref = hold.ref; } else if (hold.k === 'bp') o.ref = hold.ref; else { o.type = hold.type; o.seed = hold.seed; } B.objs.push(o); selId = o.id; }
    save(); const id = selId; const isSky = hold.k === 'sky'; const again = !hold.from && hold.k === 'f' ? { k: 'f', type: hold.type, seed: hold.seed } : null; endHold(); syncObjs(); pop(nodes.get(id), isSky); Sfx.thump ? Sfx.thump() : Sfx.ok(); panel();
    if (again) UI.toast(typeName(again.type) + ' placed', 'ok', null, null, { label: 'Place another', run: () => startHold(again) }); }
  function pop(g, slow) { if (!g) return; const t0 = time, d = slow ? 0.9 : 0.42; anims.push((t) => { const k = Math.min(1, (t - t0) / d); g.scale.setScalar((slow ? 0.2 : 0.6) + (slow ? 0.8 : 0.4) * ease.outBack(k)); return k >= 1; }); }

  // ---------- Platten kaufen ----------
  function buyAt(q, r) { const c = plateCost(); const B = st();
    if (B.plates.length >= CFG.MAX_PLATES) { UI.toast('Your island has reached the maximum size for now.', 'err'); return; }
    if ((Game.S.bag.staub || 0) < c) { Sfx.error(); UI.toast(`You need ${c} Dust for a Ground Plate.`, 'err'); return; }
    UI.confirmBox('Buy Ground Plate?', `Add a new Ground Plate here for <b>${c} Dust</b>. Your island grows by one plate.`, `Buy · ${c} Dust`, 'primary', () => {
      if (!Game.pay({ staub: c })) { Sfx.error(); UI.toast('Not enough Dust.', 'err'); return; }
      B.plates.push([q, r]); B.bought++; Game.log(`Bought a Ground Plate for ${c} Dust (island: ${B.plates.length} plates)`, 'info'); save(); Game.emit({ t: 'bag' });
      const g = plateMesh(q, r, B.plates.length - 1); platesG.add(g); fitShadow(); const t0 = time; g.position.y = -4;
      anims.push((t) => { const k = Math.min(1, (t - t0) / 0.65); g.position.y = -4 + 4 * ease.outBack(k); return k >= 1; });
      Sfx.coin ? Sfx.coin() : Sfx.ok(); UI.toast(`Ground Plate added · island now ${B.plates.length} plates`, 'ok'); showGhosts(mode === 'build'); panel(); }); }

  // ---------- Eingabe ----------
  const ray = new T.Raycaster(), ndc = new T.Vector2(), plane = new T.Plane(new V3(0, 1, 0), 0), skyS = new T.Sphere(new V3(0, 0, 0), SKY.R);
  let down = null;
  function setNdc(e) { const r = R.domElement.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, cam); }
  function groundPt() { const p = new V3(); return ray.ray.intersectPlane(plane, p) ? p : null; }
  const snap = (v) => Math.round(v * 2) / 2;
  function skyPt() { const p = new V3(); if (!ray.ray.intersectSphere(skyS, p)) return null; p.y = Math.max(-SKY.R * 0.35, Math.min(SKY.R * 0.8, p.y)); return p.setLength(SKY.R); }
  function sizeStep(d) { if (hold && hold.k === 'sky') { hold.s = Math.max(0, Math.min(SKY.SIZES.length - 1, hold.s + d)); const p = hold.g.position.clone(); prevG.clear(); const keep = hold; hold = null; startHold(Object.assign({}, keep, { g: null })); hold.g.position.copy(p); prevG.visible = true; Sfx.tab(); return true; }
    const o = st().objs.find((q) => q.id === selId); if (!o || o.k !== 'sky') return false; const s = Math.max(0, Math.min(SKY.SIZES.length - 1, (o.s == null ? SKY.DEF : o.s) + d)); if (s === o.s) { Sfx.error(); return true; } o.s = s; save(); syncObjs(); pop(nodes.get(o.id)); Sfx.tab(); panel(); return true; }
  function onDown(e) { if (afkOn) return; down = { x: e.clientX, y: e.clientY, b: e.button, yaw: view.yaw, pitch: view.pitch, t: view.target.clone(), moved: false }; R.domElement.setPointerCapture(e.pointerId); }
  function onMove(e) { if (afkOn) return; if (down) { const dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.hypot(dx, dy) > 5) down.moved = true;
      if (down.moved) { if (down.b === 0 && !e.shiftKey) { view.yaw = down.yaw - dx * 0.006; view.pitch = Math.min(1.35, Math.max(0.18, down.pitch + dy * 0.004)); }
        else { const s = view.dist * 0.0016, fw = new V3(Math.sin(view.yaw), 0, Math.cos(view.yaw)), rt = new V3(fw.z, 0, -fw.x); view.target.copy(down.t).addScaledVector(rt, -dx * s).addScaledVector(fw, -dy * s); const m = islandR(); view.target.clampLength(0, m); } } }
    if (!R) return; setNdc(e);
    if (mode === 'place' && hold && hold.k === 'sky') { const p = skyPt(); if (!p) return; prevG.visible = true; hold.g.position.copy(p); Object.assign(hold, { x: p.x, y: p.y, z: p.z }); const ok = !validAt(p.x, p.z, p.y); if (hold.g.userData.halo) hold.g.userData.halo.material.color.set(ok ? '#9ad8ff' : '#ff5f6d'); return; }
    if (mode === 'place' && hold) { const p = groundPt(); if (!p) return; const x = snap(p.x), z = snap(p.z); prevG.visible = true; hold.g.position.set(x, 0, z); hold.g.rotation.y = hold.rot; hold.x = x; hold.z = z;
      const ok = !validAt(x, z); ring.visible = true; ring.position.x = x; ring.position.z = z; ring.scale.setScalar(hold.r + 0.25); ring.material.color.set(ok ? '#5fe08a' : '#ff5f6d'); }
    else if (mode === 'build') { const h = ray.intersectObjects(ghostsG.children, true)[0]; const g = h && spotOf(h.object); ghostsG.children.forEach((c) => { c.children[0].material.opacity = c === g ? 0.32 : 0.1; }); R.domElement.style.cursor = g ? 'pointer' : ''; }
    else { const h = pick(); R.domElement.style.cursor = h ? 'pointer' : ''; } }
  function spotOf(o) { while (o && !o.userData.spot) o = o.parent; return o; }
  function pick() { const hits = ray.intersectObjects(objsG.children, true); for (const h of hits) { let o = h.object; while (o && o.userData.oid == null) o = o.parent; if (o && o.visible) return o.userData.oid; } return null; }
  function onUp(e) { if (afkOn) return; const d = down; down = null; if (!d || d.moved) return; setNdc(e);
    if (mode === 'place' && hold) { if (d.b === 2) { endHold(); Sfx.close(); return; } if (hold.k === 'sky') { if (hold.x != null) commit(hold.x, hold.z, hold.y); return; } const p = groundPt(); if (p) commit(snap(p.x), snap(p.z)); return; }
    if (mode === 'build') { const h = ray.intersectObjects(ghostsG.children, true)[0]; const g = h && spotOf(h.object); if (g) buyAt(...g.userData.spot); return; }
    const id = pick(); if (id !== selId) { selId = id; Sfx.tab(); } markSel(); panel(); }
  function keyDown(e) {
    if (afkOn) { exitAfk(); e.preventDefault(); e.stopPropagation(); return; }
    if (UI.cur !== 'base' || $('#modal')) return; const a = document.activeElement; if (a && a.matches('input,select,textarea')) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; let done = true;
    if ((k === '+' || k === '=' || k === ']') && sizeStep(1)) {}
    else if ((k === '-' || k === '[') && sizeStep(-1)) {}
    else if (k === 'r' && (hold || selId)) rotate(e.shiftKey ? -1 : 1);
    else if (k === 'Escape' && (hold || mode === 'build' || selId)) { if (hold) endHold(); else if (mode === 'build') setMode('view'); else { selId = null; markSel(); panel(); } Sfx.close(); }
    else if ((k === 'Delete' || k === 'Backspace' || k === 'x') && selId && !hold) store(selId);
    else if (k === 'm' && selId && !hold) moveSel();
    else if (k === 'g' && !hold) setMode(mode === 'build' ? 'view' : 'build');
    else if (k === 'ArrowLeft' || k === 'ArrowRight') view.yaw += k === 'ArrowLeft' ? 0.12 : -0.12;
    else done = false;
    if (done) { e.preventDefault(); e.stopPropagation(); } }
  function rotate(d) { const step = Math.PI / 4 * d; if ((hold && hold.k === 'sky')) return; if (hold) { hold.rot += step; if (hold.g) hold.g.rotation.y = hold.rot; Sfx.tick ? Sfx.tick() : Sfx.tab(); return; }
    const o = st().objs.find((q) => q.id === selId); if (!o || o.k === 'sky') return; o.rot = (o.rot || 0) + step; const g = nodes.get(o.id); const from = g.rotation.y, t0 = time;
    anims.push((t) => { const k = Math.min(1, (t - t0) / 0.3); g.rotation.y = from + step * ease.out(k); return k >= 1; }); save(); Sfx.tab(); }
  function store(id) { const B = st(); const o = B.objs.find((q) => q.id === id); if (!o) return; B.objs = B.objs.filter((q) => q.id !== id); if (selId === id) selId = null; save(); syncObjs(); Sfx.close(); panel();
    UI.toast((o.k === 'f' ? typeName(o.type) : 'Blueprint') + ' put away', '', null, () => { B.objs.push(o); save(); syncObjs(); panel(); }); }
  function moveSel() { const o = st().objs.find((q) => q.id === selId); if (!o) return; startHold({ k: o.k, ref: o.ref, type: o.type, seed: o.seed, from: o.id, rot: o.rot || 0, s: o.s }); }
  function reroll() { const o = st().objs.find((q) => q.id === selId); if (!o || o.k !== 'f') return; o.seed = (Math.random() * 1e9) | 0; save(); syncObjs(); pop(nodes.get(o.id)); Sfx.tab(); panel(); }
  function setMode(m) { if (hold) endHold(); mode = m; showGhosts(m === 'build'); if (m === 'build') { selId = null; tab = 'ground'; view.dist = Math.max(view.dist, islandR() * 2.1); } markSel(); Sfx.tab(); panel(); }

  // ---------- Kamera + Schleife ----------
  const KEYDIR = new V3(-1.3, 1.6, 0.9).normalize();
  function frame(now) { raf = requestAnimationFrame(frame); const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; time += dt;
    if (afkOn) { view.yaw += dt * 0.045; view.auto += dt; }
    const pitch = afkOn ? 0.5 + Math.sin(view.auto * 0.13) * 0.06 : view.pitch, dist = afkOn ? islandR() * 2.9 : view.dist;
    const tgt = afkOn ? new V3(0, 0.5, 0) : view.target;
    cam.position.set(tgt.x + Math.sin(view.yaw) * Math.cos(pitch) * dist, tgt.y + Math.sin(pitch) * dist, tgt.z + Math.cos(view.yaw) * Math.cos(pitch) * dist); cam.lookAt(tgt);
    // Licht bleibt im Bild oben links
    const ld = KEYDIR.clone().applyQuaternion(cam.quaternion); key.position.copy(tgt).addScaledVector(ld, islandR() * 2); key.target.position.copy(tgt); key.shadow.camera.far = islandR() * 5;
    for (let i = anims.length - 1; i >= 0; i--) if (anims[i](time)) anims.splice(i, 1);
    for (const g of nodes.values()) { if (g.userData.anim) g.userData.anim(time); const p = g.userData.planet; if (p) { p.rotation.y = time * 0.25; if (Gfx.kit.updatePlanet) Gfx.kit.updatePlanet(p, time); } }
    if (hold && hold.g && hold.g.userData.anim) hold.g.userData.anim(time);
    if (selRing && selRing.visible) selRing.material.opacity = 0.6 + Math.sin(time * 4) * 0.25;
    R.render(scene, cam); }
  function attach(el) { init(); el.appendChild(R.domElement); ro.observe(el); size(); if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
  function detach() { if (raf) cancelAnimationFrame(raf); raf = 0; if (R && R.domElement.parentElement) R.domElement.remove(); }

  // ---------- Ruhe-Ansicht (AFK) ----------
  let lastAct = Date.now(), afkEl = null;
  function enterAfk() { if (afkOn) return; init(); if (hold) endHold(); if (mode === 'build') setMode('view'); afkOn = true; view.auto = 0;
    afkEl = document.createElement('div'); afkEl.className = 'base-afk'; afkEl.innerHTML = `<div class="hint">Your Base · move the mouse or press any key to return</div>`; document.body.appendChild(afkEl);
    attach(afkEl); size(); requestAnimationFrame(() => afkEl.classList.add('on')); }
  function exitAfk() { if (!afkOn) return; afkOn = false; lastAct = Date.now(); const el = afkEl; afkEl = null; el.classList.remove('on'); el.classList.add('out');
    setTimeout(() => { el.remove(); if (UI.cur === 'base' && root) { const cv = $('.bcv', root); if (cv) attach(cv); } else detach(); }, 160); }
  const act = () => { lastAct = Date.now(); if (afkOn) exitAfk(); };
  ['pointerdown', 'wheel', 'touchstart'].forEach((t) => addEventListener(t, act, { passive: true, capture: true }));
  let mv = null; addEventListener('pointermove', (e) => { if (!afkOn) { lastAct = Date.now(); return; } if (!mv) mv = [e.clientX, e.clientY]; else if (Math.hypot(e.clientX - mv[0], e.clientY - mv[1]) > 12) { mv = null; exitAfk(); } }, { passive: true, capture: true });
  addEventListener('keydown', keyDown, true); addEventListener('keyup', () => { lastAct = Date.now(); }, true);
  addEventListener('gamepadconnected', act);
  setInterval(() => { if (afkOn || !Game.S || !st().afk) return; if (Date.now() - lastAct < CFG.AFK_SEC * 1000) return;
    if (document.hidden || $('#modal') || (Flow.busy && Flow.busy()) || (Flow.sigOpen && Flow.sigOpen()) || UI.cur === 'galaxy' || !$('#testp').hidden) return; mv = null; enterAfk(); }, 1000);

  // ---------- Vorschaubilder der Möbel ----------
  let TR = null, tScene, tCam; const tCache = new Map();
  function fThumb(type, seed) { const k = type + ':' + seed; if (tCache.has(k)) return tCache.get(k);
    if (!TR) { TR = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); TR.outputEncoding = T.sRGBEncoding; TR.setSize(160, 160, false); tScene = new T.Scene(); tCam = new T.PerspectiveCamera(30, 1, 0.1, 100); tScene.add(tCam);
      const k2 = new T.DirectionalLight('#fff1dc', 2.2); k2.position.set(-1.3, 1.6, 0.9); tCam.add(k2); tScene.add(new T.HemisphereLight('#9fb2d9', '#2a2238', 0.8)); }
    const g = DecoKit.build(type, seed); if (g.userData.anim) g.userData.anim(0.7); tScene.add(g); const bb = new T.Box3().setFromObject(g), c = bb.getCenter(new V3()), s = bb.getSize(new V3()).length();
    tCam.position.set(c.x + s * 0.95, c.y + s * 0.75, c.z + s * 1.35); tCam.lookAt(c); TR.render(tScene, tCam); const url = TR.domElement.toDataURL(); tScene.remove(g); tCache.set(k, url); return url; }

  // ---------- Bedienfeld ----------
  let tab = 'bp', bpWhere = 'sky';
  const SIZE_N = ['S', 'M', 'L', 'XL', 'XXL'];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const kb = (k) => `<kbd>${k}</kbd>`;
  function fseed(t) { const B = st(); if (B.fseed[t] == null) B.fseed[t] = (DecoKit.rng(t.length * 977 + t.charCodeAt(0))() * 1e6) | 0; return B.fseed[t]; }
  function panel() { if (!root) return; const B = st(), bps = Game.S.bp || [], placed = new Map(B.objs.filter((o) => o.k === 'bp' || o.k === 'sky').map((o) => [o.ref, o]));
    const tabs = [['bp', 'Blueprints', bps.length], ['f', 'Furniture', DecoKit.TYPES.length], ['ground', 'Ground', B.plates.length]];
    let body = '';
    if (tab === 'bp') body = bps.length ? `<div class="bseg" role="group" aria-label="Where to place"><button class="${bpWhere === 'sky' ? 'on' : ''}" data-where="sky">In the sky</button><button class="${bpWhere === 'ped' ? 'on' : ''}" data-where="ped">On a pedestal</button></div>
      <p class="bnote">${bpWhere === 'sky' ? 'Big planets around your island. Pick one, aim at the sky, click. Mouse wheel changes the size.' : 'Small planets on pedestals on your island.'}</p>
      <div class="bgrid">${bps.map((b) => { const p = placed.get(b.id); return `<button class="bcard ${p ? 'placed' : ''}" data-bp="${b.id}" style="--rc:${RCOL[b.rarity]}" title="${p ? 'Placed · click to select' : bpWhere === 'sky' ? 'Click, then click in the sky' : 'Click, then click on your island'}">${Gfx.thumbImg({ t: 'planet', rarity: b.rarity, seed: b.seed, kv: b.kv })}<b>${RLAB[b.rarity] || b.rarity}</b><small>${p ? (p.k === 'sky' ? 'In the sky' : 'On pedestal') : UI.ser ? UI.ser(b.serial) : '#' + b.serial}</small></button>`; }).join('')}</div>`
      : `<div class="bempty"><b>No blueprints yet</b>Every Signal Card you open adds the blueprint of its planet. Place them here on pedestals.</div>`;
    if (tab === 'f') { const cats = [...new Set(DecoKit.TYPES.map((t) => t.cat))];
      body = `<p class="bnote">Test furniture, free in the alpha. Later it comes from NPC dust crates. The dice rolls a new look.</p>` + cats.map((c) => `<div class="bcat">${c}</div><div class="bgrid">${DecoKit.TYPES.filter((t) => t.cat === c).map((t) => `<div class="bcard f" data-f="${t.id}"><img src="${fThumb(t.id, fseed(t.id))}" alt="" draggable="false"><b>${t.name}</b><button class="bdice" data-dice="${t.id}" title="New look" aria-label="New look">⚄</button></div>`).join('')}</div>`).join(''); }
    if (tab === 'ground') { const c = plateCost(), can = (Game.S.bag.staub || 0) >= c, full = B.plates.length >= CFG.MAX_PLATES;
      body = `<div class="bground"><div class="bstat"><span>Island</span><b>${B.plates.length} plates</b></div><div class="bstat"><span>Next plate</span><b>${c} Dust</b></div><div class="bstat"><span>Your Dust</span><b>${Game.S.bag.staub || 0}</b></div>
        <button class="btn ${mode === 'build' ? '' : 'primary'} full" data-bact="build" ${full ? 'disabled' : ''}>${mode === 'build' ? 'Done building ' + kb('G') : 'Expand island ' + kb('G')}</button>
        <p class="bnote">${mode === 'build' ? 'Free spots glow at the edge of your island. Click one to buy a Ground Plate there.' : 'Ground Plates make your island bigger: more room for blueprints, furniture and friends. Each plate costs a little more than the last.'}${can || full ? '' : ' You need more Dust for the next plate.'}</p></div>`; }
    const o = selId && B.objs.find((q) => q.id === selId);
    let bar = '';
    if (hold && hold.k === 'sky') bar = `<div class="bbar on"><b>${hold.from ? 'Moving' : 'Placing'} planet · size ${SIZE_N[hold.s]}</b><span class="muted">Click in the sky · wheel or ${kb('+')}${kb('−')} size ${kb('Esc')} cancel</span><button class="btn sm" data-bact="smaller">Smaller</button><button class="btn sm" data-bact="bigger">Bigger</button><button class="btn sm ghost" data-bact="cancel">Cancel</button></div>`;
    else if (hold) bar = `<div class="bbar on"><b>${hold.from ? 'Moving' : 'Placing'} ${esc(hold.k === 'bp' ? 'blueprint' : typeName(hold.type))}</b><span class="muted">Click on the island ${kb('R')} rotate ${kb('Esc')} cancel</span><button class="btn sm" data-bact="rot">Rotate</button><button class="btn sm ghost" data-bact="cancel">Cancel</button></div>`;
    else if (o) { const b = o.k !== 'f' && bpById(o.ref); bar = `<div class="bbar on"><b>${o.k !== 'f' ? (b ? esc(RLAB[b.rarity] + ' ' + (UI.ser ? UI.ser(b.serial) : '')) + (o.k === 'sky' ? ' · size ' + SIZE_N[o.s == null ? SKY.DEF : o.s] : '') : 'Blueprint') : esc(typeName(o.type))}</b><span class="sp"></span>
      <button class="btn sm" data-bact="move">Move ${kb('M')}</button>${o.k === 'sky' ? `<button class="btn sm" data-bact="smaller">Smaller</button><button class="btn sm" data-bact="bigger">Bigger</button>` : `<button class="btn sm" data-bact="rot">Rotate ${kb('R')}</button>`}${o.k === 'f' ? `<button class="btn sm" data-bact="reroll">New look</button>` : ''}<button class="btn sm" data-bact="store">Put away ${kb('X')}</button></div>`; }
    else if (mode === 'build') bar = `<div class="bbar on build"><b>Expanding island</b><span class="muted">Click a glowing spot · next plate ${plateCost()} Dust</span><button class="btn sm" data-bact="build">Done ${kb('G')}</button></div>`;
    else bar = `<div class="bbar hint"><span class="muted">Drag to turn · right-drag to move · wheel to zoom · click an object to edit</span></div>`;
    $('.bpanel', root).innerHTML = `<div class="bhd"><div><b>Your Base</b><small>Asteroid Island · ${B.plates.length} plates · ${B.objs.filter((o) => o.k === 'sky').length} in the sky</small></div><button class="btn sm" data-bact="afk" title="Hide the interface and enjoy the view">Admire</button></div>
      <div class="btabs">${tabs.map(([k, l, n]) => `<button class="${tab === k ? 'on' : ''}" data-tab="${k}">${l}<span>${n}</span></button>`).join('')}</div><div class="bbody">${body}</div>
      <label class="bopt"><input type="checkbox" data-bact="afkopt" ${B.afk ? 'checked' : ''}> Show the base after ${CFG.AFK_SEC} s idle</label>`;
    $('.bbarwrap', root).innerHTML = bar; }
  function onPanel(e) { const t = e.target.closest('button,[data-f],input'); if (!t || !root || !root.contains(t)) return;
    if (t.dataset.where) { bpWhere = t.dataset.where; Sfx.tab(); panel(); return; }
    if (t.dataset.tab) { tab = t.dataset.tab; if (tab !== 'ground' && mode === 'build') setMode('view'); else { Sfx.tab(); panel(); } return; }
    if (t.dataset.dice) { e.stopPropagation(); const B = st(); B.fseed[t.dataset.dice] = (Math.random() * 1e9) | 0; save(); Sfx.tab(); const img = t.parentElement.querySelector('img'); img.src = fThumb(t.dataset.dice, B.fseed[t.dataset.dice]); img.classList.remove('flip'); void img.offsetWidth; img.classList.add('flip'); return; }
    if (t.dataset.f) { startHold({ k: 'f', type: t.dataset.f, seed: fseed(t.dataset.f) }); return; }
    if (t.dataset.bp) { const B = st(), o = B.objs.find((q) => (q.k === 'bp' || q.k === 'sky') && q.ref === t.dataset.bp); if (o) { if (hold) endHold(); selId = o.id; const g = nodes.get(o.id); if (g && o.k === 'bp') view.target.set(g.position.x, 0, g.position.z); markSel(); Sfx.tab(); panel(); } else startHold({ k: bpWhere === 'sky' ? 'sky' : 'bp', ref: t.dataset.bp }); return; }
    const a = t.dataset.bact; if (!a) return;
    if (a === 'afkopt') { st().afk = t.checked; save(); return; }
    if (a === 'afk') { enterAfk(); return; } if (a === 'build') { setMode(mode === 'build' ? 'view' : 'build'); return; }
    if (a === 'rot') rotate(1); else if (a === 'cancel') { endHold(); Sfx.close(); } else if (a === 'move') moveSel(); else if (a === 'store') store(selId); else if (a === 'reroll') reroll(); else if (a === 'bigger') sizeStep(1); else if (a === 'smaller') sizeStep(-1); }

  // ---------- Bildschirm ----------
  function screenRoot() { if (!root) { root = document.createElement('div'); root.className = 'base-scr'; root.innerHTML = `<div class="bcv"></div><div class="bpanel"></div><div class="bbarwrap"></div>`; root.addEventListener('click', onPanel); root.addEventListener('change', onPanel); } return root; }
  UI.SCREENS.base = {
    html: () => '<div class="base-host" id="baseHost"></div>',
    mount: (el) => { const h = $('#baseHost', el); h.appendChild(screenRoot()); st(); panel(); if (!afkOn) attach($('.bcv', root)); buildPlatesIfChanged(); syncObjs(); },
    leave: () => { if (hold) endHold(); if (mode === 'build') setMode('view'); if (!afkOn) detach(); }
  };
  let plateSig = '';
  function buildPlatesIfChanged() { const s = JSON.stringify(st().plates); if (s !== plateSig && platesG) { plateSig = s; buildPlates(); } }
  Game.on((ev) => { if (ev.t === 'reset') { selId = null; if (R) { buildPlates(); syncObjs(); } } });
  return { enterAfk, exitAfk, CFG, get state() { return st(); }, _t: { startHold, commit, buyAt, validAt: (x, z) => hold ? validAt(x, z) : null } };
})();
