/*
 * DecoKit – Generatoren für Base-Möbel und -Deko im G2-Knete-Stil (07.12.2026).
 *   DecoKit.build(type, seed)  -> THREE.Group (gleicher Seed = gleiches Teil), userData { r: Fußabdruck-Radius, anim(t) }
 *   DecoKit.TYPES              -> [{ id, name, cat }]
 * Reine Funktion von type+seed, kein globaler Zufall. Später: Möbel aus NPC-Staub-Kisten (nur ingame, keine Steam-Items).
 */
const DecoKit = (() => {
  const T = THREE;
  function rng(seed) { let a = (seed >>> 0) || 1; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // Knete: Ecken leicht verbeult (gleiche Position -> gleicher Versatz, keine Risse)
  function clay(geo, amt, salt) { geo = geo.index ? geo.toNonIndexed() : geo; const a = geo.attributes.position;
    for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i);
      const h = (k) => { const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + k * 11.1 + salt) * 43758.5453; return v - Math.floor(v) - 0.5; };
      a.setXYZ(i, x + h(1) * amt, y + h(2) * amt, z + h(3) * amt); }
    geo.computeVertexNormals(); return geo; }
  const matCache = new Map();
  function M(c, o) { const k = c + JSON.stringify(o || ''); let m = matCache.get(k); if (!m) { m = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.9, metalness: 0, flatShading: true }, o || {})); matCache.set(k, m); } return m; }
  const G = (c, i) => M(c, { emissive: c, emissiveIntensity: i || 1.6 });
  function hsl(h, s, l) { return '#' + new T.Color().setHSL(((h % 1) + 1) % 1, s, l).getHexString(); }
  // Bausteine
  function part(g, geo, mat, x, y, z, j, salt) { const m = new T.Mesh(j === 0 ? geo : clay(geo, j == null ? 0.04 : j, salt || 0), typeof mat === 'string' ? M(mat) : mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; }
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);
  const cyl = (rt, rb, h, s) => new T.CylinderGeometry(rt, rb, h, s || 7);
  const ico = (r, d) => new T.IcosahedronGeometry(r, d || 0);
  const PAL = { wood: ['#a6784e', '#b8875a', '#8f6440', '#c79a6a'], soft: ['#e0794f', '#4f8dff', '#5fbf6a', '#d34f8a', '#f2c94c', '#8a5cff', '#4fd1c5'], metal: ['#c9cedd', '#a5abc2', '#8a90a8', '#e6e1d6'], glow: ['#ffd98a', '#9ad8ff', '#ff9ad5', '#a6ff9a', '#c59aff'] };
  const pick = (r, a) => a[Math.floor(r() * a.length)];

  const GEN = {
    lamp(r, g, s) { const h = 1.1 + r() * 1.0, c = pick(r, PAL.glow), pole = pick(r, ['#4a4f68', '#6b5a4a', '#5a6a7a']);
      part(g, cyl(0.22, 0.28, 0.12, 6), pole, 0, 0.06, 0, 0.02, s); part(g, cyl(0.05, 0.07, h, 5), pole, 0, h / 2, 0, 0);
      const shape = Math.floor(r() * 3); const head = shape === 0 ? ico(0.18) : shape === 1 ? cyl(0.2, 0.12, 0.28, 6) : new T.OctahedronGeometry(0.2);
      part(g, head, G(c, 2.4), 0, h + 0.1, 0, 0); g.userData.light = { c, y: h + 0.15 }; return 0.35; },
    bench(r, g, s) { const L = 1.6 + r() * 1.2, c = pick(r, PAL.wood), back = r() < 0.6, leg = pick(r, ['#4a4f68', '#6b5a4a']);
      part(g, box(L, 0.14, 0.55), c, 0, 0.48, 0, 0.03, s); for (const x of [-L / 2 + 0.2, L / 2 - 0.2]) part(g, box(0.12, 0.42, 0.45), leg, x, 0.21, 0, 0);
      if (back) part(g, box(L, 0.45, 0.1), c, 0, 0.85, -0.24, 0.03, s + 1); return L / 2 + 0.1; },
    sofa(r, g, s) { const L = 2.2 + r() * 1.2, c = pick(r, PAL.soft), d = new T.Color(c).multiplyScalar(0.82).getStyle();
      part(g, box(L, 0.45, 1.0), c, 0, 0.32, 0, 0.07, s); part(g, box(L, 0.75, 0.3), d, 0, 0.62, -0.4, 0.06, s + 1);
      for (const x of [-L / 2, L / 2]) part(g, box(0.3, 0.6, 1.0), d, x, 0.4, 0, 0.06, s + 2);
      if (r() < 0.6) for (let i = 0; i < 2; i++) part(g, box(0.5, 0.4, 0.15), pick(r, PAL.soft), -L / 4 + i * L / 2, 0.7, -0.2, 0.06, s + 3 + i).rotation.x = -0.25; return L / 2 + 0.3; },
    table(r, g, s) { const round = r() < 0.5, c = pick(r, PAL.wood), R = 0.7 + r() * 0.4, n = Math.floor(2 + r() * 3);
      part(g, round ? cyl(R, R, 0.1, 8) : box(R * 2, 0.1, R * 1.3), c, 0, 0.75, 0, 0.02, s); part(g, cyl(0.1, 0.18, 0.7, 5), '#6b5a4a', 0, 0.35, 0, 0);
      const sc = pick(r, PAL.soft); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r(); part(g, cyl(0.24, 0.2, 0.45, 6), sc, Math.cos(a) * (R + 0.45), 0.22, Math.sin(a) * (R + 0.45), 0.03, s + i); } return R + 0.75; },
    plant(r, g, s) { const pc = pick(r, ['#c9714c', '#e7dccb', '#5a6a7a', '#d8a24a']), H = 0.8 + r() * 0.9, lc = hsl(0.25 + r() * 0.25 + (r() < 0.2 ? 0.5 : 0), 0.5, 0.45);
      part(g, cyl(0.28, 0.22, 0.42, 6), pc, 0, 0.21, 0, 0.02, s); const n = 1 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) part(g, ico(0.3 + r() * 0.2), new T.Color(lc).offsetHSL(r() * 0.05, 0, (r() - 0.5) * 0.12).getStyle(), (r() - 0.5) * 0.4, 0.45 + H * (0.4 + i * 0.3), (r() - 0.5) * 0.4, 0.07, s + i); return 0.4; },
    tree(r, g, s) { const H = 1.6 + r() * 1.8, tc = pick(r, ['#7b5a3a', '#6b4f6e', '#5a4a3a']), cc = hsl(r(), 0.5 + r() * 0.2, 0.5), alien = r() < 0.5;
      part(g, cyl(0.14, 0.24, H, 5), tc, 0, H / 2, 0, 0.04, s);
      if (alien) { for (let i = 0; i < 3; i++) part(g, ico(0.45 + r() * 0.35, 0), cc, (r() - 0.5) * 0.8, H + i * 0.35, (r() - 0.5) * 0.8, 0.1, s + i); }
      else { part(g, new T.ConeGeometry(1 + r() * 0.4, 1.6, 7), cc, 0, H + 0.5, 0, 0.08, s); part(g, new T.ConeGeometry(0.7, 1.2, 7), cc, 0, H + 1.3, 0, 0.08, s + 1); } return 1; },
    crystals(r, g, s) { const c = pick(r, ['#b45cff', '#4fd1c5', '#ff4f9a', '#4f8dff', '#ffb02e']), n = 2 + Math.floor(r() * 4);
      for (let i = 0; i < n; i++) { const sc = 0.5 + r() * 0.9, m = part(g, new T.OctahedronGeometry(0.4 * sc), G(c, 0.7), (r() - 0.5) * 1.1, 0.55 * sc, (r() - 0.5) * 1.1, 0.03, s + i); m.scale.y = 1.6 + r() * 0.6; m.rotation.set((r() - 0.5) * 0.5, r() * 3, (r() - 0.5) * 0.5); }
      g.userData.light = { c, y: 0.8, i: 0.6 }; return 0.9; },
    rocks(r, g, s) { const c = pick(r, ['#7d6680', '#6b5a4a', '#8a90a8', '#9a7a6a']), n = 1 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) { const sz = 0.35 + r() * 0.5; const m = part(g, ico(sz, 0), c, (r() - 0.5) * 1, sz * 0.6, (r() - 0.5) * 1, 0.12, s + i); m.scale.y = 0.6 + r() * 0.4; m.rotation.y = r() * 3; } return 0.8; },
    crates(r, g, s) { const n = 1 + Math.floor(r() * 4), c = pick(r, ['#d8a24a', '#c8894a', '#a5abc2', '#e0794f']); let y = 0;
      for (let i = 0; i < n; i++) { const sz = 0.6 + r() * 0.5, x = i < 2 ? (i - 0.5) * 0.75 : (r() - 0.5) * 0.4; const yy = i < 2 ? 0 : 0.7 + (i - 2) * 0.6; const m = part(g, box(sz, sz, sz), new T.Color(c).offsetHSL(0, 0, (r() - 0.5) * 0.1).getStyle(), x, yy + sz / 2, (r() - 0.5) * 0.3, 0.05, s + i); m.rotation.y = (r() - 0.5) * 0.6; y = Math.max(y, yy + sz); } return 0.9; },
    pond(r, g, s) { const R = 1.2 + r() * 1.0, w = pick(r, ['#3a7ac9', '#2fb5c9', '#5a4ad6', '#2f9e7a']);
      part(g, cyl(R, R, 0.06, 9), M(w, { roughness: 0.25 }), 0, 0.04, 0, 0.04, s); const n = 6 + Math.floor(r() * 6);
      for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r() * 0.3, sz = 0.18 + r() * 0.15; part(g, ico(sz), '#8a8090', Math.cos(a) * (R + 0.05), sz * 0.5, Math.sin(a) * (R + 0.05), 0.06, s + i); }
      if (r() < 0.6) part(g, cyl(0.25, 0.25, 0.04, 7), '#5fbf6a', R * 0.3, 0.08, -R * 0.2, 0.03, s); return R + 0.2; },
    dome(r, g, s) { const R = 1.6 + r() * 1.0, tint = pick(r, ['#a8d8ff', '#ffd0a8', '#c8a8ff', '#a8ffd0']);
      part(g, cyl(R + 0.1, R + 0.2, 0.25, 10), '#e7dccb', 0, 0.12, 0, 0.03, s);
      const d = part(g, new T.SphereGeometry(R, 10, 6, 0, 6.283, 0, 1.57), M(tint, { transparent: true, opacity: 0.28, roughness: 0.15, depthWrite: false }), 0, 0.25, 0, 0); d.castShadow = false;
      const n = 1 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const x = (r() - 0.5) * R, z = (r() - 0.5) * R; part(g, ico(0.35 + r() * 0.3), hsl(0.28 + r() * 0.1, 0.5, 0.45), x, 0.7 + r() * 0.4, z, 0.07, s + i); part(g, cyl(0.06, 0.08, 0.5, 4), '#7b5a3a', x, 0.45, z, 0); } return R + 0.2; },
    hut(r, g, s) { const R = 1.3 + r() * 0.8, H = 1.6 + r() * 1.2, wall = pick(r, ['#e7dccb', '#d9c7a8', '#c9cedd']), roof = pick(r, ['#e88a3c', '#5f7fd6', '#d34f8a', '#5fbf6a']);
      part(g, cyl(R, R + 0.2, H, 6), wall, 0, H / 2, 0, 0.06, s);
      if (r() < 0.5) part(g, new T.SphereGeometry(R + 0.05, 7, 4, 0, 6.283, 0, 1.57), roof, 0, H, 0, 0.06, s + 1); else part(g, new T.ConeGeometry(R + 0.4, R * 1.2, 6), roof, 0, H + R * 0.6, 0, 0.06, s + 1);
      part(g, box(0.6, 1.0, 0.05), G('#ffd98a', 1.4), 0, 0.55, R * 0.92 + 0.08, 0); g.userData.light = { c: '#ffd98a', y: 0.8, z: R + 0.5, i: 0.6 }; return R + 0.3; },
    antenna(r, g, s) { const H = 2 + r() * 2.5, c = pick(r, PAL.metal);
      part(g, cyl(0.4, 0.55, 0.4, 6), c, 0, 0.2, 0, 0.03, s); part(g, cyl(0.07, 0.09, H, 5), '#4a4f68', 0, 0.4 + H / 2, 0, 0);
      const d = part(g, new T.ConeGeometry(0.8 + r() * 0.5, 0.35, 8, 1, true), M('#e6e9f4', { side: T.DoubleSide }), 0.1, H + 0.4, 0, 0); d.rotation.z = 0.5 + r() * 0.4; d.rotation.y = r() * 6;
      part(g, ico(0.09), G('#ff5f6d', 2.5), 0, H + 0.55, 0, 0); return 0.6; },
    tower(r, g, s) { const n = 2 + Math.floor(r() * 3), c = pick(r, PAL.metal), acc = pick(r, PAL.soft); let y = 0, R = 0.9 + r() * 0.3;
      for (let i = 0; i < n; i++) { const h = 0.9 + r() * 0.7; part(g, cyl(R * 0.9, R, h, 6), i % 2 ? acc : c, 0, y + h / 2, 0, 0.05, s + i); y += h; R *= 0.8; }
      part(g, cyl(0.05, 0.05, 1.2, 4), '#4a4f68', 0, y + 0.6, 0, 0); part(g, ico(0.12), G('#9ad8ff', 2.4), 0, y + 1.25, 0, 0); return 1; },
    // Generator: Energie-Kern mit drehenden Ringen (Deko, kein Gameplay)
    generator(r, g, s) { const c = pick(r, ['#5a6a8a', '#6b5a7a', '#4a6a6a']), core = pick(r, ['#43c6ff', '#ff7a3c', '#a6ff9a', '#c59aff', '#ff4f9a']), H = 1.2 + r() * 0.6;
      part(g, cyl(1.0, 1.2, 0.4, 8), c, 0, 0.2, 0, 0.04, s); for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + 0.4; part(g, box(0.18, H + 0.4, 0.18), '#c9cedd', Math.cos(a) * 0.75, 0.4 + (H + 0.4) / 2, Math.sin(a) * 0.75, 0.02, s + i); }
      part(g, cyl(0.9, 0.9, 0.2, 8), c, 0, 0.6 + H, 0, 0.04, s + 5);
      const k = part(g, ico(0.38, 1), G(core, 2.2), 0, 0.4 + H / 2 + 0.1, 0, 0); const rings = [];
      for (let i = 0; i < 2; i++) { const t = part(g, new T.TorusGeometry(0.58 + i * 0.1, 0.05, 4, 16), G(core, 1.2), 0, 0.4 + H / 2 + 0.1, 0, 0); t.castShadow = false; rings.push(t); }
      const sp = 0.6 + r() * 1.2; g.userData.anim = (t) => { rings[0].rotation.set(t * sp, t * sp * 0.6, 0); rings[1].rotation.set(-t * sp * 0.7, 0, t * sp); const p = 1 + Math.sin(t * 2.4) * 0.08; k.scale.setScalar(p); };
      g.userData.light = { c: core, y: 0.4 + H / 2, i: 1.2 }; return 1.3; },
    solar(r, g, s) { const n = 1 + Math.floor(r() * 3), c = pick(r, ['#2b4bb8', '#3a2b8a', '#1f6a8a']);
      for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * 1.5; part(g, cyl(0.06, 0.06, 0.9, 4), '#4a4f68', x, 0.45, 0, 0); const p = part(g, box(1.3, 0.06, 0.9), M(c, { roughness: 0.35 }), x, 0.95, 0, 0); p.rotation.x = -0.5; } return n * 0.75 + 0.2; },
    fence(r, g, s) { const L = 2 + r() * 1.5, c = pick(r, PAL.wood.concat(PAL.metal)); const n = Math.round(L / 0.7) + 1;
      for (let i = 0; i < n; i++) part(g, box(0.12, 0.8, 0.12), c, -L / 2 + i * (L / (n - 1)), 0.4, 0, 0.02, s + i); part(g, box(L, 0.08, 0.06), c, 0, 0.65, 0, 0.01, s); part(g, box(L, 0.08, 0.06), c, 0, 0.35, 0, 0.01, s + 1); return L / 2; },
    flag(r, g, s) { const H = 2.2 + r(), c = pick(r, PAL.soft), c2 = pick(r, PAL.soft);
      part(g, cyl(0.2, 0.25, 0.15, 6), '#4a4f68', 0, 0.07, 0, 0.01, s); part(g, cyl(0.04, 0.04, H, 4), '#c9cedd', 0, H / 2, 0, 0);
      const f = part(g, box(0.9, 0.55, 0.03), c, 0.47, H - 0.35, 0, 0.03, s); part(g, box(0.3, 0.2, 0.04), c2, 0.47, H - 0.35, 0, 0); g.userData.anim = (t) => { f.rotation.y = Math.sin(t * 1.7) * 0.15; }; return 0.4; }
  };
  const TYPES = [
    ['lamp', 'Lamp Post', 'Light'], ['generator', 'Power Generator', 'Tech'], ['antenna', 'Antenna Dish', 'Tech'], ['solar', 'Solar Panels', 'Tech'], ['tower', 'Signal Tower', 'Tech'],
    ['bench', 'Bench', 'Furniture'], ['sofa', 'Lounge Sofa', 'Furniture'], ['table', 'Table Set', 'Furniture'], ['crates', 'Crates', 'Furniture'], ['fence', 'Fence', 'Furniture'], ['flag', 'Flag', 'Furniture'],
    ['plant', 'Potted Plant', 'Nature'], ['tree', 'Space Tree', 'Nature'], ['crystals', 'Crystal Cluster', 'Nature'], ['rocks', 'Boulders', 'Nature'], ['pond', 'Pond', 'Nature'],
    ['dome', 'Garden Dome', 'Buildings'], ['hut', 'Hut', 'Buildings']
  ].map(([id, name, cat]) => ({ id, name, cat }));
  function build(type, seed) { const g = new T.Group(); const f = GEN[type] || GEN.rocks; const r = rng((seed | 0) * 31 + type.length * 7919); g.userData.r = f(r, g, (seed % 97) + 1); g.userData.type = type; g.userData.seed = seed; return g; }
  return { TYPES, build, rng, clay, M };
})();
