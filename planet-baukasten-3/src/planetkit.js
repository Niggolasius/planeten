/*
 * PlanetKit (Baukasten 2) – Low-Poly-Planeten aus JSON, mit sauberen Farbkanten und Stufenwänden (shape.crisp).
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
      shape: { radius: 5, detail: 32, smooth: 1, gloss: 0, crisp: true, ao: 0.6, aoSize: 0.09, bevel: 0.7, rim: 0.6 },  // Baukasten 3: ao = weiche Verschattung am Wandfuß, bevel = abgerundete Stufenkante, rim = Lichtsaum oben. Knete, ohne Glanz. crisp: saubere Farbkanten + Stufenwände (Baukasten 2, G2)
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
      key: 2.1, keyColor: '#fff3df', // Baukasten 2: ruhigeres Licht (Nicolas 02.12.), vorher 2.7 / 2 / 3
      ambient: 1, ambientSky: '#9fb2d9', ambientGround: '#2a2238',
      rim: 1.8, rimColor: '#7fa8ff'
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
      p.shape.ao = clamp(num(p.shape.ao, 0), 0, 1); p.shape.aoSize = clamp(num(p.shape.aoSize, 0.07), 0.01, 0.3); p.shape.bevel = clamp(num(p.shape.bevel, 0), 0, 1); p.shape.rim = clamp(num(p.shape.rim, 0), 0, 1);
      p.shape.gloss = clamp(num(p.shape.gloss, 0), 0, 1);
      p.shape.crisp = p.shape.crisp === 'color' ? 'color' : !(p.shape.crisp === false || p.shape.crisp === 'false');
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
        ['surface', 'spots', 'corona', 'coronaStrength', 'flares', 'flareSize', 'rays', 'rayLength', 'pulse', 'plates'].forEach((k) => { p.sun[k] = clamp(num(p.sun[k], SUN_DEFAULTS[k]), 0, 100); });
        if (!['clean', 'facet'].includes(p.sun.look)) p.sun.look = 'soft';
      }
      if (p.kind === 'blackhole') {
        p.hole = merge(HOLE_DEFAULTS, isObj(p.hole) ? p.hole : {});
        if (!Array.isArray(p.hole.colors) || p.hole.colors.length < 2) p.hole.colors = clone(HOLE_DEFAULTS.colors);
        p.hole.disk = range(p.hole.disk, HOLE_DEFAULTS.disk).map((v) => clamp(v, 0.05, 20));
        ['size', 'ring', 'lens', 'jets', 'jetLength', 'dust', 'glow', 'steps', 'thickness'].forEach((k) => { p.hole[k] = clamp(num(p.hole[k], HOLE_DEFAULTS[k]), 0, 2000); });
        if (!['clean', 'facet'].includes(p.hole.look)) p.hole.look = 'soft';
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
      function patchAt(x, y, z, only) {
        if (!patchList.length) return { f: 0, i: -1 };
        if (pwarp > 0) {
          const qx = x + pwarp * 0.5 * fbm(x * 2.3 + 11.1, y * 2.3, z * 2.3, 2, pSeed + 7);
          const qy = y + pwarp * 0.5 * fbm(x * 2.3, y * 2.3 + 23.4, z * 2.3, 2, pSeed + 13);
          const qz = z + pwarp * 0.5 * fbm(x * 2.3, y * 2.3, z * 2.3 + 37.9, 2, pSeed + 19);
          const ql = Math.hypot(qx, qy, qz) || 1; x = qx / ql; y = qy / ql; z = qz / ql;
        }
        if (only !== undefined) { // Anteil eines bestimmten Flecks (für saubere weiche Flecken)
          const d = angle(x, y, z, patchList[only].d) / patchList[only].size; if (d >= 1) return { f: 0, i: only };
          let f = 1; if (psoft > 0) { const e = clamp((1 - d) / psoft, 0, 1); f = e * e * (3 - 2 * e); } return { f, i: only };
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
      const crFloor = !!(cr && cr.color) && !!p.shape.crisp; // Baukasten 2: eingefärbter Kraterboden ist eben (keine Rillen-Stufen darin, die sonst zackig wurden)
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
      // Baukasten 2: auch Breitengrad-Streifen bekommen je Farbe eine eigene Höhe (pattern.raise)
      const useLatRaise = pat.raise !== 0 && pmode === 'latitude' && nPal > 1, latSeed = layerSeed(p, 'color', 303);
      const useHgtRaise = pat.raise !== 0 && pmode === 'height' && nPal > 1;
      const latClass = (x, y, z) => Math.min(nPal - 1, Math.max(0, Math.floor((Math.abs(y) + p.color.noise * 0.25 * fbm(x * 4.1, y * 4.1, z * 4.1, 2, latSeed)) * nPal)));

      // Relief
      const rs = layerSeed(p, 'relief', 101);
      const sc = p.relief.scale, oct = p.relief.octaves;
      const rg = p.relief.ridged;
      const rawAt = (x, y, z) => {
        const n = fbm(x * sc + 31.7, y * sc - 12.3, z * sc + 7.9, oct, rs);
        // Grate an den Nulldurchgängen. Baukasten 2: Gratlinie leicht gerundet, sonst zackt sie auf Dreiecksgröße (wirkt verpixelt)
        return rg > 0 ? n * (1 - rg) + (0.5 - Math.sqrt(n * n + 0.0025) * 1.8) * rg : n;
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
        // Terrassen: Baukasten 2 mit weicher Kante (Übergang über ein Drittel der Stufe), harte Stufen sahen auf dem Dreiecksnetz wie Pixel aus
        if (T >= 2) { const x = ((h + 1) / 2) * (T - 1), k = Math.floor(x), f = x - k; const e = clamp((f - 0.33) / 0.34, 0, 1); h = ((k + e * e * (3 - 2 * e)) / (T - 1)) * 2 - 1; }
        const inCr = crFloor && craterList.length && craterAt(x, y, z).m > 0.15;
        if (usePatchRaise && !inCr) h += raise * patchAt(x, y, z).f;
        if (useLatRaise && !inCr) h += pat.raise * latClass(x, y, z) / (nPal - 1);
        if (usePatRaise && !inCr) h += pat.raise * (nPal > 1 ? bandOf(patternAt(x, y, z)) / (nPal - 1) : 0); // jede Farbe eine eigene Höhe: 3D-Rillen
        let wet = 0;
        if (sea !== null && h <= sea) { h = sea; wet = 1; }
        const c = craterList.length ? craterAt(x, y, z) : { h: 0, m: 0 };
        let ck = 0;
        if (cells.length && gDepth > 0 && !wet) {
          const e = crackAt(x, y, z);
          // Furche: tief in der Mitte, Platten wölben sich zur Mitte hin auf (Knete-Wülste)
          ck = -gDepth * (1 - sstep(0, gWidth * 1.7, e)) + gDepth * gBulge * sstep(gWidth, gWidth * 5, e);
        }
        // Baukasten 2: Farbe nach Höhe bekommt Stufen je Farbe (pattern.raise), nur auf Land
        let hr = 0;
        if (useHgtRaise && !wet && !inCr) { let tt = sea !== null ? (h - sea) / Math.max(1e-6, 1 - sea) : (h + 1) / 2; tt += p.color.noise * 0.25 * fbm(x * 4.1, y * 4.1, z * 4.1, 2, latSeed); hr = pat.raise * 0.6 * Math.min(nPal - 1, Math.max(0, Math.floor(tt * nPal))) / (nPal - 1); }
        return { h, wet, ch: c.h, cm: c.m, r: R * (1 + str * (h + hr) + c.h + ck + (wet ? 0 : clayAt(x, y, z))) };
      }
      let H = new Float32Array(U), wet = new Uint8Array(U), CM = new Float32Array(U), RAD = new Float32Array(U);
      for (let u = 0; u < U; u++) {
        const s = surfaceAt(dirs[u * 3], dirs[u * 3 + 1], dirs[u * 3 + 2], raw[u]);
        H[u] = s.h; wet[u] = s.wet; CM[u] = s.cm; RAD[u] = s.r;
      }
      // Baukasten 2: Netz in Kratern feiner unterteilen (2 Stufen), sonst sieht man in der steilen Mulde die Dreiecke.
      // Rot-Grün-Verfeinerung: markierte Kanten werden geteilt, Nachbarn passend mitgeteilt -> keine Lücken.
      if (p.shape.crisp && craterList.length) {
        const LH = Array.from(H), LW = Array.from(wet), LC = Array.from(CM), LR = Array.from(RAD), near = [];
        const nearAt = (x, y, z) => craterList.some((c) => angle(x, y, z, c.d) < c.size * 1.45);
        for (let u = 0; u < U; u++) near.push(nearAt(dirs[u * 3], dirs[u * 3 + 1], dirs[u * 3 + 2]));
        for (let lvl = 0; lvl < 2; lvl++) {
          const nT = vid.length / 3, marked = new Set(), mids = new Map(), ek = (a, b) => (a < b ? a + '_' + b : b + '_' + a);
          for (let t = 0; t < nT; t++) { const v = [vid[t * 3], vid[t * 3 + 1], vid[t * 3 + 2]]; if (near[v[0]] || near[v[1]] || near[v[2]]) for (let e = 0; e < 3; e++) marked.add(ek(v[e], v[(e + 1) % 3])); }
          const mid = (a, b) => { const k = ek(a, b); let m = mids.get(k); if (m !== undefined) return m;
            let x = dirs[a * 3] + dirs[b * 3], y = dirs[a * 3 + 1] + dirs[b * 3 + 1], z = dirs[a * 3 + 2] + dirs[b * 3 + 2]; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
            const sf = surfaceAt(x, y, z); dirs.push(x, y, z); LH.push(sf.h); LW.push(sf.wet); LC.push(sf.cm); LR.push(sf.r); near.push(nearAt(x, y, z));
            m = dirs.length / 3 - 1; mids.set(k, m); return m; };
          const nv = [];
          for (let t = 0; t < nT; t++) {
            const v = [vid[t * 3], vid[t * 3 + 1], vid[t * 3 + 2]], mk = [0, 1, 2].map((e) => marked.has(ek(v[e], v[(e + 1) % 3])));
            const n = mk.filter(Boolean).length;
            if (n === 0) { nv.push(v[0], v[1], v[2]); continue; }
            if (n === 3) { const m0 = mid(v[0], v[1]), m1 = mid(v[1], v[2]), m2 = mid(v[2], v[0]); nv.push(v[0], m0, m2, m0, v[1], m1, m2, m1, v[2], m0, m1, m2); continue; }
            if (n === 1) { const e = mk.indexOf(true), a = v[e], b = v[(e + 1) % 3], c = v[(e + 2) % 3], m = mid(a, b); nv.push(a, m, c, m, b, c); continue; }
            const e = mk.indexOf(false), a = v[(e + 1) % 3], b = v[(e + 2) % 3], c = v[e]; // Kante c-a ungeteilt, a-b und b-c geteilt
            const mab = mid(a, b), mbc = mid(b, c); nv.push(a, mab, c, mab, b, mbc, mab, mbc, c);
          }
          vid = Int32Array.from(nv); nV = nv.length;
        }
        U = dirs.length / 3; H = Float32Array.from(LH); wet = Uint8Array.from(LW); CM = Float32Array.from(LC); RAD = Float32Array.from(LR);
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
      let SAMP = null, PARENT = null, KEYF = null, PCEN = null, WALL = null;
      if (p.shape.crisp) {
        const csK = layerSeed(p, 'color', 303), mode = p.color.mode;
        const crCol = !!(cr && cr.color);
        const colorKeyAt = (x, y, z, s) => {
          if (sea !== null && s.wet) return -1;
          let k;
          if (mode === 'height' || mode === 'latitude') {
            let tt = mode === 'height' ? (sea !== null ? (s.h - sea) / Math.max(1e-6, 1 - sea) : (s.h + 1) / 2) : Math.abs(y);
            tt += p.color.noise * 0.25 * fbm(x * 4.1, y * 4.1, z * 4.1, 2, csK);
            k = Math.min(nP - 1, Math.max(0, Math.floor(tt * nP)));
          } else if (mode === 'swirl' || mode === 'bands') k = bandOf(patternAt(x, y, z));
          else { const pa = patchAt(x, y, z); k = psoft > 0 ? (pa.f > 0 ? 100 + pa.i : 0) : (pa.f >= 0.5 && nP > 1 ? 1 + Math.floor(patchList[pa.i].ci * (nP - 1)) : 0); } // weiche Flecken: Grenze zwischen zwei Flecken schneiden
          if (crCol && s.cm > 0.15) k = 1000;
          if (cells.length && crackAt(x, y, z) < gWidth * (gDepth > 0 ? 0.75 : 1)) k = 2000;
          return k;
        };
        // Schlüssel = Farbklasse + Splitter-Stück, damit auch die Bruchkanten sauber geschnitten werden
        const pieceAt = (x, y, z) => { let best = Infinity, bi = 0; pieces.forEach((pc, i) => { const d = angle(x, y, z, pc); if (d < best) { best = d; bi = i; } }); return bi; };
        const keyAt = (x, y, z, s) => colorKeyAt(x, y, z, s) + 1 + (pieces.length ? 10000 * pieceAt(x, y, z) : 0);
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
            if (p.shape.crisp !== 'color' && Math.floor(KEY[a] / 10000) === Math.floor(KEY[b] / 10000) && Math.abs(ra - rb) > R * 0.002) { vb = addV(mid[0], mid[1], mid[2]); NR[vb] = rb; KEY[vb] = keyAt(qh[0] / lh, qh[1] / lh, qh[2] / lh, surfaceAt(qh[0] / lh, qh[1] / lh, qh[2] / lh)); }
            NR[va] = ra;
            e = { a, va, vb }; edgeMap.set(key, e);
          }
          return (side) => (side === e.a ? e.va : e.vb);
        };
        const out = [], samp = [], par = [], wl = []; let isW = 0;
        const push = (a, b, c, sv, t) => { out.push(a, b, c); samp.push(sv); par.push(t); wl.push(isW); };
        for (let t = 0; t < nV / 3; t++) {
          const v = [vid[t * 3], vid[t * 3 + 1], vid[t * 3 + 2]], k = v.map((u) => KEY[u]);
          if (k[0] === k[1] && k[1] === k[2]) { push(v[0], v[1], v[2], -1, t); continue; }
          if (k[0] !== k[1] && k[1] !== k[2] && k[0] !== k[2]) {
            const P = edgePt(v[0], v[1]), Q = edgePt(v[1], v[2]), Rr = edgePt(v[2], v[0]);
            const M = addV(dirs[v[0] * 3] + dirs[v[1] * 3] + dirs[v[2] * 3], dirs[v[0] * 3 + 1] + dirs[v[1] * 3 + 1] + dirs[v[2] * 3 + 1], dirs[v[0] * 3 + 2] + dirs[v[1] * 3 + 2] + dirs[v[2] * 3 + 2]);
            push(v[0], P(v[0]), M, v[0], t); push(v[0], M, Rr(v[0]), v[0], t); push(P(v[1]), v[1], M, v[1], t); push(v[1], Q(v[1]), M, v[1], t); push(Q(v[2]), v[2], M, v[2], t); push(v[2], Rr(v[2]), M, v[2], t);
            // Lücken an den Stufen schließen: Dreieck zwischen den beiden Höhen jedes Kantenpunkts und der Mitte (Umlaufsinn passend zu den Nachbarn)
            [[P, v[0], v[1]], [Q, v[1], v[2]], [Rr, v[2], v[0]]].forEach(([X, s1, s2]) => { const x1 = X(s1), x2 = X(s2); if (x1 !== x2) { isW = 1; push(M, x1, x2, s1, t); isW = 0; } });
            continue;
          }
          let r = k[0] === k[1] ? 0 : (k[1] === k[2] ? 1 : 2);
          const a = v[r], b = v[(r + 1) % 3], c = v[(r + 2) % 3];
          const P = edgePt(b, c), Q = edgePt(c, a);
          push(a, b, P(b), a, t); push(a, P(b), Q(a), a, t); push(P(c), c, Q(c), c, t);
          // Stufenwand zwischen der ab-Seite und c. Umlaufsinn aus den Nachbardreiecken, damit die Fläche geschlossen bleibt.
          const PA = P(b), QA = Q(a), PC = P(c), QC = Q(c), hiSide = NR[PA] + NR[QA] >= NR[PC] + NR[QC] ? a : c;
          isW = 1;
          if (PA !== PC) push(QA, PA, PC, hiSide, t);
          if (QA !== QC) push(QA, PC, QC, hiSide, t);
          isW = 0;
        }
        const oldVid = vid; U = dirs.length / 3; nV = out.length; vid = Int32Array.from(out);
        H = Float32Array.from(NH); wet = Uint8Array.from(NW); CM = Float32Array.from(NC); RAD = Float32Array.from(NR);
        SAMP = Int32Array.from(samp); PARENT = Int32Array.from(par); KEYF = Int32Array.from(KEY); WALL = Uint8Array.from(wl);
        PCEN = new Float32Array(par.length * 3);
        for (let i = 0; i < par.length; i++) { const t0 = par[i]; for (let j = 0; j < 3; j++) { const u = oldVid[t0 * 3 + j]; PCEN[i * 3] += dirs[u * 3]; PCEN[i * 3 + 1] += dirs[u * 3 + 1]; PCEN[i * 3 + 2] += dirs[u * 3 + 2]; } }
      }
      // Baukasten 3: Wandfuß (unten) und Wandkante (oben) bestimmen -> eingebackene Verschattung + Lichtsaum
      let aoMul = null, isTop = null;
      if (WALL && (p.shape.ao > 0 || p.shape.bevel > 0 || p.shape.rim > 0)) {
        isTop = new Uint8Array(U); const foot = []; // [x, y, z, rad, h]
        for (let t = 0; t < WALL.length; t++) {
          if (!WALL[t]) continue;
          const v3 = [vid[t * 3], vid[t * 3 + 1], vid[t * 3 + 2]], rs = v3.map((u) => RAD[u]), hi = Math.max(...rs), lo = Math.min(...rs), h = hi - lo;
          if (h < R * 0.003) continue;
          v3.forEach((u, j) => { if (rs[j] > hi - h * 0.3) isTop[u] = 1; else foot.push(u, h); });
        }
        if (p.shape.ao > 0 && foot.length) {
          aoMul = new Float32Array(U).fill(1);
          const ar = p.shape.aoSize, cell = ar, grid = new Map(), key = (x, y, z) => Math.floor(x / cell) + ',' + Math.floor(y / cell) + ',' + Math.floor(z / cell);
          for (let i = 0; i < foot.length; i += 2) { const u = foot[i]; const k = key(dirs[u * 3], dirs[u * 3 + 1], dirs[u * 3 + 2]); let g = grid.get(k); if (!g) grid.set(k, (g = [])); g.push(i); }
          const href = R * 0.03;
          for (let u = 0; u < U; u++) {
            const x = dirs[u * 3], y = dirs[u * 3 + 1], z = dirs[u * 3 + 2]; let best = 0;
            const cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
            for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
              const g = grid.get((cx + dx) + ',' + (cy + dy) + ',' + (cz + dz)); if (!g) continue;
              for (const i of g) { const f = foot[i], h = foot[i + 1]; if (RAD[u] > RAD[f] + h * 0.35) continue; // nur unten / untere Wandhälfte
                const d = Math.hypot(x - dirs[f * 3], y - dirs[f * 3 + 1], z - dirs[f * 3 + 2]) / ar; if (d >= 1) continue;
                const w = (1 - d) * (1 - d) * Math.min(1, h / href); if (w > best) best = w; }
            }
            aoMul[u] = 1 - p.shape.ao * 0.75 * best;
          }
        }
      }
      const seaCol = hexToColor(p.color.sea);
      const craterCol = cr && cr.color ? hexToColor(cr.color) : null;
      const glowCol = gl ? hexToColor(gl.color || '#ff6a2a') : null;
      const cs = layerSeed(p, 'color', 303);
      const jr = p.color.jitter, cn = p.color.noise, hs = p.color.heightShade;
      const tmp = new THREE.Color();
      let nTri = nV / 3;

      let triPos = new Float32Array(nV * 3);
      let triCol = new Float32Array(nV * 3);
      let triNrm = p.shape.smooth > 0 && (!sh || SAMP) ? new Float32Array(nV * 3) : null; // Baukasten 2: auch Splitter weich schattiert
      const nSurf = nV / 3;
      let isGlow = new Uint8Array(nTri);
      const pieceOf = new Int32Array(nTri);

      for (let t = 0; t < nTri; t++) {
        const a = vid[t * 3], b = vid[t * 3 + 1], c = vid[t * 3 + 2];
        let cx = dirs[a * 3] + dirs[b * 3] + dirs[c * 3];
        let cy = dirs[a * 3 + 1] + dirs[b * 3 + 1] + dirs[c * 3 + 1];
        let cz = dirs[a * 3 + 2] + dirs[b * 3 + 2] + dirs[c * 3 + 2];
        const cl = Math.hypot(cx, cy, cz) || 1; cx /= cl; cy /= cl; cz /= cl;
        if (SAMP && SAMP[t] >= 0) { const sv = SAMP[t]; const ex = dirs[a * 3] + dirs[b * 3] + dirs[c * 3], ey = dirs[a * 3 + 1] + dirs[b * 3 + 1] + dirs[c * 3 + 1], ez = dirs[a * 3 + 2] + dirs[b * 3 + 2] + dirs[c * 3 + 2]; cx = dirs[sv * 3] * 0.95 + ex / 3 * 0.05; cy = dirs[sv * 3 + 1] * 0.95 + ey / 3 * 0.05; cz = dirs[sv * 3 + 2] * 0.95 + ez / 3 * 0.05; const l2 = Math.hypot(cx, cy, cz); cx /= l2; cy /= l2; cz /= l2; }
        const hC = (H[a] + H[b] + H[c]) / 3;
        const mode = p.color.mode;
        // Sauber: Farbklasse kommt aus der Ecke, an der das Teildreieck hängt (passt immer zur Schnittkante)
        const kf = SAMP ? KEYF[SAMP[t] >= 0 ? SAMP[t] : a] : 0, kv = SAMP ? (kf % 10000) - 1 : null;
        const isSea = SAMP ? kv === -1 : sea !== null && wet[a] && wet[b] && wet[c];
        const softPatch = mode === 'patches' && psoft > 0;

        if (isSea) {
          tmp.copy(seaCol);
        } else if (SAMP && kv >= 0 && kv < nP && !softPatch) {
          tmp.copy(pal[kv]);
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
        if (SAMP && kv === 1000 && craterCol) tmp.copy(craterCol); // sauber: Kraterboden einfarbig, Kante exakt geschnitten
        else if (!SAMP && cmC > 0.15 && !isSea) {
          if (craterCol) tmp.lerp(craterCol, clamp(cmC * 1.3, 0, 1));
          else tmp.multiplyScalar(1 - 0.25 * cmC);
        }

        // Leuchtrisse: Glut nur am Boden der Furche, Wände dunkel-glühend
        if (cells.length && !isSea) {
          const e = crackAt(cx, cy, cz);
          if (SAMP ? kv === 2000 : e < gWidth * (gDepth > 0 ? 0.75 : 1)) { isGlow[t] = 1; tmp.copy(glowCol); }
          else if (gDepth > 0 && e < gWidth * 1.8) tmp.lerp(glowCol, 0.35).multiplyScalar(0.45);
        }

        let k = 1;
        if (!SAMP && !isSea && !isGlow[t]) k *= 1 + hs * 0.35 * hC;
        if (!SAMP && jr > 0 && !isGlow[t]) k *= 1 + (hash3(t, nTri, 7, cs) * 2 - 1) * jr * (isSea ? 0.5 : 1);
        const rr = clamp(tmp.r * k, 0, 1), gg = clamp(tmp.g * k, 0, 1), bb = clamp(tmp.b * k, 0, 1);

        // Splitter-Versatz
        let ox = 0, oy = 0, oz = 0;
        if (pieces.length) {
          let best = Infinity, bp = null, bi = 0;
          let px = cx, py = cy, pz = cz;
          if (PCEN) { px = PCEN[t * 3]; py = PCEN[t * 3 + 1]; pz = PCEN[t * 3 + 2]; const l3 = Math.hypot(px, py, pz) || 1; px /= l3; py /= l3; pz /= l3; } // Stücke folgen den Original-Dreiecken
          if (SAMP) { bi = Math.floor(kf / 10000); bp = pieces[bi]; }
          else pieces.forEach((pc, i) => { const d = angle(px, py, pz, pc); if (d < best) { best = d; bp = pc; bi = i; } });
          pieceOf[t] = bi;
          ox = bp[0] * gap * R; oy = bp[1] * gap * R; oz = bp[2] * gap * R;
        }

        const vs = [a, b, c];
        for (let j = 0; j < 3; j++) {
          const u = vs[j], o = (t * 3 + j) * 3;
          triPos[o] = dirs[u * 3] * RAD[u] + ox;
          triPos[o + 1] = dirs[u * 3 + 1] * RAD[u] * flat + oy;
          triPos[o + 2] = dirs[u * 3 + 2] * RAD[u] + oz;
          let cm_ = isGlow[t] || u >= cavMul.length ? 1 : cavMul[u];
          let cr_ = rr, cg_ = gg, cb_ = bb;
          if (SAMP && !isGlow[t]) {
            // Sauber: Höhen-Schattierung und Farbrauschen pro Ecke statt pro Dreieck -> keine sichtbaren Dreiecke
            const dx = dirs[u * 3], dy = dirs[u * 3 + 1], dz = dirs[u * 3 + 2];
            if (softPatch && !isSea && kv < 1000) { tmp.copy(pal[0]); const pi = kv >= 100 ? kv - 100 : -1; if (pi >= 0 && nP > 1) { const pa = patchAt(dx, dy, dz, pi); tmp.lerp(pal[1 + Math.floor(patchList[pi].ci * (nP - 1))], pa.f); } cr_ = tmp.r; cg_ = tmp.g; cb_ = tmp.b; }
            if (!isSea) cm_ *= 1 + hs * 0.35 * H[u];
            if (aoMul && u < aoMul.length) cm_ *= aoMul[u];
            if (isTop && u < isTop.length && isTop[u] && p.shape.rim > 0 && !(WALL && WALL[t])) cm_ *= 1 + p.shape.rim * 0.14; // Lichtsaum auf der Oberkante
            if (!isSea && !craterCol && CM[u] > 0) cm_ *= 1 - 0.25 * CM[u]; // Krater ohne eigene Farbe: pro Ecke abdunkeln statt pro Dreieck
            if (jr > 0) cm_ *= 1 + fbm(dx * 7.3, dy * 7.3, dz * 7.3, 2, cs) * jr * 2 * (isSea ? 0.5 : 1);
          }
          triCol[o] = clamp(cr_ * cm_, 0, 1); triCol[o + 1] = clamp(cg_ * cm_, 0, 1); triCol[o + 2] = clamp(cb_ * cm_, 0, 1);
        }
      }

      // Knete: Farbgrenzen weich verstreichen (Ecken mischen mit den Nachbarflächen)
      if (NB && num(cl.softColor, 0) > 0) {
        const acc = new Float32Array(U * 3), cnt = new Float32Array(U), k = clamp(cl.softColor, 0, 1);
        for (let t = 0; t < nTri; t++) { if (isGlow[t]) continue; for (let j = 0; j < 3; j++) { const u = vid[t * 3 + j], o = (t * 3 + j) * 3; acc[u * 3] += triCol[o]; acc[u * 3 + 1] += triCol[o + 1]; acc[u * 3 + 2] += triCol[o + 2]; cnt[u]++; } }
        for (let t = 0; t < nTri; t++) { if (isGlow[t]) continue; for (let j = 0; j < 3; j++) { const u = vid[t * 3 + j], o = (t * 3 + j) * 3; for (let c = 0; c < 3; c++) triCol[o + c] = triCol[o + c] * (1 - k) + acc[u * 3 + c] / cnt[u] * k; } }
      }
      // Zersplittert mit Dicke: Innenschale + Bruchwände an den Stückgrenzen (statt papierdünner Schale)
      if (sh && pieces.length && num(sh.thickness, 0.28) > 0) {
        const th = clamp(num(sh.thickness, 0.28), 0.02, 0.7);
        const coreC = hexToColor(sh.core || '#ffb347'), inner = pal[0].clone().multiplyScalar(0.42).lerp(coreC, 0.18), edgeC = pal[0].clone().multiplyScalar(0.55).lerp(coreC, 0.12);
        const offOf = (i) => [pieces[i][0] * gap * R, pieces[i][1] * gap * R, pieces[i][2] * gap * R];
        const xp = [], xc = [];
        const V = (u, o, k) => { const r = RAD[u] * k; xp.push(dirs[u * 3] * r + o[0], dirs[u * 3 + 1] * r + o[1], dirs[u * 3 + 2] * r + o[2]); };
        const C3 = (c, n) => { for (let i = 0; i < n; i++) xc.push(c.r, c.g, c.b); };
        const edges = new Map();
        for (let t = 0; t < nTri; t++) {
          const o = offOf(pieceOf[t]), a = vid[t * 3], b = vid[t * 3 + 1], c = vid[t * 3 + 2];
          V(a, o, 1 - th); V(c, o, 1 - th); V(b, o, 1 - th); C3(inner, 3); // Innenschale, umgekehrter Umlauf
          [[a, b], [b, c], [c, a]].forEach(([u, v]) => { const k = u < v ? u + '_' + v : v + '_' + u; const e = edges.get(k); if (e) e.push([t, u, v]); else edges.set(k, [[t, u, v]]); });
        }
        for (const list of edges.values()) {
          const pcs = new Set(list.map((x) => pieceOf[x[0]]));
          if (list.length === 2 && pcs.size === 1) continue;
          for (const [t, u, v] of list) { // Bruchwand entlang der Kante u->v dieses Stücks
            const o = offOf(pieceOf[t]);
            V(v, o, 1); V(u, o, 1); V(u, o, 1 - th); V(v, o, 1); V(u, o, 1 - th); V(v, o, 1 - th); C3(edgeC, 6);
          }
        }
        const add = xp.length / 9;
        const P2 = new Float32Array(triPos.length + xp.length); P2.set(triPos); P2.set(xp, triPos.length); triPos = P2;
        const C2 = new Float32Array(triCol.length + xc.length); C2.set(triCol); C2.set(xc, triCol.length); triCol = C2;
        const G2 = new Uint8Array(nTri + add); G2.set(isGlow); isGlow = G2;
        if (triNrm) { // Bruchflächen bekommen Flächennormalen (kantig wie echte Bruchstellen)
          const N2 = new Float32Array(P2.length); N2.set(triNrm);
          const A = new THREE.Vector3(), B = new THREE.Vector3(), Cc = new THREE.Vector3();
          for (let i = triNrm.length / 9; i < P2.length / 9; i++) { A.fromArray(P2, i * 9); B.fromArray(P2, i * 9 + 3); Cc.fromArray(P2, i * 9 + 6); B.sub(A); Cc.sub(A); B.cross(Cc).normalize(); for (let j = 0; j < 3; j++) N2.set([B.x, B.y, B.z], i * 9 + j * 3); }
          triNrm = N2;
        }
        nTri += add; nV = nTri * 3;
      }
      // Weiche Facetten: Flächennormale mit gemittelter Eckennormale mischen.
      if (triNrm) {
        const acc = new Float32Array(U * 3), accW = WALL ? new Float32Array(U * 3) : null; // Wände getrennt glätten, sonst Zacken-Schatten an der Oberkante
        const fn = new Float32Array(nSurf * 3);
        const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
        for (let t = 0; t < nSurf; t++) {
          A.fromArray(triPos, t * 9); B.fromArray(triPos, t * 9 + 3); C.fromArray(triPos, t * 9 + 6);
          B.sub(A); C.sub(A); B.cross(C).normalize();
          fn[t * 3] = B.x; fn[t * 3 + 1] = B.y; fn[t * 3 + 2] = B.z;
          const tgt = WALL && WALL[t] ? accW : acc; for (let j = 0; j < 3; j++) { const u = vid[t * 3 + j]; tgt[u * 3] += B.x; tgt[u * 3 + 1] += B.y; tgt[u * 3 + 2] += B.z; }
        }
        const sm = p.shape.smooth, bev = p.shape.bevel * 0.8;
        for (let t = 0; t < nSurf; t++) for (let j = 0; j < 3; j++) {
          const u = vid[t * 3 + j], o = (t * 3 + j) * 3, A_ = WALL && WALL[t] ? accW : acc;
          let nx = A_[u * 3], ny = A_[u * 3 + 1], nz = A_[u * 3 + 2];
          if (isTop && u < isTop.length && isTop[u] && bev > 0) { // abgerundete Oberkante: Fläche und Wand teilen sich die Normale teilweise
            const O_ = A_ === acc ? accW : acc, l0 = Math.hypot(nx, ny, nz) || 1, l1 = Math.hypot(O_[u * 3], O_[u * 3 + 1], O_[u * 3 + 2]);
            if (l1 > 0) { nx = nx / l0 + O_[u * 3] / l1 * bev; ny = ny / l0 + O_[u * 3 + 1] / l1 * bev; nz = nz / l0 + O_[u * 3 + 2] / l1 * bev; }
          }
          const l = Math.hypot(nx, ny, nz) || 1;
          let x = fn[t * 3] * (1 - sm) + nx / l * sm, y = fn[t * 3 + 1] * (1 - sm) + ny / l * sm, z = fn[t * 3 + 2] * (1 - sm) + nz / l * sm;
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
        // Baukasten 2: Kristall-Form (needle = alt, shard = Edelstein-Splitter, clay = Knete-Zapfen), Dicke, Verlauf, Neigung
        const cStyle = ['needle', 'shard', 'clay'].includes(sp.style) ? sp.style : 'shard', cThick = clamp(num(sp.thick, 1.8), 0.5, 4), cGrad = clamp(num(sp.gradient, 0.7), 0, 1), cTilt = clamp(num(sp.tilt, 0.5), 0, 2);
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
          const rw = R * w * (0.6 + 0.6 * r()), sides = 4 + Math.floor(r() * 2);
          let g;
          if (cStyle === 'needle') g = new THREE.ConeGeometry(rw, L, sides, 1).toNonIndexed();
          else if (cStyle === 'clay') { // Knete-Zapfen: runder Querschnitt, weiche Spitze
            const W = Math.min(rw * cThick, L * 0.28), pr = [[0, -0.12], [W, -0.12], [W * 0.92, 0.35], [W * 0.62, 0.68], [W * 0.3, 0.9], [W * 0.08, 0.99], [0, 1]].map(([px, py]) => new THREE.Vector2(px, py * L));
            g = new THREE.LatheGeometry(pr, 10); g.translate(0, -L * 0.42, 0); g = g.toNonIndexed();
          } else { // Splitter: sechseckiger Schaft + Spitze, wie ein Edelstein-Kristall
            const W = Math.min(rw * cThick, L * 0.28), body = new THREE.CylinderGeometry(W * 0.82, W, L * 0.62, 6, 1, true); body.translate(0, L * 0.31 - L * 0.12, 0);
            const tip = new THREE.ConeGeometry(W * 0.82, L * 0.5, 6, 1, true); tip.translate(0, L * 0.62 + L * 0.25 - L * 0.12, 0);
            const bot = new THREE.CircleGeometry(W, 6); bot.rotateX(Math.PI / 2); bot.rotateY(Math.PI / 6 * 0); bot.translate(0, -L * 0.12, 0);
            const gs = [body.toNonIndexed(), tip.toNonIndexed(), bot.toNonIndexed()], arr = new Float32Array(gs.reduce((s2, gg) => s2 + gg.attributes.position.array.length, 0)); let off = 0;
            gs.forEach((gg) => { arr.set(gg.attributes.position.array, off); off += gg.attributes.position.array.length; gg.dispose(); }); body.dispose(); tip.dispose(); bot.dispose();
            g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
            g.scale(1, 0.85, 1); g.translate(0, -L * 0.42 + L * 0.0, 0);
          }
          dv.set(x, y * flat, zz).normalize();
          // leichte Neigung
          if (cl) { dv.x += (x - cl[0]) * fan * 2; dv.y += (y - cl[1]) * fan * 2; dv.z += (zz - cl[2]) * fan * 2; } // Fächer nach außen
          const tl = cStyle === 'needle' ? 0.35 : 0.35 * cTilt; dv.x += (r() - 0.5) * tl; dv.y += (r() - 0.5) * tl; dv.z += (r() - 0.5) * tl; dv.normalize();
          q.setFromUnitVectors(up, dv);
          m4.compose(new THREE.Vector3(x * s.r, y * s.r * flat, zz * s.r).addScaledVector(dv, L * 0.42), q, new THREE.Vector3(1, 1, 1));
          g.applyMatrix4(m4);
          const n = g.attributes.position.count, cc = new Float32Array(n * 3);
          const k = 0.8 + r() * 0.4;
          const pa = g.attributes.position;
          for (let i = 0; i < n; i++) {
            // Verlauf: Fuß dunkler, Spitze heller (cGrad), damit der Kristall Form zeigt statt einfarbig flach zu wirken
            let kk = k, wl = 0;
            if (cGrad > 0) { const px = pa.getX(i) - x * s.r, py = pa.getY(i) - y * s.r * flat, pz = pa.getZ(i) - zz * s.r; const tt = clamp((px * dv.x + py * dv.y + pz * dv.z) / L + 0.1, 0, 1); kk *= 1 - cGrad * 0.45 * (1 - tt); wl = cGrad * 0.35 * tt * tt; }
            cc[i * 3] = clamp(base.r * kk + (1 - base.r * kk) * wl, 0, 1); cc[i * 3 + 1] = clamp(base.g * kk + (1 - base.g * kk) * wl, 0, 1); cc[i * 3 + 2] = clamp(base.b * kk + (1 - base.b * kk) * wl, 0, 1);
          }
          g.setAttribute('color', new THREE.BufferAttribute(cc, 3));
          if (g.attributes.uv) g.deleteAttribute('uv'); if (g.attributes.normal) g.deleteAttribute('normal');
          parts.push(g); placed++;
        }
        if (parts.length) {
          const mg = mergeGeos(parts);
          mg.computeVertexNormals();
          if (cStyle === 'clay') { // weiche Normalen: Flächennormalen je Position mitteln (nicht indiziertes Netz)
            const P = mg.attributes.position.array, N = mg.attributes.normal.array, acc = new Map(), kq = (i) => Math.round(P[i] * 1e4) + ',' + Math.round(P[i + 1] * 1e4) + ',' + Math.round(P[i + 2] * 1e4);
            for (let i = 0; i < P.length; i += 3) { const kk = kq(i); const v = acc.get(kk) || [0, 0, 0]; v[0] += N[i]; v[1] += N[i + 1]; v[2] += N[i + 2]; acc.set(kk, v); }
            for (let i = 0; i < P.length; i += 3) { const v = acc.get(kq(i)), l = Math.hypot(v[0], v[1], v[2]) || 1; N[i] = v[0] / l; N[i + 1] = v[1] / l; N[i + 2] = v[2] / l; }
          }
          const glowK = num(sp.glow, 0);
          const mesh = new THREE.Mesh(mg, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: cStyle !== 'clay', roughness: cStyle === 'needle' ? 0.4 : 0.75, metalness: cStyle === 'needle' ? 0.1 : 0, emissive: base, emissiveIntensity: glowK }));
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

      group.userData = { planet: p, triangles, radius: R, maxRadius: R * (1 + str), spin: p.motion.spin, moving, craterDirs: craterList.map((c) => c.d.slice(0, 3)) };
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
      pulse: 0.5, seed: null,
      look: 'soft', plates: 1.2 // Baukasten 2: 'clean' = saubere Farbplatten mit Stufen + weich schattiert, 'facet' = alter Facetten-Look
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
      glow: 0.6, seed: null,
      look: 'soft', steps: 1, thickness: 1 // Baukasten 2: 'clean' = Scheibe aus sauberen Farbringen mit Stufen, 'facet' = alter Look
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
    function glowClay(intensity, diffuse, flat) {
      // diffuse < 1: Licht formt nur noch die Facetten, die Farbe kommt aus dem Leuchten (sonst brennt die Sonne weiß aus)
      const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(diffuse == null ? 1 : diffuse), vertexColors: true, flatShading: flat !== false, roughness: 0.9, metalness: 0, emissive: new THREE.Color(1, 1, 1), emissiveIntensity: intensity });
      m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = emissive * vColor;'); };
      m.customProgramCacheKey = () => 'glowClay' + (flat !== false ? 'F' : 'S');
      return m;
    }

    function buildSun(p) {
      const S = p.sun, R = p.shape.radius, r = rng(layerSeed(p, 'sun', 3301));
      const group = new THREE.Group(); group.name = p.name;
      const moving = [], anim = [];
      const clean = S.look === 'clean', soft = S.look === 'soft', round = S.look !== 'facet'; // soft = Original-Look, aber Farben pro Ecke + weich schattiert (keine Dreiecke)
      let triangles = 0;
      if (clean) {
        // Baukasten 2: Kern mit dem Planeten-Netz bauen -> saubere Farbkanten, Stufen je Farbe, weiche Schattierung
        const pal = S.colors.slice().reverse(); // dunkel (tief) -> hell (hoch)
        if (S.spots > 0.05) pal.unshift(shade(S.colors[S.colors.length - 1], 0.62));
        const body = buildPlanet({ seed: p.seed, name: p.name, shape: { radius: R, detail: 32, crisp: true, smooth: 1 }, relief: { strength: 0.03 + 0.02 * Math.min(1, S.spots), scale: 0.6 + S.surface, octaves: 2, seed: layerSeed(p, 'sun', 3305) },
          color: { palette: pal, mode: 'height', noise: 0.3, jitter: 0, heightShade: 0, seed: layerSeed(p, 'sun', 3306) }, pattern: { raise: S.plates }, patches: { count: 0 }, moons: [], rings: [] });
        const surf = body.children.find((c) => c.name === 'surface');
        body.remove(surf); [].concat(surf.material).forEach((m) => m.dispose()); surf.material = glowClay(1.35, 0.14, false); group.add(surf);
        triangles += surf.geometry.attributes.position.count / 3;
      }
      // Kern (alt): Facetten-Kugel mit leichter Körnung, Farbe nach Rauschen über den Verlauf
      if (!clean) {
      const geo = new THREE.IcosahedronGeometry(1, 20), pos = geo.attributes.position, n = pos.count;
      const col = new Float32Array(n * 3), s0 = layerSeed(p, 'sun', 3302), v = new THREE.Vector3();
      for (let f = 0; f < n; f += 3) {
        // Mittelpunkt des Dreiecks für die Farbe -> sichtbare Facetten
        v.set(0, 0, 0); for (let k = 0; k < 3; k++) v.add(new THREE.Vector3().fromBufferAttribute(pos, f + k)); v.normalize();
        const g = fbm(v.x * S.surface, v.y * S.surface, v.z * S.surface, 3, s0);
        const spot = fbm(v.x * 2.2 + 9, v.y * 2.2, v.z * 2.2, 2, s0 + 7);
        let c = gradient(S.colors, clamp(0.15 + g * 0.9 + (r() - 0.5) * 0.08, 0, 1));
        if (spot > 1 - S.spots * 0.55) c = c.clone().multiplyScalar(0.35);
        if (soft) { // pro Ecke: gleiche Rechnung ohne Dreiecks-Zufall, Flecken mit weichem Rand
          for (let k = 0; k < 3; k++) { v.fromBufferAttribute(pos, f + k).normalize();
            const g2 = fbm(v.x * S.surface, v.y * S.surface, v.z * S.surface, 3, s0), sp2 = fbm(v.x * 2.2 + 9, v.y * 2.2, v.z * 2.2, 2, s0 + 7), th = 1 - S.spots * 0.55;
            const c2 = gradient(S.colors, clamp(0.15 + g2 * 0.9, 0, 1)).multiplyScalar(1 - 0.65 * clamp((sp2 - th + 0.03) / 0.06, 0, 1)); col.set([c2.r, c2.g, c2.b], (f + k) * 3); }
        } else
        for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (f + k) * 3);
      }
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(pos, i); const l = v.length(); v.normalize();
        const h = 1 + 0.025 * (fbm(v.x * 3.5, v.y * 3.5, v.z * 3.5, 2, s0 + 3) - 0.5);
        pos.setXYZ(i, v.x * R * h, v.y * R * h, v.z * R * h);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.deleteAttribute('uv'); geo.computeVertexNormals(); if (soft) smoothNormals(geo);
      const core = new THREE.Mesh(geo, glowClay(0.9, 0.16, !soft)); core.name = 'surface'; group.add(core);
      triangles = n / 3;
      }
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
          const tube = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, c, b), round ? 28 : 14, R * 0.028 * S.flareSize * (0.7 + r() * 0.6) * (clean ? 1.4 : 1), round ? 10 : 5, false);
          const tn = tube.toNonIndexed(); tube.dispose();
          const cc = new Float32Array(tn.attributes.position.count * 3), k = 0.8 + r() * 0.4;
          for (let j = 0; j < cc.length; j += 3) cc.set([fc.r * k, fc.g * k, fc.b * k], j);
          tn.setAttribute('color', new THREE.BufferAttribute(cc, 3)); tn.deleteAttribute('uv'); tn.deleteAttribute('normal');
          parts.push(tn);
        }
        const mg = mergeGeos(parts); mg.computeVertexNormals(); if (round) smoothNormals(mg);
        const flares = new THREE.Mesh(mg, glowClay(1, 0.2, !round)); flares.name = 'flares'; group.add(flares); triangles += mg.attributes.position.count / 3;
        anim.push((t) => { const k = 1 + S.pulse * 0.035 * Math.sin(t * 1.3); flares.scale.setScalar(k); });
      }
      // Strahlen: leuchtende Zacken
      const nr = Math.round(clamp(S.rays, 0, 60));
      if (nr) {
        const parts = [], rc = hexToColor(S.rayColor), dirs = evenDirs(nr, layerSeed(p, 'sun', 3304)), up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
        for (let i = 0; i < nr; i++) {
          const d = new THREE.Vector3(dirs[i][0], dirs[i][1], dirs[i][2]), L = R * S.rayLength * (0.6 + r() * 0.8);
          const g = new THREE.ConeGeometry(R * (clean ? 0.09 : 0.07), L, round ? 10 : 5, round ? 3 : 1); q.setFromUnitVectors(up, d);
          m4.compose(d.clone().multiplyScalar(R * 0.96 + L / 2), q, new THREE.Vector3(1, 1, 1)); g.applyMatrix4(m4);
          const gn = g.toNonIndexed(); g.dispose();
          const cc = new Float32Array(gn.attributes.position.count * 3); for (let j = 0; j < cc.length; j += 3) cc.set([rc.r, rc.g, rc.b], j);
          gn.setAttribute('color', new THREE.BufferAttribute(cc, 3)); gn.deleteAttribute('uv'); gn.deleteAttribute('normal'); parts.push(gn);
        }
        const mg = mergeGeos(parts); mg.computeVertexNormals(); if (round) smoothNormals(mg);
        const rays = new THREE.Mesh(mg, glowClay(0.95, 0.2, !round)); rays.name = 'rays'; group.add(rays); triangles += mg.attributes.position.count / 3;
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
      let Rh = R * H.size, din = R * Math.max(H.size * 1.15, H.disk[0]), dout = R * Math.max(H.disk[1], H.disk[0] + 0.2);
      // Ereignishorizont: tiefschwarz, verdeckt alles dahinter
      const hor = new THREE.Mesh(new THREE.IcosahedronGeometry(Rh, 6), new THREE.MeshBasicMaterial({ color: '#000000' }));
      hor.name = 'surface'; group.add(hor);
      let triangles = 20 * 49;
      // Neigung der Scheibe
      const tiltG = new THREE.Group(); tiltG.rotation.set(H.tilt, 0, H.tilt * 0.35); group.add(tiltG);
      if (H.look === 'clean') {
        // Baukasten 2: Scheibe aus sauberen Farbringen (eine Farbe je Ring, exakte Kreiskanten), innen höher -> Stufen; Schlieren nur als weicher Helligkeitsverlauf
        // sehr dunkle Außenfarben weglassen (wirkten als graue Scheibe, früher durch Leuchten unsichtbar)
        let hc = H.colors.filter((c, i) => i === 0 || (() => { const k = hexToColor(c); return 0.2126 * k.r + 0.7152 * k.g + 0.0722 * k.b > 0.06; })());
        if (hc.length < 2) hc = H.colors.slice(0, 2);
        const nb = hc.length, seg = 120, parts = [], s0 = layerSeed(p, 'hole', 4402), stepH = R * 0.035 * H.steps, thick = R * 0.045 * H.thickness;
        dout = din + (dout - din) * nb / H.colors.length;
        const edges = []; for (let i = 0; i <= nb; i++) edges.push(din + (dout - din) * Math.pow(i / nb, 1.15));
        const ring = (r0, r1, z, cFn) => { const P = [], C = []; const sub = 3;
          for (let s = 0; s < seg; s++) for (let j = 0; j < sub; j++) {
            const a0 = (s / seg) * Math.PI * 2, a1 = ((s + 1) / seg) * Math.PI * 2, q0 = r0 + (r1 - r0) * j / sub, q1 = r0 + (r1 - r0) * (j + 1) / sub;
            const pts = [[a0, q0], [a1, q0], [a1, q1], [a0, q0], [a1, q1], [a0, q1]];
            pts.forEach(([aa, qq]) => { P.push(Math.cos(aa) * qq, Math.sin(aa) * qq, z); const c = cFn(aa, qq); C.push(c.r, c.g, c.b); });
          }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
        const wall = (rad, z0, z1, c) => { const P = [], C = []; for (let s = 0; s < seg; s++) { const a0 = (s / seg) * Math.PI * 2, a1 = ((s + 1) / seg) * Math.PI * 2;
            const q = [[a0, z0], [a1, z0], [a1, z1], [a0, z0], [a1, z1], [a0, z1]]; q.forEach(([aa, zz]) => { P.push(Math.cos(aa) * rad, Math.sin(aa) * rad, zz); C.push(c.r * 0.7, c.g * 0.7, c.b * 0.7); }); }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; };
        for (let i = 0; i < nb; i++) {
          const base = hexToColor(hc[i]), z = thick + (nb - 1 - i) * stepH;
          const fn = (aa, qq) => { const rr = (qq - din) / (dout - din), st = fbm(Math.cos(aa) * 2.5 + rr * 6, Math.sin(aa) * 2.5, rr * 3, 2, s0); return base.clone().multiplyScalar(clamp(1.05 - rr * 0.35 + (st - 0.5) * 0.35, 0.3, 1.2)); };
          [z, -z].forEach((zz, side) => { const g = ring(edges[i], edges[i + 1], zz, fn); if (side) { const pa = g.attributes.position.array, ca = g.attributes.color.array; for (let t = 0; t < pa.length; t += 9) { for (const o of [0, 1, 2]) { const tmp = pa[t + 3 + o]; pa[t + 3 + o] = pa[t + 6 + o]; pa[t + 6 + o] = tmp; const tc = ca[t + 3 + o]; ca[t + 3 + o] = ca[t + 6 + o]; ca[t + 6 + o] = tc; } } } parts.push(g); });
          if (i < nb - 1 && stepH > 0) { const zn = thick + (nb - 2 - i) * stepH; parts.push(wall(edges[i + 1], zn, z, base)); parts.push(wall(edges[i + 1], -z, -zn, base)); }
          if (i === 0 && z > 0) parts.push(wall(edges[0], -z, z, base));
          if (i === nb - 1 && z > 0) parts.push(wall(edges[nb], -z, z, base)); // Außenkante: Scheibe hat Dicke statt papierdünn
        }
        const mg = mergeGeos(parts); mg.computeVertexNormals();
        const disk = new THREE.Mesh(mg, glowClay(0.9, 0.25, false)); disk.material.side = THREE.DoubleSide;
        disk.rotation.x = -Math.PI / 2; disk.name = 'disk';
        const spinG = new THREE.Group(); spinG.add(disk); tiltG.add(spinG); triangles += mg.attributes.position.count / 3;
        anim.push((t) => { spinG.rotation.y = -t * H.speed; });
      } else {
      // Akkretionsscheibe (alt): Facetten-Ring, innen heiß, außen dunkel, mit Schlieren
      const softD = H.look === 'soft';
      const seg = softD ? 160 : 72, rings = softD ? 16 : 7, geo = new THREE.RingGeometry(din, dout, seg, rings).toNonIndexed();
      const pos = geo.attributes.position, n = pos.count, col = new Float32Array(n * 3), s0 = layerSeed(p, 'hole', 4402), v = new THREE.Vector3();
      for (let f = 0; f < n; f += 3) {
        v.set(0, 0, 0); for (let k = 0; k < 3; k++) v.add(new THREE.Vector3().fromBufferAttribute(pos, f + k)); v.multiplyScalar(1 / 3);
        const rr = (v.length() - din) / (dout - din), ang = Math.atan2(v.y, v.x);
        const streak = fbm(Math.cos(ang) * 2.5 + rr * 6, Math.sin(ang) * 2.5, rr * 3, 3, s0);
        const c = gradient(H.colors, clamp(Math.pow(rr, 0.8) + (streak - 0.5) * 0.35, 0, 1)).multiplyScalar(clamp(0.95 - rr * 0.5 + (streak - 0.5) * 0.6, 0.15, 1.2));
        if (softD) { // pro Ecke, Außenrand läuft weich aus (additiv: dunkel = unsichtbar)
          for (let k = 0; k < 3; k++) { v.fromBufferAttribute(pos, f + k); const r2 = clamp((v.length() - din) / (dout - din), 0, 1), a2 = Math.atan2(v.y, v.x);
            const st = fbm(Math.cos(a2) * 2.5 + r2 * 6, Math.sin(a2) * 2.5, r2 * 3, 3, s0), fade = clamp((1 - r2) / 0.25, 0, 1) * clamp(r2 / 0.04, 0.6, 1);
            const c2 = gradient(H.colors, clamp(Math.pow(r2, 0.8) + (st - 0.5) * 0.35, 0, 1)).multiplyScalar(clamp(0.95 - r2 * 0.5 + (st - 0.5) * 0.6, 0.15, 1.2) * fade); col.set([c2.r, c2.g, c2.b], (f + k) * 3); }
        } else
        for (let k = 0; k < 3; k++) col.set([c.r, c.g, c.b], (f + k) * 3);
      }
      // leichte Dicke: Facetten heben sich wellig an
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i); const w = (fbm(v.x * 0.4, v.y * 0.4, 1, 2, s0 + 5) - 0.5) * R * 0.08; pos.setZ(i, w); }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.deleteAttribute('uv'); geo.deleteAttribute('normal');
      const disk = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      disk.rotation.x = -Math.PI / 2; disk.name = 'disk';
      const spinG = new THREE.Group(); spinG.add(disk); tiltG.add(spinG); triangles += n / 3;
      if (softD && H.thickness > 0) { // Dicke: mehrere leuchtende Schichten übereinander, innen dicker -> von der Seite ein voller Streifen statt Papier
        const nL = 6, base = geo.attributes.position.array, bc = geo.attributes.color.array;
        // Additiv wird im Bildraum (sRGB) gemischt -> Anteil je Schicht im sRGB-Raum aufteilen, sonst wird die Scheibe weiß
        const toS = (x) => (x <= 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055), toL = (x) => (x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4));
        for (let i = 0; i < bc.length; i++) bc[i] = toL(toS(Math.max(0, bc[i])) * 1.0 / nL);
        for (let l = 1; l < nL; l++) {
          const g2 = geo.clone(), pa = g2.attributes.position.array, off = (l / (nL - 1) - 0.5) * 2;
          for (let i = 0; i < pa.length; i += 3) { const rr = (Math.hypot(base[i], base[i + 1]) - din) / (dout - din); pa[i + 2] = base[i + 2] + off * R * 0.09 * H.thickness * (1 - 0.75 * clamp(rr, 0, 1)); }
          const m2 = new THREE.Mesh(g2, disk.material); m2.rotation.x = -Math.PI / 2; spinG.add(m2); triangles += n / 3;
        }
        const pa0 = geo.attributes.position.array; for (let i = 0; i < pa0.length; i += 3) { const rr = (Math.hypot(pa0[i], pa0[i + 1]) - din) / (dout - din); pa0[i + 2] += -R * 0.09 * H.thickness * (1 - 0.75 * clamp(rr, 0, 1)); }
      }
      anim.push((t) => { spinG.rotation.y = -t * H.speed; });
      }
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

    // Weiche Normalen für ein nicht indiziertes Netz: Flächennormalen je Position mitteln
    function smoothNormals(mg) {
      const P = mg.attributes.position.array, N = mg.attributes.normal.array, acc = new Map(), kq = (i) => Math.round(P[i] * 1e4) + ',' + Math.round(P[i + 1] * 1e4) + ',' + Math.round(P[i + 2] * 1e4);
      for (let i = 0; i < P.length; i += 3) { const kk = kq(i); const v = acc.get(kk) || [0, 0, 0]; v[0] += N[i]; v[1] += N[i + 1]; v[2] += N[i + 2]; acc.set(kk, v); }
      for (let i = 0; i < P.length; i += 3) { const v = acc.get(kq(i)), l = Math.hypot(v[0], v[1], v[2]) || 1; N[i] = v[0] / l; N[i + 1] = v[1] / l; N[i + 2] = v[2] / l; }
      mg.attributes.normal.needsUpdate = true;
    }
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
      shatterChance: 0.05,
      // Baukasten 3: Farbregel für 'komplett zufällig' – Helligkeiten gespreizt, kein Grau (blasse, fast gleiche Paletten sahen am schlechtesten aus)
      palette: { minSat: 0.4, light: [0.3, 0.78], strength: 0.75 }
    };
    // hex -> [h, s, l] (alles 0..1, im sRGB-Raum gerechnet)
    function hexHsl(hex) {
      const n = parseInt(String(hex).replace('#', ''), 16), r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
      if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
      return [h, s, l];
    }
    function hslHex(h, s, l) {
      const f = (n) => { const k = (n + h * 12) % 12, a2 = s * Math.min(l, 1 - l); return Math.round(255 * (l - a2 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
      return '#' + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, '0')).join('');
    }
    function fixPalette(pal) {
      const R = RANDOM_RULES.palette, hs = pal.map(hexHsl), n = pal.length;
      const order = hs.map((c, i) => i).sort((i, j) => hs[i][2] - hs[j][2]);
      const out = pal.slice();
      order.forEach((i, rank) => {
        const t = R.light[0] + (R.light[1] - R.light[0]) * (n > 1 ? rank / (n - 1) : 0.5);
        const [h, s, l] = hs[i];
        out[i] = hslHex(h, Math.max(s, R.minSat), l * (1 - R.strength) + t * R.strength);
      });
      return out;
    }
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
      const wild = colorMode === 'random' || colorMode === 'wild';
      const palette = wild ? Array.from({ length: nCol }, () => anyColor(r)) : randomPalette(r, nCol, info.sat, pick(schemes));
      const modes = tier === 0 ? ['patches', 'height', 'latitude'] : ['patches', 'height', 'swirl', 'bands', 'latitude', 'swirl'];
      const mode = pick(modes);
      const p = {
        name: info.label + ' ' + (seed >>> 0).toString(36).toUpperCase(),
        rarity, seed: seed | 0,
        shape: { radius: 5, detail: 32, smooth: 1, gloss: 0, crisp: true },
        relief: { strength: 0.04 + r() * 0.07, scale: 1.2 + r() * 2.5, octaves: 2, ridged: r() < 0.3 ? 0.5 + r() * 0.5 : 0, terraces: r() < 0.15 ? 3 + Math.floor(r() * 4) : 0, sea: mode === 'height' && r() < 0.5 ? -0.1 + r() * 0.3 : null },
        color: { palette, mode, jitter: 0.015, noise: 0.2 + r() * 0.5, heightShade: 0.3, sea: wild ? anyColor(r) : hsl(r(), 0.55, 0.45) },
        patches: { count: 6 + Math.floor(r() * 30), size: [0.2 + r() * 0.2, 0.4 + r() * 0.5], softness: (r() < 0.3 && r(), 0) /* Baukasten 2: Zufall immer harte Kante + Stufe (Nicolas 02.12.), Zufallszüge bleiben gleich */, warp: 0.2 + r() * 0.8, raise: tier >= 1 && r() < 0.4 ? 0.3 + r() * 0.5 : 0 },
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
        spikes: () => { const clustered = r() < 0.6; p.spikes = { count: clustered ? 60 + Math.floor(r() * 80) : 50 + Math.floor(r() * 150), clusters: clustered ? 2 + Math.floor(r() * 5) : 0, spread: 0.25 + r() * 0.2, length: clustered ? [0.2, 0.35 + r() * 0.25] : [0.06, 0.12 + r() * 0.12], width: clustered ? 0.06 : 0.035, color: accent, glow: tier >= 3 ? 0.6 + r() * 0.8 : 0, where: r() < 0.6 ? 'patches' : 'all' }; if (p.color.mode !== 'patches' || clustered) p.spikes.where = 'all'; Object.assign(p.spikes, { style: 'shard', thick: 1.8, gradient: 0.7, tilt: 0.5 }); },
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
      // Baukasten 2: fast nie ganz glatt (Nicolas, 02.12.2026). Eigener Zufall, damit Farben und Merkmale der Seeds gleich bleiben.
      const r2 = rng(Math.imul(seed | 0, 7919) ^ 0x5bd1);
      if (!p.patches.raise && r2() < 0.85) p.patches.raise = 0.3 + r2() * 0.4;
      if (!p.pattern.raise && r2() < 0.9) p.pattern.raise = 0.5 + r2() * 0.6;
      if (p.relief.strength < 0.06) p.relief.strength = 0.06;
      if (colorMode === 'random') p.color.palette = fixPalette(p.color.palette); // Baukasten 3: Farbregel ('wild' = ohne Regel)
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
