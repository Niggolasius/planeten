/*
 * Live-Galaxie-Karte (Early Access, Nicolas 06./08.12.): KEIN Flug, kein Looten. Alle Planeten live sichtbar,
 * neue Drops erscheinen sofort (Server lokal simuliert), Zoomen/Ziehen, Planet anklicken = Details im Inspektor,
 * Suche per Galaxie-ID oder Seriennummer, „Meine Planeten“ anspringen.
 * Platz-Regel und Punkt-Shader stammen aus space.js (UFO-Flug, für später geparkt) – Plätze bleiben identisch.
 */
const GMap = (() => {
  const kit = Gfx.kit, V3 = THREE.Vector3;
  const C = 44, ARMS = 4, MINSEP = 38, G = 160, NEARD = 420, MAXNEAR = 10;
  const RAR_ORD = ['common', 'rare', 'epic', 'legendary', 'mythic', 'sun', 'blackhole'];
  const gauss = (r) => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * r()); };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const $ = (s, el) => (el || document).querySelector(s);
  const rn = (o) => (UI.rnameH || UI.rname)(o);
  const gid = (i) => 'G-' + String(i).padStart(5, '0');

  // ---------- Plätze (identisch zu space.js) ----------
  let n = 0, pos = new Float32Array(0), prar = new Uint8Array(0); const grid = new Map();
  const ck = (cx, cz) => cx + ',' + cz;
  function freeAt(x, z) {
    const cx = Math.floor(x / G), cz = Math.floor(z / G);
    for (let a = cx - 1; a <= cx + 1; a++) for (let b = cz - 1; b <= cz + 1; b++) { const L = grid.get(ck(a, b)); if (L) for (const i of L) { const dx = pos[i * 3] - x, dz = pos[i * 3 + 2] - z; if (dx * dx + dz * dz < MINSEP * MINSEP) return false; } }
    return true;
  }
  function place(i) {
    const r = mulberry(Math.imul(i + 1, 2654435761) ^ 0x9e37);
    const rr = r(); const rar = rr < 0.65 ? 0 : rr < 0.90 ? 1 : rr < 0.98 ? 2 : rr < 0.998 ? 3 : 4;
    const base = C * Math.sqrt(i + 40); let x = 0, z = 0, rad = 0;
    for (let k = 0; k < 40; k++) {
      let th; const push = 1 + Math.max(0, k - 12) * 0.004;
      if (i < 1500) { th = r() * 6.2832; rad = -Math.log(1 - r() * 0.985) * C * 9.5 * push; if (rad > C * 22) th = (i % ARMS) * 6.2832 / ARMS + 2.6 * Math.log(rad / C) + gauss(r) * 0.5; }
      else { rad = base * (1 + gauss(r) * 0.035) * push; const loose = r() < 0.14; th = (i % ARMS) * 6.2832 / ARMS + 2.6 * Math.log(base / C) + gauss(r) * (loose ? 0.42 : 0.15); }
      x = rad * Math.cos(th); z = rad * Math.sin(th);
      if (freeAt(x, z)) break;
    }
    return { x, y: gauss(r) * (2 + rad * 0.0012), z, rar };
  }
  function ensure(N) {
    if (N <= n) return;
    if (N * 3 > pos.length) { const cap = Math.max(N + 600, n * 2); const p2 = new Float32Array(cap * 3); p2.set(pos); pos = p2; const r2 = new Uint8Array(cap); r2.set(prar); prar = r2; }
    for (let i = n; i < N; i++) { const p = place(i); pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z; prar[i] = p.rar; const k = ck(Math.floor(p.x / G), Math.floor(p.z / G)); (grid.get(k) || grid.set(k, []).get(k)).push(i); }
    n = N;
  }
  const seedOf = (i) => (Math.imul(i, 7919) + 13) | 0;
  function seedColor(seed, out, o) {
    const r = mulberry(seed | 0); r(); const a = Math.floor(r() * 0x1000000), b = Math.floor(r() * 0x1000000);
    out[o] = ((a >> 16 & 255) * 0.6 + (b >> 16 & 255) * 0.4); out[o + 1] = ((a >> 8 & 255) * 0.6 + (b >> 8 & 255) * 0.4); out[o + 2] = ((a & 255) * 0.6 + (b & 255) * 0.4);
  }
  function near(x, z, R) {
    const out = [], c0 = Math.floor((x - R) / G), c1 = Math.floor((x + R) / G), d0 = Math.floor((z - R) / G), d1 = Math.floor((z + R) / G);
    for (let a = c0; a <= c1; a++) for (let b = d0; b <= d1; b++) { const L = grid.get(ck(a, b)); if (L) for (const i of L) out.push(i); }
    return out;
  }
  const pAt = (i, v) => (v || new V3()).set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);

  // ---------- Besitzer (eigene, verbrannte, simulierte fremde) ----------
  let own = new Map(), burned = new Map(), ownSer = new Set();
  const OWNERS = ['Kosmo_Kai', 'Nebula', 'Starfairy', 'Orbitron', 'MiraX', 'Planetarian', 'Lumen', 'Quasar_99', 'Vega', 'Astro-Jo', 'Cometa', 'Zenit'];
  function refreshOwners() {
    own = new Map(); burned = new Map();
    ownSer = new Set(); for (const it of Game.S.items) if (it.t === 'planet') ownSer.add(it.rarity + ':' + it.serial);
    for (const it of Game.S.items) if (it.t === 'planet' && it.gi != null) own.set(it.gi, it);
    for (const g of Game.S.graves) if (g.gi != null) burned.set(g.gi, g);
  }
  const bornAt = new Map(), bornT = new Map(); // live hinzugekommene Plätze: Spielzeit / Shader-Zeit
  function infoOf(i) {
    const it = own.get(i);
    if (it) return { i, item: it, own: true, rarity: it.rarity, seed: it.seed, serial: it.serial, owner: 'You', at: it.got };
    const g = burned.get(i);
    if (g) return { i, burned: true, rarity: g.rarity, seed: g.seed, serial: g.serial, owner: 'burned', at: g.at };
    const rar = RAR[prar[i]], r = mulberry(i * 31 + 7); let sn = 1 + (i * 7) % 9000; while (ownSer.has(rar + ':' + sn)) sn += 9000; // simulierte Seriennr. dürfen eigene nie doppeln
    return { i, own: false, rarity: rar, seed: seedOf(i), serial: sn, owner: OWNERS[Math.floor(r() * OWNERS.length)], at: bornAt.get(i) || null };
  }
  const nameOf = (inf) => RAR_LABEL[inf.rarity] + ' ' + UI.ser(inf.serial);

  // ---------- Szene ----------
  let R = null, host = null, hud = null, active = false, stopLoop = null, gScene, cam, pts = null, geo = null, core, ring = null, cap = 0;
  const U = { uProj: { value: 500 }, uTime: { value: 0 }, uHide: { value: Array.from({ length: 16 }, () => new V3(1e9, 1e9, 1e9)) }, uSel: { value: new V3(1e9, 1e9, 1e9) } };
  const GL_COMMON = `uniform float uProj,uTime; uniform vec3 uHide[16]; uniform vec3 uSel; attribute vec3 aCol; attribute float aRar,aState,aBorn;
    vec3 rarCol(float r){ if(r<0.5) return vec3(0.68,0.71,0.78); if(r<1.5) return vec3(0.25,0.71,1.0); if(r<2.5) return vec3(0.66,0.44,1.0); if(r<3.5) return vec3(1.0,0.75,0.24); if(r<4.5) return vec3(1.0,0.25,0.48); if(r<5.5) return vec3(1.0,0.82,0.25); return vec3(0.55,0.4,1.0); }
    bool hidden(vec3 p){ for(int k=0;k<16;k++){ if(distance(p,uHide[k])<0.01) return true; } return false; }`;
  function makeScene() {
    R = new THREE.WebGLRenderer({ antialias: true }); R.outputEncoding = THREE.sRGBEncoding; R.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    R.domElement.className = 'gm-canvas';
    gScene = new THREE.Scene(); gScene.background = new THREE.Color('#05061a');
    cam = new THREE.PerspectiveCamera(50, 1, 0.5, 4e5); gScene.add(cam); kit.attachStyleLights(cam);
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    [[0, '255,235,215', 1], [0.1, '240,210,255', 0.55], [0.3, '190,150,255', 0.2], [0.6, '130,110,230', 0.05], [1, '90,80,200', 0]].forEach(([o, cc, al]) => gr.addColorStop(o, 'rgba(' + cc + ',' + al + ')')); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    core = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 })); core.scale.setScalar(2600); gScene.add(core);
    const r = mulberry(5), sp = []; for (let i = 0; i < 3500; i++) { const v = new V3(gauss(r), gauss(r), gauss(r)).normalize().multiplyScalar(2e5); sp.push(v.x, v.y, v.z); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0x8890c0, size: 1.3, sizeAttenuation: false, depthWrite: false })); stars.frustumCulled = false; gScene.add(stars);
    ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: 0xb9a0ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); gScene.add(ring);
  }
  function fillPoint(i, A) {
    const o = own.get(i), b = burned.get(i);
    seedColor(o ? o.seed : b ? b.seed : seedOf(i), A.col.array, i * 3);
    A.rar.array[i] = o ? RAR_ORD.indexOf(o.rarity) : b ? RAR_ORD.indexOf(b.rarity) : prar[i];
    A.st.array[i] = o ? 2 : b ? 1 : 0; A.born.array[i] = bornT.has(i) ? bornT.get(i) : -1e6;
    A.pos.array[i * 3] = pos[i * 3]; A.pos.array[i * 3 + 1] = pos[i * 3 + 1]; A.pos.array[i * 3 + 2] = pos[i * 3 + 2];
  }
  let A = null;
  function buildPoints() {
    ensure(Math.max(Game.S.server.gal || RULES.GALAXY_START, ...[...Game.S.items, ...Game.S.graves].map((x) => (x.gi || 0) + 1)));
    refreshOwners();
    if (pts) { gScene.remove(pts.disc, pts.glow); geo.dispose(); }
    cap = n + 4000; geo = new THREE.BufferGeometry();
    A = { pos: new THREE.BufferAttribute(new Float32Array(cap * 3), 3), col: new THREE.BufferAttribute(new Uint8Array(cap * 3), 3, true), rar: new THREE.BufferAttribute(new Float32Array(cap), 1), st: new THREE.BufferAttribute(new Float32Array(cap), 1), born: new THREE.BufferAttribute(new Float32Array(cap), 1) };
    for (let i = 0; i < n; i++) fillPoint(i, A);
    geo.setAttribute('position', A.pos); geo.setAttribute('aCol', A.col); geo.setAttribute('aRar', A.rar); geo.setAttribute('aState', A.st); geo.setAttribute('aBorn', A.born); geo.setDrawRange(0, n);
    const disc = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: U,
      vertexShader: `${GL_COMMON} varying vec3 vC,vR; varying float vRar,vOwn;
        void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); float z=max(-mv.z,0.001); float px=5.0*uProj/z;
          vC=aCol; vOwn=aState>1.5?1.0:0.0; vR=vOwn>0.5?vec3(0.37,0.88,1.0):rarCol(aRar); vRar=aRar;
          gl_PointSize=((aState>0.5&&aState<1.5)||px<2.0||hidden(position))?0.0:px*2.9; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC,vR; varying float vRar,vOwn; void main(){ vec2 p=(gl_PointCoord*2.0-1.0)*1.45; p.y=-p.y; float r=length(p);
        if(r<1.0){ vec3 n=vec3(p,sqrt(1.0-r*r)); float l=max(dot(n,normalize(vec3(-0.6,0.6,0.55))),0.0); gl_FragColor=vec4(vC*(0.25+0.85*l),1.0); return; }
        if((vRar>0.5||vOwn>0.5) && r>1.12 && r<(vOwn>0.5?1.4:1.26)){ gl_FragColor=vec4(vR,1.0); return; } discard; }` }));
    const glow = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `${GL_COMMON} varying vec3 vC; varying float vA,vNeb;
        void main(){ vec4 mv=modelViewMatrix*vec4(position,1.0); float z=max(-mv.z,0.001); float px=5.0*uProj/z;
          float br=aRar<0.5?0.45:aRar<1.5?0.8:aRar<2.5?1.1:aRar<3.5?1.8:2.6; float size=max(2.0,px*2.2*(1.0+aRar*0.15)); float a=br; vec3 c=rarCol(aRar); vNeb=0.0;
          if(aState>1.5){ c=vec3(0.37,0.88,1.0); size=max(size,8.0+2.5*sin(uTime*3.0)); a=1.7; }
          if(aState>0.5&&aState<1.5){ c=mix(aCol,vec3(0.95,0.35,0.65),0.5); size=clamp(px*7.0,3.0,320.0); a=0.4*(1.0-0.5*smoothstep(30.0,200.0,px)); vNeb=1.0; }
          else a*=1.0-smoothstep(4.0,10.0,px)*(aState>1.5?0.75:1.0);
          float age=uTime-aBorn; if(age>=0.0&&age<6.0){ float k=1.0-age/6.0; size=max(size,6.0+30.0*k); a=max(a,2.2*k); }
          if(distance(position,uSel)<0.01){ size=max(size,14.0+3.0*sin(uTime*4.0)); a=max(a,1.8); c=vec3(0.73,0.63,1.0); }
          vC=c; vA=a; gl_PointSize=(vNeb<0.5&&hidden(position))?0.0:max(size,3.5); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA,vNeb; void main(){ vec2 p=gl_PointCoord*2.0-1.0; float r=length(p); if(r>1.0) discard; float k=vNeb>0.5?exp(-r*r*3.0)*0.8:exp(-r*r*5.0); gl_FragColor=vec4(vC,k*vA); }` }));
    disc.frustumCulled = glow.frustumCulled = false; glow.renderOrder = 2;
    gScene.add(disc, glow); pts = { disc, glow };
  }
  function growTo(N) { // neue Plätze live anhängen (ohne Neuaufbau)
    const n0 = n; ensure(N); if (n > cap) { buildPoints(); return; }
    for (let i = n0; i < n; i++) fillPoint(i, A);
    ['pos', 'col', 'rar', 'st', 'born'].forEach((k) => { A[k].needsUpdate = true; }); geo.setDrawRange(0, n);
  }

  // ---------- Kamera ----------
  const cv = { t: new V3(), dist: 9000, yaw: 0.6, pitch: 1.05 }; // aktuell
  const tg = { t: new V3(), dist: 9000, yaw: 0.6, pitch: 1.05 }; // Ziel
  let fly = null;
  function frameAll() { ensure(1); let m = 0; for (let i = 0; i < n; i += 7) m = Math.max(m, Math.hypot(pos[i * 3], pos[i * 3 + 2])); tg.t.set(0, 0, 0); tg.dist = clamp(m * 1.75, 2000, 3e5); }
  function focus(i, dist) {
    if (i == null || i < 0) return; ensure(i + 1); if (!pts || i >= n) return;
    const p = pAt(i); fly = { from: cv.t.clone(), to: p, d0: cv.dist, d1: dist || 70, t: 0, T: clamp(0.6 + Math.log10(cv.t.distanceTo(p) + 10) * 0.35, 0.8, 2.2) };
    select(i);
  }
  function camUpdate(dt) {
    if (fly) {
      fly.t += dt / fly.T; const k = fly.t >= 1 ? 1 : 1 - Math.pow(1 - fly.t, 3);
      const hop = Math.sin(Math.min(1, fly.t) * Math.PI) * Math.min(fly.from.distanceTo(fly.to) * 0.8, 6000);
      cv.t.lerpVectors(fly.from, fly.to, k); cv.dist = Math.exp(Math.log(fly.d0) + (Math.log(fly.d1) - Math.log(fly.d0)) * k) + hop * (1 - k * 0.5) * 0.6;
      tg.t.copy(cv.t); tg.dist = cv.dist; if (fly.t >= 1) { tg.dist = fly.d1; fly = null; }
    } else {
      const f = 1 - Math.exp(-dt * 9); cv.t.lerp(tg.t, f); cv.dist = Math.exp(Math.log(cv.dist) + (Math.log(tg.dist) - Math.log(cv.dist)) * f);
    }
    cv.yaw += (tg.yaw - cv.yaw) * (1 - Math.exp(-dt * 9)); cv.pitch += (tg.pitch - cv.pitch) * (1 - Math.exp(-dt * 9));
    const cp = Math.cos(cv.pitch), sp = Math.sin(cv.pitch);
    cam.position.set(cv.t.x + Math.sin(cv.yaw) * cp * cv.dist, cv.t.y + sp * cv.dist, cv.t.z + Math.cos(cv.yaw) * cp * cv.dist); cam.lookAt(cv.t);
    cam.near = clamp(cv.dist * 0.02, 0.3, 500); cam.far = cv.dist * 40 + 4e5; cam.updateProjectionMatrix();
  }
  function pan(dx, dy) { // Bildschirm-Pixel → Ebene
    const s = tg.dist * 0.0016, c = Math.cos(cv.yaw), si = Math.sin(cv.yaw); fly = null;
    tg.t.x += (-dx * c - dy * si) * s; tg.t.z += (dx * si - dy * c) * s;
  }
  const zoom = (k) => { fly = null; tg.dist = clamp(tg.dist * k, 18, 3e5); };

  // ---------- Echte 3D-Planeten in der Nähe ----------
  const built = new Map(), pending = new Set(); let lastNear = -1;
  function updateNear(t) {
    if (t - lastNear < 0.3) return; lastNear = t;
    const want = cv.dist < NEARD ? near(cv.t.x, cv.t.z, cv.dist * 1.2).map((i) => [i, (pos[i * 3] - cv.t.x) ** 2 + (pos[i * 3 + 2] - cv.t.z) ** 2]).filter((x) => !burned.has(x[0])).sort((a, b) => a[1] - b[1]).slice(0, MAXNEAR) : [];
    const W = new Set(want.map((x) => x[0]));
    for (const [i, b] of built) if (!W.has(i)) { gScene.remove(b.g); kit.disposePlanet(b.g); built.delete(i); }
    for (const [i] of want) if (!built.has(i) && !pending.has(i)) {
      pending.add(i); const inf = infoOf(i), it = inf.item || { rarity: inf.rarity, seed: inf.seed };
      Gfx.build(it).then((g) => { pending.delete(i); if (!active || built.has(i) || !W.has(i)) { kit.disposePlanet(g); return; } pAt(i, g.position); g.scale.setScalar(0.9); g.rotation.set(0.25, i, 0.1); gScene.add(g); built.set(i, { g }); }).catch(() => pending.delete(i));
    }
    let k = 0; for (const [i] of built) if (k < 16) U.uHide.value[k++].set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    for (; k < 16; k++) U.uHide.value[k].set(1e9, 1e9, 1e9);
  }

  // ---------- Live: Drops anderer Spieler (lokal simuliert) ----------
  const ticker = []; let nextDrop = 0, dropsMin = [];
  function liveDrop(t) {
    if (t < nextDrop || !Game.S.online) return; nextDrop = t + 1.5 + Math.random() * 3.5;
    const S = Game.S; S.server.gal = (S.server.gal || RULES.GALAXY_START) + 1; const i = S.server.gal - 1;
    bornAt.set(i, Game.now()); bornT.set(i, U.uTime.value); growTo(i + 1);
    const inf = infoOf(i); ticker.unshift({ i, at: Date.now() }); ticker.length = Math.min(ticker.length, 6); dropsMin.push(Date.now());
    renderTicker(); renderStats();
    if (UI.sel().cur == null) UI.renderInsp();
    if (inf.rarity === 'legendary' || inf.rarity === 'mythic') UI.toast(`${nameOf(inf)} just appeared in the Galaxy`, 'ok');
  }

  // ---------- Auswahl, Inspektor ----------
  let selI = null;
  function select(i) { selI = i; if (i == null) U.uSel.value.set(1e9, 1e9, 1e9); else pAt(i, U.uSel.value); const s = UI.sel(); s.cur = i == null ? null : 'g:' + i; UI.renderInsp(); Sfx.tick && Sfx.tick(); }
  const ago = (ms) => { const s = Math.max(1, Math.round((Game.now() - ms) / 1000)); return s < 60 ? s + ' s ago' : s < 3600 ? Math.round(s / 60) + ' min ago' : Math.round(s / 3600) + ' h ago'; };
  function inspHtml(id) {
    if (id == null || String(id).slice(0, 2) !== 'g:') return overviewHtml();
    const i = +id.slice(2); if (!(i < n)) return overviewHtml(); const inf = infoOf(i);
    return `<div id="dvslot"></div><h2>${inf.burned ? 'Nebula of ' : ''}${rn({ rarity: inf.rarity, serial: inf.serial })}</h2><div class="sub">${inf.own ? 'Your planet' : inf.burned ? 'Burned planet' : 'Owned by ' + UI.esc(inf.owner)}</div>
      <div class="btns">${inf.own ? `<button class="btn primary" data-act="openItem" data-id="${inf.item.id}">Open in inventory</button>` : ''}<button class="btn ghost" data-act="gmClear">Back to overview</button></div>
      <dl><dt>Galaxy ID</dt><dd class="sn">${gid(i)}</dd><dt>Rarity</dt><dd>${UI.rr ? UI.rr(inf.rarity) : RAR_LABEL[inf.rarity]}</dd><dt>Owner</dt><dd>${inf.own ? 'You' : inf.burned ? '—' : UI.esc(inf.owner)}</dd>
      ${inf.at ? `<dt>Appeared</dt><dd>${ago(inf.at)}</dd>` : ''}<dt>Distance to core</dt><dd>${Math.round(Math.hypot(pos[i * 3], pos[i * 3 + 2])).toLocaleString('en-US')} ly</dd></dl>`;
  }
  function overviewHtml() {
    const mine = [...own.values()].sort((a, b) => RAR_ORD.indexOf(b.rarity) - RAR_ORD.indexOf(a.rarity) || a.serial - b.serial);
    return `<div class="lab">Live Galaxy</div><dl><dt>Planets</dt><dd class="sn" id="gmN">${n.toLocaleString('en-US')}</dd><dt>New in last minute</dt><dd class="sn" id="gmM">${dropsMin.filter((x) => Date.now() - x < 60000).length}</dd><dt>Yours</dt><dd class="sn">${mine.length}</dd></dl>
      <hr><div class="lab">Your planets</div><div class="gm-mine">${mine.map((it) => `<button class="gm-row" data-act="gmGo" data-i="${it.gi}"><i class="gm-dot" style="--c:${RAR_COLOR[it.rarity]}"></i><span>${rn(it)}</span><span class="muted sn">${gid(it.gi)}</span></button>`).join('') || '<div class="muted small">No planets yet. Open a Signal Card first.</div>'}</div>`;
  }
  function viewItem(id) { if (String(id).slice(0, 2) !== 'g:') return null; const inf = infoOf(+id.slice(2)); return inf.item || (inf.burned ? null : { id, t: 'planet', rarity: inf.rarity, seed: inf.seed, serial: inf.serial }); }

  // ---------- Suche ----------
  function search(q) {
    q = String(q || '').trim().toLowerCase(); if (!q) return [];
    const m = q.match(/^g-?0*(\d+)$/); if (m) { const i = +m[1]; return i < n ? [i] : []; }
    const rw = RAR.find((r) => q.startsWith(r.slice(0, 3))); const num = +(q.replace(/[^0-9]/g, '') || NaN); if (!isFinite(num)) return [];
    const out = []; for (let i = 0; i < n && out.length < 8; i++) { const inf = infoOf(i); if (inf.burned) continue; if (inf.serial === num && (!rw || inf.rarity === rw)) out.push(i); }
    out.sort((a, b) => (own.has(b) ? 1 : 0) - (own.has(a) ? 1 : 0)); return out;
  }
  function renderResults(L, q) {
    const el = $('#gmRes', hud); if (!el) return;
    el.hidden = !q; el.innerHTML = L.length ? L.map((i) => { const inf = infoOf(i); return `<button class="gm-row" data-act="gmGo" data-i="${i}"><span>${rn({ rarity: inf.rarity, serial: inf.serial })}</span><span class="muted">${inf.own ? 'You' : UI.esc(inf.owner)}</span><span class="muted sn">${gid(i)}</span></button>`; }).join('') : '<div class="muted small gm-none">No planet with this ID or serial number</div>';
  }

  // ---------- HUD ----------
  const HUD = `<div class="gm-top"><div class="gm-search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input class="input" id="gmQ" placeholder="Search Galaxy ID or serial no., e.g. G-02417 or Rare 7052" autocomplete="off" spellcheck="false"></div><div class="gm-res" id="gmRes" hidden></div></div>
    <div class="gm-stats"><span class="gm-live"><i></i>Live</span><span id="gmStat"></span></div>
    <div class="gm-ticker" id="gmTick"></div>
    <div class="gm-ctl"><button class="btn sm" data-act="gmMine" title="Jump to your planets (F)">${UI.kb('F')}My planets</button><button class="btn sm" data-act="gmAll" title="Whole galaxy (Home)">${UI.kb('H')}Whole galaxy</button><button class="btn sm icon" data-act="gmZoom" data-k="0.6" aria-label="Zoom in">+</button><button class="btn sm icon" data-act="gmZoom" data-k="1.6" aria-label="Zoom out">−</button></div>
    <div class="gm-help">Drag to move · Wheel to zoom · Click a planet for details</div>`;
  function renderStats() { const e = $('#gmStat', hud); if (e) e.textContent = n.toLocaleString('en-US') + ' planets · ' + dropsMin.filter((x) => Date.now() - x < 60000).length + ' new / min'; const a = $('#gmN'), b = $('#gmM'); if (a) a.textContent = n.toLocaleString('en-US'); if (b) b.textContent = dropsMin.filter((x) => Date.now() - x < 60000).length; dropsMin = dropsMin.filter((x) => Date.now() - x < 60000); }
  function renderTicker() { const e = $('#gmTick', hud); if (!e) return; e.innerHTML = ticker.map((x) => { const inf = infoOf(x.i); return `<button class="gm-tk" data-act="gmGo" data-i="${x.i}"><b>${rn({ rarity: inf.rarity, serial: inf.serial })}</b><span class="muted">${UI.esc(inf.owner)}</span></button>`; }).join(''); }
  let mineIdx = 0;
  function mineNext() { const L = [...own.keys()]; if (!L.length) { UI.toast('You have no planets in the Galaxy yet.', 'err'); return; } focus(L[mineIdx++ % L.length], 60); }

  // ---------- Eingabe ----------
  const tmp = new V3();
  function pick(mx, my, rc) {
    let best = -1, bd = 24 * 24;
    for (let i = 0; i < n; i++) { if (burned.has(i)) continue; tmp.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).project(cam); if (tmp.z > 1 || tmp.z < -1) continue; const sx = (tmp.x + 1) / 2 * rc.width - mx, sy = (1 - tmp.y) / 2 * rc.height - my, dd = sx * sx + sy * sy; if (dd < bd) { bd = dd; best = i; } }
    return best;
  }
  function bindPointer(el) {
    let drag = null;
    el.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: 0, rot: e.button === 2 || e.shiftKey }; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => {
      if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
      if (drag.rot) { tg.yaw -= dx * 0.005; tg.pitch = clamp(tg.pitch + dy * 0.004, 0.25, 1.5); } else pan(dx, dy);
    });
    el.addEventListener('pointerup', (e) => { const d = drag; drag = null; if (!d || d.moved > 6) return; const rc = el.getBoundingClientRect(); const i = pick(e.clientX - rc.left, e.clientY - rc.top, rc); if (i >= 0) focus(i, Math.min(cv.dist, 70)); else select(null); });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  }
  const keys = {};
  const typing = () => { const a = document.activeElement; return a && a.matches && a.matches('input,select,textarea'); };
  function onKey(e) {
    if (!active || typing() || e.ctrlKey || e.metaKey || document.querySelector('#modal')) return;
    const k = e.key.toLowerCase();
    if (k === 'f') { mineNext(); e.preventDefault(); } else if (k === 'h' || k === 'home') { frameAll(); select(null); e.preventDefault(); }
    else if (k === '+' || k === '=' || k === 'e') { zoom(0.7); e.preventDefault(); } else if (k === '-' || k === 'q') { zoom(1.45); e.preventDefault(); }
    else if (k === '/') { const q = $('#gmQ', hud); if (q) { q.focus(); e.preventDefault(); } }
    else if (k === 'enter' && selI == null) { const rc = R.domElement.getBoundingClientRect(); const i = pick(rc.width / 2, rc.height / 2, rc); if (i >= 0) { focus(i, Math.min(cv.dist, 70)); e.preventDefault(); } }
  }
  const keyState = (e, on) => { if (!active || typing()) return; const k = e.key; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd', 'W', 'A', 'S', 'D'].includes(k)) { keys[k.toLowerCase()] = on; if (on) e.preventDefault(); } };
  addEventListener('keydown', (e) => { keyState(e, true); if (e.type === 'keydown') onKey(e); }, true);
  addEventListener('keyup', (e) => keyState(e, false), true);
  const pad = { x: 0, y: 0, z: 0 };
  function padInput(p) { const dz = (v) => Math.abs(v) < 0.15 ? 0 : v; pad.x = dz(p.axes[0] || 0); pad.y = dz(p.axes[1] || 0); pad.z = dz(p.axes[3] || 0) + ((p.buttons[7] && p.buttons[7].value) || 0) * -1 + ((p.buttons[6] && p.buttons[6].value) || 0); }

  // ---------- Schleife ----------
  let tSec = 0;
  function step(dt) {
    if (!active || !host) return; tSec += dt; U.uTime.value = tSec;
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    if (R.domElement.width !== Math.floor(w * R.getPixelRatio()) || R.domElement.height !== Math.floor(h * R.getPixelRatio())) R.setSize(w, h, false);
    if (cam.aspect !== w / h) { cam.aspect = w / h; cam.updateProjectionMatrix(); }
    U.uProj.value = R.getDrawingBufferSize(new THREE.Vector2()).y / (2 * Math.tan(cam.fov * Math.PI / 360));
    const kx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + pad.x, ky = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0) + pad.y;
    if (kx || ky) pan(-kx * 700 * dt, -ky * 700 * dt); if (pad.z) zoom(Math.exp(pad.z * dt * 1.8));
    camUpdate(dt); liveDrop(tSec); updateNear(tSec);
    for (const [, b] of built) b.g.rotation.y += dt * 0.15;
    core.material.opacity = clamp(0.25 + cv.dist / 20000, 0.25, 0.7);
    if (Math.floor(tSec) !== Math.floor(tSec - dt)) renderStats();
    R.render(gScene, cam);
  }

  // ---------- Ein-/Aushängen ----------
  let firstMount = true;
  function mount(el) {
    if (!R) makeScene();
    host = el; host.appendChild(R.domElement);
    hud = document.createElement('div'); hud.className = 'gm-hud'; hud.innerHTML = HUD; host.appendChild(hud);
    if (!R.domElement._bound) { bindPointer(R.domElement); R.domElement._bound = true; }
    const q = $('#gmQ', hud); q.addEventListener('input', () => renderResults(search(q.value), q.value.trim()));
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const L = search(q.value); if (L.length) { focus(L[0], 60); q.blur(); renderResults([], ''); } else UI.nope && UI.nope(q); e.stopPropagation(); } if (e.key === 'Escape') { q.value = ''; renderResults([], ''); q.blur(); e.stopPropagation(); } });
    buildPoints(); for (const [i, b] of built) { gScene.remove(b.g); kit.disposePlanet(b.g); } built.clear(); lastNear = -1;
    if (firstMount) { frameAll(); cv.t.copy(tg.t); cv.dist = tg.dist * 1.25; firstMount = false; }
    active = true; renderStats(); renderTicker();
    if (selI != null) { UI.sel().cur = 'g:' + selI; UI.renderInsp(); }
    if (!stopLoop) stopLoop = Gfx.loop((dt) => step(dt));
  }
  function unmount() {
    active = false; for (const k in keys) keys[k] = false;
    if (stopLoop) { stopLoop(); stopLoop = null; }
    if (hud) { hud.remove(); hud = null; }
    if (R && R.domElement.parentNode) R.domElement.remove();
    host = null;
  }
  Game.on((e) => { if (active && (e.t === 'inv' || e.t === 'burn')) { refreshOwners(); buildPoints(); } });
  return { mount, unmount, focus, select, inspHtml, viewItem, search, mineNext, frameAll: () => { frameAll(); select(null); }, zoom, padInput, get active() { return active; }, get n() { return n; } };
})();
