/* Planeten-Baukasten – Werkzeug (M1). Nutzt createPlanetKit aus planetkit.js. */
{
  const kit = createPlanetKit(THREE);
  const snd = createPlanetSound();
  const player = snd.createPlayer();
  const $ = (s) => document.querySelector(s);
  const STORE = 'planet-baukasten-3-v1';

  // ---------- Beispiele (alle im Knete-Standard, außer "Hart") ----------
  const PRESETS = {
    marmor: { name: 'Marmor mit Rillen', seed: 31,
      color: { mode: 'swirl', palette: ['#2b6fd6', '#f4f1ea', '#ef5b6e', '#ffc94d'] },
      pattern: { scale: 1.2, warp: 1.5, repeat: 1.4, raise: 1.0 }, relief: { strength: 0.06, scale: 2 },
      rings: [{ inner: 1.45, outer: 1.95, thickness: 0.04, segments: 64, tilt: [0.45, 0.2], bands: ['#e0a92f', '#e9e2d0'] }] },
    mond: { name: 'Kratermond', seed: 32, shape: { radius: 4 },
      color: { mode: 'height', palette: ['#77758a', '#92909f', '#b2b0bd'] }, relief: { strength: 0.04 },
      craters: { count: 16, size: [0.14, 0.42], depth: 0.11, rim: 0.045, color: '#5d5a70' } },
    kristall: { name: 'Kristallwelt', seed: 33,
      color: { mode: 'height', palette: ['#2c2838', '#3c3550', '#4d4566'] }, relief: { strength: 0.07, ridged: 0.6 },
      spikes: { count: 120, clusters: 4, spread: 0.4, fan: 0.8, length: [0.25, 0.6], width: 0.07, color: '#ff2e7e', glow: 0.5, where: 'all' } },
    zacken: { name: 'Zackenwelt', seed: 34,
      color: { mode: 'height', palette: ['#c2542f', '#e0864a', '#f2b872', '#fbe3b8'] }, relief: { strength: 0.16, scale: 2.6, ridged: 1 } },
    baender: { name: 'Bänder-Riese', seed: 35, shape: { radius: 6 },
      color: { mode: 'bands', palette: ['#7a5cd6', '#f2c94c', '#e85d75', '#f5efe6'] }, pattern: { warp: 1.3, stretch: 5, raise: 1.2 }, relief: { strength: 0.04 },
      moons: [{ size: 0.11, distance: 1.6, speed: 0.4, color: '#f2c94c' }, { size: 0.07, distance: 1.95, speed: 0.3, color: '#e85d75', phase: 2 }, { size: 0.09, distance: 2.3, speed: 0.22, color: '#9ad0ff', phase: 4 }] },
    kontinente: { name: 'Kontinente', seed: 36,
      color: { mode: 'patches', palette: ['#38b3e8', '#7ad35a', '#f0e2b6'] }, patches: { count: 12, size: [0.3, 0.6], warp: 0.8, raise: 0.9 }, relief: { strength: 0.06, scale: 3 },
      debris: { count: 110, size: [0.02, 0.05], distance: [1.35, 1.7], spread: 0.15, color: '#c9b79c', speed: 0.12 } },
    lava: { name: 'Lavawelt', seed: 37, shape: { detail: 26 },
      color: { mode: 'height', palette: ['#2a2230', '#3b3042', '#4e3f55'] }, relief: { strength: 0.05, ridged: 0.4 },
      glow: { color: '#ff5a1f', cells: 22, width: 0.05, depth: 0.08, bulge: 0.5, strength: 1.8 } },
    stachel: { name: 'Stachelball', seed: 38, shape: { radius: 4.5 },
      color: { mode: 'swirl', palette: ['#ff8fb8', '#ffd6e5', '#c94f86'] }, pattern: { raise: 0.8, repeat: 1.2 }, relief: { strength: 0.05 },
      spikes: { count: 320, length: [0.08, 0.2], width: 0.035, color: '#ffe14d', where: 'all' } },
    splitter: { name: 'Zersplittert', seed: 20, color: { mode: 'swirl', palette: ['#5a3d8f', '#8e5cc7', '#2c1f4a'] },
      shatter: { pieces: 10, gap: 0.18, core: '#ffcf4a', coreGlow: 2 } },
    hart: { name: 'Grünwelt (hart)', seed: 1234, shape: { detail: 12, smooth: 0, gloss: 0 }, color: { jitter: 0.06 } }
  };

  // Werte, mit denen eine Ebene beim Einschalten startet.
  const LAYER_ON = {
    craters: { count: 3, size: [0.2, 0.45], depth: 0.1, rim: 0.04, color: '#5d5a70' },
    ring0: { inner: 1.45, outer: 1.95, thickness: 0.04, segments: 64, tilt: [0.45, 0.2], bands: ['#e0a92f', '#e9e2d0'] },
    ring1: { inner: 2.05, outer: 2.3, thickness: 0.03, segments: 64, tilt: [0.45, 0.2], bands: ['#9b6cff'] },
    debris: { count: 600, size: [0.02, 0.05], distance: [4, 5], spread: 0.3, color: '#c9b79c', speed: 0.12 },
    spikes: { count: 120, clusters: 4, spread: 0.4, fan: 0.8, length: [0.2, 0.5], width: 0.06, color: '#ff2e7e', glow: 0.4, where: 'all' },
    glow: { color: '#ff5a1f', cells: 3, width: 0.05, depth: 0.08, bulge: 0.5, strength: 1.8 },
    atmosphere: { color: '#7fd0ff', width: 0.1, strength: 1 },
    shatter: { pieces: 10, gap: 0.15, core: '#ffcf4a', coreGlow: 2 }
  };
  const MOON_COLORS = ['#f2c94c', '#9ad0ff', '#e85d75', '#b9b4c9', '#7ad35a', '#ff9f6b'];

  const VIEW_DEFAULTS = {
    stars: 3500, starBright: 0.9, starSeed: 7,
    nebula: true, nebulaStrength: 0.55, nebulaA: '#4a2f9e', nebulaB: '#0f6d8c', nebulaSeed: 3,
    spinning: true, edges: false,
    light: Object.assign({}, kit.LIGHT_DEFAULTS)
  };

  // ---------- Zustand ----------
  let planet, view;
  let lastSea = 0;
  try {
    const s = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (s && s.planet) planet = kit.normalizePlanet(s.planet);
    if (s && s.view) view = Object.assign({}, VIEW_DEFAULTS, s.view, { light: Object.assign({}, kit.LIGHT_DEFAULTS, s.view.light) });
  } catch (e) { /* ohne Speicher weiter */ }
  if (!planet) planet = kit.normalizePlanet(PRESETS.marmor);
  if (!view) view = JSON.parse(JSON.stringify(VIEW_DEFAULTS));

  let saveTimer = 0;
  function persist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORE, JSON.stringify({ planet, view })); } catch (e) { /* egal */ }
    }, 300);
  }

  // ---------- Pfade ----------
  function getPath(o, path) { return path.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o); }
  function setPath(o, path, v) {
    const ks = path.split('.');
    let a = o;
    for (let i = 0; i < ks.length - 1; i++) { if (a[ks[i]] == null) a[ks[i]] = {}; a = a[ks[i]]; }
    a[ks[ks.length - 1]] = v;
  }

  // ---------- Szene ----------
  const canvas = $('#cv');
  const viewEl = $('#view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  THREE.ColorManagement.legacyMode = false;
  renderer.outputEncoding = THREE.sRGBEncoding;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#04050c');
  const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 4000);
  scene.add(camera);
  const lights = kit.attachStyleLights(camera, view.light);
  const controls = new THREE.OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.zoomSpeed = 0.9;

  // Sterne
  const sky = new THREE.Group();
  scene.add(sky);
  const dotTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    const t = new THREE.CanvasTexture(c); return t;
  })();
  let starObjs = [];
  function buildStars() {
    starObjs.forEach((o) => { sky.remove(o); o.geometry.dispose(); o.material.dispose(); });
    starObjs = [];
    const r = kit._noise.rng(view.starSeed | 0);
    const tints = ['#ffffff', '#cfe0ff', '#ffe9c4', '#ffd0d0', '#d8d0ff'];
    const layers = [{ share: 0.82, size: 1.6 }, { share: 0.15, size: 2.6 }, { share: 0.03, size: 4 }];
    for (const L of layers) {
      const n = Math.round(view.stars * L.share);
      if (!n) continue;
      const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
      const c = new THREE.Color();
      for (let i = 0; i < n; i++) {
        const z = r() * 2 - 1, ph = r() * Math.PI * 2, q = Math.sqrt(1 - z * z), d = 1500;
        pos[i * 3] = q * Math.cos(ph) * d; pos[i * 3 + 1] = z * d; pos[i * 3 + 2] = q * Math.sin(ph) * d;
        c.set(tints[Math.floor(r() * tints.length)]).multiplyScalar(0.45 + r() * 0.55);
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const m = new THREE.PointsMaterial({ size: L.size * renderer.getPixelRatio(), sizeAttenuation: false, vertexColors: true, map: dotTex, transparent: true, depthWrite: false, opacity: view.starBright });
      const pts = new THREE.Points(g, m);
      pts.renderOrder = -1;
      sky.add(pts); starObjs.push(pts);
    }
  }

  // Nebel
  const nebulaMat = new THREE.ShaderMaterial({
    uniforms: { cA: { value: new THREE.Color() }, cB: { value: new THREE.Color() }, k: { value: 0.5 }, seed: { value: 0 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: [
      'uniform vec3 cA; uniform vec3 cB; uniform float k; uniform float seed; varying vec3 vDir;',
      'float h(vec3 p){ p = fract(p*0.3183099 + vec3(0.1,0.2,0.3)); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }',
      'float n3(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f);',
      ' return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),',
      '            mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }',
      'float fbm(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<5;i++){ s+=a*n3(p); p*=2.03; a*=0.5; } return s; }',
      'void main(){ vec3 d = normalize(vDir); vec3 o = vec3(seed*1.7, seed*-2.3, seed*0.9);',
      ' float n = fbm(d*2.2 + o); float band = smoothstep(0.38, 0.8, n);',
      ' float t = fbm(d*3.6 + o + 7.0);',
      ' vec3 c = mix(cA, cB, smoothstep(0.3,0.7,t)) * band * k * 1.8;',
      ' gl_FragColor = vec4(c, 1.0); }'
    ].join('\n'),
    side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending, transparent: true
  });
  const nebula = new THREE.Mesh(new THREE.SphereGeometry(1700, 48, 32), nebulaMat);
  nebula.renderOrder = -2;
  sky.add(nebula);
  function applySky() {
    nebula.visible = !!view.nebula;
    nebulaMat.uniforms.cA.value.set(view.nebulaA);
    nebulaMat.uniforms.cB.value.set(view.nebulaB);
    nebulaMat.uniforms.k.value = view.nebulaStrength;
    nebulaMat.uniforms.seed.value = view.nebulaSeed % 1000;
    starObjs.forEach((o) => { o.material.opacity = view.starBright; });
  }

  // ---------- Planet ----------
  let pendingView = 'standard', firstBuild = true, animT = 0;
  let group = null, edgeMat = null, spinAngle = 0, dirty = true, starsDirty = true, buildMs = 0;
  function rebuild() {
    if (group) { scene.remove(group); kit.disposePlanet(group); }
    const t0 = performance.now();
    group = kit.buildPlanet(planet);
    buildMs = performance.now() - t0;
    const surf = group.getObjectByName('surface');
    edgeMat = new THREE.MeshBasicMaterial({ color: 0x000000, wireframe: true, transparent: true, opacity: 0.28, depthWrite: false });
    const edges = new THREE.Mesh(surf.geometry, edgeMat);
    edges.name = 'edges';
    edges.visible = !!view.edges;
    group.add(edges);
    group.rotation.y = spinAngle;
    scene.add(group);
    const R = group.userData.radius, Rm = group.userData.maxRadius;
    controls.minDistance = Rm * 1.04 + 0.02;
    controls.maxDistance = R * 40;
    const d = camera.position.length();
    if (d < controls.minDistance || d > controls.maxDistance) camera.position.setLength(Math.min(Math.max(d, controls.minDistance), controls.maxDistance));
    updateStats();
    syncJsonBox();
    persist();
    if (pendingView) {
      goView(pendingView);
      if (firstBuild && tween) { camera.position.copy(tween.to); tween = null; }
      pendingView = null;
    }
    firstBuild = false;
  }

  function updateStats() {
    const ud = group.userData;
    const tri = ud.triangles.toLocaleString('de-DE');
    const over = ud.triangles > 30000 ? ' · viel für das Spiel' : '';
    const rar = '';
    const ri = planet.rarity && kit.RARITY_INFO[planet.rarity];
    const badge = $('#rarityBadge');
    badge.hidden = !ri;
    if (ri) { badge.style.setProperty('--rc', ri.color); badge.querySelector('span').textContent = ri.label; badge.className = 'badge r-' + planet.rarity; }
    $('#stats').innerHTML = '';
    const b = document.createElement('b'); b.textContent = tri;
    $('#stats').append(document.createTextNode(rar), b, document.createTextNode(' Dreiecke' + over + ' · Seed ' + planet.seed + ' · ' + buildMs.toFixed(0) + ' ms'));
    $('#stats').title = 'Annahme für Knete im Spiel: bis etwa 30.000 Dreiecke pro Planet (Monde, Kristalle und Ringe zählen mit)';
  }

  // ---------- Kamera-Ansichten ----------
  let tween = null;
  const VIEWS = {
    standard: { dir: [0.32, 0.22, 1], dist: 3.9 },
    nah: { dir: [0.15, 0.35, 1], dist: 1.55 },
    oben: { dir: [0.02, 1, 0.12], dist: 3.4 },
    spiel: { dir: [0.32, 0.22, 1], dist: 5.5 }
  };
  // Sucht den kleinsten Abstand, bei dem alle Punkte innerhalb von 'margin' (Anteil der Bildhälfte) liegen.
  function fitDistance(dirArr, margin) {
    group.updateMatrixWorld(true);
    const pts = [], v3 = new THREE.Vector3();
    group.traverse((o) => {
      if (!o.isMesh || o.name === 'surface' || o.name === 'edges' || o.name === 'core' || o.material.blending === THREE.AdditiveBlending) return;
      const p = o.geometry.attributes.position, step = Math.max(1, Math.floor(p.count / 1500));
      for (let i = 0; i < p.count; i += step) pts.push(v3.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).clone());
    });
    // Mondbahnen ganz einrechnen (Monde wandern)
    group.children.forEach((pv) => {
      if (!/^moon/.test(pv.name) || !pv.children[0]) return;
      const md = pv.children[0].position.x + (pv.children[0].userData.radius || 0);
      const m4 = new THREE.Matrix4();
      for (let k = 0; k < 24; k++) {
        m4.makeRotationFromEuler(new THREE.Euler(pv.rotation.x, k / 24 * Math.PI * 2, pv.rotation.z)).premultiply(group.matrixWorld);
        pts.push(new THREE.Vector3(md, 0, 0).applyMatrix4(m4));
      }
    });
    const R = group.userData.maxRadius;
    const dir = new THREE.Vector3().fromArray(dirArr).normalize();
    const cam = camera.clone();
    const up = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3(), cu = new THREE.Vector3();
    const ok = (d) => {
      cam.position.copy(dir).multiplyScalar(d); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      right.crossVectors(dir, up).normalize(); cu.crossVectors(right, dir).normalize();
      // Planet als Kugel: Rand in der Bildebene prüfen
      const test = [right.clone().multiplyScalar(R), right.clone().multiplyScalar(-R), cu.clone().multiplyScalar(R), cu.clone().multiplyScalar(-R)].concat(pts);
      for (const p of test) { const q = p.clone().project(cam); if (q.z > 1 || Math.abs(q.x) > margin || Math.abs(q.y) > margin) return false; }
      return true;
    };
    let lo = R * 1.2, hi = R * 200;
    for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; }
    return hi;
  }
  let lastView = 'standard', userMoved = false;
  function goView(name) {
    lastView = name; userMoved = false;
    const v = VIEWS[name]; if (!v || !group) return;
    // Rahmen: Ringe, Monde und Trümmer sollen ganz ins Bild passen.
    // Abstand so wählen, dass alles, was wirklich zu sehen ist (Gürtel, Ringe, Monde), knapp ins Bild passt.
    const dist = name === 'nah' ? group.userData.maxRadius * v.dist : Math.max(group.userData.maxRadius * v.dist, fitDistance(v.dir, 0.9));
    const to = new THREE.Vector3().fromArray(v.dir).normalize().multiplyScalar(dist);
    to.setLength(Math.min(Math.max(to.length(), controls.minDistance), controls.maxDistance));
    tween = { from: camera.position.clone(), to, t: 0 };
  }
  canvas.addEventListener('pointerdown', () => { tween = null; userMoved = true; });
  canvas.addEventListener('wheel', () => { tween = null; userMoved = true; }, { passive: true });

  // ---------- Schleife ----------
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (starsDirty) { buildStars(); applySky(); starsDirty = false; }
    if (dirty) { dirty = false; rebuild(); }
    if (tween) {
      tween.t = Math.min(1, tween.t + dt / 0.7);
      const e = tween.t < 0.5 ? 4 * tween.t ** 3 : 1 - (-2 * tween.t + 2) ** 3 / 2;
      const fl = tween.from.length(), tl = tween.to.length();
      const dir = tween.from.clone().normalize().lerp(tween.to.clone().normalize(), e).normalize();
      camera.position.copy(dir.multiplyScalar(fl + (tl - fl) * e));
      if (tween.t >= 1) tween = null;
    }
    if (view.spinning && group) { spinAngle += (planet.motion.spin || 0) * dt; group.rotation.y = spinAngle; animT += dt; }
    if (group) kit.updatePlanet(group, animT);
    const R = group ? group.userData.maxRadius : 5;
    const dist = camera.position.length();
    controls.rotateSpeed = Math.min(1, Math.max(0.06, (dist - R) / (1.5 * R)));
    camera.near = Math.max(0.002, (dist - R) * 0.3);
    camera.far = 4000;
    camera.updateProjectionMatrix();
    controls.update();
    sky.position.copy(camera.position);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  const ro = new ResizeObserver(() => {
    const w = viewEl.clientWidth, h = viewEl.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // Fenstergröße geändert (z. B. Vollbild): Ansicht neu einpassen, solange nicht von Hand gedreht/gezoomt
    if (group && !userMoved) goView(lastView);
  });
  ro.observe(viewEl);

  // ---------- Regler ----------
  const DICE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><circle cx="8.5" cy="8.5" r="1.3" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1.3" fill="currentColor"/><circle cx="8.5" cy="15.5" r="1.3" fill="currentColor"/></svg>';
  const isPatches = () => planet.color.mode === 'patches';
  const isPattern = () => planet.color.mode === 'swirl' || planet.color.mode === 'bands';
  // Schalter für eine Ebene: aus = null (bzw. Ring fehlt), an = letzte Werte oder Startwerte.
  const lastLayer = {};
  function layerToggle(label, key) {
    return { t: 'toggle', label, get: () => planet[key] != null, set: (v) => {
      if (!v) { lastLayer[key] = planet[key]; planet[key] = null; }
      else planet[key] = JSON.parse(JSON.stringify(lastLayer[key] || LAYER_ON[key]));
    } };
  }
  function ringToggle(label, i) {
    return { t: 'toggle', label, get: () => !!planet.rings[i], set: (v) => {
      if (!v) { lastLayer['ring' + i] = planet.rings[i]; planet.rings.length = Math.min(planet.rings.length, i); }
      else { while (planet.rings.length < i) planet.rings.push(JSON.parse(JSON.stringify(LAYER_ON['ring' + planet.rings.length]))); planet.rings[i] = JSON.parse(JSON.stringify(lastLayer['ring' + i] || LAYER_ON['ring' + i])); }
    } };
  }
  function setMoonCount(n) {
    const m = planet.moons;
    while (m.length > n) m.pop();
    while (m.length < n) { const i = m.length; m.push({ size: 0.07 + ((i * 37) % 5) * 0.015, distance: 1.6 + i * 0.35, speed: 0.45 - i * 0.07, phase: i * 2.1, color: MOON_COLORS[i % MOON_COLORS.length] }); }
  }
  const SECTIONS = [
    { id: 'shape', title: 'Grundform', dice: 'seed', open: true, rows: [
      { t: 'select', path: 'kind', label: 'Art', options: [['planet', 'Planet'], ['sun', 'Sonne'], ['blackhole', 'Schwarzes Loch']], after: () => { planet = kit.normalizePlanet(planet); if (planet.kind !== 'planet') planet.rarity = planet.kind; else if (!kit.RARITIES.includes(planet.rarity)) planet.rarity = 'epic'; pendingView = 'standard'; } },
      { t: 'seed', path: 'seed', label: 'Seed (Planet)', required: true },
      { t: 'range', path: 'shape.radius', label: 'Radius', min: 1, max: 20, step: 0.1 },
      { t: 'range', path: 'shape.detail', label: 'Facetten (Unterteilung)', min: 1, max: 40, step: 1 },
      { t: 'range', path: 'motion.spin', label: 'Eigendrehung (rad/s)', min: -1, max: 1, step: 0.01 },
      { t: 'hint', text: 'Würfeln ändert nur den Planeten-Seed. Ebenen mit eigenem Seed bleiben dabei gleich.' }
    ] },
    { id: 'sun', title: 'Sonne', tag: 'Zusatz-Drop 1 zu 1 Mio.', dice: 'sun.seed', open: true, show: () => planet.kind === 'sun', rows: [
      { t: 'color', path: 'sun.colors.0', label: 'Farbe hell' },
      { t: 'color', path: 'sun.colors.1', label: 'Farbe mitte' },
      { t: 'color', path: 'sun.colors.2', label: 'Farbe dunkel', hide: () => !planet.sun || planet.sun.colors.length < 3 },
      { t: 'color', path: 'sun.colors.3', label: 'Farbe 4', hide: () => !planet.sun || planet.sun.colors.length < 4 },
      { t: 'select', path: 'sun.look', label: 'Look', options: [['soft', 'Original weich (ohne Dreiecke)'], ['facet', 'Original (Facetten)'], ['clean', 'Sauber (Platten/Ringe)']] },
      { t: 'range', path: 'sun.plates', label: 'Platten-Stufen', min: 0, max: 4, step: 0.05 },
      { t: 'range', path: 'sun.surface', label: 'Körnung Oberfläche', min: 0, max: 5, step: 0.05 },
      { t: 'range', path: 'sun.spots', label: 'Dunkle Flecken', min: 0, max: 1, step: 0.01 },
      { t: 'range', path: 'sun.pulse', label: 'Pulsieren', min: 0, max: 2, step: 0.01 },
      { t: 'range', path: 'sun.corona', label: 'Korona Größe', min: 0, max: 3, step: 0.01 },
      { t: 'range', path: 'sun.coronaStrength', label: 'Korona Stärke', min: 0, max: 3, step: 0.01 },
      { t: 'color', path: 'sun.coronaColor', label: 'Korona Farbe' },
      { t: 'range', path: 'sun.flares', label: 'Protuberanzen (Bögen)', min: 0, max: 20, step: 1 },
      { t: 'range', path: 'sun.flareSize', label: 'Bogen-Größe', min: 0.2, max: 3, step: 0.01 },
      { t: 'color', path: 'sun.flareColor', label: 'Bogen-Farbe' },
      { t: 'range', path: 'sun.rays', label: 'Strahlen-Zacken', min: 0, max: 60, step: 1 },
      { t: 'range', path: 'sun.rayLength', label: 'Zacken-Länge', min: 0.05, max: 2, step: 0.01 },
      { t: 'color', path: 'sun.rayColor', label: 'Zacken-Farbe' },
      { t: 'hint', text: 'Ringe, Monde und Trümmer gelten auch für die Sonne.' }
    ] },
    { id: 'hole', title: 'Schwarzes Loch', tag: 'Zusatz-Drop 1 zu 4 Mio.', dice: 'hole.seed', open: true, show: () => planet.kind === 'blackhole', rows: [
      { t: 'select', path: 'hole.look', label: 'Look', options: [['soft', 'Original weich (ohne Dreiecke)'], ['facet', 'Original (Facetten)'], ['clean', 'Sauber (Platten/Ringe)']] },
      { t: 'range', path: 'hole.steps', label: 'Stufen der Scheibe', min: 0, max: 4, step: 0.05 },
      { t: 'range', path: 'hole.thickness', label: 'Dicke der Scheibe', min: 0, max: 4, step: 0.05 },
      { t: 'range', path: 'hole.size', label: 'Ereignishorizont', min: 0.1, max: 1, step: 0.01 },
      { t: 'range', path: 'hole.disk.0', label: 'Scheibe innen', min: 0.1, max: 3, step: 0.01, after: () => { if (planet.hole.disk[1] < planet.hole.disk[0] + 0.1) planet.hole.disk[1] = planet.hole.disk[0] + 0.1; } },
      { t: 'range', path: 'hole.disk.1', label: 'Scheibe außen', min: 0.3, max: 6, step: 0.01, after: () => { if (planet.hole.disk[0] > planet.hole.disk[1] - 0.1) planet.hole.disk[0] = Math.max(0.1, planet.hole.disk[1] - 0.1); } },
      { t: 'color', path: 'hole.colors.0', label: 'Scheibe innen' },
      { t: 'color', path: 'hole.colors.1', label: 'Scheibe Farbe 2' },
      { t: 'color', path: 'hole.colors.2', label: 'Scheibe Farbe 3', hide: () => !planet.hole || planet.hole.colors.length < 3 },
      { t: 'color', path: 'hole.colors.3', label: 'Scheibe außen', hide: () => !planet.hole || planet.hole.colors.length < 4 },
      { t: 'range', path: 'hole.tilt', label: 'Neigung', min: -1.5, max: 1.5, step: 0.01 },
      { t: 'range', path: 'hole.speed', label: 'Drehtempo Scheibe', min: 0, max: 3, step: 0.01 },
      { t: 'range', path: 'hole.ring', label: 'Photonenring', min: 0, max: 3, step: 0.01 },
      { t: 'color', path: 'hole.ringColor', label: 'Ring-Farbe' },
      { t: 'range', path: 'hole.lens', label: 'Linsen-Bogen', min: 0, max: 2, step: 0.01 },
      { t: 'range', path: 'hole.glow', label: 'Leuchten', min: 0, max: 2, step: 0.01 },
      { t: 'range', path: 'hole.jets', label: 'Jets (Strahlen an den Polen)', min: 0, max: 2, step: 0.01 },
      { t: 'range', path: 'hole.jetLength', label: 'Jet-Länge', min: 0.5, max: 6, step: 0.01 },
      { t: 'color', path: 'hole.jetColor', label: 'Jet-Farbe' },
      { t: 'range', path: 'hole.dust', label: 'Einströmender Staub', min: 0, max: 1500, step: 10 },
      { t: 'hint', text: 'Ringe, Monde und Trümmer gelten auch hier.' }
    ] },
    { id: 'style', title: 'Stil', tag: 'Knete ↔ hart', open: true, rows: [
      { t: 'range', path: 'shape.smooth', label: 'Weichheit (0 = harte Facetten, 1 = Knete)', min: 0, max: 1, step: 0.01 },
      { t: 'range', path: 'shape.gloss', label: 'Glanz', min: 0, max: 1, step: 0.01 },
      { t: 'range', path: 'shape.ao', label: 'Verschattung am Wandfuß', min: 0, max: 1, step: 0.01 },
      { t: 'range', path: 'shape.aoSize', label: 'Breite der Verschattung', min: 0.01, max: 0.3, step: 0.005 },
      { t: 'range', path: 'shape.bevel', label: 'Runde Stufenkanten', min: 0, max: 1, step: 0.01 },
      { t: 'range', path: 'shape.rim', label: 'Lichtsaum an Kanten', min: 0, max: 1, step: 0.01 },
      { t: 'select', path: 'shape.crisp', label: 'Kanten', options: [['true', 'Sauber: Farbkanten + Stufenwände'], ['color', 'Nur saubere Farbkanten'], ['false', 'Aus (Dreiecks-Treppen wie Baukasten 1)']], after: () => { const v = planet.shape.crisp; planet.shape.crisp = v === 'true' ? true : v === 'false' ? false : v; } },
      { t: 'hint', text: 'Knete braucht mehr Facetten: Standard ist 32 (rund 21.000 Dreiecke), ab etwa 20 wirkt der Rand rund.' }
    ] },
    { id: 'relief', title: 'Relief', dice: 'relief.seed', open: true, rows: [
      { t: 'range', path: 'relief.strength', label: 'Stärke (Anteil am Radius)', min: 0, max: 0.25, step: 0.005 },
      { t: 'range', path: 'relief.scale', label: 'Hügeldichte (klein = große Hügel)', min: 0.3, max: 8, step: 0.1 },
      { t: 'range', path: 'relief.octaves', label: 'Feinheit (Rausch-Stufen)', min: 1, max: 6, step: 1 },
      { t: 'range', path: 'relief.ridged', label: 'Zacken (scharfe Grate)', min: 0, max: 1, step: 0.01 },
      { t: 'range', path: 'relief.terraces', label: 'Terrassen (0 = aus)', min: 0, max: 12, step: 1 },
      { t: 'toggle', label: 'Meer', get: () => planet.relief.sea !== null, set: (v) => { if (!v) lastSea = planet.relief.sea; planet.relief.sea = v ? (lastSea ?? 0) : null; } },
      { t: 'range', path: 'relief.sea', label: 'Meeresspiegel (−1 tief … 1 hoch)', min: -1, max: 1, step: 0.01, dim: () => planet.relief.sea === null },
      { t: 'seed', path: 'relief.seed', label: 'Eigener Seed (leer = vom Planeten)' }
    ] },
    { id: 'color', title: 'Farbe', dice: 'color.seed', open: true, rows: [
      { t: 'select', path: 'color.mode', label: 'Farbe nach', options: [['patches', 'Flecken'], ['swirl', 'Marmor'], ['bands', 'Bänder'], ['height', 'Höhe'], ['latitude', 'Breitengrad']] },
      { t: 'palette' },
      { t: 'color', path: 'color.sea', label: 'Meeresfarbe', dim: () => planet.relief.sea === null },
      { t: 'range', path: 'color.jitter', label: 'Helligkeitsstreuung pro Dreieck', min: 0, max: 0.3, step: 0.005 },
      { t: 'range', path: 'color.heightShade', label: 'Höhenschattierung', min: 0, max: 1, step: 0.01 },
      { t: 'range', path: 'color.noise', label: 'Unruhe der Farbgrenzen (Höhe/Breite)', min: 0, max: 1.5, step: 0.01 },
      { t: 'seed', path: 'color.seed', label: 'Eigener Seed (leer = vom Planeten)' }
    ] },
    { id: 'pattern', title: 'Marmor / Bänder', tag: 'Muster', dice: 'pattern.seed', rows: [
      { t: 'range', path: 'pattern.raise', label: '3D-Rillen (jede Farbe eigene Höhe)', min: -2, max: 2, step: 0.05, dim: () => !isPattern() },
      { t: 'range', path: 'pattern.scale', label: 'Größe (klein = große Wirbel)', min: 0.3, max: 5, step: 0.05, dim: () => !isPattern() },
      { t: 'range', path: 'pattern.warp', label: 'Verwirbelung', min: 0, max: 3, step: 0.05, dim: () => !isPattern() },
      { t: 'range', path: 'pattern.repeat', label: 'Wiederholung (Marmor)', min: 0.3, max: 6, step: 0.05, dim: () => planet.color.mode !== 'swirl' },
      { t: 'range', path: 'pattern.stretch', label: 'Streifenzahl (Bänder)', min: 1, max: 20, step: 0.1, dim: () => planet.color.mode !== 'bands' },
      { t: 'seed', path: 'pattern.seed', label: 'Eigener Seed (leer = vom Planeten)' }
    ] },
    { id: 'patches', title: 'Flecken', tag: 'Kontinente', dice: 'patches.seed', rows: [
      { t: 'range', path: 'patches.count', label: 'Anzahl', min: 0, max: 80, step: 1, dim: () => !isPatches() },
      { t: 'range', path: 'patches.size.0', label: 'Größe min (Bogenmaß)', min: 0.05, max: 1.5, step: 0.01, dim: () => !isPatches(), after: () => { if (planet.patches.size[1] < planet.patches.size[0]) planet.patches.size[1] = planet.patches.size[0]; } },
      { t: 'range', path: 'patches.size.1', label: 'Größe max (Bogenmaß)', min: 0.05, max: 1.5, step: 0.01, dim: () => !isPatches(), after: () => { if (planet.patches.size[0] > planet.patches.size[1]) planet.patches.size[0] = planet.patches.size[1]; } },
      { t: 'range', path: 'patches.raise', label: 'Anheben (Plateaus)', min: -1, max: 2, step: 0.05, dim: () => !isPatches() },
      { t: 'range', path: 'patches.softness', label: 'Weicher Rand (0 = hart)', min: 0, max: 1, step: 0.01, dim: () => !isPatches() },
      { t: 'range', path: 'patches.warp', label: 'Randform (Verzerrung)', min: 0, max: 1.5, step: 0.01, dim: () => !isPatches() },
      { t: 'seed', path: 'patches.seed', label: 'Eigener Seed (leer = vom Planeten)' }
    ] },
    { id: 'craters', title: 'Krater', dice: 'craters.seed', rows: [
      layerToggle('Krater an', 'craters'),
      { t: 'range', path: 'craters.count', label: 'Anzahl', min: 1, max: 60, step: 1 },
      { t: 'range', path: 'craters.size.0', label: 'Größe min', min: 0.05, max: 0.8, step: 0.01 },
      { t: 'range', path: 'craters.size.1', label: 'Größe max', min: 0.05, max: 0.8, step: 0.01 },
      { t: 'range', path: 'craters.depth', label: 'Tiefe', min: 0, max: 0.25, step: 0.005 },
      { t: 'range', path: 'craters.rim', label: 'Randwall', min: 0, max: 0.1, step: 0.002 },
      { t: 'color', path: 'craters.color', label: 'Kraterfarbe' }
    ] },
    { id: 'glow', title: 'Leuchtrisse', tag: 'Lava', dice: 'glow.seed', rows: [
      layerToggle('Risse an', 'glow'),
      { t: 'range', path: 'glow.cells', label: 'Anzahl Platten', min: 3, max: 80, step: 1 },
      { t: 'range', path: 'glow.width', label: 'Breite', min: 0.01, max: 0.15, step: 0.002 },
      { t: 'range', path: 'glow.depth', label: 'Tiefe der Furche', min: 0, max: 0.2, step: 0.005 },
      { t: 'range', path: 'glow.bulge', label: 'Platten-Wölbung', min: 0, max: 1.5, step: 0.05 },
      { t: 'range', path: 'glow.strength', label: 'Leuchtkraft', min: 0, max: 4, step: 0.05 },
      { t: 'color', path: 'glow.color', label: 'Glutfarbe' },
      { t: 'hint', text: 'Furchen brauchen Facetten: unter 20 wirken sie gezackt.' }
    ] },
    { id: 'spikes', title: 'Kristalle', tag: 'Stacheln', dice: 'spikes.seed', rows: [
      layerToggle('Kristalle an', 'spikes'),
      { t: 'range', path: 'spikes.count', label: 'Anzahl', min: 1, max: 600, step: 1 },
      { t: 'range', path: 'spikes.clusters', label: 'Gruppen (0 = überall verteilt)', min: 0, max: 12, step: 1 },
      { t: 'range', path: 'spikes.spread', label: 'Gruppengröße', min: 0.05, max: 1, step: 0.01 },
      { t: 'range', path: 'spikes.fan', label: 'Fächer nach außen', min: 0, max: 2, step: 0.05 },
      { t: 'range', path: 'spikes.length.0', label: 'Länge min', min: 0.02, max: 1, step: 0.01 },
      { t: 'range', path: 'spikes.length.1', label: 'Länge max', min: 0.02, max: 1.2, step: 0.01 },
      { t: 'range', path: 'spikes.width', label: 'Dicke', min: 0.01, max: 0.15, step: 0.002 },
      { t: 'select', path: 'spikes.style', label: 'Form', options: [['shard', 'Splitter (Edelstein)'], ['clay', 'Knete-Zapfen'], ['needle', 'Nadeln (alt)']] },
      { t: 'range', path: 'spikes.thick', label: 'Splitter-Dicke', min: 0.5, max: 4, step: 0.05 },
      { t: 'range', path: 'spikes.gradient', label: 'Verlauf Fuß → Spitze', min: 0, max: 1, step: 0.01 },
      { t: 'range', path: 'spikes.tilt', label: 'Neigung', min: 0, max: 2, step: 0.05 },
      { t: 'range', path: 'spikes.glow', label: 'Leuchten', min: 0, max: 3, step: 0.05 },
      { t: 'color', path: 'spikes.color', label: 'Kristallfarbe' },
      { t: 'select', path: 'spikes.where', label: 'Wo', options: [['all', 'überall'], ['patches', 'nur auf Flecken'], ['band', 'Gürtel am Äquator']] }
    ] },
    { id: 'rings', title: 'Ringe', rows: [
      ringToggle('Ring 1', 0),
      { t: 'range', path: 'rings.0.inner', label: 'Innenradius (× Radius)', min: 1.05, max: 4, step: 0.01 },
      { t: 'range', path: 'rings.0.outer', label: 'Außenradius', min: 1.1, max: 5, step: 0.01 },
      { t: 'range', path: 'rings.0.thickness', label: 'Dicke', min: 0.002, max: 0.2, step: 0.002 },
      { t: 'range', path: 'rings.0.segments', label: 'Segmente', min: 6, max: 128, step: 1 },
      { t: 'range', path: 'rings.0.tilt.0', label: 'Neigung vor/zurück', min: -1.6, max: 1.6, step: 0.01 },
      { t: 'range', path: 'rings.0.tilt.1', label: 'Neigung seitlich', min: -1.6, max: 1.6, step: 0.01 },
      { t: 'color', path: 'rings.0.bands.0', label: 'Band 1' },
      { t: 'color', path: 'rings.0.bands.1', label: 'Band 2 (falls vorhanden)' },
      ringToggle('Ring 2', 1),
      { t: 'range', path: 'rings.1.inner', label: 'Ring 2 innen', min: 1.05, max: 4, step: 0.01 },
      { t: 'range', path: 'rings.1.outer', label: 'Ring 2 außen', min: 1.1, max: 5, step: 0.01 },
      { t: 'color', path: 'rings.1.bands.0', label: 'Ring 2 Farbe' }
    ] },
    { id: 'moons', title: 'Monde + Trümmer', dice: 'debris.seed', rows: [
      { t: 'count', label: 'Anzahl Monde', min: 0, max: 6, get: () => planet.moons.length, set: setMoonCount },
      { t: 'range', path: 'moons.0.size', label: 'Mond 1 Größe', min: 0.03, max: 0.4, step: 0.005, hide: () => !planet.moons[0] },
      { t: 'color', path: 'moons.0.color', label: 'Mond 1 Farbe', hide: () => !planet.moons[0] },
      { t: 'range', path: 'moons.0.distance', label: 'Mond 1 Abstand', min: 1.2, max: 5, step: 0.01, hide: () => !planet.moons[0] },
      { t: 'range', path: 'moons.0.speed', label: 'Mond 1 Tempo', min: -2, max: 2, step: 0.01, hide: () => !planet.moons[0] },
      { t: 'range', path: 'moons.1.size', label: 'Mond 2 Größe', min: 0.03, max: 0.4, step: 0.005, hide: () => !planet.moons[1] },
      { t: 'color', path: 'moons.1.color', label: 'Mond 2 Farbe', hide: () => !planet.moons[1] },
      { t: 'range', path: 'moons.1.distance', label: 'Mond 2 Abstand', min: 1.2, max: 5, step: 0.01, hide: () => !planet.moons[1] },
      { t: 'range', path: 'moons.1.speed', label: 'Mond 2 Tempo', min: -2, max: 2, step: 0.01, hide: () => !planet.moons[1] },
      { t: 'range', path: 'moons.2.size', label: 'Mond 3 Größe', min: 0.03, max: 0.4, step: 0.005, hide: () => !planet.moons[2] },
      { t: 'color', path: 'moons.2.color', label: 'Mond 3 Farbe', hide: () => !planet.moons[2] },
      { t: 'range', path: 'moons.2.distance', label: 'Mond 3 Abstand', min: 1.2, max: 5, step: 0.01, hide: () => !planet.moons[2] },
      { t: 'range', path: 'moons.2.speed', label: 'Mond 3 Tempo', min: -2, max: 2, step: 0.01, hide: () => !planet.moons[2] },
      { t: 'range', path: 'moons.3.size', label: 'Mond 4 Größe', min: 0.03, max: 0.4, step: 0.005, hide: () => !planet.moons[3] },
      { t: 'color', path: 'moons.3.color', label: 'Mond 4 Farbe', hide: () => !planet.moons[3] },
      { t: 'range', path: 'moons.3.distance', label: 'Mond 4 Abstand', min: 1.2, max: 5, step: 0.01, hide: () => !planet.moons[3] },
      { t: 'range', path: 'moons.3.speed', label: 'Mond 4 Tempo', min: -2, max: 2, step: 0.01, hide: () => !planet.moons[3] },
      { t: 'range', path: 'moons.4.size', label: 'Mond 5 Größe', min: 0.03, max: 0.4, step: 0.005, hide: () => !planet.moons[4] },
      { t: 'color', path: 'moons.4.color', label: 'Mond 5 Farbe', hide: () => !planet.moons[4] },
      { t: 'range', path: 'moons.4.distance', label: 'Mond 5 Abstand', min: 1.2, max: 5, step: 0.01, hide: () => !planet.moons[4] },
      { t: 'range', path: 'moons.4.speed', label: 'Mond 5 Tempo', min: -2, max: 2, step: 0.01, hide: () => !planet.moons[4] },
      { t: 'range', path: 'moons.5.size', label: 'Mond 6 Größe', min: 0.03, max: 0.4, step: 0.005, hide: () => !planet.moons[5] },
      { t: 'color', path: 'moons.5.color', label: 'Mond 6 Farbe', hide: () => !planet.moons[5] },
      { t: 'range', path: 'moons.5.distance', label: 'Mond 6 Abstand', min: 1.2, max: 5, step: 0.01, hide: () => !planet.moons[5] },
      { t: 'range', path: 'moons.5.speed', label: 'Mond 6 Tempo', min: -2, max: 2, step: 0.01, hide: () => !planet.moons[5] },
      layerToggle('Trümmergürtel', 'debris'),
      { t: 'range', path: 'debris.count', label: 'Brocken', min: 1, max: 600, step: 1 },
      { t: 'range', path: 'debris.distance.0', label: 'Gürtel innen', min: 1.05, max: 4, step: 0.01 },
      { t: 'range', path: 'debris.distance.1', label: 'Gürtel außen', min: 1.1, max: 5, step: 0.01 },
      { t: 'range', path: 'debris.size.1', label: 'Brockengröße max', min: 0.005, max: 0.15, step: 0.001 },
      { t: 'range', path: 'debris.spread', label: 'Höhe des Gürtels', min: 0, max: 1, step: 0.01 },
      { t: 'range', path: 'debris.speed', label: 'Tempo', min: -1, max: 1, step: 0.01 },
      { t: 'color', path: 'debris.color', label: 'Brockenfarbe' }
    ] },
    { id: 'atmo', title: 'Atmosphäre', tag: 'Leuchtsaum', rows: [
      layerToggle('Atmosphäre an', 'atmosphere'),
      { t: 'range', path: 'atmosphere.width', label: 'Breite', min: 0.01, max: 0.4, step: 0.005 },
      { t: 'range', path: 'atmosphere.strength', label: 'Stärke', min: 0, max: 3, step: 0.05 },
      { t: 'color', path: 'atmosphere.color', label: 'Farbe' }
    ] },
    { id: 'shatter', title: 'Zersplittert', tag: 'selten, jede Seltenheit', dice: 'shatter.seed', rows: [
      layerToggle('Zersplittert an', 'shatter'),
      { t: 'range', path: 'shatter.pieces', label: 'Stücke', min: 2, max: 40, step: 1 },
      { t: 'range', path: 'shatter.gap', label: 'Abstand', min: 0, max: 0.6, step: 0.005 },
      { t: 'range', path: 'shatter.coreGlow', label: 'Kern-Leuchten', min: 0, max: 4, step: 0.05 },
      { t: 'color', path: 'shatter.core', label: 'Kernfarbe' }
    ] },
    { id: 'sound', title: 'Klang', tag: 'aus dem Planeten', dice: 'sound.seed', open: true, rows: [
      { t: 'button', label: 'Klang abspielen / stoppen', run: () => toggleSound() },
      { t: 'select', path: 'sound.style', label: 'Richtung', options: [['auto', 'Nach Seltenheit (Common Nacht, Rare/Epic Tiefsee, Legendary/Mythic Orgel)'], ['nacht', 'Nacht (ruhig, dunkel)'], ['tiefsee', 'Tiefsee (Walgesang)'], ['orgel', 'Orgel (Uhr, wachsende Wellen)'], ['horizont', 'Ereignishorizont (episch, Pauken)'], ['schneefall', 'Schneefall (Klavier, Hall)'], ['polarlicht', 'Polarlicht (Streicher, Schwellen)'], ['erinnerung', 'Erinnerung (Lo-Fi-Beat)']] },
      { t: 'recipe' },
      { t: 'range', path: 'sound.volume', label: 'Lautstärke', min: 0, max: 1, step: 0.01 },
      { t: 'range', path: 'sound.pitch', label: 'Tonhöhe (Halbtöne)', min: -12, max: 12, step: 1 },
      { t: 'range', path: 'sound.tempo', label: 'Tempo', min: 0.25, max: 3, step: 0.05 },
      { t: 'range', path: 'sound.drone', label: 'Bass', min: 0, max: 2, step: 0.05 },
      { t: 'range', path: 'sound.pad', label: 'Flächen-Akkorde', min: 0, max: 3, step: 0.05 },
      { t: 'range', path: 'sound.wind', label: 'Wind (Relief)', min: 0, max: 3, step: 0.05 },
      { t: 'range', path: 'sound.shimmer', label: 'Glitzern (Ringe, Atmosphäre)', min: 0, max: 3, step: 0.05 },
      { t: 'range', path: 'sound.pulse', label: 'Pulse / Rhythmus', min: 0, max: 3, step: 0.05 },
      { t: 'range', path: 'sound.crackle', label: 'Knistern + Grollen (Risse)', min: 0, max: 3, step: 0.05 },
      { t: 'range', path: 'sound.pings', label: 'Glasklänge (Kristalle)', min: 0, max: 3, step: 0.05 },
      { t: 'range', path: 'sound.clicks', label: 'Ticken (Trümmer)', min: 0, max: 3, step: 0.05 },
      { t: 'range', path: 'sound.echo', label: 'Echo (Krater verlängern es)', min: 0, max: 2.5, step: 0.05 },
      { t: 'range', path: 'sound.reverb', label: 'Hall', min: 0, max: 2, step: 0.05 },
      { t: 'range', path: 'sound.bright', label: 'Helligkeit (Tiefpass)', min: 0.2, max: 3, step: 0.05 },
      { t: 'seed', path: 'sound.seed', label: 'Eigener Klang-Seed (leer = vom Planeten)' },
      { t: 'hint', text: 'Jedes Merkmal klingt: Ringe glitzern, Monde pulsieren in ihrem Umlauftempo, Risse knistern, Kristalle klingen wie Glas, Trümmer klicken, Krater hallen hohl, Mythic bekommt einen Chor. Farbe bestimmt Grundton und Tonart.' },
      { t: 'button', label: 'Hörprobe speichern (20 s, WAV im ZIP)', id: 'wavBtn', run: () => saveWav() }
    ] },
    { id: 'space', title: 'Universum', tag: 'Ansicht, nicht im JSON', dice: 'v:nebulaSeed', scope: 'v', rows: [
      { t: 'range', path: 'stars', label: 'Sterne', min: 0, max: 8000, step: 100, stars: true },
      { t: 'range', path: 'starBright', label: 'Sternhelligkeit', min: 0, max: 1, step: 0.01 },
      { t: 'toggle', label: 'Nebel', get: () => view.nebula, set: (v) => { view.nebula = v; } },
      { t: 'range', path: 'nebulaStrength', label: 'Nebelstärke', min: 0, max: 1.5, step: 0.01, dim: () => !view.nebula },
      { t: 'color', path: 'nebulaA', label: 'Nebelfarbe A', dim: () => !view.nebula },
      { t: 'color', path: 'nebulaB', label: 'Nebelfarbe B', dim: () => !view.nebula }
    ] },
    { id: 'light', title: 'Licht', tag: 'nur zum Prüfen', scope: 'v', rows: [
      { t: 'range', path: 'light.key', label: 'Hauptlicht (oben links)', min: 0, max: 5, step: 0.05 },
      { t: 'color', path: 'light.keyColor', label: 'Farbe Hauptlicht' },
      { t: 'range', path: 'light.ambient', label: 'Umgebungslicht', min: 0, max: 2, step: 0.01 },
      { t: 'range', path: 'light.rim', label: 'Randlicht (Schattenseite)', min: 0, max: 3, step: 0.05 },
      { t: 'color', path: 'light.rimColor', label: 'Farbe Randlicht' },
      { t: 'button', label: 'Stil-Standard wiederherstellen', run: () => { view.light = Object.assign({}, kit.LIGHT_DEFAULTS); } }
    ] }
  ];

  const refreshers = [];
  function refreshAll() { refreshers.forEach((f) => f()); }
  function changed(scope, row) {
    if (scope === 'p') { dirty = true; soundFollow(); }
    else {
      if (row && row.stars) starsDirty = true;
      lights.set(view.light); applySky(); persist();
    }
    refreshAll();
  }

  function rowEl(cls) { const d = document.createElement('div'); d.className = cls; return d; }
  function labelEl(text, path) {
    const l = document.createElement('label');
    const s = document.createElement('span'); s.textContent = text; l.append(s);
    if (path) { const p = document.createElement('span'); p.className = 'path'; p.textContent = path; l.append(p); }
    return l;
  }
  let uid = 0;

  function makeRow(row, scope) {
    const obj = () => (scope === 'p' ? planet : view);
    // Regler einer ausgeschalteten Ebene (Elternobjekt fehlt) sind gesperrt.
    const parentPath = row.path && row.path.includes('.') ? row.path.slice(0, row.path.lastIndexOf('.')) : null;
    const off = () => parentPath !== null && getPath(obj(), parentPath) == null;
    const jsonPath = scope === 'p' && row.path ? row.path.replace(/\.(\d+)$/, '[$1]') : '';
    if (row.t === 'range') {
      const d = rowEl('row');
      const id = 'r' + (++uid);
      const l = labelEl(row.label, jsonPath); l.htmlFor = id;
      const r = document.createElement('input'); r.type = 'range'; r.id = id; r.min = row.min; r.max = row.max; r.step = row.step;
      const n = document.createElement('input'); n.type = 'number'; n.step = row.step; n.setAttribute('aria-label', row.label);
      const fill = () => { const v = Number(r.value); r.style.setProperty('--f', ((v - row.min) / (row.max - row.min) * 100) + '%'); };
      r.addEventListener('input', () => { if (off()) return; setPath(obj(), row.path, Number(r.value)); row.after && row.after(); n.value = r.value; fill(); changed(scope, row); });
      n.addEventListener('change', () => { const v = Number(n.value); if (!isFinite(v) || off()) return; setPath(obj(), row.path, v); row.after && row.after(); changed(scope, row); });
      d.append(l, r, n);
      refreshers.push(() => {
        const v = getPath(obj(), row.path);
        const val = typeof v === 'number' ? v : row.min;
        r.value = val; fill();
        if (document.activeElement !== n) n.value = typeof v === "number" ? +val.toFixed(3) : "";
        const isOff = off(); r.disabled = isOff; n.disabled = isOff;
        d.classList.toggle('dim', isOff || !!(row.dim && row.dim()));
      });
      return d;
    }
    if (row.t === 'seed') {
      const d = rowEl('row');
      const id = 'r' + (++uid);
      const l = labelEl(row.label, jsonPath); l.htmlFor = id;
      const n = document.createElement('input'); n.type = 'number'; n.step = 1; n.id = id; n.style.gridColumn = '1/-1'; n.style.textAlign = 'left';
      n.placeholder = 'vom Planeten';
      n.addEventListener('change', () => {
        const s = n.value.trim();
        if (s === '') { if (row.required) return; setPath(obj(), row.path, null); }
        else { const v = Math.floor(Number(s)); if (!isFinite(v)) return; setPath(obj(), row.path, v); }
        changed(scope, row);
      });
      d.append(l, n);
      refreshers.push(() => { if (document.activeElement !== n) { const v = getPath(obj(), row.path); n.value = typeof v === 'number' ? v : ''; } });
      return d;
    }
    if (row.t === 'toggle') {
      const l = document.createElement('label'); l.className = 'sw';
      const c = document.createElement('input'); c.type = 'checkbox';
      const s = document.createElement('span'); s.textContent = row.label;
      c.addEventListener('change', () => { row.set(c.checked); changed(scope, row); });
      l.append(c, s);
      refreshers.push(() => { c.checked = !!row.get(); });
      return l;
    }
    if (row.t === 'select') {
      const d = rowEl('inline');
      const id = 'r' + (++uid);
      const l = document.createElement('label'); l.textContent = row.label; l.htmlFor = id;
      const s = document.createElement('select'); s.id = id;
      row.options.forEach(([v, t]) => { const o = document.createElement('option'); o.value = v; o.textContent = t; s.append(o); });
      s.addEventListener('change', () => { if (off()) return; setPath(obj(), row.path, s.value); row.after && row.after(); changed(scope, row); });
      d.append(l, s);
      refreshers.push(() => { const pv = getPath(obj(), row.path); s.value = pv === undefined || pv === null || pv === '' ? row.options[0][0] : String(pv); s.disabled = off(); d.style.opacity = off() ? 0.4 : 1; });
      return d;
    }
    if (row.t === 'color') {
      const d = rowEl('colorrow');
      const chip = rowEl('chip');
      const c = document.createElement('input'); c.type = 'color'; c.setAttribute('aria-label', row.label);
      const s = document.createElement('span'); s.textContent = row.label;
      c.addEventListener('input', () => { if (off()) return; setPath(obj(), row.path, c.value); changed(scope, row); });
      chip.append(c); d.append(chip, s);
      refreshers.push(() => { const v = getPath(obj(), row.path); c.value = toHex(v || '#888888'); const o = off(); c.disabled = o; d.style.opacity = o || (row.dim && row.dim()) ? 0.4 : 1; });
      return d;
    }
    if (row.t === 'palette') {
      const d = rowEl('');
      const head = labelEl('Palette (3 bis 8 Farben)', 'color.palette');
      head.style.cssText = 'color:var(--muted);font-size:13px;display:flex;justify-content:space-between;margin-bottom:6px';
      const pal = rowEl('pal');
      const add = document.createElement('button'); add.className = 'btn solid'; add.textContent = '+'; add.title = 'Farbe hinzufügen'; add.setAttribute('aria-label', 'Farbe hinzufügen');
      const del = document.createElement('button'); del.className = 'btn solid'; del.textContent = '−'; del.title = 'Letzte Farbe entfernen'; del.setAttribute('aria-label', 'Letzte Farbe entfernen');
      add.addEventListener('click', () => { const p = planet.color.palette; if (p.length < 8) { p.push(p[p.length - 1]); changed('p'); } });
      del.addEventListener('click', () => { const p = planet.color.palette; if (p.length > 3) { p.pop(); changed('p'); } });
      d.append(head, pal);
      let shown = -1;
      refreshers.push(() => {
        const p = planet.color.palette;
        if (shown !== p.length) {
          pal.innerHTML = '';
          p.forEach((_, i) => {
            const chip = rowEl('chip');
            const c = document.createElement('input'); c.type = 'color'; c.dataset.i = i; c.setAttribute('aria-label', 'Palettenfarbe ' + (i + 1));
            c.addEventListener('input', () => { planet.color.palette[i] = c.value; changed('p'); });
            const n = document.createElement('span'); n.className = 'n'; n.textContent = i + 1;
            chip.append(c, n); pal.append(chip);
          });
          pal.append(add, del);
          shown = p.length;
        }
        pal.querySelectorAll('input[type=color]').forEach((c) => { if (document.activeElement !== c) c.value = toHex(p[+c.dataset.i]); });
        add.disabled = p.length >= 8; del.disabled = p.length <= 3;
      });
      return d;
    }
    if (row.t === 'recipe') {
      const p = document.createElement('p'); p.className = 'hint recipe';
      refreshers.push(() => { const P = snd.soundParams(planet); p.textContent = P.styleName + ' · ' + P.rootName + ' ' + P.mode + ' · ' + P.bpm + ' BPM · ' + P.layers.join(' · '); });
      return p;
    }
    if (row.t === 'count') {
      const d = rowEl('row');
      const id = 'r' + (++uid);
      const l = labelEl(row.label, ''); l.htmlFor = id;
      const r = document.createElement('input'); r.type = 'range'; r.id = id; r.min = row.min; r.max = row.max; r.step = 1;
      const n = document.createElement('input'); n.type = 'number'; n.step = 1; n.setAttribute('aria-label', row.label);
      const fill = () => r.style.setProperty('--f', ((r.value - row.min) / (row.max - row.min) * 100) + '%');
      r.addEventListener('input', () => { row.set(Number(r.value)); n.value = r.value; fill(); changed(scope, row); });
      n.addEventListener('change', () => { const v = Math.round(Number(n.value)); if (!isFinite(v)) return; row.set(Math.max(row.min, Math.min(row.max, v))); changed(scope, row); });
      d.append(l, r, n);
      refreshers.push(() => { r.value = row.get(); fill(); if (document.activeElement !== n) n.value = row.get(); });
      return d;
    }
    if (row.t === 'hint') { const p = document.createElement('p'); p.className = 'hint'; p.textContent = row.text; return p; }
    if (row.t === 'button') {
      const b = document.createElement('button'); b.className = 'btn solid'; b.textContent = row.label; if (row.id) { b.id = row.id; b.hidden = true; }
      b.addEventListener('click', () => { row.run(); changed(scope, row); });
      return b;
    }
    return document.createElement('div');
  }

  function toHex(v) { try { return '#' + new THREE.Color(v).getHexString(); } catch (e) { return '#000000'; } }

  function buildPanel() {
    const host = $('#secs');
    for (const sec of SECTIONS) {
      const scope = sec.scope || 'p';
      const det = document.createElement('details'); det.className = 'sec'; det.open = !!sec.open;
      const sum = document.createElement('summary');
      const t = document.createElement('span'); t.textContent = sec.title;
      const sp = document.createElement('span'); sp.className = 'sp';
      if (sec.tag) { const g = document.createElement('span'); g.className = 'tag'; g.textContent = sec.tag; sp.append(' ', g); }
      sum.append(t, sp);
      if (sec.dice) {
        const b = document.createElement('button'); b.className = 'dice'; b.innerHTML = DICE;
        b.title = 'Neuer Seed für ' + sec.title; b.setAttribute('aria-label', b.title);
        b.addEventListener('click', (e) => {
          e.preventDefault(); e.stopPropagation();
          const v = 1 + Math.floor(Math.random() * 99999);
          if (sec.dice.startsWith('v:')) { view[sec.dice.slice(2)] = v; starsDirty = true; changed('v'); }
          else { const pp = sec.dice.includes('.') ? getPath(planet, sec.dice.slice(0, sec.dice.lastIndexOf('.'))) : planet; if (pp == null) return; setPath(planet, sec.dice, v); changed('p'); }
        });
        sum.append(b);
      }
      det.append(sum);
      const rows = rowEl('rows');
      sec.rows.forEach((r) => { const el = makeRow(r, scope); rows.append(el); if (r.hide) refreshers.push(() => { el.hidden = !!r.hide(); }); });
      det.append(rows);
      host.append(det);
      const planetOnly = ['style', 'relief', 'color', 'pattern', 'patches', 'craters', 'glow', 'spikes', 'atmo', 'shatter'];
      const show = sec.show || (planetOnly.includes(sec.id) ? () => planet.kind === 'planet' : null);
      if (show) refreshers.push(() => { det.hidden = !show(); });
    }
  }

  // ---------- Kopfzeile, Ansichten ----------
  const nameIn = $('#name');
  nameIn.addEventListener('input', () => { planet.name = nameIn.value; group && (group.name = planet.name); syncJsonBox(); persist(); });
  refreshers.push(() => { if (document.activeElement !== nameIn) nameIn.value = planet.name; });

  document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => goView(b.dataset.view)));
  const spinBtn = $('#spinBtn'), edgeBtn = $('#edgeBtn');
  spinBtn.addEventListener('click', () => { view.spinning = !view.spinning; changed('v'); });
  edgeBtn.addEventListener('click', () => { view.edges = !view.edges; if (group) group.getObjectByName('edges').visible = view.edges; changed('v'); });
  refreshers.push(() => {
    spinBtn.classList.toggle('on', !!view.spinning); spinBtn.setAttribute('aria-pressed', !!view.spinning);
    edgeBtn.classList.toggle('on', !!view.edges); edgeBtn.setAttribute('aria-pressed', !!view.edges);
  });

  $('#rollBtn').addEventListener('click', () => {
    const rar = $('#rarity').value;
    const seed = 1 + Math.floor(Math.random() * 999999);
    const rp = kit.randomPlanet(seed, rar, { colors: $('#colorMode').value });
    loadPlanet(rp, (rar === 'sun' || rar === 'blackhole' ? 'Zufall: ' : 'Zufallsplanet: ') + kit.RARITY_INFO[rar].label + ', Seed ' + seed);
  });
  // Vollbild (falls der Browser es erlaubt), sonst Pult ausblenden.
  const fsBtn = $('#fsBtn');
  function setWide(on) { document.body.classList.toggle('wide', on); fsBtn.classList.toggle('on', on); fsBtn.setAttribute('aria-pressed', on); }
  fsBtn.addEventListener('click', async () => {
    if (document.fullscreenElement) { try { await document.exitFullscreen(); } catch (e) {} return; }
    if (document.body.classList.contains('wide')) { setWide(false); return; }
    try { if (!viewEl.requestFullscreen) throw new Error('x'); await viewEl.requestFullscreen(); }
    catch (e) { setWide(true); }
  });
  document.addEventListener('fullscreenchange', () => { fsBtn.classList.toggle('on', !!document.fullscreenElement); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('wide')) setWide(false); });
  // ---------- Klang ----------
  const soundBtn = $('#soundBtn');
  let soundTimer = 0, soundKey = '';
  function soundSync() { soundBtn.classList.toggle('on', player.playing); soundBtn.textContent = player.playing ? 'Klang ■' : 'Klang ▶'; soundBtn.setAttribute('aria-pressed', player.playing); }
  async function toggleSound() {
    if (player.playing) player.stop(0.8);
    else { try { const P = snd.soundParams(planet); soundKey = JSON.stringify(P); await player.start(P); } catch (e) { say('Klang ließ sich nicht starten: ' + e.message, 'err'); } }
    soundSync();
  }
  soundBtn.addEventListener('click', toggleSound);
  // Planet geändert -> Klang neu, mit Überblendung (nur wenn er läuft und sich das Rezept wirklich ändert)
  function soundFollow() {
    if (!player.playing) return;
    clearTimeout(soundTimer);
    soundTimer = setTimeout(() => {
      const P = snd.soundParams(planet), k = JSON.stringify(Object.assign({}, P, { volume: 0 }));
      if (k === soundKey) { player.setVolume(P.volume); return; }
      soundKey = k; player.start(P).then(soundSync);
    }, 450);
  }
  function zipStore(name, data) {
    const crcT = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
    let crc = 0xFFFFFFFF; for (let i = 0; i < data.length; i++) crc = crcT[(crc ^ data[i]) & 255] ^ (crc >>> 8); crc = (crc ^ 0xFFFFFFFF) >>> 0;
    const nm = new TextEncoder().encode(name), L = data.length;
    const buf = new ArrayBuffer(30 + nm.length + L + 46 + nm.length + 22), v = new DataView(buf), u = new Uint8Array(buf);
    let o = 0;
    const h = (sig, central) => {
      v.setUint32(o, sig, true); o += 4; if (central) { v.setUint16(o, 20, true); o += 2; }
      v.setUint16(o, 20, true); v.setUint16(o + 2, 0, true); v.setUint16(o + 4, 0, true); v.setUint16(o + 6, 0, true); v.setUint16(o + 8, 0x21, true); o += 10;
      v.setUint32(o, crc, true); v.setUint32(o + 4, L, true); v.setUint32(o + 8, L, true); v.setUint16(o + 12, nm.length, true); v.setUint16(o + 14, 0, true); o += 16;
    };
    h(0x04034b50, false); u.set(nm, o); o += nm.length; u.set(data, o); o += L;
    const cd = o; h(0x02014b50, true); v.setUint16(o, 0, true); v.setUint16(o + 2, 0, true); v.setUint16(o + 4, 0, true); v.setUint32(o + 6, 0, true); v.setUint32(o + 10, 0, true); o += 14; u.set(nm, o); o += nm.length;
    const cdLen = o - cd;
    v.setUint32(o, 0x06054b50, true); v.setUint16(o + 4, 0, true); v.setUint16(o + 6, 0, true); v.setUint16(o + 8, 1, true); v.setUint16(o + 10, 1, true); v.setUint32(o + 12, cdLen, true); v.setUint32(o + 16, cd, true); v.setUint16(o + 20, 0, true);
    return buf;
  }
  async function saveWav() {
    if (!dl) return;
    say('Rendere Hörprobe …');
    try {
      const r = await snd.renderWav(snd.soundParams(planet), 20);
      // .wav ist beim Speichern nicht erlaubt, .zip schon: WAV unkomprimiert in ein ZIP packen
      const base = fileName('json').replace(/\.json$/, '');
      await save(base + '-klang.zip', zipStore(base + '-klang.wav', new Uint8Array(r.wav)), 'Hörprobe gespeichert (ZIP mit WAV).');
    } catch (e) { say('Hörprobe ging nicht: ' + (e.message || e.code), 'err'); }
  }
  const presetSel = $('#preset');
  presetSel.addEventListener('change', () => {
    const k = presetSel.value; if (!PRESETS[k]) return;
    loadPlanet(PRESETS[k], 'Beispiel geladen: ' + PRESETS[k].name);
    presetSel.value = '';
  });
  $('#resetBtn').addEventListener('click', () => loadPlanet({ name: planet.name, seed: planet.seed }, 'Alle Werte auf Standard, Name und Seed behalten.'));

  // ---------- JSON ----------
  const box = $('#jsonBox'), msg = $('#jsonMsg');
  function say(text, kind) { msg.textContent = text; msg.className = 'msg ' + (kind || ''); }
  function jsonText() { return JSON.stringify(planet, null, 2); }
  function syncJsonBox() { if (document.activeElement !== box) box.value = jsonText(); }
  function loadPlanet(json, note) {
    planet = kit.normalizePlanet(json);
    if (planet.relief.sea !== null) lastSea = planet.relief.sea;
    dirty = true; pendingView = 'standard'; refreshAll(); soundFollow();
    say(note || 'Geladen.', 'ok');
  }
  function parseAndLoad(text, note) {
    try { const j = JSON.parse(text); if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('Erwartet wird ein Objekt { … }.'); loadPlanet(j, note); }
    catch (e) { say('JSON-Fehler: ' + e.message, 'err'); }
  }
  $('#applyBtn').addEventListener('click', () => parseAndLoad(box.value, 'JSON übernommen.'));
  $('#copyBtn').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(jsonText()); say('In die Zwischenablage kopiert.', 'ok'); }
    catch (e) { box.focus(); box.select(); say('Kopieren nicht erlaubt. Text ist markiert, bitte mit Strg+C kopieren.'); }
  });
  $('#fileIn').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    parseAndLoad(await f.text(), 'Datei geladen: ' + f.name);
    e.target.value = '';
  });
  // Ablegen auf der Ansicht
  const drop = $('#drop');
  viewEl.addEventListener('dragover', (e) => { e.preventDefault(); drop.hidden = false; });
  viewEl.addEventListener('dragleave', (e) => { if (e.target === drop || !viewEl.contains(e.relatedTarget)) drop.hidden = true; });
  viewEl.addEventListener('drop', async (e) => {
    e.preventDefault(); drop.hidden = true;
    const f = e.dataTransfer.files && e.dataTransfer.files[0]; if (!f) return;
    parseAndLoad(await f.text(), 'Datei geladen: ' + f.name);
  });

  // Speichern als Datei über die downloads-Fähigkeit (fehlt sie, bleiben die Knöpfe versteckt).
  const fileName = (ext) => (planet.name || 'planet').trim().replace(/[^\wäöüÄÖÜß-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() + '.' + ext;
  let dl = null;
  async function save(name, data, okText) {
    if (!dl) return;
    try { await dl.save({ filename: name, data }); say(okText, 'ok'); }
    catch (e) { if (e && e.code === 'declined') say('Speichern abgebrochen.'); else say('Speichern ging nicht (' + ((e && e.code) || 'Fehler') + ').', 'err'); }
  }
  $('#saveBtn').addEventListener('click', () => save(fileName('json'), jsonText(), 'Gespeichert: ' + fileName('json')));
  $('#shotBtn').addEventListener('click', () => {
    renderer.render(scene, camera);
    canvas.toBlob((b) => { if (b) save(fileName('png'), b, 'Bild gespeichert: ' + fileName('png')); }, 'image/png');
  });
  (async () => {
    try { dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null; } catch (e) { dl = null; }
    if (dl) { $('#saveBtn').hidden = false; $('#shotBtn').hidden = false; const w = $('#wavBtn'); if (w) w.hidden = false; }
  })();

  // ---------- Start ----------
  if (planet.relief.sea !== null) lastSea = planet.relief.sea;
  buildPanel();
  refreshAll();
  camera.position.set(4, 3, 16);
  requestAnimationFrame(frame);
  window.planetTool = { kit, snd, zipStore, get planet() { return planet; }, loadPlanet };
}
