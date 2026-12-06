/*
 * MonsterKit (Skizze für Vorschaubilder) – eigene Sammel-Monster im G2-Stil der Planeten.
 *
 *   const kit = createMonsterKit(THREE);
 *   const json = kit.randomMonster(seed, 'epic', { plan: 'vierbeiner', element: 'glut' });
 *   const group = kit.buildMonster(json);   // reine Funktion: gleiches JSON -> gleiches Monster
 *   kit.updateMonster(group, seconds);
 *   kit.attachStyleLights(camera);          // Licht oben links, Werte wie Planeten-Baukasten 2
 *
 * Alles ist ein verformter Knete-Ball (Teil). Farbzonen sind Felder auf der Kugel; Dreiecke werden genau
 * an der Farbgrenze geteilt (saubere Kanten wie G2), erhabene/vertiefte Zonen bekommen echte Stufenwände.
 * Noch NICHT der Baukasten – nur für Vergleichsbilder. Getestet mit three.js r147.
 */
(function (root) {
  'use strict';
  function createMonsterKit(THREE) {
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    const RARITIES = ['common', 'rare', 'epic', 'legendary', 'mythic'];
    const RARITY_COLOR = { common: '#b8c0cc', rare: '#4da3ff', epic: '#b05cff', legendary: '#ffb02e', mythic: '#ff3d6e' };

    // ---------- Rauschen (Wert-Rauschen, geglättet) ----------
    function hash3(x, y, z, s) {
      let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(s, 1274126177);
      h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296 * 2 - 1;
    }
    function noise3(x, y, z, s) {
      const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
      const fx = x - ix, fy = y - iy, fz = z - iz;
      const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), uz = fz * fz * (3 - 2 * fz);
      let r = 0;
      for (let k = 0; k < 8; k++) {
        const dx = k & 1, dy = (k >> 1) & 1, dz = (k >> 2) & 1;
        r += hash3(ix + dx, iy + dy, iz + dz, s) * (dx ? ux : 1 - ux) * (dy ? uy : 1 - uy) * (dz ? uz : 1 - uz);
      }
      return r;
    }
    const fbm = (u, f, s) => noise3(u[0] * f, u[1] * f, u[2] * f, s) * 0.7 + noise3(u[0] * f * 2.1, u[1] * f * 2.1, u[2] * f * 2.1, s + 9) * 0.3;
    const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

    // ---------- Form eines Teils: Kugel -> Knete ----------
    // shape: { r:[x,y,z], tip (Spitzen-Breite oben 0..1), tipPow, bend:[x,z], flat (Boden abflachen, y-Wert), lump, lumpFreq, seed, pinch (Taille) }
    function shapeFn(sh) {
      const r = sh.r || [1, 1, 1], tip = sh.tip == null ? 1 : sh.tip, tp = sh.tipPow || 1.2;
      const bend = sh.bend || [0, 0], lump = sh.lump || 0, lf = sh.lumpFreq || 1.6, s = sh.seed || 1;
      const flat = sh.flat == null ? -9 : sh.flat, pinch = sh.pinch || 0, botTip = sh.botTip == null ? 1 : sh.botTip;
      return (u) => {
        let x = u[0], y = u[1], z = u[2];
        const t = (y + 1) / 2;
        let w = lerp(1, tip, Math.pow(t, tp)) * lerp(botTip, 1, Math.pow(t, 0.6));
        w *= 1 - pinch * Math.exp(-y * y * 6);
        x *= w; z *= w;
        x += bend[0] * t * t; z += bend[1] * t * t;
        const k = 1 + lump * fbm(u, lf, s);
        let P = [x * r[0] * k, y * r[1] * k, z * r[2] * k];
        if (P[1] < flat) P[1] = flat + (P[1] - flat) * 0.12;
        return P;
      };
    }

    // ---------- Farbfelder (auf der Einheitskugel, >0 = drin) ----------
    function fieldFn(L, seed) {
      const p = L;
      switch (L.type) {
        case 'spot': { const d = norm(p.dir), c = Math.cos(p.size); const wob = p.wob || 0; return (u) => dot(u, d) - c + wob * fbm(u, 3, seed + 5); }
        case 'spots': { const ds = p.dirs.map(norm), c = Math.cos(p.size); return (u) => { let m = -9; for (const d of ds) m = Math.max(m, dot(u, d) - c); return m; }; }
        case 'cap': { const d = norm(p.dir); return (u) => dot(u, d) - p.at; }
        case 'patches': { const f = p.freq || 2.2, o = p.off || 0; return (u) => fbm([u[0] + o, u[1] - o, u[2] + o * 0.5], f, seed + 31) - p.thr; }
        case 'stripes': {
          const ax = norm(p.axis || [0, 0, 1]), lim = p.limit ? norm(p.limit) : null, la = p.limitAt == null ? 0 : p.limitAt;
          return (u) => { let f = Math.sin(dot(u, ax) * p.freq * Math.PI + (p.wave || 0) * fbm(u, 2, seed + 17) * 3) - p.thr; if (lim) f = Math.min(f, (dot(u, lim) - la) * 3); return f; };
        }
        case 'bands': { return (u) => Math.sin((u[1] + 1) * p.freq * Math.PI) - p.thr; }
        case 'mouth': {
          // Lächeln vorne: Bogen y = y0 + k*x^2, Breite w, halbe Länge xw
          const y0 = p.y0, k = p.k, w = p.w, xw = p.xw;
          return (u) => Math.min(w - Math.abs(u[1] - (y0 + k * u[0] * u[0])), (xw - Math.abs(u[0])) * 2, u[2] - 0.35);
        }
        case 'fang': { const d = norm(p.dir); return (u) => Math.min(dot(u, d) - Math.cos(p.size), p.y0 - u[1] + 0.0); }
        case 'inner': { return (u) => Math.min(u[2] - p.z, p.x - Math.abs(u[0]) * (1 + (u[1] + 1) * 0.0), u[1] + p.y); }
        case 'rib': { return (u) => p.w - Math.abs(u[0]); }
        default: return () => -1;
      }
    }

    // ---------- Ikosaeder-Kugel ----------
    const icoCache = {};
    function icoTris(detail) {
      if (icoCache[detail]) return icoCache[detail];
      const g = new THREE.IcosahedronGeometry(1, detail), a = g.attributes.position.array, tris = [];
      for (let i = 0; i < a.length; i += 9) tris.push([norm([a[i], a[i + 1], a[i + 2]]), norm([a[i + 3], a[i + 4], a[i + 5]]), norm([a[i + 6], a[i + 7], a[i + 8]])]);
      g.dispose(); return (icoCache[detail] = tris);
    }
    const keyOf = (u) => Math.round(u[0] * 2e5) + ',' + Math.round(u[1] * 2e5) + ',' + Math.round(u[2] * 2e5);

    // ---------- Ein Teil bauen ----------
    function buildPart(part) {
      const S = shapeFn(part.shape || {});
      const layers = (part.layers || []).map((L, i) => ({ L, f: fieldFn(L, (part.shape && part.shape.seed || 1) + i * 13) }));
      const nL = layers.length;
      const mkV = (u) => { const f = layers.map((l) => { const v = l.f(u); return Math.abs(v) < 1e-7 ? 1e-7 : v; }); return { u, f, k: keyOf(u) }; };
      const vcache = new Map();
      const V = (u) => { const k = keyOf(u); let v = vcache.get(k); if (!v) { v = mkV(u); vcache.set(k, v); } return v; };
      let tris = icoTris(part.detail == null ? 16 : part.detail).map((t) => ({ v: [V(t[0]), V(t[1]), V(t[2])], m: 0 }));
      const cut = (a, b, li) => {
        if (a.k > b.k) { const t = a; a = b; b = t; }
        const t = a.f[li] / (a.f[li] - b.f[li]);
        const u = norm([lerp(a.u[0], b.u[0], t), lerp(a.u[1], b.u[1], t), lerp(a.u[2], b.u[2], t)]);
        const k = keyOf(u); let v = vcache.get(k);
        if (!v) { v = mkV(u); vcache.set(k, v); }
        return v;
      };
      for (let li = 0; li < nL; li++) {
        const out = [], bit = 1 << li;
        for (const T of tris) {
          const s = T.v.map((v) => v.f[li] > 0);
          const n = s[0] + s[1] + s[2];
          if (n === 3) { T.m |= bit; out.push(T); continue; }
          if (n === 0) { out.push(T); continue; }
          let i0 = 0; for (let i = 0; i < 3; i++) if ((n === 1 && s[i]) || (n === 2 && !s[i])) i0 = i;
          const A = T.v[i0], B = T.v[(i0 + 1) % 3], C = T.v[(i0 + 2) % 3];
          const P = cut(A, B, li), Q = cut(A, C, li);
          const inA = s[i0];
          out.push({ v: [A, P, Q], m: T.m | (inA ? bit : 0) });
          out.push({ v: [P, B, C], m: T.m | (inA ? 0 : bit) });
          out.push({ v: [P, C, Q], m: T.m | (inA ? 0 : bit) });
        }
        tris = out;
      }
      // Farbe/Höhe pro Dreieck
      const base = new THREE.Color(part.color || '#cccccc');
      const cols = layers.map((l) => new THREE.Color(l.L.color || '#ffffff'));
      const info = tris.map((T) => {
        let c = base, off = 0, glow = part.glow || 0, top = -1;
        for (let li = 0; li < nL; li++) if (T.m & (1 << li)) {
          const L = layers[li].L; off += L.raise || 0;
          if (!L.paintless) { c = cols[li]; top = li; if (L.glow != null) glow = L.glow; }
        }
        return { c, off, glow };
      });
      // Positionen + Grundnormale
      const pcache = new Map();
      const posN = (v) => {
        let r = pcache.get(v.k); if (r) return r;
        const u = v.u, P = S(u), ref = Math.abs(u[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
        const a = norm(cross(u, ref)), b = cross(u, a), e = 1e-3;
        const pa = S(norm([u[0] + a[0] * e, u[1] + a[1] * e, u[2] + a[2] * e])), pa2 = S(norm([u[0] - a[0] * e, u[1] - a[1] * e, u[2] - a[2] * e]));
        const pb = S(norm([u[0] + b[0] * e, u[1] + b[1] * e, u[2] + b[2] * e])), pb2 = S(norm([u[0] - b[0] * e, u[1] - b[1] * e, u[2] - b[2] * e]));
        let n = norm(cross([pa[0] - pa2[0], pa[1] - pa2[1], pa[2] - pa2[2]], [pb[0] - pb2[0], pb[1] - pb2[1], pb[2] - pb2[2]]));
        if (dot(n, u) < 0) n = [-n[0], -n[1], -n[2]];
        r = { P, n }; pcache.set(v.k, r); return r;
      };
      const out = { normal: { pos: [], nrm: [], col: [] }, glow: new Map() };
      const tgt = (g) => { if (!g) return out.normal; let o = out.glow.get(g); if (!o) { o = { pos: [], nrm: [], col: [] }; out.glow.set(g, o); } return o; };
      // glatte Normalen pro (Punkt, Höhe)
      const acc = new Map();
      const vp = (v, off) => { const { P, n } = posN(v); return [P[0] + n[0] * off, P[1] + n[1] * off, P[2] + n[2] * off]; };
      const faces = tris.map((T, i) => {
        const o = info[i].off, ps = T.v.map((v) => vp(v, o));
        const fn = cross([ps[1][0] - ps[0][0], ps[1][1] - ps[0][1], ps[1][2] - ps[0][2]], [ps[2][0] - ps[0][0], ps[2][1] - ps[0][1], ps[2][2] - ps[0][2]]);
        T.v.forEach((v) => { const k = v.k + '|' + o; const a = acc.get(k) || [0, 0, 0]; a[0] += fn[0]; a[1] += fn[1]; a[2] += fn[2]; acc.set(k, a); });
        return ps;
      });
      tris.forEach((T, i) => {
        const o = tgt(info[i].glow), c = info[i].c;
        T.v.forEach((v, j) => { const n = norm(acc.get(v.k + '|' + info[i].off)); o.pos.push(...faces[i][j]); o.nrm.push(...n); o.col.push(c.r, c.g, c.b); });
      });
      // Stufenwände an Kanten mit unterschiedlicher Höhe
      const edges = new Map();
      tris.forEach((T, i) => { for (let j = 0; j < 3; j++) { const a = T.v[j], b = T.v[(j + 1) % 3]; const k = a.k < b.k ? a.k + '#' + b.k : b.k + '#' + a.k; const l = edges.get(k); if (l) l.push([i, a, b]); else edges.set(k, [[i, a, b]]); } });
      for (const l of edges.values()) {
        if (l.length !== 2) continue;
        const [i1, a, b] = l[0], i2 = l[1][0];
        const o1 = info[i1].off, o2 = info[i2].off; if (Math.abs(o1 - o2) < 1e-6) continue;
        const hi = o1 > o2 ? i1 : i2, lo = hi === i1 ? i2 : i1, oh = info[hi].off, ol = info[lo].off;
        const A1 = vp(a, oh), B1 = vp(b, oh), A0 = vp(a, ol), B0 = vp(b, ol);
        let n = norm(cross([B1[0] - A1[0], B1[1] - A1[1], B1[2] - A1[2]], [A0[0] - A1[0], A0[1] - A1[1], A0[2] - A1[2]]));
        const ch = faces[hi], cl = faces[lo];
        const d = [cl[0][0] + cl[1][0] + cl[2][0] - ch[0][0] - ch[1][0] - ch[2][0], cl[0][1] + cl[1][1] + cl[2][1] - ch[0][1] - ch[1][1] - ch[2][1], cl[0][2] + cl[1][2] + cl[2][2] - ch[0][2] - ch[1][2] - ch[2][2]];
        let q = [A1, B1, B0, A1, B0, A0];
        if (dot(n, d) < 0) { q = [A1, B0, B1, A1, A0, B0]; n = [-n[0], -n[1], -n[2]]; }
        // Wand: Farbe der höheren Seite (bei Vertiefung die tiefere Zone = Rille)
        const wi = oh > 0 || ol >= 0 ? hi : lo;
        const o = tgt(info[wi].glow), c = info[wi].c;
        // Wandnormale leicht zur Oberfläche gekippt (weich wie Baukasten 2)
        const sn = posN(a).n, wn = norm([n[0] * 0.75 + sn[0] * 0.35, n[1] * 0.75 + sn[1] * 0.35, n[2] * 0.75 + sn[2] * 0.35]);
        q.forEach((p) => { o.pos.push(...p); o.nrm.push(...wn); o.col.push(c.r * 0.9, c.g * 0.9, c.b * 0.9); });
      }
      const mk = (b) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nrm, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3)); return g; };
      const grp = new THREE.Group();
      const flat = !!part.flat;
      const m0 = new THREE.Mesh(mk(out.normal), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, flatShading: flat }));
      grp.add(m0);
      for (const [g, b] of out.glow) {
        grp.add(new THREE.Mesh(mk(b), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, flatShading: flat, emissive: new THREE.Color(1, 1, 1).multiply(new THREE.Color(b.col[0], b.col[1], b.col[2])), emissiveIntensity: g })));
      }
      return grp;
    }

    // ---------- Monster aus JSON ----------
    function place(obj, p) {
      if (p.pos) obj.position.fromArray(p.pos);
      if (p.quat) obj.quaternion.fromArray(p.quat);
      if (p.scale != null) obj.scale.setScalar(p.scale);
    }
    function buildMonster(json) {
      const group = new THREE.Group(); group.name = 'monster';
      const anim = [];
      for (const p of json.parts) {
        const g = buildPart(p);
        const w = new THREE.Group(); w.add(g); place(g, p);
        group.add(w);
        if (p.mirror) { const m = new THREE.Group(); const g2 = g.clone(); m.add(g2); m.scale.x = -1; group.add(m); }
        if (p.orbit) anim.push({ obj: w, orbit: p.orbit });
      }
      group.userData = { json, anim, height: json.height || 2.4 };
      return group;
    }
    function updateMonster(group, t) {
      for (const a of group.userData.anim) {
        const o = a.orbit, ang = o.phase + t * o.speed;
        a.obj.position.set(Math.cos(ang) * o.dist, o.y + Math.sin(ang) * o.dist * o.incline, Math.sin(ang) * o.dist);
      }
    }

    // ---------- Zufall ----------
    const ELEMENTS = {
      glut:   { label: 'Glut',   hue: [0.0, 0.07],  sat: 0.85, lit: 0.5, belly: [0.12, 0.85, 0.78], accent: [0.13, 0.95, 0.6], ears: ['spitz', 'horn', 'flamme'], tail: 'flamme' },
      flut:   { label: 'Flut',   hue: [0.5, 0.58],  sat: 0.75, lit: 0.48, belly: [0.5, 0.55, 0.85], accent: [0.95, 0.7, 0.75], ears: ['flosse', 'rund', 'lang'], tail: 'flosse' },
      moos:   { label: 'Moos',   hue: [0.24, 0.36], sat: 0.65, lit: 0.42,  belly: [0.17, 0.6, 0.78], accent: [0.92, 0.65, 0.7], ears: ['blatt', 'spitz', 'rund'], tail: 'blatt' },
      fels:   { label: 'Fels',   hue: [0.68, 0.78], sat: 0.3, lit: 0.48, belly: [0.1, 0.25, 0.75], accent: [0.52, 0.8, 0.62], ears: ['kristall', 'horn', 'rund'], tail: 'kristall' },
      funke:  { label: 'Funke',  hue: [0.12, 0.15], sat: 0.9, lit: 0.52,  belly: [0.14, 0.5, 0.9], accent: [0.58, 0.9, 0.6], ears: ['antenne', 'spitz', 'lang'], tail: 'blitz' },
      kosmos: { label: 'Kosmos', hue: [0.68, 0.78], sat: 0.65, lit: 0.36, belly: [0.78, 0.5, 0.75], accent: [0.9, 0.8, 0.7], ears: ['antenne', 'kristall', 'lang'], tail: 'stern' }
    };
    const PLANS = ['knubbel', 'zweibeiner', 'vierbeiner', 'schwebling', 'raupe'];
    const EYES = ['rund', 'rund', 'punkt', 'punkt', 'schlaf', 'keck'];

    function randomMonster(seed, rarity, opts) {
      opts = opts || {};
      const r = rng(seed * 7919 + 17), pick = (a) => a[Math.floor(r() * a.length)];
      const tier = RARITIES.indexOf(rarity); const T = tier < 0 ? 0 : tier;
      const elName = opts.element || pick(Object.keys(ELEMENTS)), E = ELEMENTS[elName];
      const plan = opts.plan || pick(PLANS);
      const hsl = (h, s, l) => '#' + new THREE.Color().setHSL(((h % 1) + 1) % 1, clamp(s, 0, 1), clamp(l, 0, 1)).getHexString();
      const satK = [0.8, 0.92, 1, 1.05, 1.1][T];
      const h0 = lerp(E.hue[0], E.hue[1], r());
      const C = {
        body: hsl(h0, E.sat * satK, E.lit + (r() - 0.5) * 0.08),
        dark: hsl(h0, E.sat * satK * 0.9, E.lit - 0.16),
        belly: hsl(E.belly[0] + (r() - 0.5) * 0.04, E.belly[1] * satK, E.belly[2]),
        accent: hsl(E.accent[0] + (r() - 0.5) * 0.05, E.accent[1], E.accent[2]),
        patch: hsl(h0 + (r() < 0.5 ? 0.06 : -0.06), E.sat * satK, E.lit - 0.12),
        ink: '#1b1526', white: '#fbf7ee', cheek: hsl(0.97, 0.7, 0.75),
        iris: hsl(opts.iris != null ? opts.iris : (r() < 0.5 ? E.accent[0] : h0 + 0.5), 0.75, 0.5)
      };
      const sd = () => Math.floor(r() * 1e6);
      const parts = [];
      const q = (from, to) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...from).normalize(), new THREE.Vector3(...to).normalize()).toArray();
      const lumpy = 0.04 + r() * 0.03;
      const glowK = T >= 3 ? 1.3 : 0;

      // Körper-Zeichnung nach Seltenheit (wie Planeten: mehr Details je seltener)
      const bodyLayers = (front) => {
        const L = [];
        if (T >= 1 || r() < 0.5) L.push({ type: 'spot', dir: front, size: 0.8 + r() * 0.25, wob: 0.06, color: C.belly, raise: 0.03 });
        if (T >= 1) L.push({ type: 'patches', freq: 1.3 + r() * 0.8, thr: 0.18 + r() * 0.08, off: r() * 9, color: C.patch, raise: T >= 2 ? 0.025 : 0 });
        if (T >= 2) L.push({ type: 'stripes', axis: [0, 0.3, 1], freq: 2.5 + Math.floor(r() * 2), thr: 0.05, wave: 0.3, limit: [0, 1, -0.4], limitAt: 0.2, color: C.dark, raise: 0.03 });
        if (T >= 3) L.push({ type: 'spots', dirs: [[0.5, 0.7, -0.5], [-0.5, 0.7, -0.5], [0, 0.9, -0.3]], size: 0.13, color: C.accent, raise: 0.05, glow: glowK });
        return L;
      };
      const eyeStyle = opts.eyes || pick(EYES);
      const faceLayers = (mouthY) => {
        const L = [];
        const smile = r();
        L.push({ type: 'mouth', y0: mouthY, k: 0.7 + smile * 0.6, w: 0.045, xw: 0.18 + r() * 0.12, color: C.ink, raise: -0.04 });
        if (r() < 0.55) L.push({ type: 'fang', dir: [0.09, mouthY - 0.02, 1], size: 0.065, y0: mouthY - 0.02, color: C.white, raise: 0.015 });
        if (r() < 0.6) L.push({ type: 'spots', dirs: [[0.62, mouthY + 0.12, 0.78], [-0.62, mouthY + 0.12, 0.78]], size: 0.13, color: C.cheek, raise: 0 });
        return L;
      };
      // Auge = eigener kleiner Ball mit Iris/Pupille/Glanzpunkt als Zonen
      const eyePart = (pos, nrmDir, size, side) => {
        const L = [];
        let sh = { r: [1, 1, 0.55] };
        if (eyeStyle === 'rund') {
          L.push({ type: 'spot', dir: [0, -0.05, 1], size: 0.75, color: C.iris, raise: 0.02 });
          L.push({ type: 'spot', dir: [0, -0.1, 1], size: 0.42, color: C.ink, raise: 0.02 });
          L.push({ type: 'spot', dir: [-0.38, 0.4, 1], size: 0.2, color: C.white, raise: 0.03 });
        } else if (eyeStyle === 'punkt') {
          sh = { r: [0.7, 0.85, 0.5] };
          L.push({ type: 'cap', dir: [0, 0, 1], at: -0.2, color: C.ink, raise: 0 });
          L.push({ type: 'spot', dir: [-0.35, 0.45, 1], size: 0.24, color: C.white, raise: 0.03 });
        } else if (eyeStyle === 'schlaf') {
          L.push({ type: 'spot', dir: [0, -0.2, 1], size: 0.6, color: C.ink, raise: 0.02 });
          L.push({ type: 'spot', dir: [-0.3, 0.1, 1], size: 0.16, color: C.white, raise: 0.03 });
          L.push({ type: 'cap', dir: [0, 1, 0.15], at: 0.12, color: C.dark, raise: 0.06 });
        } else { // keck: schräges Lid
          L.push({ type: 'spot', dir: [0.05, -0.1, 1], size: 0.62, color: C.ink, raise: 0.02 });
          L.push({ type: 'spot', dir: [-0.3, 0.3, 1], size: 0.2, color: C.white, raise: 0.03 });
          L.push({ type: 'cap', dir: [0.5, 1, 0.1], at: 0.62, color: C.dark, raise: 0.06 });
        }
        return { shape: sh, detail: 9, color: C.white, layers: L, pos, quat: q([0, 0, 1], nrmDir), scale: size, mirror: true };
      };

      // Kopf-Anbauten (Ohren/Hörner), gebaut entlang +y
      const earType = opts.ears || pick(E.ears.concat(['spitz', 'rund', 'horn']));
      const earPart = (type, pos, dir, size) => {
        const base = { pos, quat: q([0, 1, 0], dir), scale: size, mirror: true, detail: 9 };
        switch (type) {
          case 'spitz': return Object.assign(base, { shape: { r: [0.55, 1, 0.3], tip: 0.08, tipPow: 1, lump: 0.03, seed: sd() }, color: C.body, layers: [{ type: 'inner', z: 0.25, x: 0.42, y: 0.5, color: C.belly, raise: -0.04 }, { type: 'cap', dir: [0, 1, 0], at: 0.55, color: C.dark }] });
          case 'lang': return Object.assign(base, { scale: size * 1.25, shape: { r: [0.38, 1.25, 0.22], tip: 0.45, tipPow: 1.5, bend: [0, -0.15], lump: 0.03, seed: sd() }, color: C.body, layers: [{ type: 'inner', z: 0.2, x: 0.38, y: 0.65, color: C.belly, raise: -0.035 }, { type: 'cap', dir: [0, 1, 0], at: 0.72, color: C.dark }] });
          case 'rund': return Object.assign(base, { scale: size * 0.8, shape: { r: [0.7, 0.62, 0.3], lump: 0.03, seed: sd() }, color: C.body, layers: [{ type: 'spot', dir: [0, 0.1, 1], size: 0.75, color: C.belly, raise: -0.035 }] });
          case 'horn': return Object.assign(base, { shape: { r: [0.32, 1.05, 0.32], tip: 0.08, tipPow: 1, bend: [0.35, -0.1], seed: sd() }, color: C.belly, layers: [{ type: 'bands', freq: 2.5, thr: 0.35, color: C.accent, raise: 0.03, glow: glowK ? glowK * 0.6 : undefined }] });
          case 'antenne': return Object.assign(base, { scale: size * 1.1, shape: { r: [0.08, 1, 0.08], tip: 1, bend: [0.25, 0], seed: sd() }, detail: 5, color: C.dark, layers: [] , tipBall: true });
          case 'blatt': return Object.assign(base, { scale: size * 1.2, shape: { r: [0.42, 1, 0.12], tip: 0.05, tipPow: 1.4, botTip: 0.4, bend: [0.3, -0.12], seed: sd() }, color: C.accent === C.body ? C.belly : hsl(0.3, 0.6, 0.45), layers: [{ type: 'rib', w: 0.06, color: hsl(0.28, 0.5, 0.32), raise: -0.03 }, { type: 'patches', freq: 2, thr: 0.25, off: 3, color: hsl(0.25, 0.65, 0.55), raise: 0.02 }] });
          case 'flosse': return Object.assign(base, { shape: { r: [0.12, 0.95, 0.6], tip: 0.2, tipPow: 0.8, bend: [0.0, -0.45], seed: sd() }, color: C.accent, layers: [{ type: 'stripes', axis: [0, 0.3, -1], freq: 3, thr: 0.4, color: C.belly, raise: 0.02 }] });
          case 'kristall': return Object.assign(base, { flat: true, detail: 1, shape: { r: [0.33, 1.15, 0.33], tip: 0.02, tipPow: 0.9, seed: sd() }, color: C.accent, glow: T >= 3 ? 0.9 : 0.25, layers: [] });
          case 'flamme': return Object.assign(base, { shape: { r: [0.42, 1.05, 0.42], tip: 0.04, tipPow: 1.6, bend: [0.25, -0.3], lump: 0.12, lumpFreq: 2.5, seed: sd() }, color: hsl(0.04, 0.95, 0.55), glow: 0.9, layers: [{ type: 'spot', dir: [0, -1, 0.3], size: 0.9, color: hsl(0.12, 0.95, 0.65), glow: 1.2, raise: 0.02 }] });
        }
      };
      const pushEars = (head, hr) => {
        const t = earType;
        const spread = t === 'horn' || t === 'kristall' || t === 'antenne' ? 0.42 : t === 'flosse' ? 0.85 : 0.6;
        const d = norm([spread, 0.85, t === 'flosse' ? 0.05 : -0.05]);
        const pos = [head[0] + d[0] * hr * 0.82, head[1] + d[1] * hr * 0.82, head[2] + d[2] * hr * 0.82];
        const tilt = norm([d[0] * (t === 'lang' ? 0.5 : 1.0), 1, t === 'flosse' ? -0.3 : -0.12]);
        const size = hr * (t === 'lang' ? 0.75 : t === 'rund' ? 0.55 : 0.62);
        const e = earPart(t, pos, tilt, size);
        if (t === 'flosse') { e.mirror = false; e.pos = [head[0], head[1] + hr * 0.85, head[2] - hr * 0.1]; e.quat = q([0, 1, 0], [0, 1, -0.25]); e.scale = hr * 0.75; }
        parts.push(e);
        if (e.tipBall) {
          const L = e.scale * 1.0, tp = [pos[0] + tilt[0] * L + 0.25 * e.scale * 0.9, pos[1] + tilt[1] * L, pos[2] + tilt[2] * L];
          parts.push({ shape: { r: [1, 1, 1], lump: 0.05, seed: sd() }, detail: 5, color: C.accent, glow: elName === 'funke' || elName === 'kosmos' ? 0.9 : 0.2, pos: tp, scale: hr * 0.15, mirror: true, layers: [] });
        }
      };
      const pushFace = (head, hr, eyeY, eyeX, eyeSize) => {
        const d = norm([eyeX, eyeY, 1]);
        const pos = [head[0] + d[0] * hr * 0.93, head[1] + d[1] * hr * 0.93, head[2] + d[2] * hr * 0.93];
        parts.push(eyePart(pos, norm([d[0] * 0.6, d[1] * 0.5, 1]), hr * eyeSize));
      };

      // Schwanz-Spitze nach Element
      const tailTip = (pos, dir, size) => {
        const t = opts.tail || E.tail;
        const base = { pos, quat: q([0, 1, 0], dir), scale: size, detail: 9 };
        if (t === 'flamme') return Object.assign(base, { shape: { r: [0.6, 1.1, 0.6], tip: 0.05, tipPow: 1.6, botTip: 0.6, lump: 0.12, lumpFreq: 2.5, seed: sd() }, color: hsl(0.04, 0.95, 0.55), glow: 1.0, layers: [{ type: 'spot', dir: [0, -1, 0.2], size: 1.0, color: hsl(0.13, 0.95, 0.65), glow: 1.3, raise: 0.03 }] });
        if (t === 'flosse') return Object.assign(base, { quat: q([0, 1, 0], [0, 0.6, -1]), shape: { r: [0.9, 0.7, 0.14], tip: 1.6, tipPow: 1, botTip: 0.3, pinch: 0.3, seed: sd() }, color: C.accent, layers: [{ type: 'stripes', axis: [1, 0, 0], freq: 3, thr: 0.4, color: C.belly, raise: 0.02 }] });
        if (t === 'blatt') return Object.assign(base, { shape: { r: [0.6, 1.2, 0.14], tip: 0.05, tipPow: 1.4, botTip: 0.35, bend: [0, 0.2], seed: sd() }, color: hsl(0.3, 0.6, 0.45), layers: [{ type: 'rib', w: 0.06, color: hsl(0.28, 0.5, 0.32), raise: -0.03 }] });
        if (t === 'kristall') return Object.assign(base, { flat: true, detail: 1, shape: { r: [0.45, 1.3, 0.45], tip: 0.02, tipPow: 0.9, seed: sd() }, color: C.accent, glow: T >= 3 ? 0.9 : 0.25, layers: [] });
        if (t === 'blitz') return Object.assign(base, { flat: true, detail: 1, shape: { r: [0.25, 1.2, 0.6], tip: 0.1, bend: [0, 0.5], seed: sd() }, color: C.accent, glow: 0.6, layers: [] });
        return Object.assign(base, { shape: { r: [0.6, 0.6, 0.6], lump: 0.1, seed: sd() }, color: C.accent, glow: 1.0, layers: [{ type: 'spots', dirs: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], size: 0.35, color: C.white, raise: 0.08, glow: 1.2 }] });
      };
      const pushTail = (start, len, thick) => {
        // gebogener, spitz zulaufender Schwanz + Element-Spitze
        const dir = norm([0, 0.9, -1]);
        parts.push({ shape: { r: [thick, len, thick], tip: 0.45, tipPow: 1, bend: [0, -len * 0.5], lump: 0.03, seed: sd() }, detail: 9, color: C.body,
          layers: T >= 2 ? [{ type: 'bands', freq: 3, thr: 0.4, color: C.dark, raise: 0.03 }] : [], pos: start, quat: q([0, 1, 0], dir), scale: 1 });
        const tq = new THREE.Quaternion().fromArray(q([0, 1, 0], dir));
        const tipLocal = new THREE.Vector3(0, len * 0.95, -len * 0.5 * 0.95 * 0.0).applyQuaternion(tq);
        // Spitze sitzt am Ende der Biegung (bend wirkt in lokalem z)
        const bendV = new THREE.Vector3(0, 0, -len * 0.5).applyQuaternion(tq);
        const tip = [start[0] + tipLocal.x + bendV.x, start[1] + tipLocal.y + bendV.y, start[2] + tipLocal.z + bendV.z];
        const tipDir = new THREE.Vector3(0, 1, -0.8).normalize().applyQuaternion(tq);
        parts.push(tailTip(tip, [tipDir.x, tipDir.y, tipDir.z], thick * 1.4));
      };
      const leg = (pos, r0, mirror) => ({ shape: { r: r0, flat: -r0[1] * 0.7, lump: 0.03, seed: sd() }, detail: 9, color: C.dark, layers: [{ type: 'spot', dir: [0, -0.6, 1], size: 0.55, color: C.belly, raise: 0.02 }], pos, scale: 1, mirror });
      const arm = (pos, dir, size) => ({ shape: { r: [0.42, 1, 0.42], tip: 0.8, lump: 0.03, seed: sd() }, detail: 9, color: C.body, layers: [{ type: 'cap', dir: [0, 1, 0], at: 0.55, color: C.dark }], pos, quat: q([0, 1, 0], dir), scale: size, mirror: true });
      const backSpikes = (center, rr, n, along) => {
        for (let i = 0; i < n; i++) {
          const a = (i / Math.max(1, n - 1) - 0.5) * along;
          const d = norm([0, Math.cos(a), -Math.sin(a) - 0.25]);
          const pos = [center[0] + d[0] * rr[0] * 0.9, center[1] + d[1] * rr[1] * 0.9, center[2] + d[2] * rr[2] * 0.9];
          const k = elName === 'moos' ? 'blatt' : elName === 'flut' ? 'flosse' : elName === 'glut' ? 'flamme' : 'kristall';
          const e = earPart(k, pos, d, 0.32 * (1 - Math.abs(i / Math.max(1, n - 1) - 0.5)) + 0.18);
          e.mirror = false; if (k === 'flosse') e.quat = q([0, 1, 0], d);
          parts.push(e);
        }
      };

      let height = 2.4;
      if (plan === 'knubbel') {
        const B = [0, 0.95, 0], br = [1.0, 0.92, 0.95];
        parts.push({ shape: { r: br, flat: -0.82, lump: lumpy, seed: sd(), pinch: 0.0 }, detail: 16, color: C.body, layers: bodyLayers([0, -0.35, 1]).concat(faceLayers(-0.05)), pos: B, scale: 1 });
        pushFace(B, 0.95, 0.3, 0.36, 0.34);
        pushEars(B, 0.95);
        parts.push(leg([0.48, 0.16, 0.42], [0.3, 0.2, 0.36], true));
        if (r() < 0.6) parts.push(arm([0.92, 0.85, 0.15], [1, -0.6, 0.3], 0.32));
        pushTail([0, 0.55, -0.85], 0.6, 0.2);
        height = 2.6;
      } else if (plan === 'zweibeiner') {
        const B = [0, 0.82, 0], br = [0.68, 0.72, 0.6], H = [0, 1.75, 0.08], hr = 0.78;
        parts.push({ shape: { r: br, tip: 0.82, flat: -0.6, lump: lumpy, seed: sd() }, detail: 16, color: C.body, layers: bodyLayers([0, -0.1, 1]), pos: B, scale: 1 });
        parts.push({ shape: { r: [1, 0.9, 0.92], lump: lumpy, seed: sd() }, detail: 16, color: C.body, layers: (T >= 2 ? [{ type: 'cap', dir: [0, 1, -0.6], at: 0.55, color: C.dark, raise: 0.03 }] : []).concat(faceLayers(-0.22)), pos: H, scale: hr });
        pushFace(H, hr * 0.92, 0.12, 0.38, 0.36);
        pushEars(H, hr * 0.92);
        parts.push(arm([0.62, 1.0, 0.12], [1, -0.4, 0.4], 0.36));
        parts.push(leg([0.34, 0.18, 0.08], [0.24, 0.24, 0.32], true));
        pushTail([0, 0.55, -0.5], 0.75, 0.2);
        height = 2.8;
      } else if (plan === 'vierbeiner') {
        const B = [0, 0.95, -0.1], br = [0.7, 0.58, 1.0], H = [0, 1.62, 0.92], hr = 0.62;
        parts.push({ shape: { r: br, lump: lumpy, seed: sd() }, detail: 16, color: C.body, layers: bodyLayers([0, -1, 0.2]), pos: B, scale: 1 });
        parts.push({ shape: { r: [1, 0.92, 0.95], lump: lumpy, seed: sd() }, detail: 16, color: C.body, layers: [{ type: 'spot', dir: [0, -0.5, 1], size: 0.55, color: C.belly, raise: 0.03 }].concat(faceLayers(-0.25)), pos: H, scale: hr });
        pushFace(H, hr * 0.94, 0.12, 0.4, 0.38);
        pushEars(H, hr * 0.94);
        parts.push(leg([0.42, 0.32, 0.5], [0.22, 0.36, 0.24], true));
        parts.push(leg([0.42, 0.32, -0.62], [0.22, 0.36, 0.24], true));
        pushTail([0, 1.1, -1.0], 0.85, 0.18);
        if (T >= 3) backSpikes(B, br, 3, 1.3);
        height = 2.5;
      } else if (plan === 'schwebling') {
        const B = [0, 1.35, 0], br = [0.95, 0.9, 0.9];
        parts.push({ shape: { r: br, botTip: 0.55, lump: lumpy, seed: sd() }, detail: 16, color: C.body, layers: bodyLayers([0, -0.6, 1]).concat(faceLayers(-0.08)), pos: B, scale: 1 });
        pushFace(B, 0.9, 0.3, 0.36, 0.33);
        pushEars(B, 0.9);
        // seitliche Flossen + drei hängende Zipfel
        parts.push({ shape: { r: [0.9, 0.55, 0.16], tip: 0.3, lump: 0.03, seed: sd() }, detail: 9, color: C.accent, layers: [{ type: 'stripes', axis: [1, 0, 0], freq: 2.5, thr: 0.45, color: C.belly, raise: 0.02 }], pos: [0.95, 1.25, -0.1], quat: q([0, 1, 0], [0.9, 0.4, -0.2]), scale: 0.6, mirror: true });
        for (let i = 0; i < 3; i++) { const a = (i - 1) * 0.55; parts.push({ shape: { r: [0.22, 0.5, 0.22], tip: 0.3, bend: [0.1 * (i - 1), 0.1], lump: 0.05, seed: sd() }, detail: 9, color: C.dark, layers: [], pos: [Math.sin(a) * 0.45, 0.68, Math.cos(a) * 0.2 - 0.05], quat: q([0, 1, 0], [Math.sin(a) * 0.4, -1, 0.1]), scale: 0.8 }); }
        height = 2.6;
      } else { // raupe
        const H = [0, 0.95, 0.85], hr = 0.7;
        const segs = [[0, 0.68, 0.1, 0.6], [0, 0.6, -0.55, 0.54], [0, 0.52, -1.1, 0.46], [0, 0.45, -1.55, 0.38]];
        segs.forEach((s, i) => {
          parts.push({ shape: { r: [1, 0.9, 0.95], lump: lumpy, seed: sd() }, detail: 16, color: i % 2 && T >= 1 ? C.patch : C.body, layers: T >= 2 ? [{ type: 'spots', dirs: [[0.6, 0.6, 0], [-0.6, 0.6, 0]], size: 0.3, color: C.accent, raise: 0.04, glow: glowK || undefined }] : [{ type: 'spot', dir: [0, -1, 0], size: 0.9, color: C.belly, raise: 0.02 }], pos: [s[0], s[1], s[2]], scale: s[3] });
          parts.push(leg([0.36 * s[3] / 0.6, 0.12, s[2] + 0.05], [0.13, 0.15, 0.16], true));
        });
        parts.push({ shape: { r: [1, 0.92, 0.95], lump: lumpy, seed: sd() }, detail: 16, color: C.body, layers: bodyLayers([0, -0.4, 1]).concat(faceLayers(-0.2)), pos: H, scale: hr });
        pushFace(H, hr * 0.93, 0.15, 0.38, 0.36);
        pushEars(H, hr * 0.93);
        const lastSeg = segs[segs.length - 1];
        parts.push(tailTip([0, lastSeg[1] + 0.1, lastSeg[2] - lastSeg[3] * 0.8], norm([0, 0.6, -1]), 0.28));
        height = 2.2;
      }
      // Seltenheit wie Planeten: Legendary Leuchten (s. o.), Mythic + kleine Monde
      if (T >= 4) {
        const n = 2;
        for (let i = 0; i < n; i++) parts.push({ shape: { r: [1, 1, 1], lump: 0.12, seed: sd() }, detail: 9, color: hsl(r(), 0.6, 0.6), layers: [{ type: 'patches', freq: 2.4, thr: 0.15, off: r() * 9, color: hsl(r(), 0.7, 0.45), raise: 0.08 }], scale: 0.13 + 0.05 * i, orbit: { dist: 1.7 + i * 0.3, y: height * 0.7 + i * 0.2, speed: 0.6 - i * 0.2, phase: i * Math.PI - (0.6 - i * 0.2) * 0.8 + 0.3, incline: 0.3 } });
      }
      return { kind: 'monster', seed, rarity: RARITIES[T], element: elName, plan, eyes: eyeStyle, ears: earType, colors: C, height, parts };
    }

    const KEY_DIR = new THREE.Vector3(-1.3, 1.1, 0.5).normalize();
    function attachStyleLights(camera) {
      // gleiche Werte wie Planeten-Baukasten 2 (LIGHT_DEFAULTS)
      const key = new THREE.DirectionalLight('#fff3df', 2.1); key.position.copy(KEY_DIR);
      const rim = new THREE.DirectionalLight('#7fa8ff', 1.8); rim.position.set(1.1, -0.6, -1.0);
      const amb = new THREE.HemisphereLight('#9fb2d9', '#2a2238', 1);
      camera.add(key, key.target, rim, rim.target, amb);
    }
    return { buildMonster, buildPart, updateMonster, randomMonster, attachStyleLights, RARITIES, RARITY_COLOR, ELEMENTS, PLANS, EYES };
  }
  root.createMonsterKit = createMonsterKit;
})(typeof window !== 'undefined' ? window : globalThis);
