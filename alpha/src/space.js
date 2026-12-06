/*
 * Alpha – Galaxie: mit dem eigenen Schiff von Planet zu Planet fliegen, "E" zum Betreten, auf dem Planeten laufen (ohne Monster).
 * Platz-Regel aus dem Galaxie-Prototyp (logarithmische Spirale, Mindestabstand). Eigene Planeten liegen auf ihrem Galaxie-Platz (item.gi).
 */
const Space = (() => {
  const kit = Gfx.kit, V3 = THREE.Vector3;
  const C = 44, ARMS = 4, MINSEP = 38, G = 160, NEAR = 240, MAXNEAR = 10, ENTER = 17;
  const RAR_ORD = ['common', 'rare', 'epic', 'legendary', 'mythic', 'sun', 'blackhole'];
  const gauss = (r) => { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * r()); };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const $ = (s, el) => (el || document).querySelector(s);

  // ---------- Galaxie-Plätze ----------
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

  // Wem gehört Platz i?
  let own = new Map(), burned = new Map();
  function refreshOwners() {
    own = new Map(); burned = new Map();
    for (const it of Game.S.items) if (it.t === 'planet' && it.gi != null) own.set(it.gi, it);
    for (const g of Game.S.graves) if (g.gi != null) burned.set(g.gi, g);
  }
  function infoOf(i) {
    const it = own.get(i);
    if (it) return { i, item: it, own: true, rarity: it.rarity, seed: it.seed, name: RAR_LABEL[it.rarity] + ' ' + UI.ser(it.serial), owner: 'Du' };
    const g = burned.get(i);
    if (g) return { i, burned: true, rarity: g.rarity, seed: g.seed, name: 'Nebel von ' + RAR_LABEL[g.rarity] + ' ' + UI.ser(g.serial), owner: 'verbrannt' };
    const rar = RAR[prar[i]], r = mulberry(i * 31 + 7);
    const owners = ['Kosmo_Kai', 'Nebula', 'Sternfee', 'Orbitron', 'MiraX', 'Planetarier', 'Lumen', 'Quasar_99', 'Vega', 'Astro-Jo', 'Kometin', 'Zenit'];
    return { i, own: false, rarity: rar, seed: seedOf(i), name: RAR_LABEL[rar] + ' ' + UI.ser(1 + (i * 7) % 9000), owner: owners[Math.floor(r() * owners.length)] };
  }

  // ---------- Renderer, Szenen ----------
  let R = null, host = null, hud = null, active = false, stopLoop = null;
  let gScene, cam, pts = null, ptsGeo = null, core, starsBg, shipG = null, shipId = null, shipGlow;
  const U = { uProj: { value: 500 }, uTime: { value: 0 }, uBoost: { value: 1 }, uHide: { value: Array.from({ length: 16 }, () => new V3(1e9, 1e9, 1e9)) } };
  const GL_COMMON = `uniform float uProj,uTime,uBoost; uniform vec3 uHide[16]; attribute vec3 aCol; attribute float aRar,aState;
    vec3 rarCol(float r){ if(r<0.5) return vec3(0.62,0.66,0.76); if(r<1.5) return vec3(0.30,0.64,1.0); if(r<2.5) return vec3(0.69,0.36,1.0); if(r<3.5) return vec3(1.0,0.69,0.18); if(r<4.5) return vec3(1.0,0.24,0.43); if(r<5.5) return vec3(1.0,0.82,0.25); return vec3(0.69,0.42,1.0); }
    bool hidden(vec3 p){ for(int k=0;k<16;k++){ if(distance(p,uHide[k])<0.01) return true; } return false; }`;
  function makeScene() {
    R = new THREE.WebGLRenderer({ antialias: true });
    R.outputEncoding = THREE.sRGBEncoding; R.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    R.domElement.className = 'space-canvas';
    gScene = new THREE.Scene(); gScene.background = new THREE.Color('#04050c');
    cam = new THREE.PerspectiveCamera(60, 1, 0.1, 2e5); gScene.add(cam); kit.attachStyleLights(cam);
    // Kern-Leuchten
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    [[0, '255,235,205', 1], [0.1, '255,220,185', 0.6], [0.3, '235,180,170', 0.22], [0.6, '170,140,210', 0.05], [1, '120,100,200', 0]].forEach(([o, cc, al]) => gr.addColorStop(o, 'rgba(' + cc + ',' + al + ')')); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    core = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 })); core.scale.setScalar(2600); gScene.add(core);
    const r = mulberry(5), sp = []; for (let i = 0; i < 3500; i++) { const v = new V3(gauss(r), gauss(r), gauss(r)).normalize().multiplyScalar(9e4); sp.push(v.x, v.y, v.z); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    starsBg = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0x8088b0, size: 1.4, sizeAttenuation: false, depthWrite: false })); starsBg.frustumCulled = false; gScene.add(starsBg);
    shipGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: core.material.map, color: 0x7fe8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.5 }));
  }
  function buildPoints() {
    ensure(Math.max(Game.S.server.gal || RULES.GALAXY_START, ...[...Game.S.items, ...Game.S.graves].map((x) => (x.gi || 0) + 1)));
    refreshOwners();
    if (pts) { gScene.remove(pts.disc, pts.glow); ptsGeo.dispose(); }
    const geo = new THREE.BufferGeometry(), col = new Uint8Array(n * 3), rar = new Float32Array(n), st = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const o = own.get(i), b = burned.get(i);
      seedColor(o ? o.seed : b ? b.seed : seedOf(i), col, i * 3);
      rar[i] = o ? RAR_ORD.indexOf(o.rarity) : b ? RAR_ORD.indexOf(b.rarity) : prar[i];
      st[i] = o ? 2 : b ? 1 : 0;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos.slice(0, n * 3), 3)); geo.setAttribute('aCol', new THREE.BufferAttribute(col, 3, true));
    geo.setAttribute('aRar', new THREE.BufferAttribute(rar, 1)); geo.setAttribute('aState', new THREE.BufferAttribute(st, 1));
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
          vC=c; vA=a*uBoost; gl_PointSize=(vNeb<0.5&&hidden(position))?0.0:max(size,1.5+uBoost); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA,vNeb; void main(){ vec2 p=gl_PointCoord*2.0-1.0; float r=length(p); if(r>1.0) discard; float k=vNeb>0.5?exp(-r*r*3.0)*0.8:exp(-r*r*5.0); gl_FragColor=vec4(vC,k*vA); }` }));
    disc.frustumCulled = glow.frustumCulled = false; glow.renderOrder = 2;
    gScene.add(disc, glow); pts = { disc, glow }; ptsGeo = geo;
  }

  // ---------- Flug-Zustand ----------
  const FKEY = 'planet-alpha-flight';
  const ship = { p: new V3(), v: new V3(), yaw: 0, bank: 0, pitchVis: 0 };
  let camYawOff = 0, camPitch = 0.32, camDist = 11, camIdle = 0, mapK = 0, mapOn = false, course = null, arrived = false;
  let built = new Map(), pending = new Set(), lastNear = 0, nearest = null, wantLabels = true;
  const keys = {};
  function loadFlight() {
    let f = null; try { f = JSON.parse(localStorage.getItem(FKEY) || 'null'); } catch (e) {}
    if (f && isFinite(f.x)) { ship.p.set(f.x, f.y, f.z); ship.yaw = f.yaw || 0; return; }
    const first = Game.S.items.find((x) => x.t === 'planet' && x.gi != null);
    const i = first ? first.gi : (RULES.GALAXY_START - 1); ensure(i + 1);
    const c = pAt(i), out = c.clone().setY(0).normalize(); if (!isFinite(out.x) || out.lengthSq() < 0.5) out.set(1, 0, 0);
    ship.p.copy(c).addScaledVector(out, 30).y += 3; ship.yaw = Math.atan2(out.x, out.z);
  }
  function saveFlight() { try { localStorage.setItem(FKEY, JSON.stringify({ x: ship.p.x, y: ship.p.y, z: ship.p.z, yaw: ship.yaw })); } catch (e) {} }
  const fwd = (yaw, out) => (out || new V3()).set(-Math.sin(yaw), 0, -Math.cos(yaw));

  function ensureShip() {
    const id = Game.S.ship; const it = Game.byId(id) || Game.S.items.find((x) => x.t === 'ufo');
    if (shipG && shipId === (it && it.id)) return;
    if (shipG) { shipG.remove(shipGlow); gScene.remove(shipG); kit.disposePlanet(shipG); shipG = null; }
    if (!it) return;
    shipId = it.id; shipG = new THREE.Group(); const u = Gfx.buildUfoGroup(it); u.scale.setScalar(0.2); shipG.add(u); shipG.userData.u = u;
    shipGlow.scale.setScalar(2.4); shipGlow.position.y = -0.55; shipG.add(shipGlow);
    gScene.add(shipG);
  }
  function setCourse(i) {
    course = i; arrived = false; mapOn = false; Sfx.whoosh(0.7, 0.18);
    const inf = infoOf(i); UI.toast('Kurs gesetzt: ' + inf.name, 'ok'); renderList();
  }

  // ---------- Nahe Planeten als echte 3D-Modelle ----------
  function updateNear(t) {
    if (t - lastNear < 0.25) return; lastNear = t;
    const cand = near(ship.p.x, ship.p.z, NEAR).map((i) => [i, (pos[i * 3] - ship.p.x) ** 2 + (pos[i * 3 + 1] - ship.p.y) ** 2 + (pos[i * 3 + 2] - ship.p.z) ** 2])
      .filter((x) => x[1] < NEAR * NEAR && !burned.has(x[0])).sort((a, b) => a[1] - b[1]).slice(0, MAXNEAR);
    const want = new Set(cand.map((x) => x[0]));
    for (const [i, b] of built) if (!want.has(i)) { gScene.remove(b.g); kit.disposePlanet(b.g); built.delete(i); }
    for (const [i] of cand) if (!built.has(i) && !pending.has(i)) {
      pending.add(i); const inf = infoOf(i), it = inf.item || { rarity: inf.rarity, seed: inf.seed };
      Gfx.build(it).then((g) => { pending.delete(i); if (!active || mode !== 'fly' || built.has(i)) { kit.disposePlanet(g); return; } pAt(i, g.position); g.rotation.set(0.25, i, 0.1); gScene.add(g); built.set(i, { g, t0: performance.now(), inf }); });
    }
    nearest = cand.length ? { i: cand[0][0], d: Math.sqrt(cand[0][1]) } : null;
    let k = 0; for (const [i] of built) if (k < 16) U.uHide.value[k++].set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    for (; k < 16; k++) U.uHide.value[k].set(1e9, 1e9, 1e9);
  }

  // ---------- Saugstrahl (Q): 3 s fester Ablauf, danach Loot-Popup ----------
  let SK = null, lastSK = null, suckCam = 0; const SUCK_D = 3;
  const beamMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uK: { value: 0 } },
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float uT,uK; varying vec2 vU;
      vec3 pal(float x){ return 0.5+0.5*cos(6.2832*(x+vec3(0.0,0.33,0.67))); }
      void main(){ float stripes=0.5+0.5*sin(vU.y*38.0+uT*16.0); float swirl=0.5+0.5*sin(vU.x*6.2832*3.0+vU.y*12.0-uT*7.0);
        float edge=pow(sin(vU.x*3.14159),0.0)*1.0; float core=smoothstep(0.0,0.5,1.0-abs(vU.x*2.0-1.0));
        vec3 c=mix(vec3(0.2,0.95,1.0),vec3(0.75,0.35,1.0),swirl); c=mix(c,pal(vU.y*0.6-uT*0.35),0.35); c+=vec3(1.0)*pow(stripes,6.0)*0.6;
        float a=(0.25+0.55*stripes*swirl)*uK*(0.35+0.65*core)*smoothstep(0.0,0.08,vU.y)*smoothstep(1.0,0.9,vU.y); gl_FragColor=vec4(c*1.4,a); }` });
  function suckStart(i) {
    if (SK || busyT || mode !== 'fly') return;
    const inf = infoOf(i);
    if (inf.own) { UI.toast('Deine eigenen Planeten kannst du nicht aussaugen.', 'err'); return; }
    if (Gfx.isStar(inf.rarity) || inf.burned) { UI.toast('Hier gibt es nichts zu holen.', 'err'); return; }
    if (Game.looted(i)) { UI.toast('Diesen Planeten hast du schon ausgesaugt. Jeder Planet geht nur einmal.', 'err'); return; }
    const b = built.get(i) || { g: null };
    busyT = 1; course = null; mapOn = false;
    const pc = b.g ? b.g.position.clone() : pAt(i), rad = 5;
    const up = new V3(0, 1, 0), hover = pc.clone().addScaledVector(up, rad + 7.5);
    // Strahl: offener Kegel vom Schiff (oben, schmal) zum Planeten (unten, breit)
    const len = hover.y - pc.y - rad * 0.4;
    const geo = new THREE.CylinderGeometry(0.55, rad * 0.95, len, 48, 24, true); geo.translate(0, -len / 2, 0);
    const beam = new THREE.Mesh(geo, beamMat()); beam.position.copy(hover).y -= 0.6; beam.renderOrder = 5; gScene.add(beam);
    // Teilchen: steigen vom Planeten spiralförmig in den Strahl
    const NP = 420, pp = new Float32Array(NP * 3), pd = []; for (let k = 0; k < NP; k++) pd.push({ a: Math.random() * 6.2832, r: Math.random(), y: Math.random(), s: 0.35 + Math.random() * 0.9 });
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    const pts2 = new THREE.Points(pg, new THREE.PointsMaterial({ map: core.material.map, color: 0x9ff3ff, size: 0.5, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); pts2.frustumCulled = false; gScene.add(pts2);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: core.material.map, color: 0xb07dff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); glow.position.copy(pc); glow.scale.setScalar(rad * 5); gScene.add(glow);
    SK = { i, inf, b, pc, rad, hover, beam, len, pts: pts2, pd, glow, t: 0, t0: performance.now(), D: SUCK_D, s0: b.g ? b.g.scale.x : 1, done: false };
    Sfx.suck(SUCK_D); renderSuckHud(true);
  }
  function suckStep(dt) {
    const S2 = SK; S2.t = (performance.now() - S2.t0) / 1000; const k = Math.min(1, S2.t / S2.D), up = Math.min(1, S2.t / 0.35), out = S2.t > S2.D ? Math.max(0, 1 - (S2.t - S2.D) / 0.35) : 1;
    S2.beam.material.uniforms.uT.value = S2.t; S2.beam.material.uniforms.uK.value = up * out * (0.8 + 0.4 * Math.sin(S2.t * 22) * k);
    S2.beam.scale.set(0.6 + 0.4 * up, up, 0.6 + 0.4 * up);
    // Planet zittert, leuchtet auf und wird leicht nach oben gezogen
    if (!S2.b.g && built.get(S2.i)) { S2.b = built.get(S2.i); S2.s0 = 1; }
    const j = k * 0.12; if (S2.b.g) { S2.b.g.position.set(S2.pc.x + (Math.random() - 0.5) * j, S2.pc.y + k * 0.8 + (Math.random() - 0.5) * j, S2.pc.z + (Math.random() - 0.5) * j);
    S2.b.g.scale.setScalar(S2.s0 * (1 - 0.06 * k + 0.02 * Math.sin(S2.t * 30) * k)); }
    S2.glow.material.opacity = 0.65 * k * out; S2.glow.position.copy(S2.pc).y += k * 0.8;
    const P = S2.pts.geometry.attributes.position.array, top = S2.hover.y - 0.6, bot = S2.pc.y + S2.rad * 0.6;
    S2.pd.forEach((p, n) => { p.y += dt * p.s * (0.6 + 1.6 * k); if (p.y > 1) { p.y -= 1; p.r = Math.random(); }
      const yy = bot + (top - bot) * p.y, rr = (S2.rad * 0.85 * (1 - p.y) + 0.4 * p.y) * (0.3 + 0.7 * p.r), a = p.a + S2.t * (2 + 4 * p.y);
      P[n * 3] = S2.pc.x + Math.cos(a) * rr; P[n * 3 + 1] = yy; P[n * 3 + 2] = S2.pc.z + Math.sin(a) * rr; });
    S2.pts.geometry.attributes.position.needsUpdate = true; S2.pts.material.opacity = 0.9 * up * out;
    S2.pts.material.color.setHSL((0.5 + S2.t * 0.15) % 1, 0.9, 0.7);
    const bar = $('#spSuckBar', hud); if (bar) bar.style.transform = `scaleX(${k.toFixed(3)})`;
    if (S2.t >= S2.D && !S2.done) { S2.done = true; const r = Game.suck(S2.i, S2.inf.rarity); showSuckLoot(r.ok ? r.gain : null, S2.inf); }
    if (S2.t >= S2.D + 0.4) suckEnd();
  }
  function suckEnd() {
    const S2 = SK; if (!S2) return; SK = null; lastSK = S2;
    gScene.remove(S2.beam, S2.pts, S2.glow); S2.beam.geometry.dispose(); S2.beam.material.dispose(); S2.pts.geometry.dispose(); S2.pts.material.dispose(); S2.glow.material.dispose();
    if (S2.b.g) { S2.b.g.position.copy(S2.pc); S2.b.g.scale.setScalar(S2.s0); }
    renderSuckHud(false); $('#spPrompt', hud).dataset.k = '';
  }
  function renderSuckHud(on) { const el = $('#spSuck', hud); if (!el) return; el.hidden = !on; if (on) el.innerHTML = `<div class="sp-suckt">Saugstrahl aktiv · ${UI.esc(SK.inf.name)}</div><div class="sp-suckb"><i id="spSuckBar"></i></div>`; }
  function showSuckLoot(g, inf) {
    const el = $('#spLoot', hud); if (!el) return;
    const items = g ? [['staub', g.staub, 'Staub']].filter((x) => x[1] > 0) : [];
    el.innerHTML = `<div class="sp-lootbox"><div class="sp-lh"><span>Ausbeute</span><b>${UI.esc(inf.name)}</b></div>
      <div class="sp-li">${items.map(([k, v, l], n) => `<div class="sp-it ${k}" style="animation-delay:${n * 90}ms"><span class="ic">${UI.IC[k]}</span><b>+${UI.de(v)}</b><small>${l}</small></div>`).join('') || '<div class="muted">Nichts gefunden.</div>'}</div>
      <div class="sp-lf"><span class="muted small">Jeder Planet nur einmal · Werte sind Platzhalter</span><button class="btn primary" data-sp="lootok">Weiter${kbd('Enter')}</button></div></div>`;
    el.hidden = false; requestAnimationFrame(() => el.classList.add('on'));
    
    const onK = (e) => { if (e.key === 'Enter' || e.key === 'Escape' || e.code === 'KeyQ') { e.preventDefault(); e.stopPropagation(); suckClose(); } };
    el._k = onK; addEventListener('keydown', onK, true);
    setTimeout(() => { const b = el.querySelector('.btn'); if (b) b.focus({ preventScroll: true }); }, 50);
  }
  function suckClose() {
    const el = $('#spLoot', hud); if (!el || el.hidden) return; if (el._k) removeEventListener('keydown', el._k, true);
    el.classList.remove('on'); setTimeout(() => { el.hidden = true; el.innerHTML = ''; }, 130); busyT = 0; Sfx.close && Sfx.close();
  }

  // ---------- Laufen ----------
  let mode = 'fly', W = null; // W = Lauf-Welt
  const RW = 60;
  function walkJson(it) {
    const p = JSON.parse(JSON.stringify(Gfx.planetJson(it)));
    p.shape.radius = RW; p.shape.detail = 64;
    p.relief.strength *= 0.5; p.relief.terraces = 0; p.relief.ridged = 0;
    if (p.pattern) p.pattern.raise = (p.pattern.raise || 0) * 0.3;
    if (p.patches) p.patches.raise = (p.patches.raise || 0) * 0.3;
    if (p.spikes) { p.spikes.length = (Array.isArray(p.spikes.length) ? p.spikes.length : [p.spikes.length, p.spikes.length]).map((v) => v * 0.15); p.spikes.width = (p.spikes.width || 0.05) * 0.25; }
    p.shatter = null; p.atmosphere = null; p.debris = null; p.motion.spin = 0;
    return p;
  }
  function makeGround(geo) {
    const P = geo.attributes.position.array, idx = geo.index ? geo.index.array : null;
    const nT = idx ? idx.length / 3 : P.length / 9, N = 64, tri = new Float32Array(nT * 9);
    for (let t = 0; t < nT; t++) for (let k = 0; k < 3; k++) { const vi = idx ? idx[t * 3 + k] : t * 3 + k; tri[t * 9 + k * 3] = P[vi * 3]; tri[t * 9 + k * 3 + 1] = P[vi * 3 + 1]; tri[t * 9 + k * 3 + 2] = P[vi * 3 + 2]; }
    function cell(x, y, z) {
      const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z); let f, u, v, m;
      if (ax >= ay && ax >= az) { f = x > 0 ? 0 : 1; m = ax; u = y / m; v = z / m; } else if (ay >= az) { f = y > 0 ? 2 : 3; m = ay; u = x / m; v = z / m; } else { f = z > 0 ? 4 : 5; m = az; u = x / m; v = y / m; }
      return [f, clamp(Math.floor((u + 1) * 0.5 * N), 0, N - 1), clamp(Math.floor((v + 1) * 0.5 * N), 0, N - 1)];
    }
    const cid = (f, i, j) => (f * N + j) * N + i, lists = new Array(6 * N * N);
    for (let t = 0; t < nT; t++) {
      const o = t * 9, seen = new Set();
      for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4 - a; b++) { const c = 4 - a - b; const cc = cell((tri[o] * a + tri[o + 3] * b + tri[o + 6] * c) / 4, (tri[o + 1] * a + tri[o + 4] * b + tri[o + 7] * c) / 4, (tri[o + 2] * a + tri[o + 5] * b + tri[o + 8] * c) / 4); const id = cid(cc[0], cc[1], cc[2]); if (!seen.has(id)) { seen.add(id); (lists[id] || (lists[id] = [])).push(t); } }
    }
    function rayTri(t, dx, dy, dz) {
      const o = t * 9, e1x = tri[o + 3] - tri[o], e1y = tri[o + 4] - tri[o + 1], e1z = tri[o + 5] - tri[o + 2], e2x = tri[o + 6] - tri[o], e2y = tri[o + 7] - tri[o + 1], e2z = tri[o + 8] - tri[o + 2];
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-9) return -1;
      const inv = 1 / det, sx = -tri[o], sy = -tri[o + 1], sz = -tri[o + 2], u = (sx * px + sy * py + sz * pz) * inv; if (u < -1e-4 || u > 1.0001) return -1;
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < -1e-4 || u + v > 1.0001) return -1;
      const tt = (e2x * qx + e2y * qy + e2z * qz) * inv; return tt > 0 ? tt : -1;
    }
    let fallback = RW;
    return function H(dx, dy, dz) {
      const c = cell(dx, dy, dz); let best = -1;
      for (let pass = 0; pass < 2 && best < 0; pass++) for (let dj = -pass; dj <= pass; dj++) for (let di = -pass; di <= pass; di++) {
        if (pass && !di && !dj) continue; const i = c[1] + di, j = c[2] + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue;
        const L = lists[cid(c[0], i, j)]; if (!L) continue; for (let k = 0; k < L.length; k++) { const r = rayTri(L[k], dx, dy, dz); if (r > best) best = r; }
      }
      if (best > 0) fallback = best; return best > 0 ? best : fallback;
    };
  }
  function std(color, o) { return new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.75, metalness: 0 }, o || {})); }
  function makeAstronaut() {
    const g = new THREE.Group(), suit = std('#ece6db'), dk = std('#3a4166'), acc = std('#5fe0ff', { emissive: new THREE.Color('#5fe0ff'), emissiveIntensity: 0.6 });
    const m = (geo, mat, x, y, z, parent) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); (parent || g).add(o); return o; };
    m(new THREE.CapsuleGeometry(0.36, 0.38, 6, 14), suit, 0, 1.08, 0);
    m(new THREE.SphereGeometry(0.4, 20, 14), suit, 0, 1.72, 0);
    const vis = m(new THREE.SphereGeometry(0.29, 18, 12), std('#16243e', { roughness: 0.25, emissive: new THREE.Color('#2a6aa0'), emissiveIntensity: 0.25 }), 0, 1.72, 0.17); vis.scale.set(1.05, 0.72, 0.62);
    m(new THREE.BoxGeometry(0.52, 0.58, 0.26), dk, 0, 1.15, -0.38);
    m(new THREE.BoxGeometry(0.3, 0.07, 0.03), acc, 0, 1.18, 0.36);
    const limb = (x, y, r, len) => { const p = new THREE.Group(); p.position.set(x, y, 0); g.add(p); m(new THREE.CapsuleGeometry(r, len, 4, 10), suit, 0, -len / 2 - r * 0.4, 0, p); return p; };
    const legs = [limb(-0.17, 0.72, 0.14, 0.4), limb(0.17, 0.72, 0.14, 0.4)], arms = [limb(-0.45, 1.36, 0.11, 0.42), limb(0.45, 1.36, 0.11, 0.42)];
    const sh = new THREE.Mesh(new THREE.CircleGeometry(0.6, 24), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.04; g.add(sh);
    return { g, legs, arms };
  }
  async function enterPlanet(i) {
    if (mode !== 'fly' || busyT) return;
    const inf = infoOf(i);
    if (inf.burned) return;
    if (Gfx.isStar(inf.rarity)) { UI.toast(inf.rarity === 'sun' ? 'Viel zu heiß zum Landen.' : 'Hier gibt es keinen Boden.', 'err'); Sfx.error(); return; }
    busyT = 1; course = null; Sfx.whoosh(1.1, 0.25); fade(true, 'Landeanflug auf ' + inf.name + ' …');
    const it = inf.item || { rarity: inf.rarity, seed: inf.seed };
    const t0 = performance.now();
    const g = await Gfx.build(it, { json: walkJson(it) });
    await new Promise((r) => setTimeout(r, Math.max(0, 700 - (performance.now() - t0))));
    if (!active) { kit.disposePlanet(g); busyT = 0; return; }
    const surf = g.getObjectByName('surface'); const H = makeGround(surf.geometry);
    const pj = g.userData.planet, pal = pj.color.palette.map((c) => new THREE.Color(c));
    const hs = {}; pal[0].getHSL(hs);
    const scene = new THREE.Scene(); scene.background = new THREE.Color().setHSL(hs.h, 0.45, 0.035);
    scene.fog = new THREE.Fog(new THREE.Color().setHSL(hs.h, 0.35, 0.08), 40, 150);
    scene.add(g);
    const sun = new THREE.DirectionalLight('#fff1dc', 2.4); scene.add(sun, sun.target);
    const hemi = new THREE.HemisphereLight(new THREE.Color().setHSL(hs.h, 0.3, 0.75), new THREE.Color().setHSL((hs.h + 0.05) % 1, 0.35, 0.22), 1.2); scene.add(hemi);
    const wc = new THREE.PerspectiveCamera(62, 1, 0.1, 6000); scene.add(wc);
    // Sterne + ferne Galaxie
    const r = mulberry(it.seed + 11), sp = [], sc = [];
    for (let k = 0; k < 2200; k++) { const u = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - u * u); sp.push(Math.cos(a) * s * 3000, u * 3000, Math.sin(a) * s * 3000); const c = new THREE.Color().setHSL(r() < 0.5 ? hs.h : r(), 0.4 * r(), 0.6 + 0.4 * r()); sc.push(c.r, c.g, c.b); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true, fog: false, depthWrite: false })); stars.frustumCulled = false; scene.add(stars);
    g.traverse((o) => { if (o.material && o.name !== 'surface') (Array.isArray(o.material) ? o.material : [o.material]).forEach((mm) => { mm.fog = false; }); });
    // Landepunkt: Seite des Planeten, von der das Schiff kam
    const c = pAt(i), d0 = ship.p.clone().sub(c).normalize(); if (!isFinite(d0.x)) d0.set(0, 1, 0);
    // Steine in Planetenfarben
    const rocks = new THREE.Group(); scene.add(rocks);
    const rockGeo = new THREE.IcosahedronGeometry(1, 0), rr = mulberry(it.seed * 7 + 3);
    for (let k = 0; k < 90; k++) {
      const dir = new V3(gauss(rr), gauss(rr), gauss(rr)).normalize(); if (dir.dot(d0) > 0.995) continue;
      const base = pal[Math.floor(rr() * pal.length)].clone(), o = {}; base.getHSL(o);
      const mesh = new THREE.Mesh(rockGeo, std(new THREE.Color().setHSL(o.h, o.s * 0.35, 0.3 + rr() * 0.2), { flatShading: true, roughness: 0.9 }));
      const s = 0.4 + rr() * rr() * 2.4; mesh.scale.set(s * (0.8 + rr() * 0.5), s * (0.6 + rr() * 0.5), s * (0.8 + rr() * 0.5));
      mesh.position.copy(dir).multiplyScalar(H(dir.x, dir.y, dir.z) + s * 0.25); mesh.quaternion.setFromUnitVectors(new V3(0, 1, 0), dir); mesh.rotateY(rr() * 6.28);
      rocks.add(mesh);
    }
    // Geparktes Schiff
    const parked = new THREE.Group(); const sIt = Game.byId(shipId); if (sIt) { const u = Gfx.buildUfoGroup(sIt); u.scale.setScalar(0.85); parked.add(u); parked.userData.u = u; }
    parked.position.copy(d0).multiplyScalar(H(d0.x, d0.y, d0.z) + 2.4); parked.quaternion.setFromUnitVectors(new V3(0, 1, 0), d0); scene.add(parked);
    // Spieler daneben absetzen
    const tang = new V3(0, 1, 0).cross(d0); if (tang.lengthSq() < 0.01) tang.set(1, 0, 0); tang.normalize();
    const pd = d0.clone().addScaledVector(tang, 9 / RW).normalize();
    const a = makeAstronaut(); scene.add(a.g);
    const player = { pos: pd.clone().multiplyScalar(H(pd.x, pd.y, pd.z)), vel: new V3(), vr: 0, onGround: true, face: d0.clone().sub(pd).addScaledVector(pd, -d0.clone().sub(pd).dot(pd)).normalize(), bob: 0, stepAt: 0 };
    const camF = player.face.clone();
    W = { i, inf, it, g, H, scene, sun, wc, stars, rocks, parked, a, player, camF, camPitch: 0.35, camDist: 7.5, d0, t: 0 };
    mode = 'walk'; busyT = 0; Sfx.whoosh(0.6, 0.15); Sfx.engine(0, 0);
    renderHud(); fade(false);
  }
  function leavePlanet() {
    if (mode !== 'walk' || busyT) return;
    busyT = 1; Sfx.whoosh(1.0, 0.25); fade(true, 'Start ins All …');
    setTimeout(() => {
      const i = W.i, c = pAt(i);
      W.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose()); });
      W = null; mode = 'fly';
      const out = ship.p.clone().sub(c); if (out.lengthSq() < 1e-3) out.set(1, 0, 0); out.normalize();
      ship.p.copy(c).addScaledVector(out, ENTER + 6); ship.v.set(0, 0, 0); ship.yaw = Math.atan2(-out.x, -out.z); camYawOff = Math.PI; camIdle = 0;
      lastNear = -1; busyT = 0; renderHud(); fade(false);
    }, 450);
  }
  let busyT = 0;
  function fade(on, text) { const f = $('#spFade', hud); if (!f) return; f.classList.toggle('on', on); $('#spFadeT', hud).textContent = text || ''; }

  // ---------- Schleife ----------
  const tmp = new V3(), tmp2 = new V3(), tmp3 = new V3(), q = new THREE.Quaternion(), mtx = new THREE.Matrix4();
  let t = 0, saveAt = 0, engineLvl = 0;
  function resize() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return false;
    if (R.domElement.width !== Math.floor(w * R.getPixelRatio()) || R.domElement.height !== Math.floor(h * R.getPixelRatio())) R.setSize(w, h, false);
    const c = mode === 'walk' && W ? W.wc : cam; if (c.aspect !== w / h) { c.aspect = w / h; c.updateProjectionMatrix(); }
    U.uProj.value = R.getDrawingBufferSize(new THREE.Vector2()).y / (2 * Math.tan(cam.fov * Math.PI / 360)); return true;
  }
  function typing() { const a = document.activeElement; return a && a.matches && a.matches('input,select,textarea'); }
  function step(dt) {
    if (!active || !host || !host.isConnected) return;
    if (!resize()) return;
    t += dt; U.uTime.value = t;
    if (mode === 'walk' && W) return stepWalk(dt);
    stepFly(dt);
  }
  function stepFly(dt) {
    ensureShip();
    if (SK) suckStep(dt);
    const inp = !typing() && !busyT && !$('#modal');
    const kW = inp && (keys.KeyW || keys.ArrowUp), kS = inp && (keys.KeyS || keys.ArrowDown), kA = inp && (keys.KeyA || keys.ArrowLeft), kD = inp && (keys.KeyD || keys.ArrowRight);
    const kU = inp && keys.Space, kC = inp && (keys.KeyC || keys.ControlLeft), boost = inp && (keys.ShiftLeft || keys.ShiftRight);
    if (course != null && (kW || kS || kA || kD || kU || kC)) { course = null; renderList(); }
    const f = fwd(ship.yaw, tmp);
    let want = tmp2.set(0, 0, 0), turn = 0;
    if (course != null) {
      const c = pAt(course, tmp3), to = c.clone().sub(ship.p), d = to.length();
      const aim = Math.atan2(-to.x, -to.z); let da = aim - ship.yaw; da = Math.atan2(Math.sin(da), Math.cos(da));
      ship.yaw += clamp(da, -2.2 * dt, 2.2 * dt); turn = Math.sign(da) * Math.min(1, Math.abs(da) * 2);
      const sp = Math.min(900, Math.sqrt(1200 * Math.max(0, d - 12))) * (Math.abs(da) < 0.6 ? 1 : 0.3);
      want.copy(to).normalize().multiplyScalar(sp);
      // anderen Planeten ausweichen
      for (const [i, b] of built) { if (i === course) continue; const off = tmp3.copy(ship.p).sub(b.g.position), dd = off.length(); if (dd < 22) want.addScaledVector(off.normalize(), (22 - dd) * 6); }
      if (d < 13.5 && !arrived) { const tg = course; arrived = true; course = null; ship.v.multiplyScalar(0.05); Sfx.bell(660, 0.08); UI.toast('Angekommen: ' + infoOf(tg).name + ' · E zum Betreten', 'ok'); renderList(); }
    } else {
      turn = (kA ? 1 : 0) - (kD ? 1 : 0); ship.yaw += turn * 1.9 * dt;
      const th = (kW ? 1 : 0) - (kS ? 0.6 : 0), max = boost ? 160 : 38;
      want.copy(f).multiplyScalar(th * max); want.y += ((kU ? 1 : 0) - (kC ? 1 : 0)) * (boost ? 40 : 16);
    }
    if (course != null) { const dv = want.sub(ship.v), m = 900 * dt; if (dv.length() > m) dv.setLength(m); ship.v.add(dv); }
    else ship.v.lerp(want, 1 - Math.exp(-(want.lengthSq() > 0.01 ? 1.6 : 1.1) * dt));
    if (SK) { ship.v.set(0, 0, 0); ship.p.lerp(SK.hover, 1 - Math.exp(-dt * 5)); } else ship.p.addScaledVector(ship.v, dt);
    // nicht in Planeten fliegen
    for (const [i, b] of built) {
      const d = ship.p.distanceTo(b.g.position), min = 6.6; if (d >= min) continue;
      const nrm = tmp3.copy(ship.p).sub(b.g.position).normalize(); ship.p.copy(b.g.position).addScaledVector(nrm, min);
      const vn = ship.v.dot(nrm); if (vn < 0) ship.v.addScaledVector(nrm, -vn); // abgleiten statt hängen bleiben
    }
    const speed = ship.v.length();
    // Schiff zeichnen
    if (shipG) {
      shipG.position.copy(ship.p); shipG.position.y += Math.sin(t * 1.6) * 0.06;
      ship.bank += (turn * 0.35 * Math.min(1, speed / 20 + 0.3) - ship.bank) * Math.min(1, dt * 4);
      const fwdV = ship.v.dot(f); ship.pitchVis += (clamp(-fwdV / 160, -0.2, 0.2) - ship.pitchVis) * Math.min(1, dt * 3);
      shipG.rotation.set(0, ship.yaw, 0); shipG.rotateZ(ship.bank); shipG.rotateX(ship.pitchVis);
      if (shipG.userData.u) Gfx.kit.updatePlanet(shipG.userData.u, t);
      shipGlow.material.opacity = 0.35 + Math.min(0.6, speed / 120);
    }
    // Kamera
    camIdle += dt; if (camIdle > 1.6) camYawOff *= Math.exp(-dt * 1.5);
    mapK += ((mapOn ? 1 : 0) - mapK) * Math.min(1, dt * 3.2);
    const cy = ship.yaw + camYawOff, cd = camDist * (1 + Math.min(0.6, speed / 300));
    const chase = tmp3.set(Math.sin(cy) * Math.cos(camPitch) * cd, Math.sin(camPitch) * cd, Math.cos(cy) * Math.cos(camPitch) * cd).add(ship.p);
    U.uBoost.value = 1 + mapK * 1.2;
    const mh = 4200, mapPos = new V3(ship.p.x, ship.p.y + mh, ship.p.z + mh * 0.35);
    cam.position.copy(chase).lerp(mapPos, mapK * mapK * (3 - 2 * mapK));
    const look = new V3().copy(ship.p).addScaledVector(f, 3 * (1 - mapK));
    cam.lookAt(look);
    if (SK || suckCam > 0.001) { suckCam += ((SK ? 1 : 0) - suckCam) * Math.min(1, dt * 3); const P0 = SK ? SK : lastSK; if (P0) { const mid = new V3().copy(P0.hover).lerp(P0.pc, 0.5), side = new V3(Math.sin(ship.yaw + 0.9), 0, Math.cos(ship.yaw + 0.9)).multiplyScalar(30); side.y = 6; const cp = mid.clone().add(side); cam.position.lerp(cp, suckCam * suckCam * (3 - 2 * suckCam)); if (SK) { const k = Math.min(1, SK.t / SK.D); cam.position.x += (Math.random() - 0.5) * k * 0.4; cam.position.y += (Math.random() - 0.5) * k * 0.4; } const lk = look.clone().lerp(mid, suckCam); cam.lookAt(lk); } }
    cam.fov = 60 + Math.min(14, speed / 40) * (1 - mapK); cam.updateProjectionMatrix();
    // nahe Planeten
    updateNear(t);
    const now = performance.now();
    for (const [i, b] of built) { if (SK && SK.i === i && SK.b === b) { b.g.rotation.y = t * 0.05 + i; kit.updatePlanet(b.g, t); continue; } const s = Math.min(1, (now - b.t0) / 450); b.g.scale.setScalar(0.01 + 0.99 * s * s * (3 - 2 * s)); b.g.rotation.y = t * 0.05 + i; kit.updatePlanet(b.g, t); }
    core.material.opacity = 0.25 + 0.4 * Math.min(1, cam.position.length() / 8000);
    R.render(gScene, cam);
    // Ton
    const lvl = Math.min(0.12, 0.025 + speed / 1200); engineLvl += (lvl - engineLvl) * Math.min(1, dt * 4); Sfx.engine(Sfx.muted ? 0 : engineLvl, Math.min(1, speed / 200));
    hudFly(speed);
    if (t > saveAt) { saveAt = t + 2; saveFlight(); }
  }
  function stepWalk(dt) {
    const w = W, p = w.player, H = w.H, inp = !typing() && !busyT && !$('#modal');
    const up = tmp.copy(p.pos).normalize();
    w.camF.addScaledVector(up, -w.camF.dot(up)).normalize();
    if (inp && keys.ArrowLeft) w.camF.applyAxisAngle(up, 2.2 * dt); if (inp && keys.ArrowRight) w.camF.applyAxisAngle(up, -2.2 * dt);
    const right = tmp2.crossVectors(w.camF, up).normalize();
    const mx = inp ? (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) : 0, mz = inp ? (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0) : 0;
    const run = inp && (keys.ShiftLeft || keys.ShiftRight), speed = run ? 10 : 5.5;
    const want = new V3().addScaledVector(w.camF, mz).addScaledVector(right, mx); if (want.lengthSq() > 1) want.normalize(); want.multiplyScalar(speed);
    p.vel.lerp(want, 1 - Math.exp(-(p.onGround ? 12 : 3) * dt)); p.vel.addScaledVector(up, -p.vel.dot(up));
    if (inp && keys.Space && p.onGround) { p.vr = 8.5; p.onGround = false; Sfx.whoosh(0.25, 0.06); }
    p.vr -= 20 * dt;
    const rad = p.pos.length(); p.pos.addScaledVector(p.vel, dt);
    // Schiff blockiert
    const sp = tmp3.copy(w.parked.position).setLength(p.pos.length()), dS = p.pos.clone().sub(sp); dS.addScaledVector(up, -dS.dot(up)); if (dS.length() < 4.6) p.pos.add(dS.setLength(4.6 - dS.length()));
    const nr = rad + p.vr * dt; p.pos.setLength(nr);
    const u2 = p.pos.clone().normalize(), gh = H(u2.x, u2.y, u2.z);
    if (nr <= gh) { if (!p.onGround && p.vr < -6) Sfx.step(); p.pos.setLength(gh); p.vr = 0; p.onGround = true; } else if (nr > gh + 0.05) p.onGround = false;
    const up2 = p.pos.clone().normalize();
    w.camF.addScaledVector(up2, -w.camF.dot(up2)).normalize();
    const hv = p.vel.length();
    if (hv > 0.4) { const d = p.vel.clone().normalize(); p.face.lerp(d, 1 - Math.exp(-10 * dt)); }
    p.face.addScaledVector(up2, -p.face.dot(up2)).normalize();
    p.bob += hv * dt * (p.onGround ? 1 : 0);
    if (p.onGround && hv > 1 && p.bob - p.stepAt > 1.25) { p.stepAt = p.bob; Sfx.step(); }
    // Figur
    const X = new V3().crossVectors(up2, p.face).normalize(); mtx.makeBasis(X, up2, p.face); w.a.g.quaternion.setFromRotationMatrix(mtx); w.a.g.position.copy(p.pos);
    const sw = Math.sin(p.bob * 2.4) * Math.min(1, hv / 5) * 0.8;
    w.a.legs[0].rotation.x = sw; w.a.legs[1].rotation.x = -sw; w.a.arms[0].rotation.x = -sw * 0.8; w.a.arms[1].rotation.x = sw * 0.8;
    if (!p.onGround) { w.a.legs[0].rotation.x = 0.5; w.a.legs[1].rotation.x = -0.3; }
    // Kamera hinter der Figur
    const cp = w.camPitch, cd = w.camDist;
    const target = p.pos.clone().addScaledVector(up2, 1.5);
    const camPos = target.clone().addScaledVector(w.camF, -Math.cos(cp) * cd).addScaledVector(up2, Math.sin(cp) * cd);
    const cu = camPos.clone().normalize(), cg = H(cu.x, cu.y, cu.z) + 0.6; if (camPos.length() < cg) camPos.setLength(cg);
    w.wc.position.copy(camPos); w.wc.up.copy(up2); w.wc.lookAt(target);
    // Sonne immer oben links aus Sicht der Kamera
    const camRight = new V3().crossVectors(w.camF, up2).normalize();
    w.sun.position.copy(p.pos).addScaledVector(up2, 80).addScaledVector(camRight, -60).addScaledVector(w.camF, -25); w.sun.target.position.copy(p.pos);
    w.stars.position.copy(w.wc.position);
    if (w.parked.userData.u) { Gfx.kit.updatePlanet(w.parked.userData.u, t); w.parked.userData.u.position.y = Math.sin(t * 1.5) * 0.15; }
    kit.updatePlanet(w.g, t);
    R.render(w.scene, w.wc);
    const near = p.pos.distanceTo(w.parked.position) < 7.5;
    hudWalk(near, run && hv > 1);
  }

  // ---------- HUD ----------
  const kbd = (k) => `<kbd>${k}</kbd>`;
  function shipName() { const it = Game.byId(shipId) || Game.byId(Game.S.ship); return it ? it.name : 'Schiff'; }
  function renderHud() {
    if (!hud) return;
    const walk = mode === 'walk' && W;
    $('#spTop', hud).innerHTML = walk
      ? `<div class="sp-chip">${UI.rb(W.inf.rarity)}<b>${UI.esc(W.inf.name)}</b><span class="muted">${W.inf.own ? 'dein Planet' : 'gehört ' + UI.esc(W.inf.owner)}</span></div>`
      : `<div class="sp-chip"><span class="sp-dot"></span><b>${UI.esc(shipName())}</b><span class="muted" id="spSpeed">0 km/s</span></div>`;
    $('#spKeys', hud).innerHTML = walk
      ? `${kbd('W')}${kbd('A')}${kbd('S')}${kbd('D')} laufen · ${kbd('Shift')} rennen · ${kbd('Leertaste')} springen · Maus ziehen: umsehen`
      : `${kbd('W')}${kbd('S')} Schub · ${kbd('A')}${kbd('D')} drehen · ${kbd('Leertaste')}${kbd('C')} hoch/runter · ${kbd('Shift')} Boost · ${kbd('Q')} Looten · ${kbd('M')} Karte`;
    $('#spSide', hud).hidden = !!walk; $('#spMapBtn', hud).hidden = !!walk;
    $('#spLabels', hud).hidden = !!walk; $('#spTarget', hud).hidden = true; $('#spCourse', hud).hidden = true;
    $('#spPrompt', hud).hidden = true; $('#spPrompt', hud).dataset.k = ''; $('#spLeave', hud).hidden = !walk;
    renderList();
  }
  function renderList() {
    if (!hud) return; const L = $('#spList', hud); if (!L) return;
    const mine = Game.S.items.filter((x) => x.t === 'planet' && x.gi != null);
    const ord = RAR_ORD;
    mine.sort((a, b) => ord.indexOf(b.rarity) - ord.indexOf(a.rarity) || a.serial - b.serial);
    L.innerHTML = mine.length ? mine.map((it) => `<button class="sp-row ${course === it.gi ? 'on' : ''}" data-sp="course" data-i="${it.gi}" style="--rc:${RAR_COLOR[it.rarity]}"><span class="pic">${Gfx.thumbImg(it)}</span><span class="tx"><b>${RAR_LABEL[it.rarity]} ${UI.ser(it.serial)}</b><span class="muted" data-dist="${it.gi}"></span></span><span class="go">${course === it.gi ? 'Kurs aktiv' : 'Kurs'}</span></button>`).join('')
      : '<div class="muted small" style="padding:10px">Noch keine eigenen Planeten. Öffne ein Signal im Hangar.</div>';
  }
  const labels = new Map();
  function hudFly(speed) {
    const sEl = $('#spSpeed', hud); if (sEl) sEl.textContent = UI.de(speed * 3.1) + ' km/s';
    $$dist();
    // Aufforderung
    const pr = $('#spPrompt', hud);
    let show = false;
    if (nearest && nearest.d < ENTER && !busyT && mapK < 0.3) {
      const inf = infoOf(nearest.i), star = Gfx.isStar(inf.rarity);
      const lootable = !inf.own && !star && !inf.burned, done = lootable && Game.looted(nearest.i);
      const key = nearest.i + ':' + star + ':' + done;
      if (pr.dataset.k !== key) { pr.dataset.k = key; pr.innerHTML = `<div class="sp-pl">${UI.rb(inf.rarity)}<b>${UI.esc(inf.name)}</b><span class="muted">${inf.own ? 'dein Planet' : 'gehört ' + UI.esc(inf.owner)}</span></div><div class="sp-btns">${star ? '<span class="muted">Nicht betretbar</span>' : `<button class="sp-enter" data-sp="enter">${kbd('E')} Planet betreten</button>`}${lootable ? (done ? '<span class="sp-done">Schon ausgesaugt</span>' : `<button class="sp-enter sp-suck" data-sp="suck">${kbd('Q')} Looten</button>`) : ''}</div>`; }
      show = true;
    }
    pr.hidden = !show;
    // Labels eigener Planeten + Ziel
    const W2 = host.clientWidth, H2 = host.clientHeight, lay = $('#spLabels', hud);
    const seen = new Set();
    const showAll = mapK > 0.5;
    for (const [gi, it] of own) {
      tmp.set(pos[gi * 3], pos[gi * 3 + 1] + 6, pos[gi * 3 + 2]);
      const d = tmp.distanceTo(cam.position);
      if (!showAll && d > 1800 && course !== gi) continue;
      tmp.project(cam); if (tmp.z > 1 || Math.abs(tmp.x) > 1.05 || Math.abs(tmp.y) > 1.05) continue;
      let el = labels.get(gi); if (!el) { el = document.createElement('button'); el.className = 'sp-label'; el.dataset.sp = 'course'; el.dataset.i = gi; el.style.setProperty('--rc', RAR_COLOR[it.rarity]); el.innerHTML = `<i></i><span>${RAR_LABEL[it.rarity]} ${UI.ser(it.serial)}</span>`; lay.appendChild(el); labels.set(gi, el); }
      el.classList.toggle('tgt', course === gi);
      el.style.transform = `translate(${((tmp.x + 1) / 2 * W2).toFixed(1)}px,${((1 - tmp.y) / 2 * H2).toFixed(1)}px)`; el.hidden = false; seen.add(gi);
    }
    for (const [gi, el] of labels) if (!seen.has(gi)) el.hidden = true;
    // Zielmarke für fremde Ziele
    const tg = $('#spTarget', hud);
    if (course != null && !own.has(course)) { tmp.set(pos[course * 3], pos[course * 3 + 1], pos[course * 3 + 2]).project(cam); tg.hidden = tmp.z > 1; tg.style.transform = `translate(${((tmp.x + 1) / 2 * W2).toFixed(1)}px,${((1 - tmp.y) / 2 * H2).toFixed(1)}px)`; } else tg.hidden = true;
    const cr = $('#spCourse', hud);
    if (course != null) { const d = pAt(course, tmp).distanceTo(ship.p); cr.hidden = false; cr.innerHTML = `Autopilot · ${UI.esc(infoOf(course).name)} · noch ${UI.de(d * 31)} km <button class="btn ghost sm" data-sp="stop">Abbrechen</button>`; } else cr.hidden = true;
    $('#spMapBtn', hud).classList.toggle('on', mapOn);
  }
  let distT = 0;
  function $$dist() { if (t - distT < 0.5) return; distT = t; hud.querySelectorAll('[data-dist]').forEach((e) => { const i = +e.dataset.dist; const d = pAt(i, tmp).distanceTo(ship.p); e.textContent = d < ENTER ? 'hier' : UI.de(d * 31) + ' km'; }); }
  function hudWalk(nearShip, running) {
    const pr = $('#spPrompt', hud);
    if (nearShip && !busyT) { if (pr.dataset.k !== 'board') { pr.dataset.k = 'board'; pr.innerHTML = `<button class="sp-enter" data-sp="board">${kbd('E')} Einsteigen</button>`; } pr.hidden = false; }
    else pr.hidden = true;
  }

  // ---------- Eingabe ----------
  function onKey(e, down) {
    if (!active) return;
    if (typing()) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    keys[e.code] = down;
    if (!down || e.repeat || busyT || $('#modal')) return;
    if (e.code === 'KeyE') {
      if (mode === 'fly' && nearest && nearest.d < ENTER) enterPlanet(nearest.i);
      else if (mode === 'walk' && W && W.player.pos.distanceTo(W.parked.position) < 7.5) leavePlanet();
    }
    if (e.code === 'KeyQ' && mode === 'fly' && nearest && nearest.d < ENTER) suckStart(nearest.i);
    if (e.code === 'KeyM' && mode === 'fly') { mapOn = !mapOn; Sfx.tab(); }
    if (e.code === 'Escape' && mapOn) mapOn = false;
  }
  addEventListener('keydown', (e) => onKey(e, true));
  addEventListener('keyup', (e) => onKey(e, false));
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  function bindPointer(el) {
    let drag = null;
    el.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, moved: 0 }; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => {
      if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
      if (mode === 'walk' && W) { const up = W.player.pos.clone().normalize(); W.camF.applyAxisAngle(up, -dx * 0.006); W.camPitch = clamp(W.camPitch + dy * 0.004, -0.2, 1.25); }
      else if (!mapOn) { camYawOff -= dx * 0.006; camPitch = clamp(camPitch + dy * 0.004, -0.5, 1.3); camIdle = 0; }
    });
    el.addEventListener('pointerup', (e) => {
      const d = drag; drag = null; if (!d || d.moved > 6 || mode !== 'fly' || !mapOn) return;
      // Karte: nächsten Planeten am Klickpunkt anfliegen
      const rc = el.getBoundingClientRect(), mx = e.clientX - rc.left, my = e.clientY - rc.top; let best = -1, bd = 26 * 26;
      for (let i = 0; i < n; i++) { if (burned.has(i)) continue; tmp.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]).project(cam); if (tmp.z > 1) continue; const sx = (tmp.x + 1) / 2 * rc.width - mx, sy = (1 - tmp.y) / 2 * rc.height - my, dd = sx * sx + sy * sy; if (dd < bd) { bd = dd; best = i; } }
      if (best >= 0) setCourse(best);
    });
    el.addEventListener('wheel', (e) => { e.preventDefault(); const k = Math.exp(e.deltaY * 0.001); if (mode === 'walk' && W) W.camDist = clamp(W.camDist * k, 3, 18); else camDist = clamp(camDist * k, 4, 60); }, { passive: false });
  }
  function onHudClick(e) {
    const b = e.target.closest('[data-sp]'); if (!b) return; Sfx.press();
    const a = b.dataset.sp;
    if (a === 'course') { const i = +b.dataset.i; if (pAt(i, tmp).distanceTo(ship.p) < ENTER) { UI.toast('Du bist schon da. Drücke E zum Betreten.', 'ok'); return; } setCourse(i); }
    if (a === 'stop') { course = null; renderList(); }
    if (a === 'enter' && nearest) enterPlanet(nearest.i);
    if (a === 'suck' && nearest) suckStart(nearest.i);
    if (a === 'lootok') suckClose();
    if (a === 'board' || a === 'leave') leavePlanet();
    if (a === 'map') { mapOn = !mapOn; }

  }

  // ---------- Ein-/Aushängen ----------
  const HUD_HTML = `
    <div class="sp-top" id="spTop"></div>
    <div class="sp-tr"><button class="btn sm" id="spMapBtn" data-sp="map">Karte ${kbd('M')}</button><button class="btn primary sm" id="spLeave" data-sp="leave" hidden>Zurück ins All</button></div>
    <div class="sp-side" id="spSide"><div class="sp-sh">Deine Planeten</div><div class="sp-list" id="spList"></div></div>
    <div class="sp-labels" id="spLabels"></div>
    <div class="sp-target" id="spTarget" hidden></div>
    <div class="sp-course" id="spCourse" hidden></div>
    <div class="sp-prompt" id="spPrompt" hidden></div>
    <div class="sp-suckhud" id="spSuck" hidden></div>
    <div class="sp-loot" id="spLoot" hidden></div>
    <div class="sp-keys" id="spKeys"></div>
    <div class="sp-fade" id="spFade"><div><div class="sp-spin"></div><div id="spFadeT"></div></div></div>`;
  function mount(el) {
    if (!R) makeScene();
    host = el; host.appendChild(R.domElement);
    hud = document.createElement('div'); hud.className = 'sp-hud'; hud.innerHTML = HUD_HTML; host.appendChild(hud);
    hud.addEventListener('click', onHudClick);
    if (!R.domElement._bound) { bindPointer(R.domElement); R.domElement._bound = true; }
    labels.clear();
    buildPoints(); if (!ship.p.lengthSq()) loadFlight(); ensureShip();
    for (const [i, b] of built) { gScene.remove(b.g); kit.disposePlanet(b.g); } built.clear(); lastNear = -1;
    active = true; renderHud();
    if (!stopLoop) stopLoop = Gfx.loop((dt) => step(dt));
    if (mode === 'walk' && W) fade(false);
  }
  function unmount() {
    if (SK) suckEnd(); busyT = 0;
    active = false; for (const k in keys) keys[k] = false; Sfx.engine(0, 0); saveFlight();
    if (stopLoop) { stopLoop(); stopLoop = null; }
    if (hud) { hud.remove(); hud = null; }
    if (R && R.domElement.parentNode) R.domElement.remove();
    host = null; labels.clear();
  }
  return { suck: (i) => suckStart(i), mount, unmount, setCourse, get course() { return course; }, get mode() { return mode; }, get ship() { return ship; }, enterNearest: () => nearest && enterPlanet(nearest.i), leavePlanet, infoOf, get nearest() { return nearest; }, place: (i) => { ensure(i + 1); return pAt(i); } };
})();
