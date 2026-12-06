// Chunky Clay Planeten-Kit (Baukasten 2) – Stil-Entwurf.
// createChunkyKit(THREE) -> { randomChunky(seed, rarity), buildChunky(json, style) }
// Planet als JSON, buildChunky ist eine reine Funktion von (json, style).
function createChunkyKit(THREE) {
  // ---------- Zufall + Rauschen ----------
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hash3(x, y, z, s) { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ Math.imul(s, 362437); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function vnoise(x, y, z, s) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const xf = x - xi, yf = y - yi, zf = z - zi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
    const L = (a, b, t) => a + (b - a) * t;
    const h = (i, j, k) => hash3(xi + i, yi + j, zi + k, s);
    return L(L(L(h(0,0,0), h(1,0,0), u), L(h(0,1,0), h(1,1,0), u), v),
             L(L(h(0,0,1), h(1,0,1), u), L(h(0,1,1), h(1,1,1), u), v), w) * 2 - 1;
  }
  function fbm(x, y, z, s, oct = 3) { let a = 0, f = 1, amp = 0.5; for (let i = 0; i < oct; i++) { a += amp * vnoise(x * f, y * f, z * f, s + i * 17); f *= 2.03; amp *= 0.5; } return a; }
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  const rr = (r, a, b) => a + (b - a) * r();

  // ---------- Paletten ----------
  const PALS = [
    ['#5b7be8', '#a9c4ff', '#f3eeff'], ['#3fae8a', '#7fd38f', '#d6f28a'], ['#f07a3c', '#f5b23a', '#ffe08a'],
    ['#e2544f', '#f58a6b', '#ffd1a1'], ['#7a4fa6', '#b47ad8', '#f0c8ff'], ['#2f9fc4', '#5fd3e6', '#c8f6ff'],
    ['#4d6fc0', '#3fae8a', '#a8e06b'], ['#e0509c', '#ff9ad1', '#ffe2f2'], ['#4f7a36', '#8cc94a', '#e6f29a'],
    ['#c94f4f', '#f5b23a', '#6cc08a'], ['#3b4fa8', '#7d4fa0', '#f07a8a'], ['#2f8f8a', '#f5b23a', '#fff0c8'],
  ];
  const MYTHIC_PALS = [['#5a3fd6', '#e64fd0', '#7ff0ff', '#fff4ff'], ['#16224f', '#3fd0ff', '#b8ff7a', '#ffffff'], ['#3a1060', '#ff5fa8', '#ffc94d', '#fff2d8']];
  const ACCENTS = ['#e64fd0', '#4fd6ff', '#ffc94d', '#ff7a8a', '#9b6bff', '#7fe0a0', '#ffffff'];
  const RAR = { common: 0, rare: 1, epic: 2, legendary: 3, mythic: 4 };

  // ---------- Zufallsplanet ----------
  function randomChunky(seed, rarity = 'common') {
    const r = rng(seed * 7919 + 13), lv = RAR[rarity] ?? 0;
    const pal = (lv === 4 ? pick(r, MYTHIC_PALS) : pick(r, PALS)).slice();
    if (r() < 0.5) pal.reverse();
    const type = pick(r, ['bands', 'bands', 'puffs', 'swirl']);
    const body = { type, palette: pal.slice(0, lv === 0 ? 2 : pal.length), seed: Math.floor(r() * 1e6) };
    if (type === 'bands') Object.assign(body, { count: Math.floor(rr(r, 4, 8)), height: rr(r, 0.05, 0.085), warp: rr(r, 0.06, 0.16), drip: rr(r, 0, 0.12) });
    if (type === 'puffs') Object.assign(body, { count: Math.floor(rr(r, 16, 26)), height: rr(r, 0.08, 0.13), size: rr(r, 0.38, 0.55) });
    if (type === 'swirl') Object.assign(body, { warp: rr(r, 0.5, 0.9), repeat: rr(r, 0.9, 1.4), raise: rr(r, 0.035, 0.055) });
    const hueOff = pal.map(c => c);
    const accent = lv === 3 ? '#ffc94d' : pick(r, ACCENTS.filter(a => !hueOff.includes(a)));
    const p = { seed, rarity, body, rings: [], clouds: null, gems: null, spires: null, sprinkles: null, moons: [], glow: null };
    const ring = (outer) => ({ radius: outer, tube: rr(r, 0.13, 0.19), tilt: [rr(r, 0.25, 0.55) * (r() < .5 ? -1 : 1), rr(r, -0.35, 0.35)], color: accent, stripes: lv >= 3 ? pick(r, [0, 10, 14]) : 0, stripe: pick(r, pal) });
    if (r() < [0.5, 0.6, 0.8, 0.9, 1][lv]) p.sprinkles = { count: Math.floor(rr(r, 40, 90)), colors: [accent, '#ffffff', pick(r, ACCENTS)] };
    if (lv === 0 && r() < 0.35) p.moons.push({ size: rr(r, 0.14, 0.2), dist: rr(r, 1.55, 1.8), angle: rr(r, 0, 6.28), color: pick(r, PALS)[1] });
    if (lv === 1) { if (r() < 0.6) p.rings.push(ring(rr(r, 1.42, 1.6))); else p.clouds = { count: Math.floor(rr(r, 3, 5)) }; if (r() < 0.4) p.moons.push({ size: rr(r, 0.15, 0.22), dist: rr(r, 1.6, 1.9), angle: rr(r, 0, 6.28), color: pick(r, PALS)[0] }); }
    if (lv >= 2) {
      p.rings.push(ring(rr(r, 1.42, 1.6)));
      p.clouds = { count: Math.floor(rr(r, 3, 6)) };
      p.gems = { count: [0, 0, 3, 5, 8][lv], color: pick(r, ACCENTS), shape: lv === 4 ? 'octa' : pick(r, ['cube', 'cube', 'octa']), glow: lv === 4 ? 0.9 : 0 };
    }
    if (lv >= 3) {
      p.spires = { clusters: Math.floor(rr(r, 2, 4)), per: Math.floor(rr(r, 3, 6)), colors: [pal[0], pal[pal.length - 1], accent], glow: lv === 4 ? 0.6 : 0 };
      p.moons.push({ size: rr(r, 0.16, 0.24), dist: rr(r, 1.95, 2.15), angle: rr(r, 0, 6.28), color: pick(r, PALS)[1] });
    }
    if (lv === 4) {
      const r2 = ring(rr(r, 1.95, 2.1)); r2.tube *= 0.6; r2.color = pick(r, ['#7ff0ff', '#fff4ff', '#ffc94d']); r2.tilt = [p.rings[0].tilt[0] * 0.7, p.rings[0].tilt[1] + 0.4]; p.rings.push(r2);
      p.glow = { color: pick(r, ['#7ff0ff', '#ff5fd8', '#ffe27a']), strength: 0.8 };
    }
    return p;
  }

  // ---------- Form-Funktionen des Körpers ----------
  function makeBody(b) {
    const s = b.seed | 0, pal = b.palette.map(c => new THREE.Color(c));
    if (b.type === 'bands') {
      const r = rng(s + 5), N = b.count; const w = []; let tot = 0;
      for (let i = 0; i < N; i++) { const x = rr(r, 0.55, 1.45); w.push(x); tot += x; }
      const bounds = [-1.25]; let acc = -1.25; for (let i = 0; i < N; i++) { acc += w[i] / tot * 2.5; bounds.push(acc); }
      const cols = []; for (let i = 0; i < N; i++) cols.push(pal[i % pal.length]);
      return (x, y, z) => {
        const lon = Math.atan2(z, x);
        let t = y + b.warp * fbm(x * 1.4, y * 1.4, z * 1.4, s) + b.drip * Math.pow(Math.max(0, Math.sin(lon * 7 + 3 * vnoise(x * 2, 0, z * 2, s + 3))), 6) * (1 - Math.abs(y));
        let k = 0; while (k < N - 1 && t > bounds[k + 1]) k++;
        const u = Math.min(1, Math.max(0, (t - bounds[k]) / (bounds[k + 1] - bounds[k])));
        const prof = Math.sqrt(Math.max(0, Math.sin(Math.PI * u)));
        let c = cols[k]; if (u < 0.12 && k > 0) c = cols[k].clone().lerp(cols[k - 1], 0.5 * (1 - u / 0.12)); else if (u > 0.88 && k < N - 1) c = cols[k].clone().lerp(cols[k + 1], 0.5 * (u - 0.88) / 0.12);
        return { r: 1 + b.height * (prof - 0.5), c, ao: 0.55 + 0.45 * prof, crease: 1 - prof };
      };
    }
    if (b.type === 'puffs') {
      const r = rng(s + 9), C = [];
      for (let i = 0; i < b.count; i++) {
        const v = new THREE.Vector3(rr(r, -1, 1), rr(r, -1, 1), rr(r, -1, 1)).normalize();
        C.push({ v, ang: b.size * rr(r, 0.6, 1.2), h: b.height * rr(r, 0.6, 1.1), c: pal[i % pal.length] });
      }
      return (x, y, z) => {
        let best = 0, bc = pal[0], second = 0;
        for (const p of C) {
          const d = Math.acos(Math.min(1, x * p.v.x + y * p.v.y + z * p.v.z)) / p.ang;
          const val = d < 1 ? p.h * Math.sqrt(1 - d * d) : 0;
          if (val > best) { second = best; best = val; bc = p.c; } else if (val > second) second = val;
        }
        const base = 0.035 * fbm(x * 2, y * 2, z * 2, s);
        const crease = second > 0 ? Math.max(0, 1 - (best - second) / (b.height * 0.35)) : 0;
        return { r: 1 + base + best - b.height * 0.5, c: best > 0.001 ? bc : pal[pal.length - 1], ao: 1 - 0.4 * crease, crease };
      };
    }
    // swirl
    return (x, y, z) => {
      const wx = fbm(x * 1.1, y * 1.1, z * 1.1, s + 1, 2), wy = fbm(x * 1.1 + 5, y * 1.1, z * 1.1, s + 2, 2);
      const v = fbm(x * 0.7 + b.warp * wx, y * 0.7 + b.warp * wy, z * 0.7, s + 3, 2) * b.repeat * pal.length;
      const fi = ((Math.floor(v * 2) % pal.length) + pal.length) % pal.length;
      const fr = v * 2 - Math.floor(v * 2);
      const edge = Math.min(fr, 1 - fr), prof = Math.min(1, edge * 4);
      return { r: 1 + b.raise * (fi % 2 ? prof : 0) + 0.015 * fbm(x * 3, y * 3, z * 3, s + 4), c: pal[fi], ao: 0.7 + 0.3 * prof, crease: 1 - prof };
    };
  }

  // Verlauf im Objekt: unten dunkler/kühler, oben heller/wärmer (wie Referenz)
  const _h = {};
  function gradColor(c, up, ao, st) {
    const o = c.clone(); o.getHSL(_h);
    const g = st.gradient;
    let l = _h.l + g * (up * 0.13 - 0.04), hue = _h.h + g * (-0.025 * (1 - up) + 0.01 * up), sat = Math.min(1, _h.s * st.sat + 0.06 * (1 - up) * g);
    l = l * (1 - st.ao * (1 - ao));
    o.setHSL((hue + 1) % 1, sat, Math.max(0, Math.min(1, l)));
    return o;
  }

  // ---------- Materialien + Umriss ----------
  function mat(st, extra = {}) { return new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: st.rough, metalness: 0, flatShading: st.flat }, extra)); }
  const OUT_VS = `attribute vec3 color; varying vec3 vC; uniform float w; void main(){ vC=color; vec4 mv = modelViewMatrix*vec4(position,1.0); vec3 n = normalize(normalMatrix*normal); mv.xyz += n*w*(-mv.z)*0.0025; gl_Position = projectionMatrix*mv; }`;
  const OUT_FS = `varying vec3 vC; uniform float dark; void main(){ gl_FragColor = linearToOutputTexel(vec4(vC*dark,1.0)); }`;
  function addOutline(group, geom, st) {
    if (!st.outline) return;
    const m = new THREE.ShaderMaterial({ vertexShader: OUT_VS, fragmentShader: OUT_FS, uniforms: { w: { value: st.outline }, dark: { value: 0.32 } }, side: THREE.BackSide });
    const o = new THREE.Mesh(geom, m); group.add(o); return o;
  }
  function solid(geom, st, extra, parent) {
    const g = new THREE.Group(); const m = new THREE.Mesh(geom, mat(st, extra)); m.castShadow = m.receiveShadow = true; g.add(m); addOutline(g, geom, st); parent && parent.add(g); return g;
  }
  // Farbverlauf entlang lokaler y-Achse einer Geometrie
  function paint(geom, color, st, opts = {}) {
    const c = new THREE.Color(color), pos = geom.attributes.position; geom.computeBoundingBox();
    const bb = geom.boundingBox, h = Math.max(1e-6, bb.max.y - bb.min.y), col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const up = (pos.getY(i) - bb.min.y) / h; const o = gradColor(c, opts.flatUp ?? up, 1, st);
      col[i * 3] = o.r; col[i * 3 + 1] = o.g; col[i * 3 + 2] = o.b;
    }
    geom.setAttribute('color', new THREE.BufferAttribute(col, 3)); return geom;
  }
  function roundedBox(size, rad, seg) {
    const g = new THREE.BoxGeometry(size, size, size, seg, seg, seg), p = g.attributes.position, n = g.attributes.normal, h = size / 2 - rad, v = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); c.set(Math.max(-h, Math.min(h, v.x)), Math.max(-h, Math.min(h, v.y)), Math.max(-h, Math.min(h, v.z)));
      v.sub(c).normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(rad).add(c); p.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
  }
  function spireGeom(st) { // Kegel aus 3 weichen, gestapelten Stufen
    const pts = [new THREE.Vector2(0, 0)];
    const tiers = [[0.5, 0, 0.42], [0.38, 0.32, 0.36], [0.26, 0.6, 0.32]];
    tiers.forEach(([w, y0, hh]) => { for (let i = 0; i <= 8; i++) { const a = i / 8; pts.push(new THREE.Vector2(w * Math.sin(Math.PI * (0.15 + 0.75 * a)) * (1 - 0.45 * a), y0 + hh * a)); } });
    pts.push(new THREE.Vector2(0.05, 1.0)); pts.push(new THREE.Vector2(0, 1.04));
    return new THREE.LatheGeometry(pts, st.flat ? 7 : 20);
  }

  // ---------- Bauen ----------
  const DEF_STYLE = { outline: 0, flat: false, detail: 72, gradient: 1, sat: 1.15, ao: 0.55, rough: 0.78 };
  function buildChunky(json, style = {}) {
    const st = Object.assign({}, DEF_STYLE, style);
    const root = new THREE.Group(), r = rng((json.seed | 0) * 31 + 7);
    const shape = makeBody(json.body);
    const glow = json.glow ? new THREE.Color(json.glow.color) : null;

    // Körper
    const geo = new THREE.IcosahedronGeometry(1, st.flat ? Math.max(3, Math.round(st.detail / 6)) : st.detail);
    const pos = geo.attributes.position, nor = geo.attributes.normal, col = new Float32Array(pos.count * 3), em = glow ? new Float32Array(pos.count * 3) : null;
    const d = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), p2 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), alt = new THREE.Vector3(1, 0, 0);
    const cache = new Map(); let maxR = 0;
    const at = (v, out) => { const s = shape(v.x, v.y, v.z); out.copy(v).multiplyScalar(s.r); return s; };
    for (let i = 0; i < pos.count; i++) {
      d.fromBufferAttribute(pos, i).normalize();
      const key = (d.x * 1e4 | 0) + ',' + (d.y * 1e4 | 0) + ',' + (d.z * 1e4 | 0);
      let e = cache.get(key);
      if (!e) {
        const s = at(d, p0);
        t1.crossVectors(d, Math.abs(d.y) > 0.9 ? alt : up).normalize(); t2.crossVectors(d, t1);
        const q = new THREE.Vector3();
        at(q.copy(d).addScaledVector(t1, 0.006).normalize(), p1); at(q.copy(d).addScaledVector(t2, 0.006).normalize(), p2);
        const n = p1.sub(p0).cross(p2.sub(p0)).normalize(); if (n.dot(d) < 0) n.negate();
        const c = gradColor(s.c, d.y * 0.5 + 0.5, s.ao, st);
        e = { p: p0.clone(), n: n.clone(), c, cr: s.crease };
        cache.set(key, e);
      }
      pos.setXYZ(i, e.p.x, e.p.y, e.p.z); nor.setXYZ(i, e.n.x, e.n.y, e.n.z);
      col[i * 3] = e.c.r; col[i * 3 + 1] = e.c.g; col[i * 3 + 2] = e.c.b;
      if (em) { const k = Math.pow(e.cr, 3) * json.glow.strength; em[i * 3] = glow.r * k; em[i * 3 + 1] = glow.g * k; em[i * 3 + 2] = glow.b * k; }
      maxR = Math.max(maxR, e.p.length());
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const bodyG = new THREE.Group(); root.add(bodyG);
    const bodyMesh = new THREE.Mesh(geo, mat(st)); bodyMesh.castShadow = bodyMesh.receiveShadow = true; bodyG.add(bodyMesh);
    if (em) { // Glühen in den Rillen: zweite Schicht additiv
      const g2 = geo.clone(); g2.setAttribute('color', new THREE.BufferAttribute(em, 3));
      bodyG.add(new THREE.Mesh(g2, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })));
    }
    addOutline(bodyG, geo, st);
    const surf = (v) => shape(v.x, v.y, v.z).r;
    const randDir = () => new THREE.Vector3(rr(r, -1, 1), rr(r, -1, 1), rr(r, -1, 1)).normalize();
    const orient = (obj, n) => obj.quaternion.setFromUnitVectors(up, n);

    // Streusel
    if (json.sprinkles) {
      const sg = new THREE.CapsuleGeometry(0.012, 0.04, 3, st.flat ? 4 : 8);
      for (let i = 0; i < json.sprinkles.count; i++) {
        const n = randDir(); const c = pick(r, json.sprinkles.colors);
        const s = solid(paint(sg.clone(), c, st, { flatUp: 0.7 }), st, {}, bodyG);
        s.position.copy(n).multiplyScalar(surf(n) + 0.008);
        s.quaternion.setFromUnitVectors(up, t1.crossVectors(n, randDir()).normalize());
      }
    }
    // Spitz-Türme (gestufte weiche Kegel)
    if (json.spires) {
      const base = spireGeom(st);
      for (let k = 0; k < json.spires.clusters; k++) {
        const cn = randDir(); if (cn.y < -0.2) cn.y *= -1; cn.normalize();
        for (let j = 0; j < json.spires.per; j++) {
          const n = cn.clone().addScaledVector(randDir(), 0.22).normalize(); const sz = rr(r, 0.16, 0.34) * (j === 0 ? 1.3 : 1);
          const c = json.spires.colors[j % json.spires.colors.length];
          const extra = json.spires.glow ? { emissive: new THREE.Color(c), emissiveIntensity: json.spires.glow * 0.5 } : {};
          const s = solid(paint(base.clone(), c, st), st, extra, bodyG);
          s.scale.set(sz * 0.8, sz * rr(r, 1.0, 1.5), sz * 0.8); s.position.copy(n).multiplyScalar(surf(n) - 0.03); orient(s, n);
        }
      }
    }
    // Ringe: dicke, runde Schläuche
    const ext = { v: maxR };
    for (const rg of json.rings || []) {
      const tg = new THREE.TorusGeometry(rg.radius, rg.tube, st.flat ? 8 : 24, st.flat ? 40 : 160);
      const c = new THREE.Color(rg.color), c2 = new THREE.Color(rg.stripe || rg.color), p = tg.attributes.position, cc = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), zt = p.getZ(i), ang = Math.atan2(y, x);
        const st_ = rg.stripes ? (Math.sin(ang * rg.stripes) > 0.35 ? c2 : c) : c;
        const o = gradColor(st_, 0.5 + zt / rg.tube * 0.5, 1, st); cc[i * 3] = o.r; cc[i * 3 + 1] = o.g; cc[i * 3 + 2] = o.b;
      }
      tg.setAttribute('color', new THREE.BufferAttribute(cc, 3));
      const ring = solid(tg, st, {}, root); ring.rotation.set(Math.PI / 2 + rg.tilt[0], 0, rg.tilt[1]);
      ext.v = Math.max(ext.v, rg.radius + rg.tube);
    }
    // Wolken: Klumpen aus weichen Kugeln, halb auf der Oberfläche
    if (json.clouds) {
      const sg = new THREE.SphereGeometry(1, st.flat ? 8 : 28, st.flat ? 6 : 20);
      for (let k = 0; k < json.clouds.count; k++) {
        const n = randDir(); const cl = new THREE.Group(); const R0 = surf(n) + 0.06;
        const tt = new THREE.Vector3().crossVectors(n, up).normalize();
        const parts = Math.floor(rr(r, 3, 6));
        for (let j = 0; j < parts; j++) {
          const s = solid(paint(sg.clone(), '#f4f1ff', st), st, { roughness: 0.9 }, cl);
          const sz = rr(r, 0.12, 0.21) * (j === 1 ? 1.4 : 1);
          s.scale.setScalar(sz); s.position.copy(tt).multiplyScalar((j - parts / 2) * 0.16).addScaledVector(n, rr(r, 0, 0.06));
        }
        cl.position.copy(n).multiplyScalar(R0); bodyG.add(cl);
      }
    }
    // Schwebende Edelsteine (runde Würfel / Oktaeder)
    if (json.gems) {
      const g0 = json.gems.shape === 'cube' ? roundedBox(1, 0.22, st.flat ? 2 : 6) : new THREE.OctahedronGeometry(0.62, st.flat ? 0 : 1);
      if (json.gems.shape !== 'cube' && !st.flat) { // Oktaeder weich machen
        const p = g0.attributes.position, v = new THREE.Vector3();
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const L = Math.abs(v.x) + Math.abs(v.y) + Math.abs(v.z); v.multiplyScalar(0.62 / L).lerp(v.clone().normalize().multiplyScalar(0.5), 0.25); p.setXYZ(i, v.x, v.y, v.z); }
        g0.computeVertexNormals();
      }
      for (let k = 0; k < json.gems.count; k++) {
        const a = rr(r, 0, Math.PI * 2), e = rr(r, -0.6, 0.6), dist = rr(r, 1.3, 1.9);
        const c = k % 3 === 2 ? pick(r, ACCENTS) : json.gems.color;
        const extra = json.gems.glow ? { emissive: new THREE.Color(c), emissiveIntensity: json.gems.glow * 0.6, roughness: 0.45 } : { roughness: 0.55 };
        const s = solid(paint(g0.clone(), c, st), st, extra, root);
        s.scale.setScalar(rr(r, 0.14, 0.22)); s.position.set(Math.cos(a) * dist, e * dist * 0.6, Math.sin(a) * dist); s.rotation.set(rr(r, 0, 3), rr(r, 0, 3), rr(r, 0, 3));
        ext.v = Math.max(ext.v, dist + 0.2);
      }
    }
    // Monde: kleine Knubbel-Kugeln
    for (const m of json.moons || []) {
      const mj = { type: 'puffs', palette: [m.color, new THREE.Color(m.color).offsetHSL(0, 0, -0.08).getStyle()], seed: (json.seed | 0) + 99, count: 5, height: 0.14, size: 0.8 };
      const ms = makeBody(mj); const mg = new THREE.IcosahedronGeometry(1, st.flat ? 3 : 14), p = mg.attributes.position, cc = new Float32Array(p.count * 3), v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const s = ms(v.x, v.y, v.z); p.setXYZ(i, v.x * s.r, v.y * s.r, v.z * s.r); const o = gradColor(s.c, v.y * .5 + .5, s.ao, st); cc[i * 3] = o.r; cc[i * 3 + 1] = o.g; cc[i * 3 + 2] = o.b; }
      mg.setAttribute('color', new THREE.BufferAttribute(cc, 3)); mg.deleteAttribute('normal'); const mg2 = THREE.BufferGeometryUtils ? mg : mg; mg2.computeVertexNormals();
      const s = solid(mg2, st, {}, root); s.scale.setScalar(m.size);
      s.position.set(Math.cos(m.angle) * m.dist, Math.sin(m.angle * 1.7) * 0.45, Math.sin(m.angle) * m.dist);
      ext.v = Math.max(ext.v, m.dist + m.size);
    }
    root.userData = { maxRadius: maxR, extent: ext.v, body: bodyG };
    return root;
  }
  function disposeChunky(g) { g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); }

  // Licht: von oben links (fest zur Kamera), weicher Schatten, Randlicht
  function attachChunkyLights(scene, cam) {
    const hemi = new THREE.HemisphereLight(0xeef0ff, 0x2a2040, 0.75); scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff2e6, 2.7); key.position.set(-5, 6, 6); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 6; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
    Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.5, far: 25 });
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xff9ee8, 0.75); rim.position.set(6, 2, -5); scene.add(rim);
    const fill = new THREE.DirectionalLight(0x9fc8ff, 0.35); fill.position.set(4, -3, 4); scene.add(fill);
    return { hemi, key, rim, fill };
  }
  return { randomChunky, buildChunky, disposeChunky, attachChunkyLights, DEF_STYLE, PALS };
}
if (typeof module !== 'undefined') module.exports = { createChunkyKit };
