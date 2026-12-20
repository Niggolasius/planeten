/*
 * Alpha – 3D: Planeten bauen (Web Worker), Vorschaubilder, Ansicht im Inventar, Bühne für Aufdecken und Verbrennen.
 */
const Gfx = (() => {
  THREE.ColorManagement.legacyMode = false;
  const kit = createPlanetKit(THREE); kit.randomPlanet = wrapB3(kit.randomPlanet.bind(kit));
  const snd = createPlanetSound();
  const ex = createExploder(THREE, kit);
  const xs = createExplodeSound();
  const isStar = (r) => r === 'sun' || r === 'blackhole';
  const ufoKit = createUfoKit(THREE);
  const isUfo = (it) => it && (it.t === 'ufo' || it.kind === 'ufo');
  function ufoJson(it) { return ufoKit.randomUfo(it.seed, it.rarity, { form: it.form || 'rund' }); }
  function buildUfoGroup(it) {
    const g = ufoKit.buildUfo(ufoJson(it));
    g.userData.planet = { shape: { radius: 5 }, motion: { spin: 0.15 }, rarity: it.rarity, ufo: true };
    g.userData.moving = []; g.userData.anim = [(t) => ufoKit.updateUfo(g, t)];
    return g;
  }

  // ---------- Planeten-JSON ----------
  const jsonCache = new Map();
  function planetJson(it) {
    const k = it.rarity + ':' + it.seed; let j = jsonCache.get(k);
    if (!j) { j = kit.randomPlanet(it.seed, it.rarity, { colors: 'random' }); jsonCache.set(k, j); if (jsonCache.size > 400) jsonCache.delete(jsonCache.keys().next().value); }
    return j;
  }
  // Merkmale wie auf der Fundkarte
  function traits(it) {
    const p = planetJson(it), t = [];
    if (p.kind === 'sun') { t.push('Corona'); if (p.sun.flares) t.push(p.sun.flares + ' Flares'); if (p.sun.rays) t.push('Ray Crown'); return t; }
    if (p.kind === 'blackhole') { t.push('Accretion Disk'); if (p.hole.jets) t.push('Jets'); if (p.hole.lens) t.push('Light Arc'); return t; }
    if (p.rings.length) t.push(p.rings.length > 1 ? 'Double Ring' : 'Ring');
    if (p.moons.length) t.push(p.moons.length + (p.moons.length > 1 ? ' Moons' : ' Moon'));
    if (p.spikes) t.push('Crystals'); if (p.glow) t.push('Glowing Cracks'); if (p.craters) t.push(p.craters.count + (p.craters.count > 1 ? ' Craters' : ' Crater')); if (p.debris) t.push('Debris Belt');
    if (p.shatter) t.push('✦ Shattered');
    return t;
  }

  // ---------- Bauen im Hintergrund ----------
  const WORKER_MAIN = `
THREE.ColorManagement.legacyMode = false; // v96: wie im Haupt-Thread, sonst werden Farben im Worker nicht linearisiert (blasse Kacheln)
const kit = createPlanetKit(THREE);
const MAT_KEYS = ['vertexColors','flatShading','roughness','metalness','side','transparent','opacity','depthWrite','depthTest','blending','clearcoat','clearcoatRoughness','emissiveIntensity','size','sizeAttenuation','toneMapped','wireframe'];
function serMat(m) { const o = { type: m.type, p: {} }; for (const k of MAT_KEYS) if (m[k] !== undefined) o.p[k] = m[k];
  if (m.color) o.color = m.color.getHex(); if (m.emissive) o.emissive = m.emissive.getHex();
  if (m.map && m.map.image) o.map = { data: m.map.image.data, w: m.map.image.width, h: m.map.image.height };
  if (m.customProgramCacheKey && String(m.customProgramCacheKey()).indexOf('glowClay') === 0) o.glowClay = 1; return o; }
onmessage = (e) => { const { id, json } = e.data; try {
  const g = kit.buildPlanet(json); const nodes = [], idx = new Map(), tr = [];
  g.traverse((o) => { idx.set(o, nodes.length); const n = { type: o.isMesh ? 'Mesh' : o.isPoints ? 'Points' : o.isSprite ? 'Sprite' : 'Group', parent: o.parent ? idx.get(o.parent) : -1, name: o.name,
      p: o.position.toArray(), q: o.quaternion.toArray(), s: o.scale.toArray(), ud: {}, ro: o.renderOrder };
    for (const k in o.userData) { const v = o.userData[k]; if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') n.ud[k] = v; }
    if (o.geometry && !o.isSprite) { const gg = o.geometry, at = {}; for (const k in gg.attributes) { const a = gg.attributes[k]; const arr = a.array.slice(); at[k] = { a: arr, s: a.itemSize, n: a.normalized }; tr.push(arr.buffer); }
      n.geo = { at, idx: gg.index ? gg.index.array.slice() : null, groups: gg.groups.slice() }; if (n.geo.idx) tr.push(n.geo.idx.buffer); }
    if (o.material) n.mat = Array.isArray(o.material) ? o.material.map(serMat) : serMat(o.material);
    nodes.push(n); });
  const moving = (g.userData.moving || []).map((m) => ({ node: idx.get(m.obj), speed: m.speed, phase: m.phase }));
  postMessage({ id, nodes, moving }, tr); kit.disposePlanet(g); } catch (err) { postMessage({ id, err: String(err) }); } };`;
  let workers = [], wNext = 0; const waiting = new Map(); let reqId = 0;
  try {
    const src = ['lib-three', 'lib-kit'].map((id) => document.getElementById(id).textContent).join('\n;\n') + '\n;\n' + WORKER_MAIN;
    const url = URL.createObjectURL(new Blob(['self.window=self;', src], { type: 'text/javascript' }));
    for (let k = 0; k < 2; k++) { const w = new Worker(url); w.onmessage = (e) => { const cb = waiting.get(e.data.id); waiting.delete(e.data.id); if (cb) cb(e.data); }; w.onerror = () => { workers = []; waiting.forEach((cb, id) => cb({ id, err: 'worker' })); waiting.clear(); }; workers.push(w); }
  } catch (e) { workers = []; }
  function deMat(o) {
    const m = new THREE[o.type](o.p); if (o.color !== undefined && m.color) m.color.setHex(o.color); if (o.emissive !== undefined && m.emissive) m.emissive.setHex(o.emissive);
    if (o.map) { const t = new THREE.DataTexture(o.map.data, o.map.w, o.map.h, THREE.RGBAFormat); t.needsUpdate = true; t.magFilter = t.minFilter = THREE.LinearFilter; m.map = t; }
    if (o.glowClay) m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = emissive * vColor;'); };
    return m;
  }
  function deGroup(d, json) {
    const objs = d.nodes.map((n) => {
      let o; if (n.type === 'Group') o = new THREE.Group(); else if (n.type === 'Sprite') o = new THREE.Sprite(deMat(n.mat));
      else { const g = new THREE.BufferGeometry(); for (const k in n.geo.at) { const a = n.geo.at[k]; g.setAttribute(k, new THREE.BufferAttribute(a.a, a.s, a.n)); } if (n.geo.idx) g.setIndex(new THREE.BufferAttribute(n.geo.idx, 1)); n.geo.groups.forEach((x) => g.addGroup(x.start, x.count, x.materialIndex));
        const mat = Array.isArray(n.mat) ? n.mat.map(deMat) : deMat(n.mat); o = n.type === 'Points' ? new THREE.Points(g, mat) : new THREE.Mesh(g, mat); }
      o.name = n.name; o.position.fromArray(n.p); o.quaternion.fromArray(n.q); o.scale.fromArray(n.s); Object.assign(o.userData, n.ud); o.renderOrder = n.ro; return o; });
    d.nodes.forEach((n, k) => { if (n.parent >= 0) objs[n.parent].add(objs[k]); });
    objs[0].userData.moving = d.moving.map((m) => ({ obj: objs[m.node], speed: m.speed, phase: m.phase }));
    objs[0].userData.planet = json;
    return objs[0];
  }
  const dataCache = new Map(); // fertige Puffer (LRU), daraus wird jedes Mal eine frische Gruppe
  function build(it, opts) {
    if (isUfo(it)) return Promise.resolve(buildUfoGroup(it));
    const json = opts && opts.json ? opts.json : planetJson(it);
    const key = it.rarity + ':' + it.seed + (opts && opts.json ? ':' + JSON.stringify(json.shape) : '');
    if (isStar(it.rarity) || !workers.length) return new Promise((res) => setTimeout(() => res(kit.buildPlanet(json)), 0));
    const hit = dataCache.get(key);
    if (hit) { dataCache.delete(key); dataCache.set(key, hit); return Promise.resolve(deGroup(hit, json)); }
    return new Promise((res) => {
      const id = ++reqId; waiting.set(id, (d) => {
        if (d.err) { res(kit.buildPlanet(json)); return; }
        dataCache.set(key, d); if (dataCache.size > 20) dataCache.delete(dataCache.keys().next().value);
        res(deGroup(d, json));
      });
      workers[wNext++ % workers.length].postMessage({ id, json });
    });
  }

  // ---------- Vorschaubilder ----------
  const THUMB = 176;
  const thumbs = new Map(); let tq = [], tBusy = false;
  let thumbStore = {}; try { if (localStorage.getItem('planet-alpha-thumbs-v') !== '2') { localStorage.removeItem('planet-alpha-thumbs'); localStorage.setItem('planet-alpha-thumbs-v', '2'); } thumbStore = JSON.parse(localStorage.getItem('planet-alpha-thumbs') || '{}'); } catch (e) {} // v96: alte (blasse) Vorschaubilder verwerfen
  let tr = null, tScene, tCam, tCanvas;
  function initThumbs() {
    tr = new THREE.WebGLRenderer({ antialias: true, alpha: true }); tr.outputEncoding = THREE.sRGBEncoding; tr.setPixelRatio(1); tr.setSize(THUMB * 2, THUMB * 2, false);
    tScene = new THREE.Scene(); tCam = new THREE.PerspectiveCamera(30, 1, 0.1, 500); tScene.add(tCam); kit.attachStyleLights(tCam);
    tCanvas = document.createElement('canvas'); tCanvas.width = tCanvas.height = THUMB * 2;
  }
  function frameDist(g, fov, aspect, tight) {
    const R = (g.userData.planet && g.userData.planet.shape.radius) || 5;
    const sph = new THREE.Box3().setFromObject(g).getBoundingSphere(new THREE.Sphere());
    const half = THREE.MathUtils.degToRad(fov / 2), halfH = Math.atan(Math.tan(half) * (aspect || 1));
    if (g.userData.maxRadius && g.userData.planet && isStar(g.userData.planet.rarity)) return g.userData.maxRadius * 1.05 / Math.sin(Math.min(half, halfH));
    return Math.min(sph.radius * 1.04, R * (tight || 2.0)) / Math.sin(Math.min(half, halfH));
  }
  const thumbKey = (it) => (isUfo(it) ? 'ufo:' + (it.form || 'rund') + ':' : '') + it.rarity + ':' + it.seed;
  function thumb(it) {
    const k = thumbKey(it);
    if (thumbs.has(k)) return thumbs.get(k);
    if (thumbStore[k]) { thumbs.set(k, thumbStore[k]); return thumbStore[k]; }
    if (!tq.some((q) => q.k === k)) tq.push({ k, it });
    pumpThumbs(); return null;
  }
  const thumbWait = new Map();
  function onThumb(k, f) { if (!thumbWait.has(k)) thumbWait.set(k, []); thumbWait.get(k).push(f); }
  async function pumpThumbs() {
    if (tBusy || !tq.length) return;
    if (window.__sigFull) { if (!pumpThumbs.w) pumpThumbs.w = setTimeout(() => { pumpThumbs.w = 0; pumpThumbs(); }, 600); return; }
    tBusy = true;
    const { k, it } = tq.shift();
    try {
      if (!tr) initThumbs();
      const g = await build(it);
      tScene.add(g); kit.updatePlanet(g, 2.0);
      const d = frameDist(g, tCam.fov, 1, 1.75) * (isUfo(it) ? 0.8 : 1); tCam.position.set(0, d * (isUfo(it) ? 0.5 : 0.16), d); tCam.lookAt(0, 0, 0);
      tr.render(tScene, tCam);
      const c2 = tCanvas.getContext('2d'); c2.clearRect(0, 0, tCanvas.width, tCanvas.height); c2.drawImage(tr.domElement, 0, 0);
      const url = tCanvas.toDataURL('image/webp', 0.86);
      tScene.remove(g); kit.disposePlanet(g);
      thumbs.set(k, url); thumbStore[k] = url;
      const keys = Object.keys(thumbStore); if (keys.length > 160) delete thumbStore[keys[0]];
      try { localStorage.setItem('planet-alpha-thumbs', JSON.stringify(thumbStore)); } catch (e) { thumbStore = {}; }
      (thumbWait.get(k) || []).forEach((f) => f(url)); thumbWait.delete(k);
      document.querySelectorAll('img[data-thumb="' + k + '"]').forEach((img) => { img.src = url; img.classList.add('in'); });
    } catch (e) { console.error(e); }
    tBusy = false; if (tq.length) setTimeout(pumpThumbs, 16);
  }
  function thumbImg(it, cls) {
    const k = thumbKey(it), url = thumb(it);
    return `<img class="thumb ${cls || ''} ${url ? 'in' : ''}" data-thumb="${k}" alt="" ${url ? `src="${url}"` : ''} draggable="false">`;
  }
  function prioritize(keys) { const set = new Set(keys); tq.sort((a, b) => (set.has(b.k) ? 1 : 0) - (set.has(a.k) ? 1 : 0)); }

  // ---------- Ansicht (dreht sich, ziehen zum Drehen) ----------
  const viewers = new Set();
  class Viewer {
    constructor(host, opts) {
      this.o = Object.assign({ dist: 1.0, spin: true, y: 0.16 }, opts || {});
      this.host = host; this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); this.r.outputEncoding = THREE.sRGBEncoding; this.r.setPixelRatio(Math.min(2, devicePixelRatio));
      this.c = this.r.domElement; this.c.className = 'viewer3d'; host.append(this.c);
      this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(32, 1, 0.1, 1000); this.scene.add(this.cam); kit.attachStyleLights(this.cam);
      this.pivot = new THREE.Group(); this.scene.add(this.pivot); this.g = null; this.vel = 0; this.rot = 0; this.tok = 0;
      this.c.addEventListener('pointerdown', (e) => { this.drag = { x: e.clientX, t: performance.now() }; this.c.setPointerCapture(e.pointerId); this.vel = 0; });
      this.c.addEventListener('pointermove', (e) => { if (!this.drag) return; const n = performance.now(), d = (e.clientX - this.drag.x) * 0.012, dt = Math.max(8, n - this.drag.t) / 1000; this.pivot.rotation.y += d; this.vel = this.vel * 0.4 + (d / dt) * 0.6; this.drag.x = e.clientX; this.drag.t = n; });
      const end = () => { if (this.drag && performance.now() - this.drag.t > 150) this.vel = 0; this.drag = null; };
      this.c.addEventListener('pointerup', end); this.c.addEventListener('pointercancel', end);
      viewers.add(this);
    }
    async set(it) {
      const tok = ++this.tok; this.item = it;
      this.host.classList.add('loading');
      const g = await build(it); if (tok !== this.tok) { kit.disposePlanet(g); return; }
      if (this.g) { this.pivot.remove(this.g); kit.disposePlanet(this.g); }
      this.g = g; this.pivot.add(g); this.d = null; this.born = performance.now(); this.host.classList.remove('loading');
    }
    clear() { this.tok++; if (this.g) { this.pivot.remove(this.g); kit.disposePlanet(this.g); this.g = null; } }
    render(t, dt) {
      if (!this.c.isConnected) return;
      const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return;
      if (this.w !== w || this.h !== h) { this.w = w; this.h = h; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.d = null; }
      if (this.g) {
        if (!this.d) this.d = frameDist(this.g, this.cam.fov, this.cam.aspect, 2.1) * this.o.dist;
        const k = Math.min(1, (performance.now() - this.born) / 500), e = 1 - Math.pow(1 - k, 3);
        this.g.scale.setScalar(0.85 + 0.15 * e);
        if (!this.drag) { const target = this.o.spin ? (this.g.userData.planet.motion.spin || 0.08) * 2 : 0; this.pivot.rotation.y += this.vel * dt; this.vel = target + (this.vel - target) * Math.exp(-dt * 1.2); }
        kit.updatePlanet(this.g, t);
      }
      const d = this.d || 30; this.cam.position.set(0, d * this.o.y, d); this.cam.lookAt(0, 0, 0);
      this.r.render(this.scene, this.cam);
    }
    dispose() { this.clear(); viewers.delete(this); this.r.dispose(); this.c.remove(); }
  }

  // ---------- Bühne (Vollbild): Aufdecken + Verbrennen ----------
  const stageEl = document.getElementById('stage');
  const R = new THREE.WebGLRenderer({ antialias: true });
  R.outputEncoding = THREE.sRGBEncoding; R.setPixelRatio(Math.min(2, devicePixelRatio)); R.localClippingEnabled = true; R.autoClear = false;
  stageEl.append(R.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#04050c');
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 4000); // ohne Eltern: three aktualisiert die Matrix bei jedem render()
  const pscene = new THREE.Scene(), fxScene = new THREE.Scene();
  const camProxy = new THREE.Object3D(); pscene.add(camProxy); kit.attachStyleLights(camProxy);
  const pivot = new THREE.Group(); pscene.add(pivot);
  const planeReal = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 1e4), planeSil = new THREE.Plane(new THREE.Vector3(1, 0, 0), -1e4);
  const silMat = new THREE.MeshBasicMaterial({ color: '#03040a', clippingPlanes: [planeSil] });
  function setReveal(c, dir) { planeReal.normal.set(-dir, 0, 0); planeReal.constant = c; planeSil.normal.set(dir, 0, 0); planeSil.constant = -c; }
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  function makeStars() { const p = new Float32Array(2400 * 3); const r = mulberry(9); for (let i = 0; i < 2400; i++) { const v = new THREE.Vector3(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize().multiplyScalar(900 + r() * 600); p.set([v.x, v.y, v.z], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    return new THREE.Points(g, new THREE.PointsMaterial({ size: 2.2, map: dot, transparent: true, depthWrite: false, color: '#cfd8ff', sizeAttenuation: false })); }
  scene.add(makeStars());
  function particles(max) {
    const pos = new Float32Array(max * 3), col = new Float32Array(max * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.PointsMaterial({ size: 0.5, map: dot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; fxScene.add(pts);
    const P = []; let head = 0;
    return { pts, mat: m,
      emit(p, v, c, life, drag) { const i = head; head = (head + 1) % max; P[i] = { p: p.clone(), v: v.clone(), c: c.clone(), life, age: 0, drag: drag || 0.98 }; },
      update(dt) { for (let i = 0; i < max; i++) { const q = P[i]; if (!q || q.age > q.life) { pos[i * 3 + 1] = 1e5; continue; } q.age += dt; q.v.multiplyScalar(Math.pow(q.drag, dt * 60)); q.p.addScaledVector(q.v, dt); const k = Math.max(0, 1 - q.age / q.life); pos.set([q.p.x, q.p.y, q.p.z], i * 3); col.set([q.c.r * k, q.c.g * k, q.c.b * k], i * 3); }
        g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; },
      clear() { P.length = 0; } };
  }
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: '#5d6c9e', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); halo.visible = false; scene.add(halo);
  const seam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#cfe0ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false })); seam.visible = false; fxScene.add(seam);
  const fx = particles(2600);
  // Bloom nur fürs Verbrennen
  const composer = new THREE.EffectComposer(R);
  const bscene = new THREE.Scene(); bscene.background = new THREE.Color('#04050c'); bscene.add(makeStars());
  const bcamProxy = new THREE.Object3D(); bscene.add(bcamProxy); kit.attachStyleLights(bcamProxy);
  composer.addPass(new THREE.RenderPass(bscene, camera));
  composer.addPass(new THREE.UnrealBloomPass(new THREE.Vector2(512, 512), 0.8, 0.4, 1.6));
  composer.addPass(new THREE.ShaderPass(THREE.GammaCorrectionShader));

  let mode = null, T = 0, plan = null, group = null, vel = 0, spin = null, lastRot = 0, shake = 0, drag = null, cardOff = 0, onEvent = null, player = null, boom = null, bt = 0, camFrom = 0, xplayer = null;
  function resize() {
    const w = stageEl.clientWidth, h = stageEl.clientHeight; if (!w) return;
    R.setSize(w, h, false); composer.setSize(w, h); camera.aspect = w / h;
    if (cardOff && w > 860) camera.setViewOffset(w, h, cardOff / 2, 0, w, h); else camera.clearViewOffset();
    camera.updateProjectionMatrix(); if (plan) plan.dist = revealDist();
  }
  addEventListener('resize', resize);
  function revealDist() {
    const half = THREE.MathUtils.degToRad(camera.fov / 2), halfH = Math.atan(Math.tan(half) * camera.aspect), Rr = plan.p.shape.radius;
    if (isStar(plan.it.rarity) && group) return group.userData.maxRadius * 1.12 / Math.sin(Math.min(half, halfH));
    return Math.min(plan.sph * 1.08, Rr * 2.25) / Math.sin(Math.min(half, halfH));
  }
  function show(on) { stageEl.hidden = !on; if (on) resize(); }
  function clearStage() {
    if (player && player.playing) player.stop(0.6);
    if (group) { if (group.parent) group.parent.remove(group); kit.disposePlanet(group); group = null; }
    if (boom) { bscene.remove(boom.object); boom.dispose(); boom = null; }
    if (xplayer) xplayer.stop();
    fx.clear(); halo.visible = false; seam.visible = false; Sfx.spinTone(0, 0); setReveal(1e4, 1); silOn = false;
  }
  let silOn = false;

  // Aufdecken: Silhouette drehen, bis der Planet ganz sichtbar ist (Fund v2)
  async function reveal(it, cb) {
    clearStage(); onEvent = cb || (() => {}); cardOff = 0; show(true);
    const p = planetJson(it), tier = isStar(it.rarity) ? 5 : RAR.indexOf(it.rarity);
    plan = { it, p, tier, color: new THREE.Color(RAR_COLOR[it.rarity]) };
    mode = 'loading';
    const g = await build(it); if (plan.it !== it) { kit.disposePlanet(g); return; }
    group = g; group.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.clippingPlanes = [planeReal]; }); });
    pivot.rotation.set(0, 0, 0); vel = 0; pivot.add(group);
    const sph = new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere()); plan.sph = sph.radius; plan.dist = revealDist();
    spin = { acc: 0, dir: 0, done: false, need: Math.PI * 1.3, E: sph.radius * 1.02 };
    setReveal(-spin.E, 1); silOn = true; lastRot = 0; mode = 'spin'; T = 0;
    const Rr = p.shape.radius; halo.visible = true; halo.material.color.set('#5d6c9e'); halo.material.opacity = 0.55; halo.scale.setScalar(Rr * 4.6); halo.position.set(0, 0, -Rr);
    seam.scale.set(Rr * 0.05, Rr * 2.3, 1);
    onEvent({ t: 'ready' });
  }
  function burst(scale) {
    const { p, tier, color } = plan, Rr = p.shape.radius;
    const cols = (p.color ? p.color.palette : ['#ffffff']).map((h) => new THREE.Color(h)).concat([color, new THREE.Color('#ffffff')]);
    const n = Math.round((500 + tier * 300) * (scale || 1));
    for (let i = 0; i < n; i++) { const d = new THREE.Vector3().randomDirection(); fx.emit(d.clone().multiplyScalar(Rr * 1.05), d.multiplyScalar(Rr * (1.2 + Math.random() * 3.5)), cols[i % cols.length].clone().multiplyScalar(1.4), 1.2 + Math.random() * 1.6, 0.965); }
    for (let i = 0; i < 260; i++) { const a = i / 260 * Math.PI * 2, d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)); fx.emit(d.clone().multiplyScalar(Rr), d.multiplyScalar(Rr * 5), color.clone().multiplyScalar(2), 1.4, 0.95); }
    fx.mat.size = Rr * 0.09;
  }
  function spinReveal() {
    const { p, tier } = plan;
    spin.done = true; silOn = false; setReveal(1e4, 1); seam.visible = false;
    shake = 0.35 + tier * 0.18; burst(0.8);
    halo.material.color.set(RAR_COLOR[plan.it.rarity]); halo.material.opacity = 0.35 + tier * 0.06;
    const P = snd.soundParams(p); Sfx.impact(440 * Math.pow(2, (P.root - 69) / 12), tier); Sfx.spinTone(0, 0);
    drag = null; const dir = spin.dir || 1; vel = dir * (Math.max(Math.abs(vel), 2) + 4 + tier * 0.8);
    spin.at = T; onEvent({ t: 'revealed' });
  }
  function nudge(v) { if (mode === 'spin' || mode === 'shown') vel += v; }
  function setCard(px) { cardOff = px; resize(); }
  async function planetSound(on) {
    if (!on) { if (player && player.playing) player.stop(0.8); return; }
    try { if (!player) player = snd.createPlayer(); if (player.playing) player.stop(0.1); const P = snd.soundParams(plan.p); P.volume = Sfx.muted ? 0 : 0.42; await player.start(P); } catch (e) { /* ohne Klang */ }
  }
  R.domElement.addEventListener('pointerdown', (e) => { if (mode === 'shown' || mode === 'spin') { drag = { x: e.clientX, t: performance.now() }; vel = 0; R.domElement.setPointerCapture(e.pointerId); } });
  R.domElement.addEventListener('pointermove', (e) => { if (drag && group) { const n = performance.now(), d = (e.clientX - drag.x) * Math.max(0.009, 5.5 / stageEl.clientWidth), dt = Math.max(8, n - drag.t) / 1000; pivot.rotation.y += d; vel = vel * 0.4 + (d / dt) * 0.6; drag.x = e.clientX; drag.t = n; } });
  const endDrag = () => { if (drag && performance.now() - drag.t > 180) vel = 0; drag = null; };
  R.domElement.addEventListener('pointerup', endDrag); R.domElement.addEventListener('pointercancel', endDrag);

  // Verbrennen: echte Explosion aus explode.js mit Bloom
  async function burnShow(it, cb) {
    clearStage(); onEvent = cb || (() => {}); cardOff = 0; show(true);
    const p = planetJson(it); plan = { it, p, tier: RAR.indexOf(it.rarity), color: new THREE.Color(RAR_COLOR[it.rarity]) };
    mode = 'loading';
    const g = await build(it); if (plan.it !== it) { kit.disposePlanet(g); return; }
    group = g; bscene.add(group); group.updateMatrixWorld(true);
    const sph = new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere()); plan.sph = sph.radius; plan.dist = revealDist();
    camera.position.set(0, plan.dist * 0.18, plan.dist * 1.05); camera.lookAt(0, 0, 0);
    mode = 'burnIdle'; T = 0; onEvent({ t: 'ready' });
  }
  let quick = false;
  function detonate(q) {
    if (!group || mode !== 'burnIdle') return;
    quick = !!(q && q.quick); const d = ex.styleDefaults(plan.style || 'supernova');
    // kurz: fast kein Aufladen, wenig Nachglühen (Nicolas 06.12.: kurz und knackig, kein Kino-Moment)
    if (quick) Object.assign(d, { charge: 0.05, linger: 0.3, shells: 0.35, flash: 0.2, shock: 0.6, power: 0.8 });
    boom = ex.explodePlanet(plan.p, group, d);
    bscene.add(boom.object); group.visible = false; bt = 0; mode = 'boom'; camFrom = camera.position.length();
    if (!quick) try { if (!xplayer) xplayer = xs.createPlayer(); if (xplayer.unlock) xplayer.unlock(); if (xplayer.setMuted) xplayer.setMuted(Sfx.muted); xplayer.play(boom.plan, 0, 1); } catch (e) {}
  }
  function setBurnStyle(s) { if (plan) plan.style = s; }

  // ---------- Schleife ----------
  const clock = new THREE.Clock(); let wall = 0; const extraLoops = new Set();
  // Stromsparen (Nicolas 09.12.: Idle-Spiel läuft nebenbei): ohne Fenster-Fokus nur noch ~4 Bilder/s, CSS-Animationen pausiert.
  // Minimiert/verdeckt stoppt der Browser requestAnimationFrame ohnehin. Spiel-Logik (Timer) läuft unabhängig weiter.
  let lowT = 0, lowSince = 0; const LOW_FPS = 4;
  const lowOn = () => !document.hasFocus() && !(typeof Flow !== 'undefined' && Flow.sigOpen && Flow.sigOpen()) && performance.now() - lowSince > 1500;
  window.addEventListener('blur', () => { lowSince = performance.now(); setTimeout(() => document.documentElement.classList.toggle('lowpow', lowOn()), 1600); });
  window.addEventListener('focus', () => { document.documentElement.classList.remove('lowpow'); });
  function frame() {
    requestAnimationFrame(frame);
    if (lowOn()) { const n = performance.now(); if (n - lowT < 1000 / LOW_FPS) return; lowT = n; }
    const dt = Math.min(0.05, clock.getDelta()); wall += dt;
    if (!window.__sigFull) viewers.forEach((v) => v.render(wall, dt));
    extraLoops.forEach((f) => f(dt, wall));
    if (stageEl.hidden || !mode) return;
    T += dt;
    if (mode === 'spin' || mode === 'shown') {
      if (group) {
        const revealed = !spin || spin.done, target = revealed ? (plan.p.motion.spin || 0.1) : 0;
        if (!drag) { pivot.rotation.y += vel * dt; vel = target + (vel - target) * Math.exp(-dt * (revealed ? 0.55 : 0.9)); }
        const d = plan.dist; camera.position.set(0, d * 0.18, d); camera.lookAt(0, 0, 0);
      }
      if (mode === 'spin' && spin && group) {
        const dr = pivot.rotation.y - lastRot; lastRot = pivot.rotation.y;
        if (!spin.done) {
          if (!spin.dir && Math.abs(dr) > 0.002) spin.dir = Math.sign(dr);
          spin.acc += Math.abs(dr);
          const k = Math.min(1, spin.acc / spin.need), Rp = plan.p.shape.radius * 1.08, E = Math.max(spin.E, Rp);
          const c = k < 0.06 ? -E + (E - Rp) * (k / 0.06) : k > 0.94 ? Rp + (E - Rp) * ((k - 0.94) / 0.06) : -Rp + 2 * Rp * ((k - 0.06) / 0.88);
          setReveal(c, spin.dir || 1); onEvent({ t: 'progress', k });
          seam.visible = k > 0.002; seam.position.set(c * (spin.dir || 1), 0, 0); seam.material.opacity = Math.min(0.9, 0.25 + Math.abs(vel) * 0.12);
          if (Math.abs(dr) > 0.004 && Math.random() < 0.7) { const Rr = plan.p.shape.radius, y = (Math.random() * 2 - 1) * Rr * 0.95, z = Math.sqrt(Math.max(0, Rr * Rr - y * y));
            fx.emit(new THREE.Vector3(c * (spin.dir || 1), y, z), new THREE.Vector3((spin.dir || 1) * (0.5 + Math.random()), (Math.random() - 0.5), Math.random()), new THREE.Color(0.8, 0.9, 1.2), 0.7, 0.96); fx.mat.size = Rr * 0.05; }
          Sfx.spinTone(Math.min(0.09, Math.abs(vel) * 0.025), 160 * Math.pow(2, k * 2));
          if (k >= 1) spinReveal();
        } else if (T - spin.at > 1.4) { mode = 'shown'; onEvent({ t: 'card' }); }
      }
      if (group) kit.updatePlanet(group, wall);
      fx.update(dt);
      if (shake > 0.001) { camera.position.x += (Math.random() - 0.5) * shake; camera.position.y += (Math.random() - 0.5) * shake; shake *= Math.pow(0.04, dt); }
      camProxy.position.copy(camera.position); camProxy.quaternion.copy(camera.quaternion);
      R.clear(); R.render(scene, camera); R.render(pscene, camera);
      if (silOn) {
        const hid = []; pscene.traverse((o) => { if (o.visible && (o.isSprite || o.isPoints || (o.material && o.material.blending === THREE.AdditiveBlending))) { o.visible = false; hid.push(o); } });
        pscene.overrideMaterial = silMat; R.render(pscene, camera); pscene.overrideMaterial = null; hid.forEach((o) => { o.visible = true; });
      }
      R.render(fxScene, camera);
    } else if (mode === 'burnIdle' || mode === 'boom' || mode === 'boomDone') {
      const sh = { x: 0, y: 0, z: 0 };
      if (boom) {
        if (mode === 'boom') bt = Math.min(boom.duration, bt + dt * (quick ? 1.5 : 1));
        boom.setView(R.domElement.height, camera.fov); boom.update(bt);
        const want = Math.max(camFrom, boom.extent * 1.6);
        const k = Math.min(1, Math.max(0, (bt - boom.tDet + 0.3) / 1.6)), e = k * k * (3 - 2 * k);
        const L = camera.position.length(), target = camFrom + (want - camFrom) * e;
        camera.position.multiplyScalar((L + (target - L) * Math.min(1, dt * 6)) / L);
        Object.assign(sh, boom.shake(bt));
        if (mode === 'boom' && bt >= (quick ? Math.min(boom.duration - 0.2, (boom.tMain || 0) + 0.9) : boom.duration - 1.2)) { mode = 'boomDone'; onEvent({ t: 'done' }); }
      } else if (group) { group.rotation.y += (plan.p.motion.spin || 0.1) * dt; kit.updatePlanet(group, wall); }
      camera.position.add(sh); bcamProxy.position.copy(camera.position); bcamProxy.quaternion.copy(camera.quaternion);
      R.clear(); composer.render(); camera.position.sub(sh);
    }
  }
  frame();
  function close() { clearStage(); mode = null; plan = null; show(false); }

  return {
    kit, snd, THREE, ufoKit, isUfo, buildUfoGroup, planetJson, traits, build, thumb, thumbImg, onThumb, prioritize, Viewer, isStar, frameDist,
    reveal, nudge, setCard, planetSound, burnShow, setBurnStyle, detonate, close, explodeStyles: ex.STYLES,
    loop: (f) => { extraLoops.add(f); return () => extraLoops.delete(f); },
    get mode() { return mode; }, get boomInfo() { return boom ? { tMain: boom.tMain, duration: boom.duration } : null; }
  };
})();
