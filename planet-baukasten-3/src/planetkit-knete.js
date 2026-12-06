/*
 * PlanetKit – Low-Poly-Planeten aus JSON.
 *
 *   const kit = createPlanetKit(THREE);
 *   const group = kit.buildPlanet(json);      // reine Funktion: gleiches JSON -> gleicher Planet
 *   kit.updatePlanet(group, seconds);         // Monde und Trümmer bewegen (reine Funktion der Zeit)
 *   kit.attachStyleLights(camera);            // Stil-Licht: immer von oben links im Bild
 *   kit.randomPlanet(seed, 'epic');           // Zufallsplanet mit Seltenheit -> JSON
 *   kit.disposePlanet(group);
 *
 * buildPlanet liest nur das JSON, verändert nichts außerhalb und nutzt keinen globalen Zufall.
 * Werkzeug und Spiel benutzen dieselbe Datei. Getestet mit three.js r147.
 */
(function (root) {
  'use strict';

  function createPlanetKit(THREE) {
    const VERSION = 2;

    // Alle Werte des Planeten. Was im JSON fehlt, kommt von hier. null / [] = Ebene aus.
    const PLANET_DEFAULTS = {
      version: VERSION,
      name: 'Neuer Planet',
      style: 'standard',
      rarity: null,
      kind: 'planet',    // 'planet' | 'sun' | 'blackhole'
      sun: null,         // Werte der Sonne, siehe SUN_DEFAULTS
      hole: null,        // Werte des Schwarzen Lochs, siehe HOLE_DEFAULTS
      seed: 1234,
      shape: { radius: 5, detail: 32, smooth: 1, gloss: 0 },  // Standard: Knete, ohne Glanz. Radius und Detail für alle gleich.
      relief: { strength: 0.06, scale: 2.2, octaves: 3, terraces: 0, ridged: 0, sea: null, seed: null },
      color: {
        palette: ['#3f8f4a', '#7ed957', '#a6e35a', '#d8c27a', '#5fbf4a'],
        mode: 'patches',          // 'patches' | 'height' | 'latitude' | 'swirl' | 'bands'
        jitter: 0.02,
        noise: 0.3,
        heightShade: 0.35,
        sea: '#2f6fd6'
      },
      patches: { count: 26, size: [0.25, 0.55], softness: 0, warp: 0.35, raise: 0, seed: null },
      pattern: { scale: 1.4, warp: 1.2, repeat: 2, stretch: 6, raise: 0, seed: null }, // für swirl / bands
      motion: { spin: 0.08 },
      craters: null,     // { count, size:[a,b], depth, rim, color, seed }
      rings: [],         // [{ inner, outer, thickness, segments, tilt:[x,z], bands:[...] }]
      glow: null,        // { color, cells, width, strength, seed }  Leuchtrisse
      spikes: null,      // { count, length:[a,b], width, color, glow, where:'all'|'patches', seed }
      atmosphere: null,  // { color, width, strength }
      shatter: null,     // { pieces, gap, core, coreGlow, seed }
      moons: [],         // [{ size, distance, speed, incline, phase, color, detail }]
      debris: null,      // { count, size:[a,b], distance:[a,b], spread, color, speed, seed }
      clouds: null,
      deco: [],
      // Knete-Schicht (Vorschau Baukasten 2): { lumps, lumpScale, thumbs, thumbSize, thumbDepth, cavity, grain, grainScale, smear, sheen, seed }
      clay: null,
      // Klang: Faktoren auf das, was planetsound.js aus dem Planeten ableitet (1 = wie abgeleitet)
      sound: { style: 'auto', seed: null, volume: 0.7, pitch: 0, drone: 1, pad: 1, wind: 1, shimmer: 1, pulse: 1, crackle: 1, pings: 1, clicks: 1, echo: 1, reverb: 1, bright: 1, tempo: 1 }
    };

    const LIGHT_DEFAULTS = {
      key: 2.7, keyColor: '#fff3df',
      ambient: 2, ambientSky: '#9fb2d9', ambientGround: '#2a2238',
      rim: 3, rimColor: '#7fa8ff'
    };
    // Richtung des Hauptlichts im Kameraraum (oben links, leicht von vorn).
    const KEY_DIR = new THREE.Vector3(-1.3, 1.1, 0.5).normalize(); // eher streifend, damit Relief sichtbar wird

    // ---------- Hilfen ----------
    const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
    const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
    const range = (v, d) => (Array.isArray(v) ? [num(v[0], d[0]), num(v[1], d[1])] : (typeof v === 'number' ? [v, v] : d.slice()));

    function merge(def, src) {
      if (src === undefined) return clone(def);
      if (isObj(def) && isObj(src)) {
        const out = {};
        for (const k of Object.keys(def)) out[k] = merge(def[k], src[k]);
        for (const k of Object.keys(src)) if (!(k in def)) out[k] = clone(src[k]);
        return out;
      }
      return clone(src);
    }

    function normalizePlanet(json) {
      const p = merge(PLANET_DEFAULTS, isObj(json) ? json : {});
      p.seed = Math.floor(num(p.seed, 1234));
      p.shape.radius = clamp(num(p.shape.radius, 5), 0.1, 1000);
      p.shape.detail = Math.round(clamp(num(p.shape.detail, 12), 0, 80));
      delete p.shape.flatten; // Abplattung gibt es nicht (Entscheidung 30.11.2026)
      p.shape.smooth = clamp(num(p.shape.smooth, 0), 0, 1);
      p.shape.gloss = clamp(num(p.shape.gloss, 0), 0, 1);
      p.relief.strength = clamp(num(p.relief.strength, 0.06), 0, 1);
      p.relief.scale = clamp(num(p.relief.scale, 2.2), 0.05, 50);
      p.relief.octaves = Math.round(clamp(num(p.relief.octaves, 3), 1, 8));
      p.relief.terraces = Math.round(clamp(num(p.relief.terraces, 0), 0, 64));
      p.relief.sea = typeof p.relief.sea === 'number' ? clamp(p.relief.sea, -1, 1) : null;
      if (!Array.isArray(p.color.palette) || p.color.palette.length === 0) p.color.palette = clone(PLANET_DEFAULTS.color.palette);
      p.color.palette = p.color.palette.slice(0, 8);
      if (!['patches', 'height', 'latitude', 'swirl', 'bands'].includes(p.color.mode)) p.color.mode = 'patches';
      p.color.jitter = clamp(num(p.color.jitter, 0.06), 0, 1);
      p.color.noise = clamp(num(p.color.noise, 0.3), 0, 2);
      p.color.heightShade = clamp(num(p.color.heightShade, 0.35), 0, 2);
      p.patches.count = Math.round(clamp(num(p.patches.count, 26), 0, 400));
      const ps = range(p.patches.size, [0.25, 0.55]).map((v) => clamp(v, 0.01, 3.2));
      p.patches.size = [Math.min(ps[0], ps[1]), Math.max(ps[0], ps[1])];
      p.patches.softness = clamp(num(p.patches.softness, 0), 0, 1);
      p.patches.warp = clamp(num(p.patches.warp, 0.35), 0, 2);
      p.patches.raise = clamp(num(p.patches.raise, 0), -1, 2);
      p.pattern.scale = clamp(num(p.pattern.scale, 1.4), 0.1, 20);
      p.pattern.warp = clamp(num(p.pattern.warp, 1.2), 0, 5);
      p.pattern.repeat = clamp(num(p.pattern.repeat, 2), 0.2, 20);
      p.pattern.stretch = clamp(num(p.pattern.stretch, 6), 0.5, 40);
      p.pattern.raise = clamp(num(p.pattern.raise, 0), -3, 3);
      p.relief.ridged = clamp(num(p.relief.ridged, 0), 0, 1);
      p.motion.spin = num(p.motion.spin, 0.08);
      if (!Array.isArray(p.rings)) p.rings = [];
      if (!Array.isArray(p.moons)) p.moons = [];
      if (!['planet', 'sun', 'blackhole'].includes(p.kind)) p.kind = 'planet';
      if (p.kind === 'sun') {
        p.sun = merge(SUN_DEFAULTS, isObj(p.sun) ? p.sun : {});
        if (!Array.isArray(p.sun.colors) || p.sun.colors.length < 2) p.sun.colors = clone(SUN_DEFAULTS.colors);
        ['surface', 'spots', 'corona', 'coronaStrength', 'flares', 'flareSize', 'rays', 'rayLength', 'pulse'].forEach((k) => { p.sun[k] = clamp(num(p.sun[k], SUN_DEFAULTS[k]), 0, 100); });
      }
      if (p.kind === 'blackhole') {
        p.hole = merge(HOLE_DEFAULTS, isObj(p.hole) ? p.hole : {});
        if (!Array.isArray(p.hole.colors) || p.hole.colors.length < 2) p.hole.colors = clone(HOLE_DEFAULTS.colors);
        p.hole.disk = range(p.hole.disk, HOLE_DEFAULTS.disk).map((v) => clamp(v, 0.05, 20));
        ['size', 'ring', 'lens', 'jets', 'jetLength', 'dust', 'glow'].forEach((k) => { p.hole[k] = clamp(num(p.hole[k], HOLE_DEFAULTS[k]), 0, 2000); });
        p.hole.tilt = clamp(num(p.hole.tilt, 0), -3.2, 3.2); p.hole.speed = clamp(num(p.hole.speed, 0.6), -5, 5);
      }
      p.version = VERSION;
      return p;
    }

    function layerSeed(p, layer, salt) {
      const own = p[layer] && p[layer].seed;
      if (typeof own === 'number' && isFinite(own)) return own | 0;
      return (Math.imul(p.seed | 0, 31) + salt) | 0;
    }

    function rng(seed) {
      let a = seed >>> 0;
      return function () {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    function hash3(x, y, z, s) {
      let h = (s | 0) ^ Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(z | 0, 0x1b873593);
      h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
      h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
      h ^= h >>> 16;
      return (h >>> 0) / 4294967296;
    }

    function vnoise(x, y, z, s) {
      const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
      const xf = x - xi, yf = y - yi, zf = z - zi;
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
      const l = (a, b, t) => a + (b - a) * t;
      const c000 = hash3(xi, yi, zi, s), c100 = hash3(xi + 1, yi, zi, s);
      const c010 = hash3(xi, yi + 1, zi, s), c110 = hash3(xi + 1, yi + 1, zi, s);
      const c001 = hash3(xi, yi, zi + 1, s), c101 = hash3(xi + 1, yi, zi + 1, s);
      const c011 = hash3(xi, yi + 1, zi + 1, s), c111 = hash3(xi + 1, yi + 1, zi + 1, s);
      return l(l(l(c000, c100, u), l(c010, c110, u), v), l(l(c001, c101, u), l(c011, c111, u), v), w) * 2 - 1;
    }

    function fbm(x, y, z, oct, s) {
      let a = 1, f = 1, sum = 0, n = 0;
      for (let i = 0; i < oct; i++) {
        sum += a * vnoise(x * f + i * 17.31, y * f - i * 9.17, z * f + i * 3.71, s + i * 1013);
        n += a; a *= 0.5; f *= 2.03;
      }
      return sum / n;
    }

    function hexToColor(hex) {
      const c = new THREE.Color();
      try { c.set(hex); } catch (e) { c.set('#ff00ff'); }
      return c;
    }

    function randomDirs(n, seed) {
      const r = rng(seed), out = [];
      for (let i = 0; i < n; i++) {
        const z = r() * 2 - 1, phi = r() * Math.PI * 2, q = Math.sqrt(1 - z * z);
        out.push([q * Math.cos(phi), z, q * Math.sin(phi), r(), r(), r()]);
      }
      return out;
    }

    // Gleichmäßig verteilte Richtungen (Fibonacci-Kugel, zufällig gedreht und leicht verrückt): keine Klumpen.
    function evenDirs(n, seed) {
      const r = rng(seed), out = [];
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r() * 6.3, r() * 6.3, r() * 6.3));
      const v = new THREE.Vector3(), jit = 1.2 / Math.sqrt(Math.max(1, n));
      for (let i = 0; i < n; i++) {
        const y = 1 - 2 * (i + 0.5) / n, rad = Math.sqrt(1 - y * y), th = i * 2.399963;
        v.set(Math.cos(th) * rad + (r() - 0.5) * jit, y + (r() - 0.5) * jit, Math.sin(th) * rad + (r() - 0.5) * jit).normalize().applyQuaternion(q);
        out.push([v.x, v.y, v.z, r(), r(), r()]);
      }
      return out;
    }

    const angle = (ax, ay, az, b) => Math.acos(clamp(ax * b[0] + ay * b[1] + az * b[2], -1, 1));

    // ---------- Planet bauen ----------
    // Knete-Feinstruktur: prozedurale Beule im Fragment-Shader (Fingerspuren + Körnung), kostet keine Dreiecke.
    function clayGrain(mat, amt, freq, smear, seed) {
      mat.onBeforeCompile = (sh) => {
        sh.uniforms.cgAmt = { value: amt }; sh.uniforms.cgFreq = { value: freq }; sh.uniforms.cgSmear = { value: smear }; sh.uniforms.cgSeed = { value: (seed % 97) * 1.37 };
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vObj; uniform float cgAmt, cgFreq, cgSmear, cgSeed;
float cgH(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float cgN(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(cgH(i), cgH(i+vec3(1,0,0)), f.x), mix(cgH(i+vec3(0,1,0)), cgH(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(cgH(i+vec3(0,0,1)), cgH(i+vec3(1,0,1)), f.x), mix(cgH(i+vec3(0,1,1)), cgH(i+vec3(1,1,1)), f.x), f.y), f.z); }
float cgHeight(vec3 p){ p += cgSeed;
  float g = cgN(p) * 0.5 + cgN(p * 2.1) * 0.25 + cgN(p * 4.3) * 0.12;            // Körnung
  vec3 q = p * vec3(0.35, 2.6, 0.35) + vec3(cgN(p * 0.5) * 3.0);                    // gestrichene Spuren
  float s = abs(sin(q.y + cgN(q * 0.7) * 4.0));
  return g + cgSmear * 0.6 * s; }
vec3 cgPerturb(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDir){
  vec3 vSigmaX = dFdx(surf_pos), vSigmaY = dFdy(surf_pos), vN = surf_norm;
  vec3 R1 = cross(vSigmaY, vN), R2 = cross(vN, vSigmaX); float fDet = dot(vSigmaX, R1) * faceDir;
  vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2); return normalize(abs(fDet) * surf_norm - vGrad); }`)
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float hh = cgHeight(vObj * cgFreq) * cgAmt * 0.06; normal = cgPerturb(-vViewPosition, normal, vec2(dFdx(hh), dFdy(hh)), faceDirection); }`);
      };
      mat.customProgramCacheKey = () => 'clay' + amt + '_' + freq + '_' + smear;
    }

    function buildPlanet(json) {
      const p = normalizePlanet(json);
      if (p.kind === 'sun') return buildSun(p);
      if (p.kind === 'blackhole') return buildHole(p);
      const R = p.shape.radius;
      const flat = 1;

      const ico = new THREE.IcosahedronGeometry(1, p.shape.detail);
      const src = ico.attributes.position.array;
      let nV = src.length / 3;
      ico.dispose();

      const keyIndex = new Map();
      let vid = new Int32Array(nV);
      const dirs = [];
      for (let i = 0; i < nV; i++) {
        let x = src[i * 3], y = src[i * 3 + 1], z = src[i * 3 + 2];
        const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
        const key = Math.round(x * 1e5) + ',' + Math.round(y * 1e5) + ',' + Math.round(z * 1e5);
        let idx = keyIndex.get(key);
        if (idx === undefined) { idx = dirs.length / 3; keyIndex.set(key, idx); dirs.push(x, y, z); }
        vid[i] = idx;
      }
      let U = dirs.length / 3;
      const D = (u) => [dirs[u * 3], dirs[u * 3 + 1], dirs[u * 3 + 2]];

      // Flecken: Mitgliedschaft für eine Richtung (für Farbe, Anhebung, Kristalle).
      const pSeed = layerSeed(p, 'patches', 202);
      const patchList = randomDirs(p.patches.count, pSeed).map((d) => ({
        d, size: p.patches.size[0] + (p.patches.size[1] - p.patches.size[0]) * d[3], ci: d[4]
      }));
      const pwarp = p.patches.warp, psoft = p.patches.softness;
      function patchAt(x, y, z) {
        if (!patchList.length) return { f: 0, i: -1 };
        if (pwarp > 0) {
          const qx = x + pwarp * 0.5 * fbm(x * 2.3 + 11.1, y * 2.3, z * 2.3, 2, pSeed + 7);
          const qy = y + pwarp * 0.5 * fbm(x * 2.3, y * 2.3 + 23.4, z * 2.3, 2, pSeed + 13);
          const qz = z + pwarp * 0.5 * fbm(x * 2.3, y * 2.3, z * 2.3 + 37.9, 2, pSeed + 19);
          const ql = Math.hypot(qx, qy, qz) || 1; x = qx / ql; y = qy / ql; z = qz / ql;
        }
        let best = Infinity, bi = -1;
        for (let i = 0; i < patchList.length; i++) {
          const d = angle(x, y, z, patchList[i].d) / patchList[i].size;
          if (d < best) { best = d; bi = i; }
        }
        if (best >= 1) return { f: 0, i: bi };
        let f = 1;
        if (psoft > 0) { const e = clamp((1 - best) / psoft, 0, 1); f = e * e * (3 - 2 * e); }
        return { f, i: bi };
      }

      // Krater
      const cr = p.craters;
      const craterList = cr && cr.count > 0
        ? evenDirs(Math.round(clamp(num(cr.count, 0), 0, 200)), layerSeed(p, 'craters', 404)).map((d) => {
          const sz = range(cr.size, [0.15, 0.3]);
          return { d, size: sz[0] + (sz[1] - sz[0]) * d[3] };
        })
        : [];
      const cDepth = cr ? num(cr.depth, 0.07) : 0, cRim = cr ? num(cr.rim, 0.025) : 0;
      function craterAt(x, y, z) {
        let h = 0, m = 0;
        for (const c of craterList) {
          const d = angle(x, y, z, c.d) / c.size;
          if (d > 1.6) continue;
          const depthScale = c.size / 0.3; // kleine Krater flacher
          // flacher Boden, steile Wand, Randwall: liest sich auch bei weichem Licht als Krater
          if (d < 1) { const t = clamp((d - 0.5) / 0.5, 0, 1), st = t * t * (3 - 2 * t); h += -cDepth * depthScale * (1 - st) + cRim * depthScale * st * st; m = Math.max(m, 1 - st); }
          else h += cRim * depthScale * Math.exp(-(((d - 1) / 0.22) ** 2));
        }
        return { h, m };
      }

      // Muster (Marmor / Bänder): fortlaufender Wert v, Farbband = Nachkommateil.
      const pat = p.pattern, pts = layerSeed(p, 'pattern', 707), pmode = p.color.mode;
      const nPal = p.color.palette.length;
      function patternAt(x, y, z) {
        const s = pat.scale, w = pat.warp, ws = s * 0.8;
        const wx = fbm(x * ws + 3.1, y * ws, z * ws, 2, pts);
        const wy = fbm(x * ws, y * ws + 7.7, z * ws, 2, pts + 1);
        const wz = fbm(x * ws, y * ws, z * ws + 5.3, 2, pts + 2);
        if (pmode === 'swirl') return (fbm((x + w * wx) * s, (y + w * wy) * s, (z + w * wz) * s, 2, pts + 3) + 1) * pat.repeat;
        return (y + w * 0.2 * wy) * pat.stretch * 0.5;
      }
      const bandOf = (v) => Math.min(nPal - 1, Math.floor((v - Math.floor(v)) * nPal));
      const usePatRaise = pat.raise !== 0 && (pmode === 'swirl' || pmode === 'bands');

      // Relief
      const rs = layerSeed(p, 'relief', 101);
      const sc = p.relief.scale, oct = p.relief.octaves;
      const rg = p.relief.ridged;
      const rawAt = (x, y, z) => {
        const n = fbm(x * sc + 31.7, y * sc - 12.3, z * sc + 7.9, oct, rs);
        return rg > 0 ? n * (1 - rg) + (0.5 - Math.abs(n) * 1.8) * rg : n; // Grate an den Nulldurchgängen
      };
      const raw = new Float32Array(U);
      let mn = Infinity, mx = -Infinity;
      for (let u = 0; u < U; u++) {
        const v = rawAt(dirs[u * 3], dirs[u * 3 + 1], dirs[u * 3 + 2]);
        raw[u] = v; if (v < mn) mn = v; if (v > mx) mx = v;
      }
      const span = mx - mn > 1e-6 ? mx - mn : 1;
      const T = p.relief.terraces, sea = p.relief.sea, str = p.relief.strength, raise = p.patches.raise;
      const usePatchRaise = raise !== 0 && p.color.mode === 'patches';
      // Leuchtrisse: Zellgrenzen eines Voronoi-Musters, als echte Furchen eingeschnitten.
      const gl = p.glow;
      const cells = gl ? randomDirs(Math.round(clamp(num(gl.cells, 24), 3, 300)), layerSeed(p, 'glow', 606)) : [];
      const gWidth = gl ? num(gl.width, 0.06) : 0;
      const gDepth = gl ? num(gl.depth, 0.06) : 0, gBulge = gl ? num(gl.bulge, 0.5) : 0;
      function crackAt(x, y, z) { // Abstand zur nächsten Zellgrenze (Bogenmaß)
        let d1 = Infinity, d2 = Infinity;
        const jx = x + 0.08 * fbm(x * 6, y * 6, z * 6, 2, 911), jy = y + 0.08 * fbm(x * 6 + 4, y * 6, z * 6, 2, 912);
        for (const cc of cells) {
          const d = angle(jx, jy, z, cc);
          if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
        }
        return d2 - d1;
      }
      // ---- Knete: Klumpen, Daumendellen ----
      const cl = p.clay, clS = layerSeed(p, 'clay', 808);
      const thumbList = cl && cl.thumbs > 0 ? randomDirs(Math.round(cl.thumbs), clS).map((d) => {
        const a = new THREE.Vector3(d[0], d[1], d[2]); const t1 = new THREE.Vector3(0.3, 1, 0.2).cross(a).normalize(); const t2 = a.clone().cross(t1);
        const ang = d[4] * Math.PI; const u = t1.clone().multiplyScalar(Math.cos(ang)).addScaledVector(t2, Math.sin(ang)), v = a.clone().cross(u);
        return { a, u, v, size: num(cl.thumbSize, 0.16) * (0.6 + 0.8 * d[3]) };
      }) : [];
      function clayAt(x, y, z) {
        if (!cl) return 0;
        let h = num(cl.lumps, 0) * fbm(x * num(cl.lumpScale, 1.3) + 5.1, y * num(cl.lumpScale, 1.3), z * num(cl.lumpScale, 1.3) - 3.3, 2, clS + 3);
        const dep = num(cl.thumbDepth, 0.014);
        for (const t of thumbList) {
          const dx = x - t.a.x, dy = y - t.a.y, dz = z - t.a.z;
          if (dx * t.a.x + dy * t.a.y + dz * t.a.z < -0.5) continue;
          const pu = (dx * t.u.x + dy * t.u.y + dz * t.u.z) / t.size, pv = (dx * t.v.x + dy * t.v.y + dz * t.v.z) / (t.size * 0.68);
          const d2 = pu * pu + pv * pv; if (d2 > 2.2) continue;
          h += d2 < 1 ? -dep * (1 - d2) * (1 - d2) : 0;
          h += dep * 0.35 * Math.exp(-(((Math.sqrt(d2) - 1.05) / 0.18) ** 2)); // aufgeschobener Rand
        }
        return h;
      }
      const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
      // Höhe (normiert) und Krater-Versatz für eine Richtung – dieselbe Rechnung für Ecken und Kristalle.
      function surfaceAt(x, y, z, rawV) {
        let h = (((rawV === undefined ? rawAt(x, y, z) : rawV) - mn) / span) * 2 - 1;
        if (T >= 2) { let t01 = (h + 1) / 2; t01 = Math.round(t01 * (T - 1)) / (T - 1); h = t01 * 2 - 1; }
        if (usePatchRaise) h += raise * patchAt(x, y, z).f;
        if (usePatRaise) h += pat.raise * (nPal > 1 ? bandOf(patternAt(x, y, z)) / (nPal - 1) : 0); // jede Farbe eine eigene Höhe: 3D-Rillen
        let wet = 0;
        if (sea !== null && h <= sea) { h = sea; wet = 1; }
        const c = craterList.length ? craterAt(x, y, z) : { h: 0, m: 0 };
        let ck = 0;
        if (cells.length && gDepth > 0 && !wet) {
          const e = crackAt(x, y, z);
          // Furche: tief in der Mitte, Platten wölben sich zur Mitte hin auf (Knete-Wülste)
          ck = -gDepth * (1 - sstep(0, gWidth * 1.7, e)) + gDepth * gBulge * sstep(gWidth, gWidth * 5, e);
        }
        return { h, wet, ch: c.h, cm: c.m, r: R * (1 + str * h + c.h + ck + (wet ? 0 : clayAt(x, y, z))) };
      }
      let H = new Float32Array(U), wet = new Uint8Array(U), CM = new Float32Array(U), RAD = new Float32Array(U);
      for (let u = 0; u < U; u++) {
        const s = surfaceAt(dirs[u * 3], dirs[u * 3 + 1], dirs[u * 3 + 2], raw[u]);
        H[u] = s.h; wet[u] = s.wet; CM[u] = s.cm; RAD[u] = s.r;
      }
      // Knete: Nachbarn je Ecke (für Glätten und weiche Farbübergänge)
      let NB = null;
      if (cl && (num(cl.soften, 0) > 0 || num(cl.softColor, 0) > 0)) {
        const sets = Array.from({ length: U }, () => new Set());
        for (let t = 0; t < nV / 3; t++) for (let j = 0; j < 3; j++) { const a = vid[t * 3 + j], b = vid[t * 3 + (j + 1) % 3]; sets[a].add(b); sets[b].add(a); }
        NB = sets.map((x) => Array.from(x));
      }
      // Knete: Form weich drücken (Kanten runden, Stufen zu Kissen), ohne die Großform zu ändern
      if (NB && num(cl.soften, 0) > 0) {
        const it = Math.round(clamp(cl.soften, 0, 8)); const tmpR = new Float32Array(U);
        for (let k = 0; k < it; k++) {
          for (let u = 0; u < U; u++) { if (wet[u]) { tmpR[u] = RAD[u]; continue; } let sm = 0; for (const n of NB[u]) sm += RAD[n]; tmpR[u] = RAD[u] * 0.4 + (sm / NB[u].length) * 0.6; }
          RAD.set(tmpR);
        }
      }

      // Zersplittert: Dreiecke gehören zu Stücken, die nach außen versetzt werden.
      const sh = p.shatter;
      const pieces = sh ? randomDirs(Math.round(clamp(num(sh.pieces, 9), 2, 60)), layerSeed(p, 'shatter', 505)) : [];
      const gap = sh ? num(sh.gap, 0.12) : 0;


      // ---- Knete: Rillen dunkler, Wölbungen heller (Hohlraum-Schatten pro Ecke) ----
      const cavMul = new Float32Array(U).fill(1);
      if (cl && num(cl.cavity, 0) > 0) {
        const sum = new Float32Array(U), cnt = new Float32Array(U);
        for (let t = 0; t < nV / 3; t++) for (let j = 0; j < 3; j++) { const a = vid[t * 3 + j], b = vid[t * 3 + (j + 1) % 3]; sum[a] += RAD[b]; cnt[a]++; sum[b] += RAD[a]; cnt[b]++; }
        const cv = new Float32Array(U); const abs = [];
        for (let u = 0; u < U; u++) { cv[u] = (sum[u] / cnt[u] - RAD[u]) / R; abs.push(Math.abs(cv[u])); }
        abs.sort((a, b) => a - b); const q = Math.max(1e-5, abs[Math.floor(abs.length * 0.95)]);
        const k = num(cl.cavity, 0.5);
        for (let u = 0; u < U; u++) { const c = clamp(cv[u] / q, -1, 1); cavMul[u] = c > 0 ? 1 - k * 0.5 * c : 1 - k * 0.15 * c; }
      }
      // Farbe
      const pal = p.color.palette.map(hexToColor);
      const nP = pal.length;
      // ---- Saubere Farbkanten: Dreiecke genau an der Farbgrenze teilen (statt Treppen) ----
      let SAMP = null, PARENT = null;
      if (p.shape.crisp) {
        const csK = layerSeed(p, 'color', 303), mode = p.color.mode;
        const crCol = !!(cr && cr.color);
        const keyAt = (x, y, z, s) => {
          if (sea !== null && s.wet) return -1;
          let k;
          if (mode === 'height' || mode === 'latitude') {
            let tt = mode === 'height' ? (sea !== null ? (s.h - sea) / Math.max(1e-6, 1 - sea) : (s.h + 1) / 2) : Math.abs(y);
            tt += p.color.noise * 0.25 * fbm(x * 4.1, y * 4.1, z * 4.1, 2, csK);
            k = Math.min(nP - 1, Math.max(0, Math.floor(tt * nP)));
          } else if (mode === 'swirl' || mode === 'bands') k = bandOf(patternAt(x, y, z));
          else { const pa = patchAt(x, y, z); k = pa.f >= 0.5 && nP > 1 ? 1 + Math.floor(patchList[pa.i].ci * (nP - 1)) : 0; }
          if (crCol && s.cm > 0.15) k = 1000;
          if (cells.length && crackAt(x, y, z) < gWidth * (gDepth > 0 ? 0.75 : 1)) k = 2000;
          return k;
        };
        const NH = Array.from(H), NW = Array.from(wet), NC = Array.from(CM), NR = Array.from(RAD), KEY = [];
        for (let u = 0; u < U; u++) KEY.push(keyAt(dirs[u * 3], dirs[u * 3 + 1], dirs[u * 3 + 2], { h: H[u], wet: wet[u], cm: CM[u] }));
        const addV = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; const sf = surfaceAt(x, y, z); dirs.push(x, y, z); NH.push(sf.h); NW.push(sf.wet); NC.push(sf.cm); NR.push(sf.r); KEY.push(keyAt(x, y, z, { h: sf.h, wet: sf.wet, cm: sf.cm })); return dirs.length / 3 - 1; };
        const edgeMap = new Map();
        // Punkt auf der Kante a-b, an dem die Farbe wechselt (Halbierungssuche).
        // Zwei Ecken: eine mit der Höhe der a-Seite, eine mit der der b-Seite -> saubere Stufenwand.
        const edgePt = (a, b) => {
          const key = a < b ? a + '_' + b : b + '_' + a; let e = edgeMap.get(key);
          if (!e) {
            let lo = 0, hi = 1; const ka = KEY[a];
            const at = (m) => { const x = dirs[a * 3] * (1 - m) + dirs[b * 3] * m, y = dirs[a * 3 + 1] * (1 - m) + dirs[b * 3 + 1] * m, z = dirs[a * 3 + 2] * (1 - m) + dirs[b * 3 + 2] * m; return [x, y, z]; };
            for (let i = 0; i < 10; i++) { const m = (lo + hi) / 2, q = at(m), l = Math.hypot(q[0], q[1], q[2]); const sf = surfaceAt(q[0] / l, q[1] / l, q[2] / l); if (keyAt(q[0] / l, q[1] / l, q[2] / l, sf) === ka) lo = m; else hi = m; }
            const mid = at((lo + hi) / 2), va = addV(mid[0], mid[1], mid[2]);
            const ql = at(lo), qh = at(hi); const ll = Math.hypot(...ql), lh = Math.hypot(...qh);
            const ra = surfaceAt(ql[0] / ll, ql[1] / ll, ql[2] / ll).r, rb = surfaceAt(qh[0] / lh, qh[1] / lh, qh[2] / lh).r;
            let vb = va;
            if (p.shape.crisp !== 'color' && Math.abs(ra - rb) > R * 0.002) { vb = addV(mid[0], mid[1], mid[2]); NR[vb] = rb; KEY[vb] = keyAt(qh[0] / lh, qh[1] / lh, qh[2] / lh, surfaceAt(qh[0] / lh, qh[1] / lh, qh[2] / lh)); }
            NR[va] = ra;
            e = { a, va, vb }; edgeMap.set(key, e);
          }
          return (side) => (side === e.a ? e.va : e.vb);
        };
        const out = [], samp = [], par = [];
        const push = (a, b, c, sv, t) => { out.push(a, b, c); samp.push(sv); par.push(t); };
        const P3 = (u) => [dirs[u * 3] * NR[u], dirs[u * 3 + 1] * NR[u], dirs[u * 3 + 2] * NR[u]];
        const wall = (p1, p2, q1, q2, hiSide, loSide, t) => { // p = obere Ecken, q = untere
          if (p1 === q1 && p2 === q2) return;
          const A = P3(p1), B = P3(p2), C = P3(q2);
          const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], wx = C[0] - A[0], wy = C[1] - A[1], wz = C[2] - A[2];
          const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
          const dx = dirs[loSide * 3] - dirs[hiSide * 3], dy = dirs[loSide * 3 + 1] - dirs[hiSide * 3 + 1], dz = dirs[loSide * 3 + 2] - dirs[hiSide * 3 + 2];
          if (nx * dx + ny * dy + nz * dz >= 0) { push(p1, p2, q2, hiSide, t); push(p1, q2, q1, hiSide, t); }
          else { push(p1, q2, p2, hiSide, t); push(p1, q1, q2, hiSide, t); }
        };
        for (let t = 0; t < nV / 3; t++) {
          const v = [vid[t * 3], vid[t * 3 + 1], vid[t * 3 + 2]], k = v.map((u) => KEY[u]);
          if (k[0] === k[1] && k[1] === k[2]) { push(v[0], v[1], v[2], -1, t); continue; }
          if (k[0] !== k[1] && k[1] !== k[2] && k[0] !== k[2]) {
            const P = edgePt(v[0], v[1]), Q = edgePt(v[1], v[2]), Rr = edgePt(v[2], v[0]);
            const M = addV(dirs[v[0] * 3] + dirs[v[1] * 3] + dirs[v[2] * 3], dirs[v[0] * 3 + 1] + dirs[v[1] * 3 + 1] + dirs[v[2] * 3 + 1], dirs[v[0] * 3 + 2] + dirs[v[1] * 3 + 2] + dirs[v[2] * 3 + 2]);
            push(v[0], P(v[0]), M, v[0], t); push(v[0], M, Rr(v[0]), v[0], t); push(P(v[1]), v[1], M, v[1], t); push(v[1], Q(v[1]), M, v[1], t); push(Q(v[2]), v[2], M, v[2], t); push(v[2], Rr(v[2]), M, v[2], t);
            // Lücken an den Stufen schließen: Dreieck zwischen den beiden Höhen jedes Kantenpunkts und der Mitte
            [[P, v[0], v[1]], [Q, v[1], v[2]], [Rr, v[2], v[0]]].forEach(([X, s1, s2]) => {
              const x1 = X(s1), x2 = X(s2); if (x1 === x2) return;
              const hi = NR[x1] >= NR[x2] ? [x1, s1, x2, s2] : [x2, s2, x1, s1];
              const A = P3(hi[0]), B = P3(hi[2]), C = P3(M);
              const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], wx = C[0] - A[0], wy = C[1] - A[1], wz = C[2] - A[2];
              const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
              const dx = dirs[hi[3] * 3] - dirs[hi[1] * 3], dy = dirs[hi[3] * 3 + 1] - dirs[hi[1] * 3 + 1], dz = dirs[hi[3] * 3 + 2] - dirs[hi[1] * 3 + 2];
              if (nx * dx + ny * dy + nz * dz >= 0) push(hi[0], hi[2], M, hi[1], t); else push(hi[0], M, hi[2], hi[1], t);
            });
            continue;
          }
          let r = k[0] === k[1] ? 0 : (k[1] === k[2] ? 1 : 2);
          const a = v[r], b = v[(r + 1) % 3], c = v[(r + 2) % 3];
          const P = edgePt(b, c), Q = edgePt(c, a);
          push(a, b, P(b), a, t); push(a, P(b), Q(a), a, t); push(P(c), c, Q(c), c, t);
          // Stufenwand zwischen der ab-Seite und c
          const hiAB = NR[P(b)] >= NR[P(c)];
          if (hiAB) wall(P(b), Q(a), P(c), Q(c), a, c, t); else wall(P(c), Q(c), P(b), Q(a), c, a, t);
        }
        U = dirs.length / 3; nV = out.length; vid = Int32Array.from(out);
        H = Float32Array.from(NH); wet = Uint8Array.from(NW); CM = Float32Array.from(NC); RAD = Float32Array.from(NR);
        SAMP = Int32Array.from(samp); PARENT = Int32Array.from(par);
      }
      const seaCol = hexToColor(p.color.sea);
      const craterCol = cr && cr.color ? hexToColor(cr.color) : null;
      const glowCol = gl ? hexToColor(gl.color || '#ff6a2a') : null;
      const cs = layerSeed(p, 'color', 303);
      const jr = p.color.jitter, cn = p.color.noise, hs = p.color.heightShade;
      const tmp = new THREE.Color();
      const nTri = nV / 3;

      const triPos = new Float32Array(nV * 3);
      const triCol = new Float32Array(nV * 3);
      const triNrm = p.shape.smooth > 0 && !sh ? new Float32Array(nV * 3) : null;
      const isGlow = new Uint8Array(nTri);

      for (let t = 0; t < nTri; t++) {
        const a = vid[t * 3], b = vid[t * 3 + 1], c = vid[t * 3 + 2];
        let cx = dirs[a * 3] + dirs[b * 3] + dirs[c * 3];
        let cy = dirs[a * 3 + 1] + dirs[b * 3 + 1] + dirs[c * 3 + 1];
        let cz = dirs[a * 3 + 2] + dirs[b * 3 + 2] + dirs[c * 3 + 2];
        const cl = Math.hypot(cx, cy, cz) || 1; cx /= cl; cy /= cl; cz /= cl;
        if (SAMP && SAMP[t] >= 0) { const sv = SAMP[t]; const ex = dirs[a * 3] + dirs[b * 3] + dirs[c * 3], ey = dirs[a * 3 + 1] + dirs[b * 3 + 1] + dirs[c * 3 + 1], ez = dirs[a * 3 + 2] + dirs[b * 3 + 2] + dirs[c * 3 + 2]; cx = dirs[sv * 3] * 0.95 + ex / 3 * 0.05; cy = dirs[sv * 3 + 1] * 0.95 + ey / 3 * 0.05; cz = dirs[sv * 3 + 2] * 0.95 + ez / 3 * 0.05; const l2 = Math.hypot(cx, cy, cz); cx /= l2; cy /= l2; cz /= l2; }
        const hC = (H[a] + H[b] + H[c]) / 3;
        const isSea = sea !== null && wet[a] && wet[b] && wet[c];
        const mode = p.color.mode;

        if (isSea) {
          tmp.copy(seaCol);
        } else if (mode === 'height' || mode === 'latitude') {
          let tt;
          if (mode === 'height') tt = sea !== null ? (hC - sea) / Math.max(1e-6, 1 - sea) : (hC + 1) / 2;
          else tt = Math.abs(cy);
          tt += cn * 0.25 * fbm(cx * 4.1, cy * 4.1, cz * 4.1, 2, cs);
          tmp.copy(pal[Math.min(nP - 1, Math.max(0, Math.floor(tt * nP)))]);
        } else if (mode === 'swirl' || mode === 'bands') {
          tmp.copy(pal[bandOf(patternAt(cx, cy, cz))]);
        } else {
          const pa = patchAt(cx, cy, cz);
          tmp.copy(pal[0]);
          if (pa.f > 0 && nP > 1) tmp.lerp(pal[1 + Math.floor(patchList[pa.i].ci * (nP - 1))], pa.f);
        }

        // Kraterboden einfärben
        const cmC = (CM[a] + CM[b] + CM[c]) / 3;
        if (cmC > 0.15 && !isSea) {
          if (craterCol) tmp.lerp(craterCol, clamp(cmC * 1.3, 0, 1));
          else tmp.multiplyScalar(1 - 0.25 * cmC);
        }

        // Leuchtrisse: Glut nur am Boden der Furche, Wände dunkel-glühend
        if (cells.length && !isSea) {
          const e = crackAt(cx, cy, cz);
          if (e < gWidth * (gDepth > 0 ? 0.75 : 1)) { isGlow[t] = 1; tmp.copy(glowCol); }
          else if (gDepth > 0 && e < gWidth * 1.8) tmp.lerp(glowCol, 0.35).multiplyScalar(0.45);
        }

        let k = 1;
        if (!isSea && !isGlow[t]) k *= 1 + hs * 0.35 * hC;
        if (jr > 0 && !isGlow[t]) k *= 1 + (hash3(PARENT ? PARENT[t] : t, PARENT ? 999 : nTri, 7, cs) * 2 - 1) * jr * (isSea ? 0.5 : 1);
        const rr = clamp(tmp.r * k, 0, 1), gg = clamp(tmp.g * k, 0, 1), bb = clamp(tmp.b * k, 0, 1);

        // Splitter-Versatz
        let ox = 0, oy = 0, oz = 0;
        if (pieces.length) {
          let best = Infinity, bp = null;
          for (const pc of pieces) { const d = angle(cx, cy, cz, pc); if (d < best) { best = d; bp = pc; } }
          ox = bp[0] * gap * R; oy = bp[1] * gap * R; oz = bp[2] * gap * R;
        }

        const vs = [a, b, c];
        for (let j = 0; j < 3; j++) {
          const u = vs[j], o = (t * 3 + j) * 3;
          triPos[o] = dirs[u * 3] * RAD[u] + ox;
          triPos[o + 1] = dirs[u * 3 + 1] * RAD[u] * flat + oy;
          triPos[o + 2] = dirs[u * 3 + 2] * RAD[u] + oz;
          const cm_ = isGlow[t] || u >= cavMul.length ? 1 : cavMul[u]; triCol[o] = rr * cm_; triCol[o + 1] = gg * cm_; triCol[o + 2] = bb * cm_;
        }
      }

      // Knete: Farbgrenzen weich verstreichen (Ecken mischen mit den Nachbarflächen)
      if (NB && num(cl.softColor, 0) > 0) {
        const acc = new Float32Array(U * 3), cnt = new Float32Array(U), k = clamp(cl.softColor, 0, 1);
        for (let t = 0; t < nTri; t++) { if (isGlow[t]) continue; for (let j = 0; j < 3; j++) { const u = vid[t * 3 + j], o = (t * 3 + j) * 3; acc[u * 3] += triCol[o]; acc[u * 3 + 1] += triCol[o + 1]; acc[u * 3 + 2] += triCol[o + 2]; cnt[u]++; } }
        for (let t = 0; t < nTri; t++) { if (isGlow[t]) continue; for (let j = 0; j < 3; j++) { const u = vid[t * 3 + j], o = (t * 3 + j) * 3; for (let c = 0; c < 3; c++) triCol[o + c] = triCol[o + c] * (1 - k) + acc[u * 3 + c] / cnt[u] * k; } }
      }
      // Weiche Facetten: Flächennormale mit gemittelter Eckennormale mischen.
      if (triNrm) {
        const acc = new Float32Array(U * 3);
        const fn = new Float32Array(nTri * 3);
        const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
        for (let t = 0; t < nTri; t++) {
          A.fromArray(triPos, t * 9); B.fromArray(triPos, t * 9 + 3); C.fromArray(triPos, t * 9 + 6);
          B.sub(A); C.sub(A); B.cross(C).normalize();
          fn[t * 3] = B.x; fn[t * 3 + 1] = B.y; fn[t * 3 + 2] = B.z;
          for (let j = 0; j < 3; j++) { const u = vid[t * 3 + j]; acc[u * 3] += B.x; acc[u * 3 + 1] += B.y; acc[u * 3 + 2] += B.z; }
        }
        const sm = p.shape.smooth;
        for (let t = 0; t < nTri; t++) for (let j = 0; j < 3; j++) {
          const u = vid[t * 3 + j], o = (t * 3 + j) * 3;
          const l = Math.hypot(acc[u * 3], acc[u * 3 + 1], acc[u * 3 + 2]) || 1;
          let x = fn[t * 3] * (1 - sm) + acc[u * 3] / l * sm, y = fn[t * 3 + 1] * (1 - sm) + acc[u * 3 + 1] / l * sm, z = fn[t * 3 + 2] * (1 - sm) + acc[u * 3 + 2] / l * sm;
          const m = Math.hypot(x, y, z) || 1; triNrm[o] = x / m; triNrm[o + 1] = y / m; triNrm[o + 2] = z / m;
        }
      }

      // Geometrie: normale Dreiecke zuerst, Leuchtdreiecke dahinter (zweites Material).
      const order = [];
      for (let t = 0; t < nTri; t++) if (!isGlow[t]) order.push(t);
      const nNormal = order.length;
      for (let t = 0; t < nTri; t++) if (isGlow[t]) order.push(t);
      const pos = new Float32Array(nV * 3), col = new Float32Array(nV * 3), nrm = triNrm ? new Float32Array(nV * 3) : null;
      order.forEach((t, i) => {
        pos.set(triPos.subarray(t * 9, t * 9 + 9), i * 9);
        col.set(triCol.subarray(t * 9, t * 9 + 9), i * 9);
        if (nrm) nrm.set(triNrm.subarray(t * 9, t * 9 + 9), i * 9);
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      if (nrm) geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
      else geo.computeVertexNormals();
      geo.computeBoundingSphere();
      geo.addGroup(0, nNormal * 3, 0);
      if (nTri > nNormal) geo.addGroup(nNormal * 3, (nTri - nNormal) * 3, 1);

      const flatShading = !nrm;
      const side = sh ? THREE.DoubleSide : THREE.FrontSide;
      const gloss = p.shape.gloss;
      // Glanz (Knete): Klarlack-Schicht gibt den weichen Glanzpunkt oben links.
      const mats = [gloss > 0
        ? new THREE.MeshPhysicalMaterial({ vertexColors: true, flatShading, roughness: 0.9 - 0.45 * gloss, metalness: 0, side, clearcoat: gloss, clearcoatRoughness: 0.45 - 0.2 * gloss })
        : new THREE.MeshStandardMaterial({ vertexColors: true, flatShading, roughness: 0.92 - 0.35 * (cl ? num(cl.sheen, 0) : 0), metalness: 0, side })];
      if (cl && num(cl.grain, 0) > 0) clayGrain(mats[0], num(cl.grain, 0.5), num(cl.grainScale, 9) / R, num(cl.smear, 0.5), clS);
      else if (cl && num(cl.wax, 0) > 0) { const w = num(cl.wax, 0); mats[0].onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor * ' + w.toFixed(3) + ';'); }; mats[0].customProgramCacheKey = () => 'wax' + w; }
      if (gl) mats.push(new THREE.MeshStandardMaterial({ vertexColors: true, flatShading, roughness: 0.6, metalness: 0, side, emissive: glowCol, emissiveIntensity: num(gl.strength, 1.4) }));
      const surface = new THREE.Mesh(geo, mats.length > 1 ? mats : mats[0]);
      surface.name = 'surface';

      const group = new THREE.Group();
      group.name = p.name;
      group.add(surface);
      let triangles = nTri;
      const moving = [];

      // Kern im zersplitterten Planeten
      if (sh) {
        const coreCol = hexToColor(sh.core || '#ffb347');
        const core = new THREE.Mesh(new THREE.IcosahedronGeometry(R * num(sh.coreSize, 0.55), 2),
          new THREE.MeshStandardMaterial({ color: coreCol, emissive: coreCol, emissiveIntensity: num(sh.coreGlow, 1.6), flatShading: true, roughness: 0.5 }));
        core.name = 'core'; group.add(core); triangles += 320;
      }

      // Kristalle / Stacheln
      const sp = p.spikes;
      if (sp && num(sp.count, 0) > 0) {
        const r = rng(layerSeed(p, 'spikes', 808));
        const len = range(sp.length, [0.12, 0.3]), w = num(sp.width, 0.05);
        const base = hexToColor(sp.color || '#ff3d7f');
        const parts = [];
        const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), dv = new THREE.Vector3(), m4 = new THREE.Matrix4();
        let tries = 0, placed = 0;
        const nCl = Math.round(clamp(num(sp.clusters, 0), 0, 50));
        const clusters = nCl ? randomDirs(nCl, layerSeed(p, 'spikes', 818)) : [];
        const spread = num(sp.spread, 0.35), fan = num(sp.fan, 0.8);
        const want = Math.round(clamp(num(sp.count, 0), 0, 2000));
        while (placed < want && tries < want * 30) {
          tries++;
          let x, y, zz, cl = null, cd = 0;
          if (clusters.length) {
            cl = clusters[Math.floor(r() * clusters.length)];
            const tx = r() * 2 - 1, ty = r() * 2 - 1, tz = r() * 2 - 1, rr = spread * Math.sqrt(r());
            x = cl[0] + tx * rr; y = cl[1] + ty * rr; zz = cl[2] + tz * rr;
            const l = Math.hypot(x, y, zz) || 1; x /= l; y /= l; zz /= l;
            cd = angle(x, y, zz, cl) / Math.max(1e-3, spread);
          } else {
            const z = r() * 2 - 1, phi = r() * Math.PI * 2, qq = Math.sqrt(1 - z * z);
            x = qq * Math.cos(phi); y = z; zz = qq * Math.sin(phi);
          }
          if (sp.where === 'patches' && patchAt(x, y, zz).f < 0.5) continue;
          if (sp.where === 'band' && Math.abs(y) > num(sp.band, 0.25)) continue;
          const s = surfaceAt(x, y, zz);
          if (s.wet) continue;
          let L = R * (len[0] + (len[1] - len[0]) * r());
          if (cl) L *= 1 - 0.65 * Math.min(1, cd); // in der Mitte des Clusters am längsten
          const g = new THREE.ConeGeometry(R * w * (0.6 + 0.6 * r()), L, 4 + Math.floor(r() * 2), 1).toNonIndexed();
          dv.set(x, y * flat, zz).normalize();
          // leichte Neigung
          if (cl) { dv.x += (x - cl[0]) * fan * 2; dv.y += (y - cl[1]) * fan * 2; dv.z += (zz - cl[2]) * fan * 2; } // Fächer nach außen
          dv.x += (r() - 0.5) * 0.35; dv.y += (r() - 0.5) * 0.35; dv.z += (r() - 0.5) * 0.35; dv.normalize();
          q.setFromUnitVectors(up, dv);
          m4.compose(new THREE.Vector3(x * s.r, y * s.r * flat, zz * s.r).addScaledVector(dv, L * 0.42), q, new THREE.Vector3(1, 1, 1));
          g.applyMatrix4(m4);
          const n = g.attributes.position.count, cc = new Float32Array(n * 3);
          const k = 0.8 + r() * 0.4;
          for (let i = 0; i < n; i++) { cc[i * 3] = clamp(base.r * k, 0, 1); cc[i * 3 + 1] = clamp(base.g * k, 0, 1); cc[i * 3 + 2] = clamp(base.b * k, 0, 1); }
          g.setAttribute('color', new THREE.BufferAttribute(cc, 3));
          g.deleteAttribute('uv'); g.deleteAttribute('normal');
          parts.push(g); placed++;
        }
        if (parts.length) {
          const mg = mergeGeos(parts);
          mg.computeVertexNormals();
          const glowK = num(sp.glow, 0);
          const mesh = new THREE.Mesh(mg, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.4, metalness: 0.1, emissive: base, emissiveIntensity: glowK }));
          mesh.name = 'spikes'; group.add(mesh); triangles += mg.attributes.position.count / 3;
        }
      }

      // Ringe
      p.rings.forEach((ring, i) => {
        const m = buildRing(ring, R, layerSeed(p, 'rings', 909 + i));
        group.add(m); triangles += m.userData.triangles;
      });

      // Monde: jeder Mond ist ein kleiner eigener Planet.
      p.moons.forEach((mo, i) => {
        const ms = layerSeed(p, 'moons', 1001 + i * 17);
        const mr = rng(ms);
        const c1 = mo.color || '#b9b4c9';
        const mj = mo.planet || {
          seed: ms, shape: { radius: R * num(mo.size, 0.14), detail: Math.round(num(mo.detail, 2)) },
          relief: { strength: 0.18, scale: 1.6 }, color: { palette: [c1, shade(c1, 0.82), shade(c1, 1.12)], mode: 'height', jitter: 0.08, heightShade: 0.6 },
          patches: { count: 0 }
        };
        const mg = buildPlanet(mj);
        const pivot = new THREE.Group();
        pivot.rotation.set(num(mo.incline, (mr() - 0.5) * 0.8), mr() * Math.PI * 2, 0);
        mg.position.set(R * num(mo.distance, 1.8), 0, 0);
        pivot.add(mg); group.add(pivot);
        pivot.name = 'moon' + i;
        moving.push({ obj: pivot, speed: num(mo.speed, 0.4), phase: num(mo.phase, mr() * Math.PI * 2) });
        triangles += mg.userData.triangles;
      });

      // Trümmer: kleine Brocken im Kreis
      const db = p.debris;
      if (db && num(db.count, 0) > 0) {
        const r = rng(layerSeed(p, 'debris', 1201));
        const parts = [];
        const sz = range(db.size, [0.02, 0.05]), dist = range(db.distance, [1.3, 1.7]);
        const base = hexToColor(db.color || '#a59cb8');
        const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
        for (let i = 0; i < Math.round(clamp(num(db.count, 0), 0, 600)); i++) {
          const g = (r() < 0.5 ? new THREE.TetrahedronGeometry(1, 0) : new THREE.OctahedronGeometry(1, 0)); // schon nicht indiziert
          const s = R * (sz[0] + (sz[1] - sz[0]) * r());
          const a = r() * Math.PI * 2, d = R * (dist[0] + (dist[1] - dist[0]) * r());
          e.set(r() * 6, r() * 6, r() * 6); q.setFromEuler(e);
          m4.compose(new THREE.Vector3(Math.cos(a) * d, (r() - 0.5) * R * num(db.spread, 0.15), Math.sin(a) * d), q, new THREE.Vector3(s, s * (0.6 + r() * 0.6), s));
          g.applyMatrix4(m4);
          const n = g.attributes.position.count, cc = new Float32Array(n * 3), k = 0.75 + r() * 0.5;
          for (let j = 0; j < n; j++) { cc[j * 3] = clamp(base.r * k, 0, 1); cc[j * 3 + 1] = clamp(base.g * k, 0, 1); cc[j * 3 + 2] = clamp(base.b * k, 0, 1); }
          g.setAttribute('color', new THREE.BufferAttribute(cc, 3));
          g.deleteAttribute('normal'); if (g.attributes.uv) g.deleteAttribute('uv');
          parts.push(g);
        }
        const mg = mergeGeos(parts); mg.computeVertexNormals();
        const mesh = new THREE.Mesh(mg, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9 }));
        const pivot = new THREE.Group(); pivot.rotation.set(num(db.tilt, 0.3), 0, num(db.tiltZ, 0.15)); pivot.add(mesh);
        pivot.name = 'debris'; group.add(pivot);
        moving.push({ obj: mesh, speed: num(db.speed, 0.12), phase: 0 });
        triangles += mg.attributes.position.count / 3;
      }

      // Atmosphäre: Leuchtsaum, auf der Lichtseite stärker.
      const at = p.atmosphere;
      if (at) {
        const m = buildAtmosphere(at, R * (1 + str));
        group.add(m);
      }

      group.userData = { planet: p, triangles, radius: R, maxRadius: R * (1 + str), spin: p.motion.spin, moving };
      return group;
    }

    // ======================================================================
    // Sonne und Schwarzes Loch (extrem seltene Drops, Nicolas 01.12.2026)
    // Gleiche Regeln wie beim Planeten: reine Funktion des JSON, Bewegung nur über updatePlanet(group, t).
    // ======================================================================
    const SUN_DEFAULTS = {
      colors: ['#fff6c8', '#ffc23a', '#ff6a1a'],   // hell -> dunkel über die Oberfläche
      surface: 1.6,        // Körnung der Oberfläche
      spots: 0.25,         // dunkle Flecken
      corona: 1,           // Größe des Strahlenkranzes
      coronaColor: '#ffb347', coronaStrength: 1,
      flares: 5, flareSize: 1, flareColor: '#ff8a3d',  // Protuberanzen (Bögen)
      rays: 0, rayLength: 0.5, rayColor: '#ffd27a',    // Strahlen-Zacken
      pulse: 0.5, seed: null
    };
    const HOLE_DEFAULTS = {
      size: 0.42,                  // Ereignishorizont (Anteil vom Radius)
      disk: [0.62, 2.4],           // Akkretionsscheibe innen/außen (Anteil vom Radius)
      colors: ['#fff4d6', '#ffb347', '#ff5a1f', '#6a1a8a'],  // innen -> außen
      tilt: 0.18, speed: 0.6,
      ring: 1, ringColor: '#fff1d0',     // Photonenring
      lens: 0.8,                         // gebogenes Scheibenbild um den Horizont
      jets: 0, jetLength: 2.2, jetColor: '#8fd3ff',
      dust: 250,                         // einströmender Staub
      glow: 0.6, seed: null
    };

    // Weiche Punkt- und Ring-Texturen ohne DOM (läuft auch im Spiel-Server / Node)
    const texCache = {};
    function radialTex(kind) {
      if (texCache[kind]) return texCache[kind];
      const N = 128, d = new Uint8Array(N * N * 4);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const r = Math.hypot(x + 0.5 - N / 2, y + 0.5 - N / 2) / (N / 2);
        let a;
        if (kind === 'ring') a = Math.exp(-Math.pow((r - 0.62) / 0.035, 2)) + 0.25 * Math.exp(-Math.pow((r - 0.62) / 0.12, 2));
        else if (kind === 'lens') a = Math.exp(-Math.pow((r - 0.6) / 0.16, 2));
        else a = Math.pow(Math.max(0, 1 - r), 2.2);
        const v = Math.round(clamp(a, 0, 1) * 255), i = (y * N + x) * 4;
        d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = v;
      }
      const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.needsUpdate = true; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter;
      return (texCache[kind] = t);
    }
    function glowSprite(kind, color, size, opacity) {
      const m = new THREE.SpriteMaterial({ map: radialTex(kind), color: hexToColor(color), transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
      const s = new THREE.Sprite(m); s.scale.set(size, size, 1); s.userData.glow = true; return s;
    }
    // Farbe entlang eines Verlaufs (0..1)
    function gradient(cols, t) {
      const c = cols.map(hexToColor), x = clamp(t, 0, 1) * (c.length - 1), i = Math.min(c.length - 2, Math.floor(x));
      return c[i].clone().lerp(c[i + 1], x - i);
    }
    // Monde, Trümmer und Ringe eines Planeten-JSON ohne den Planetenkörper (für Sonne und Schwarzes Loch)
    function buildExtras(p, R, group, moving) {
      if (!p.moons.length && !p.debris && !p.rings.length) return 0;
      const shell = buildPlanet({ seed: p.seed, shape: { radius: R, detail: 1 }, patches: { count: 0 }, moons: p.moons, debris: p.debris, rings: p.rings });
      let tri = 0;
      shell.children.slice().forEach((ch) => {
        if (/^moon/.test(ch.name) || ch.name === 'debris' || ch.name === 'ring') { group.add(ch); }
      });
      (shell.userData.moving || []).forEach((m) => moving.push(m));
      tri = shell.userData.triangles;
      return tri;
    }
    // Leuchtender Lehm: beleuchtet wie Knete, aber die Vertex-Farbe glüht zusätzlich selbst
    function glowClay(intensity, diffuse) {
      // diffuse < 1: Licht formt nur noch die Facetten, die Farbe kommt aus dem Leuchten (sonst brennt die Sonne weiß aus)
      const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(diffuse == null ? 1 : diffuse), vertexColors: true, flatShading: true, roughness: 0.9, metalness: 0, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: intensity });
      m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = emissive * vColor;'); };
      m.customProgramCacheKey = () => 'glowClay';
      return m;
    }

    function buildSun(p) {
      const S = p.sun, R = p.shape.radius, r = rng(layerSeed(p, 'sun', 3301));
      const group = new THREE.Group(); group.name = p.name;
      const moving = [], anim = [];
      // Kern: Facetten-Kugel mit leichter Körnung, Farbe nach Rauschen über den Verlauf
      const geo = new THREE.IcosahedronGeometry(1, 20), pos = geo.attributes.position, n = pos.count;
      const col = new Float32Array(n * 3), s0 = layerSeed(p, 'sun', 3302), v = new THREE.Vector3();
      for (let f = 0; f < n; f += 3) {
        // Mittelpunkt des Dreiecks für die Farbe -> sichtbare Facetten
        v.set(0, 0, 0); for (let k = 0; k < 3; k++) v.add(new THREE.Vector3().fromBufferAttribute(pos, f + k)); v.normalize();
        const g = fbm(v.x * S.surface, v.y * S.surface, v.z * S.surface, 3, s0);
        const spot = fbm(v.x * 2.2 + 9, v.y * 2.2, v.z * 2.2, 2, s0 + 7);
        let c = gradient(S.colors, clamp(0.15 + g * 0.9 + (r() - 0.5) * 0.08, 0, 1));
        if (spot > 1 - S.spots * 0.55) c = c.clone().multiplyScalar(0.35);
        for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (f + k) * 3);
      }
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(pos, i); const l = v.length(); v.normalize();
        const h = 1 + 0.025 * (fbm(v.x * 3.5, v.y * 3.5, v.z * 3.5, 2, s0 + 3) - 0.5);
        pos.setXYZ(i, v.x * R * h, v.y * R * h, v.z * R * h);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.deleteAttribute('uv'); geo.computeVertexNormals();
      const core = new THREE.Mesh(geo, glowClay(0.9, 0.16)); core.name = 'surface'; group.add(core);
      let triangles = n / 3;
      // Korona: drei weiche Lichtkränze
      const cs = S.corona, ck = S.coronaStrength;
      const coronas = [glowSprite('dot', S.colors[0], R * 2.7 * cs, 0.85 * ck), glowSprite('dot', S.coronaColor, R * 4.2 * cs, 0.55 * ck), glowSprite('dot', S.coronaColor, R * 7 * cs, 0.22 * ck)];
      coronas.forEach((s) => { s.name = 'corona'; group.add(s); });
      anim.push((t) => { coronas.forEach((s, i) => { const k = 1 + S.pulse * 0.05 * Math.sin(t * (0.9 + i * 0.37) + i); const b = R * [2.7, 4.2, 7][i] * cs * k; s.scale.set(b, b, 1); }); });
      // Protuberanzen: leuchtende Lehm-Bögen
      const fl = Math.round(clamp(S.flares, 0, 16));
      if (fl) {
        const parts = [], fc = hexToColor(S.flareColor);
        const dirs = evenDirs(fl, layerSeed(p, 'sun', 3303));
        for (let i = 0; i < fl; i++) {
          const d = new THREE.Vector3(dirs[i][0], dirs[i][1], dirs[i][2]);
          const t1 = new THREE.Vector3().crossVectors(d, Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize().applyAxisAngle(d, r() * Math.PI * 2);
          const span = (0.18 + r() * 0.22) * S.flareSize, hgt = R * (0.35 + r() * 0.55) * S.flareSize;
          const a = d.clone().applyAxisAngle(t1.clone().cross(d).normalize(), span).multiplyScalar(R * 0.97);
          const b = d.clone().applyAxisAngle(t1.clone().cross(d).normalize(), -span).multiplyScalar(R * 0.97);
          const c = d.clone().multiplyScalar(R + hgt * 1.6);
          const tube = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, c, b), 14, R * 0.028 * S.flareSize * (0.7 + r() * 0.6), 5, false);
          const tn = tube.toNonIndexed(); tube.dispose();
          const cc = new Float32Array(tn.attributes.position.count * 3), k = 0.8 + r() * 0.4;
          for (let j = 0; j < cc.length; j += 3) cc.set([fc.r * k, fc.g * k, fc.b * k], j);
          tn.setAttribute('color', new THREE.BufferAttribute(cc, 3)); tn.deleteAttribute('uv'); tn.deleteAttribute('normal');
          parts.push(tn);
        }
        const mg = mergeGeos(parts); mg.computeVertexNormals();
        const flares = new THREE.Mesh(mg, glowClay(1, 0.2)); flares.name = 'flares'; group.add(flares); triangles += mg.attributes.position.count / 3;
        anim.push((t) => { const k = 1 + S.pulse * 0.035 * Math.sin(t * 1.3); flares.scale.setScalar(k); });
      }
      // Strahlen: leuchtende Zacken
      const nr = Math.round(clamp(S.rays, 0, 60));
      if (nr) {
        const parts = [], rc = hexToColor(S.rayColor), dirs = evenDirs(nr, layerSeed(p, 'sun', 3304)), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
        for (let i = 0; i < nr; i++) {
          const d = new THREE.Vector3(dirs[i][0], dirs[i][1], dirs[i][2]), L = R * S.rayLength * (0.6 + r() * 0.8);
          const g = new THREE.ConeGeometry(R * 0.07, L, 5, 1); q.setFromUnitVectors(up, d);
          m4.compose(d.clone().multiplyScalar(R * 0.96 + L / 2), q, new THREE.Vector3(1, 1, 1)); g.applyMatrix4(m4);
          const gn = g.toNonIndexed(); g.dispose();
          const cc = new Float32Array(gn.attributes.position.count * 3); for (let j = 0; j < cc.length; j += 3) cc.set([rc.r, rc.g, rc.b], j);
          gn.setAttribute('color', new THREE.BufferAttribute(cc, 3)); gn.deleteAttribute('uv'); gn.deleteAttribute('normal'); parts.push(gn);
        }
        const mg = mergeGeos(parts); mg.computeVertexNormals();
        const rays = new THREE.Mesh(mg, glowClay(0.95, 0.2)); rays.name = 'rays'; group.add(rays); triangles += mg.attributes.position.count / 3;
        anim.push((t) => { rays.rotation.y = t * 0.05; const k = 1 + S.pulse * 0.06 * Math.sin(t * 2.1); rays.scale.setScalar(k); });
      }
      triangles += buildExtras(p, R, group, moving);
      group.userData = { planet: p, triangles, radius: R, maxRadius: R * (1 + 0.6 * S.flareSize * (fl ? 1 : 0) + (nr ? S.rayLength * 1.2 : 0)), spin: p.motion.spin, moving, anim };
      return group;
    }

    function buildHole(p) {
      const H = p.hole, R = p.shape.radius, r = rng(layerSeed(p, 'hole', 4401));
      const group = new THREE.Group(); group.name = p.name;
      const moving = [], anim = [];
      const Rh = R * H.size, din = R * Math.max(H.size * 1.15, H.disk[0]), dout = R * Math.max(H.disk[1], H.disk[0] + 0.2);
      // Ereignishorizont: tiefschwarz, verdeckt alles dahinter
      const hor = new THREE.Mesh(new THREE.IcosahedronGeometry(Rh, 6), new THREE.MeshBasicMaterial({ color: '#000000' }));
      hor.name = 'surface'; group.add(hor);
      let triangles = 20 * 49;
      // Neigung der Scheibe
      const tiltG = new THREE.Group(); tiltG.rotation.set(H.tilt, 0, H.tilt * 0.35); group.add(tiltG);
      // Akkretionsscheibe: Facetten-Ring, innen heiß, außen dunkel, mit Schlieren
      const seg = 72, rings = 7, geo = new THREE.RingGeometry(din, dout, seg, rings).toNonIndexed();
      const pos = geo.attributes.position, n = pos.count, col = new Float32Array(n * 3), s0 = layerSeed(p, 'hole', 4402), v = new THREE.Vector3();
      for (let f = 0; f < n; f += 3) {
        v.set(0, 0, 0); for (let k = 0; k < 3; k++) v.add(new THREE.Vector3().fromBufferAttribute(pos, f + k)); v.multiplyScalar(1 / 3);
        const rr = (v.length() - din) / (dout - din), ang = Math.atan2(v.y, v.x);
        const streak = fbm(Math.cos(ang) * 2.5 + rr * 6, Math.sin(ang) * 2.5, rr * 3, 3, s0);
        const c = gradient(H.colors, clamp(Math.pow(rr, 0.8) + (streak - 0.5) * 0.35, 0, 1)).multiplyScalar(clamp(0.95 - rr * 0.5 + (streak - 0.5) * 0.6, 0.15, 1.2));
        for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (f + k) * 3);
      }
      // leichte Dicke: Facetten heben sich wellig an
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i); const w = (fbm(v.x * 0.4, v.y * 0.4, 1, 2, s0 + 5) - 0.5) * R * 0.08; pos.setZ(i, w); }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.deleteAttribute('uv'); geo.deleteAttribute('normal');
      const disk = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      disk.rotation.x = -Math.PI / 2; disk.name = 'disk';
      const spinG = new THREE.Group(); spinG.add(disk); tiltG.add(spinG); triangles += n / 3;
      anim.push((t) => { spinG.rotation.y = -t * H.speed; });
      // Photonenring und gebogenes Scheibenbild (immer zur Kamera gedreht)
      const mid = gradient(H.colors, 0.25);
      if (H.lens > 0) { const s = glowSprite('lens', '#' + mid.getHexString(), Rh * 2 / 0.6 * 1.55, 0.9 * H.lens); s.name = 'lens'; group.add(s); }
      if (H.ring > 0) { const s = glowSprite('ring', H.ringColor, Rh * 2 / 0.62 * 1.08, 1.0 * H.ring); s.name = 'photonring'; group.add(s);
        anim.push((t) => { s.material.opacity = H.ring * (0.85 + 0.15 * Math.sin(t * 1.7)); }); }
      if (H.glow > 0) { const s = glowSprite('dot', '#' + gradient(H.colors, 0.45).getHexString(), dout * 2.6, 0.35 * H.glow); s.name = 'halo'; group.add(s); }
      // Jets entlang der Achse
      if (H.jets > 0) {
        const jc = hexToColor(H.jetColor), L = R * H.jetLength;
        [-1, 1].forEach((side) => {
          const g = new THREE.ConeGeometry(R * 0.16, L, 8, 6, true).toNonIndexed(); const pp = g.attributes.position, cc = new Float32Array(pp.count * 3);
          for (let i = 0; i < pp.count; i++) { const k = Math.pow(clamp(0.5 + pp.getY(i) / L, 0, 1), 1.6); cc.set([jc.r * k, jc.g * k, jc.b * k], i * 3); }
          g.setAttribute('color', new THREE.BufferAttribute(cc, 3));
          const jet = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: H.jets, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
          jet.position.y = side * (Rh * 0.9 + L / 2); if (side > 0) jet.rotation.x = Math.PI; jet.name = 'jet'; tiltG.add(jet);
          anim.push((t) => { jet.scale.set(1 + 0.12 * Math.sin(t * 5 + side), 1, 1 + 0.12 * Math.sin(t * 5 + side)); });
        });
      }
      // Einströmender Staub: Spiralen nach innen (reine Funktion der Zeit)
      const nd = Math.round(clamp(H.dust, 0, 1500));
      if (nd) {
        const P = new Float32Array(nd * 3), C = new Float32Array(nd * 3), prm = [];
        for (let i = 0; i < nd; i++) { prm.push([r() * Math.PI * 2, r(), 0.05 + r() * 0.08, (r() - 0.5) * R * 0.15]); const c = gradient(H.colors, 0.1 + r() * 0.6); C.set([c.r, c.g, c.b], i * 3); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
        const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: R * 0.06, map: radialTex('dot'), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        pts.frustumCulled = false; pts.name = 'dust'; tiltG.add(pts);
        anim.push((t) => {
          for (let i = 0; i < nd; i++) { const [a0, ph, sp, y] = prm[i]; const k = (ph + t * sp * H.speed) % 1; const rad = dout * 1.15 - (dout * 1.15 - Rh * 1.05) * k * k;
            const a = a0 - t * H.speed * 2.2 * Math.pow(din / rad, 1.5) - k * 6; P[i * 3] = Math.cos(a) * rad; P[i * 3 + 1] = y * (1 - k); P[i * 3 + 2] = Math.sin(a) * rad; }
          g.attributes.position.needsUpdate = true;
        });
        anim[anim.length - 1](0);
      }
      triangles += buildExtras(p, R, group, moving);
      group.userData = { planet: p, triangles, radius: Rh, maxRadius: dout, spin: p.motion.spin, moving, anim };
      anim.forEach((f) => f(0));
      return group;
    }

    // Zufall: extrem unterschiedliche Farben und Formen
    const SUN_FAMILIES = [
      ['#fff6c8', '#ffc23a', '#ff6a1a'],          // gelb
      ['#ffe0c0', '#ff6a3a', '#a3122a'],          // roter Riese
      ['#f4fbff', '#8fd3ff', '#2a5bff'],          // blauer Riese
      ['#ffffff', '#e8ecff', '#b5bde0'],          // weißer Zwerg
      ['#f2ffe8', '#7dff5a', '#0f8a4a'],          // grün (unmöglich, aber schön)
      ['#fff0fb', '#ff6ad5', '#7a1aa8'],          // pink
      ['#fffbe0', '#ffd23f', '#b04dff']           // gold-violett
    ];
    const HOLE_FAMILIES = [
      ['#fff4d6', '#ffb347', '#ff5a1f', '#4a1030'],   // klassisch orange
      ['#f0fbff', '#8fd3ff', '#3a6bff', '#12104a'],   // eisblau
      ['#ffeefc', '#ff6ad5', '#a32cff', '#1a0640'],   // magenta
      ['#f2ffe8', '#9dff6a', '#1fbf7a', '#06302a'],   // giftgrün
      ['#ffffff', '#ffe08a', '#ff3d6e', '#2a0a3a'],   // Sonnenuntergang
      ['#fff', '#c8c8ff', '#6a6aff', '#000014']       // fahl
    ];
    function randomStar(seed, kind, opts) {
      const r = rng(seed | 0), wild = !opts || opts.colors !== 'harmonic';
      const any = () => '#' + Math.floor(r() * 0x1000000).toString(16).padStart(6, '0');
      const p = { name: (kind === 'sun' ? 'Sonne ' : 'Schwarzes Loch ') + (seed >>> 0).toString(36).toUpperCase(), kind, rarity: kind, seed: seed | 0, shape: { radius: 5, detail: 32 }, motion: { spin: (0.03 + r() * 0.06) * (r() < 0.2 ? -1 : 1) }, rings: [], moons: [] };
      if (kind === 'sun') {
        let fam = SUN_FAMILIES[Math.floor(r() * SUN_FAMILIES.length)];
        if (wild && r() < 0.35) { const a = hsl(r(), 0.85 + r() * 0.15, 0.5 + r() * 0.12); fam = ['#ffffff', a, shade(a, 0.45)]; }  // kräftige Zufallsfarbe, kein Grau
        p.sun = { colors: fam, surface: 1 + r() * 2.5, spots: r() < 0.5 ? r() * 0.6 : 0, corona: 0.7 + r() * 0.8, coronaColor: fam[1], coronaStrength: 0.7 + r() * 0.6,
          flares: Math.floor(r() * 10), flareSize: 0.6 + r() * 1, flareColor: r() < 0.7 ? fam[1] : fam[2],
          rays: r() < 0.4 ? 8 + Math.floor(r() * 30) : 0, rayLength: 0.3 + r() * 0.9, rayColor: fam[0], pulse: 0.3 + r() * 0.8 };
        // manchmal umkreisen sie Planeten oder ein Gürtel
        if (r() < 0.45) { const n = 1 + Math.floor(r() * 4); let d = 2.4; for (let i = 0; i < n; i++) { d += 0.5 + r() * 0.6; p.moons.push({ size: 0.08 + r() * 0.12, distance: d, speed: 0.1 + r() * 0.3, phase: r() * 6.28, incline: (r() - 0.5) * 0.3, color: any(), detail: 3 }); } }
        if (r() < 0.3) p.debris = { count: 600, size: [0.015, 0.05], distance: [4, 5], spread: 0.2, color: r() < 0.5 ? fam[2] : any(), speed: 0.06 };
        p.color = { palette: fam.slice() };
      } else {
        let fam = HOLE_FAMILIES[Math.floor(r() * HOLE_FAMILIES.length)];
        if (wild && r() < 0.35) { const h = r(), a = hsl(h, 0.9, 0.58), b = hsl(h + 0.15 + r() * 0.5, 0.85, 0.5); fam = ['#ffffff', a, b, shade(b, 0.25)]; }
        const inner = 0.55 + r() * 0.25;
        p.hole = { size: 0.3 + r() * 0.2, disk: [inner, inner + 1.2 + r() * 1.6], colors: fam, tilt: (0.1 + r() * 0.28) * (r() < 0.5 ? -1 : 1), speed: 0.3 + r() * 0.8, ring: 0.6 + r() * 0.6, ringColor: fam[0],
          lens: r() < 0.8 ? 0.5 + r() * 0.6 : 0, jets: r() < 0.35 ? 0.5 + r() * 0.5 : 0, jetLength: 1.5 + r() * 2.5, jetColor: r() < 0.5 ? fam[1] : any(), dust: Math.floor(r() * 600), glow: 0.3 + r() * 0.6 };
        p.color = { palette: fam.slice() };
      }
      return normalizePlanet(p);
    }

    function shade(hex, k) { const c = hexToColor(hex); c.multiplyScalar(k); c.r = Math.min(1, c.r); c.g = Math.min(1, c.g); c.b = Math.min(1, c.b); return '#' + c.getHexString(); }

    function mergeGeos(list) {
      let n = 0; list.forEach((g) => { n += g.attributes.position.count; });
      const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
      let o = 0;
      list.forEach((g) => { pos.set(g.attributes.position.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; g.dispose(); });
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      out.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return out;
    }

    function buildRing(ring, R, seed) {
      const r = rng(seed);
      const inner = R * num(ring.inner, 1.5), outer = R * Math.max(num(ring.outer, 1.9), num(ring.inner, 1.5) + 0.01);
      const th = R * num(ring.thickness, 0.03);
      const S = Math.round(clamp(num(ring.segments, 48), 6, 256));
      const bands = (Array.isArray(ring.bands) && ring.bands.length ? ring.bands : ['#c9b8ff']).map(hexToColor);
      const B = bands.length;
      const jit = num(ring.jitter, 0.06);
      const P = [], C = [];
      const tri = (a, b, c, col) => { P.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) C.push(col.r, col.g, col.b); };
      const tmp = new THREE.Color();
      for (let bi = 0; bi < B; bi++) {
        const r0 = inner + (outer - inner) * bi / B, r1 = inner + (outer - inner) * (bi + 1) / B;
        for (let s = 0; s < S; s++) {
          const a0 = s / S * Math.PI * 2, a1 = (s + 1) / S * Math.PI * 2;
          const k = 1 + (r() * 2 - 1) * jit;
          tmp.copy(bands[bi]).multiplyScalar(k);
          const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
          const A = [c0 * r0, th / 2, s0 * r0], Bv = [c0 * r1, th / 2, s0 * r1], Cv = [c1 * r1, th / 2, s1 * r1], Dv = [c1 * r0, th / 2, s1 * r0];
          const A2 = [A[0], -th / 2, A[2]], B2 = [Bv[0], -th / 2, Bv[2]], C2 = [Cv[0], -th / 2, Cv[2]], D2 = [Dv[0], -th / 2, Dv[2]];
          tri(A, Cv, Bv, tmp); tri(A, Dv, Cv, tmp);           // oben
          tri(A2, B2, C2, tmp); tri(A2, C2, D2, tmp);         // unten
          if (bi === B - 1) { tri(Bv, Cv, C2, tmp); tri(Bv, C2, B2, tmp); } // außen
          if (bi === 0) { tri(A, A2, D2, tmp); tri(A, D2, Dv, tmp); }       // innen
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3));
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, side: THREE.DoubleSide }));
      const tilt = range(ring.tilt, [0.5, 0.35]);
      m.rotation.set(tilt[0], 0, tilt[1]);
      m.name = 'ring';
      m.userData.triangles = P.length / 9;
      return m;
    }

    function buildAtmosphere(at, Rs) {
      const color = hexToColor(at.color || '#8fd0ff');
      const width = num(at.width, 0.12);
      const mat = new THREE.ShaderMaterial({
        uniforms: { c: { value: color }, k: { value: num(at.strength, 1) }, L: { value: KEY_DIR }, inner: { value: 1 / (1 + width) } },
        vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
        fragmentShader: [
          'uniform vec3 c; uniform float k; uniform vec3 L; uniform float inner; varying vec3 vN; varying vec3 vV;',
          'void main(){',
          ' float ndv = dot(normalize(vN), normalize(vV));',
          ' float edge = clamp(-ndv, 0.0, 1.0);', // Rückseite: 1 Mitte, 0 Rand der Hülle
          ' float a = smoothstep(0.0, 0.55, edge) * (1.0 - smoothstep(0.55, 1.0, edge) * 0.0);',
          ' float lit = 0.35 + 0.65 * clamp(dot(-normalize(vN), L) * 0.5 + 0.5, 0.0, 1.0);',
          ' gl_FragColor = vec4(c * a * k * lit, 1.0); }'
        ].join('\n'),
        side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
      });
      const m = new THREE.Mesh(new THREE.SphereGeometry(Rs * (1 + width), 48, 32), mat);
      m.name = 'atmosphere';
      // Vorderseite: weicher Saum über dem Planetenrand
      const mat2 = new THREE.ShaderMaterial({
        uniforms: { c: { value: color }, k: { value: num(at.strength, 1) }, L: { value: KEY_DIR } },
        vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
        fragmentShader: [
          'uniform vec3 c; uniform float k; uniform vec3 L; varying vec3 vN; varying vec3 vV;',
          'void main(){ float f = pow(1.0 - clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0), 3.0);',
          ' float lit = 0.3 + 0.7 * clamp(dot(normalize(vN), L) * 0.5 + 0.5, 0.0, 1.0);',
          ' gl_FragColor = vec4(c * f * k * lit * 0.9, 1.0); }'
        ].join('\n'),
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
      });
      const m2 = new THREE.Mesh(new THREE.SphereGeometry(Rs * 1.01, 48, 32), mat2);
      const g = new THREE.Group(); g.add(m, m2); g.name = 'atmosphere';
      return g;
    }

    // Bewegung als reine Funktion der Zeit: gleiches t -> gleiche Stellung.
    function updatePlanet(group, t) {
      const mv = group && group.userData && group.userData.moving;
      if (!mv) return;
      for (const m of mv) m.obj.rotation.y = m.phase + m.speed * t;
      const an = group.userData.anim; if (an) for (const f of an) f(t);
    }

    function disposePlanet(group) {
      if (!group) return;
      group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      });
    }

    function attachStyleLights(camera, opts) {
      const g = new THREE.Group();
      g.name = 'styleLights';
      const key = new THREE.DirectionalLight();
      key.position.copy(KEY_DIR);
      key.target.position.set(0, 0, 0);
      const rim = new THREE.DirectionalLight();
      rim.position.set(1.1, -0.6, -1.0);
      rim.target.position.set(0, 0, 0);
      const amb = new THREE.HemisphereLight();
      g.add(key, key.target, rim, rim.target, amb);
      camera.add(g);
      function set(o) {
        const v = Object.assign({}, LIGHT_DEFAULTS, o || {});
        key.color.set(v.keyColor); key.intensity = v.key;
        rim.color.set(v.rimColor); rim.intensity = v.rim;
        amb.color.set(v.ambientSky); amb.groundColor.set(v.ambientGround); amb.intensity = v.ambient;
      }
      set(opts);
      return { group: g, set };
    }

    // ---------- Zufallsplanet mit Seltenheit ----------
    const RARITIES = ['common', 'rare', 'epic', 'legendary', 'mythic'];
    const RARITY_INFO = {
      common: { label: 'Common', color: '#b8c0cc', sat: [0.25, 0.45], features: [0, 0] },
      rare: { label: 'Rare', color: '#4da3ff', sat: [0.4, 0.6], features: [1, 1] },
      epic: { label: 'Epic', color: '#b05cff', sat: [0.55, 0.75], features: [2, 2] },
      legendary: { label: 'Legendary', color: '#ffb02e', sat: [0.65, 0.85], features: [3, 3] },
      mythic: { label: 'Mythic', color: '#ff3d6e', sat: [0.75, 0.95], features: [3, 4] },
      // extrem selten, eigene Objektarten
      sun: { label: 'Sonne', color: '#ffd23f', sat: [0.8, 1], features: [0, 0] },
      blackhole: { label: 'Schwarzes Loch', color: '#b06bff', sat: [0.8, 1], features: [0, 0] }
    };
    const RARITIES_ALL = RARITIES.concat(['sun', 'blackhole']);

    function hsl(h, s, l) { return '#' + new THREE.Color().setHSL(((h % 1) + 1) % 1, clamp(s, 0, 1), clamp(l, 0, 1)).getHexString(); }

    function randomPalette(r, n, sat, scheme) {
      const h0 = r();
      const offs = scheme === 'complement' ? [0, 0.5] : scheme === 'triad' ? [0, 1 / 3, 2 / 3] : scheme === 'split' ? [0, 0.42, 0.58] : [0, 0.06, -0.06, 0.12];
      const out = [];
      for (let i = 0; i < n; i++) {
        const h = h0 + offs[i % offs.length] + (r() - 0.5) * 0.04;
        const s = sat[0] + (sat[1] - sat[0]) * r();
        const l = 0.32 + 0.45 * ((i * 0.37 + r() * 0.4) % 1);
        out.push(hsl(h, s, l));
      }
      return out;
    }

    // Jede Seltenheit hat einen Merkmal-Vorrat. Höhere Stufen ziehen mehr und auffälligere Merkmale.
    // Feste Regeln für Zufallsplaneten (Vorgabe Nicolas, 30.11.2026). Die Regler im Werkzeug bleiben frei.
    const RANDOM_RULES = {
      craters: { maxCount: 3 },
      glow: { cells: 3 },
      spikes: { maxCount: 150 },
      debris: { count: 600, distance: [4, 5] },
      // Zersplittert ist kein Trait: gleiche, kleine Chance auf jeder Seltenheit (Nicolas, 01.12.2026)
      shatterChance: 0.05
    };
    function applyRules(p) {
      const R = RANDOM_RULES;
      if (p.craters) p.craters.count = Math.min(p.craters.count, R.craters.maxCount);
      if (p.glow) p.glow.cells = R.glow.cells;
      if (p.spikes) p.spikes.count = Math.min(p.spikes.count, R.spikes.maxCount);
      if (p.debris) { p.debris.count = R.debris.count; p.debris.distance = R.debris.distance.slice(); }
      return p;
    }
    const anyColor = (r) => '#' + Math.floor(r() * 0x1000000).toString(16).padStart(6, '0');

    // opts.colors: 'random' = jede Farbe völlig zufällig, 'harmonic' = abgestimmte Palette
    function randomPlanet(seed, rarity, opts) {
      if (rarity === 'sun' || rarity === 'blackhole') return randomStar(seed, rarity, opts);
      const colorMode = (opts && opts.colors) || 'random';
      rarity = RARITIES.includes(rarity) ? rarity : 'common';
      const tier = RARITIES.indexOf(rarity);
      const info = RARITY_INFO[rarity];
      const r = rng(seed | 0);
      const pick = (arr) => arr[Math.floor(r() * arr.length)];
      const schemes = tier < 2 ? ['analog', 'analog', 'complement'] : ['analog', 'complement', 'triad', 'split'];
      const nCol = 3 + Math.min(3, Math.floor(r() * (2 + tier)));
      const wild = colorMode === 'random';
      const palette = wild ? Array.from({ length: nCol }, () => anyColor(r)) : randomPalette(r, nCol, info.sat, pick(schemes));
      const modes = tier === 0 ? ['patches', 'height', 'latitude'] : ['patches', 'height', 'swirl', 'bands', 'latitude', 'swirl'];
      const mode = pick(modes);
      const p = {
        name: info.label + ' ' + (seed >>> 0).toString(36).toUpperCase(),
        rarity, seed: seed | 0,
        shape: { radius: 5, detail: 32, smooth: 1, gloss: 0 },
        relief: { strength: 0.04 + r() * 0.07, scale: 1.2 + r() * 2.5, octaves: 3, ridged: r() < 0.3 ? 0.5 + r() * 0.5 : 0, terraces: r() < 0.15 ? 3 + Math.floor(r() * 4) : 0, sea: mode === 'height' && r() < 0.5 ? -0.1 + r() * 0.3 : null },
        color: { palette, mode, jitter: 0.015, noise: 0.2 + r() * 0.5, heightShade: 0.3, sea: wild ? anyColor(r) : hsl(r(), 0.55, 0.45) },
        patches: { count: 6 + Math.floor(r() * 30), size: [0.2 + r() * 0.2, 0.4 + r() * 0.5], softness: r() < 0.3 ? r() * 0.5 : 0, warp: 0.2 + r() * 0.8, raise: tier >= 1 && r() < 0.4 ? 0.3 + r() * 0.5 : 0 },
        pattern: { scale: 0.8 + r() * 1.4, warp: 0.6 + r() * 1.6, repeat: 1 + r() * 2, stretch: 3 + r() * 6, raise: r() < 0.65 ? 0.5 + r() * 0.8 : 0 },
        motion: { spin: (0.04 + r() * 0.1) * (r() < 0.15 ? -1 : 1) },
        rings: [], moons: []
      };
      const accent = wild ? anyColor(r) : hsl(r(), info.sat[1], 0.6);

      const pool = {
        craters: () => { p.craters = { count: 1 + Math.floor(r() * 3), size: [0.2, 0.3 + r() * 0.2], depth: 0.05 + r() * 0.05, rim: 0.02 + r() * 0.02, color: r() < 0.4 ? accent : null }; },
        ring: () => { p.rings.push({ inner: 1.35 + r() * 0.3, outer: 1.7 + r() * 0.6, thickness: 0.025, segments: 56, tilt: [0.3 + r() * 0.6, (r() - 0.5) * 0.6], bands: wild ? Array.from({ length: 1 + Math.floor(r() * 3) }, () => anyColor(r)) : randomPalette(r, 1 + Math.floor(r() * 3), info.sat, 'analog').map((c) => shade(c, 0.85)) }); },
        // 1 bis 6 Monde (Nicolas, 01.12.2026), jeder mit eigener Größe und Farbe, Bahnen von innen nach außen gestaffelt
        moons: () => { const n = 1 + Math.floor(r() * 6); let d = 1.45; for (let i = 0; i < n; i++) { d += 0.16 + r() * 0.22; p.moons.push({ size: 0.05 + r() * 0.15, distance: d, speed: (0.15 + r() * 0.5) * (r() < 0.15 ? -1 : 1), phase: r() * 6.28, incline: (r() - 0.5) * 0.5, color: wild ? anyColor(r) : hsl(r(), info.sat[0] + r() * 0.3, 0.45 + r() * 0.3) }); } },
        debris: () => { p.debris = { count: 30 + Math.floor(r() * 60), size: [0.015, 0.045], distance: [1.35, 1.75], spread: 0.15, color: wild ? anyColor(r) : pick(palette), speed: 0.1 + r() * 0.1 }; },
        spikes: () => { const clustered = r() < 0.6; p.spikes = { count: clustered ? 60 + Math.floor(r() * 80) : 50 + Math.floor(r() * 150), clusters: clustered ? 2 + Math.floor(r() * 5) : 0, spread: 0.25 + r() * 0.2, length: clustered ? [0.2, 0.35 + r() * 0.25] : [0.06, 0.12 + r() * 0.12], width: clustered ? 0.06 : 0.035, color: accent, glow: tier >= 3 ? 0.6 + r() * 0.8 : 0, where: r() < 0.6 ? 'patches' : 'all' }; if (p.color.mode !== 'patches' || clustered) p.spikes.where = 'all'; },
        glow: () => { p.glow = { color: wild ? anyColor(r) : hsl(r() * 0.15, 0.95, 0.55), cells: 12 + Math.floor(r() * 30), width: 0.04 + r() * 0.03, depth: 0.05 + r() * 0.05, bulge: 0.5, strength: 1.6 }; },
        atmosphere: () => { p.atmosphere = { color: wild ? anyColor(r) : hsl(r(), 0.7, 0.65), width: 0.1, strength: 0.8 + r() * 0.5 }; },
        doubleRing: () => { pool.ring(); const a = p.rings[p.rings.length - 1]; p.rings.push(Object.assign({}, a, { inner: a.outer + 0.08, outer: a.outer + 0.35, bands: [accent] })); },
        // Atmosphäre vorerst raus (Nicolas, 01.12.2026). Ihr Platz im Topf bleibt als leerer Zug, damit die Chancen der anderen Merkmale gleich bleiben.
        leer: () => {},
        shatter: () => { p.shatter = { pieces: 7 + Math.floor(r() * 8), gap: 0.08 + r() * 0.08, core: hsl(r(), 0.9, 0.6), coreGlow: 1.8 }; }
      };
      const byTier = [
        [],
        ['craters', 'ring', 'moons'],
        ['craters', 'ring', 'moons', 'debris', 'spikes'],
        ['ring', 'moons', 'debris', 'spikes', 'glow', 'leer'],
        ['doubleRing', 'spikes', 'glow', 'leer', 'debris']
      ];
      if (tier === 0 && r() < 0.35) pool.craters();
      // Mond-Typ: grau-pastell, viele Krater
      if (tier <= 1 && r() < 0.25) {
        const h = r(); p.color = Object.assign(p.color, { mode: 'height', palette: [hsl(h, 0.12, 0.45), hsl(h, 0.12, 0.58), hsl(h, 0.1, 0.72)] });
        p.relief.sea = null; pool.craters(); p.craters.depth = 0.1;
      }
      const options = byTier[tier].slice();
      const nf = info.features[0] + Math.floor(r() * (info.features[1] - info.features[0] + 1));
      for (let i = 0; i < nf && options.length; i++) pool[options.splice(Math.floor(r() * options.length), 1)[0]]();
      // Mythic: immer etwas, das es sonst nie gibt.
      if (r() < RANDOM_RULES.shatterChance) pool.shatter();
      return normalizePlanet(applyRules(p));
    }

    return {
      VERSION, PLANET_DEFAULTS, LIGHT_DEFAULTS, RARITIES, RARITIES_ALL, RARITY_INFO, RANDOM_RULES, SUN_DEFAULTS, HOLE_DEFAULTS,
      normalizePlanet, buildPlanet, updatePlanet, disposePlanet, attachStyleLights, randomPlanet,
      _noise: { fbm, rng }
    };
  }

  if (typeof module === 'object' && module.exports) module.exports = { createPlanetKit };
  else root.createPlanetKit = createPlanetKit;
})(typeof self !== 'undefined' ? self : this);
