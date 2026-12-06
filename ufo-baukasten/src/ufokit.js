/*
 * UfoKit (Skizze für Vorschaubilder) – Low-Poly-Untertassen aus JSON im G2-Stil:
 * Farbgrenzen liegen genau auf Netzkanten (keine Treppen), Stufen haben echte Wände.
 *
 *   const kit = createUfoKit(THREE);
 *   const json = kit.randomUfo(seed, 'epic', { form: 'rund' });   // 'rund' | 'facette' | 'knete'
 *   const group = kit.buildUfo(json);   // reine Funktion: gleiches JSON -> gleiches UFO
 *   kit.updateUfo(group, seconds);
 *   kit.attachStyleLights(camera);      // Licht oben links (wie PlanetKit)
 *
 * Noch NICHT der Baukasten – nur für Vergleichsbilder. Getestet mit three.js r147.
 */
(function (root) {
  'use strict';
  function createUfoKit(THREE) {
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
    const RARITIES = ['common', 'rare', 'epic', 'legendary', 'mythic'];
    const RARITY_COLOR = { common: '#b8c0cc', rare: '#4da3ff', epic: '#b05cff', legendary: '#ffb02e', mythic: '#ff3d6e' };

    // ---------- Drehkörper mit Zonen-Farben ----------
    // prof: [{r, y, zone}] von der Mitte oben nach außen, über den Rand, unten zurück zur Mitte.
    // zone gilt für das Stück von Punkt i bis i+1. Farbe pro Zone + optional Felder-Muster rundum.
    function lathe(prof, seg, colorOf, opts) {
      const flat = opts.flat, crease = Math.cos((opts.crease || 38) * Math.PI / 180);
      const n = prof.length - 1, sn = [];
      for (let i = 0; i < n; i++) {
        const dr = prof[i + 1].r - prof[i].r, dy = prof[i + 1].y - prof[i].y, l = Math.hypot(dr, dy) || 1;
        sn.push([-dy / l, dr / l]);
      }
      // Normalen an Punkten: weich, außer an Knicken (Stufenkanten)
      const nA = [], nB = []; // Normale am Anfang/Ende jedes Stücks
      for (let i = 0; i < n; i++) {
        const own = sn[i];
        const mix = (o) => { if (!o) return own; const d = own[0] * o[0] + own[1] * o[1]; if (d < crease) return own; const x = own[0] + o[0], y = own[1] + o[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
        nA.push(i > 0 ? mix(sn[i - 1]) : own); nB.push(i < n - 1 ? mix(sn[i + 1]) : own);
      }
      const pos = [], nrm = [], col = [];
      const off = opts.phase || 0;
      for (let i = 0; i < n; i++) {
        const a = prof[i], b = prof[i + 1];
        if (Math.abs(a.r - b.r) < 1e-6 && Math.abs(a.y - b.y) < 1e-6) continue;
        for (let k = 0; k < seg; k++) {
          const t0 = (k / seg) * Math.PI * 2 + off, t1 = ((k + 1) / seg) * Math.PI * 2 + off;
          const c = colorOf(prof[i].zone, k, i);
          const P = (p, t) => [p.r * Math.cos(t), p.y, p.r * Math.sin(t)];
          const N = (nn, t) => [nn[0] * Math.cos(t), nn[1], nn[0] * Math.sin(t)];
          const q = [[P(a, t0), N(nA[i], t0)], [P(b, t0), N(nB[i], t0)], [P(b, t1), N(nB[i], t1)], [P(a, t1), N(nA[i], t1)]];
          const tris = [[0, 2, 1], [0, 3, 2]];
          for (const tr of tris) {
            if ((tr[0] === 0 && a.r < 1e-6 && tr[1] === 3) || false) continue;
            for (const j of tr) { pos.push(...q[j][0]); nrm.push(...q[j][1]); col.push(c.r, c.g, c.b); }
          }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      if (flat) g.computeVertexNormals(); else g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      return g;
    }

    // Erhabene Platte auf einem Stück des Profils: Deckel + 4 echte Wände (G2-Stufen)
    function raisedPanel(a, b, t0, t1, h, sub, color) {
      const dr = b.r - a.r, dy = b.y - a.y, l = Math.hypot(dr, dy) || 1, no = [-dy / l, dr / l];
      const P = (p, t, o) => new THREE.Vector3((p.r + no[0] * o) * Math.cos(t), p.y + no[1] * o, (p.r + no[0] * o) * Math.sin(t));
      const pos = [], col = [];
      const push = (...vs) => vs.forEach((v) => { pos.push(v.x, v.y, v.z); col.push(color.r, color.g, color.b); });
      for (let s = 0; s < sub; s++) {
        const u0 = t0 + (t1 - t0) * s / sub, u1 = t0 + (t1 - t0) * (s + 1) / sub;
        const A = P(a, u0, h), B = P(b, u0, h), C = P(b, u1, h), D = P(a, u1, h);
        push(A, C, B, A, D, C);
        const A0 = P(a, u0, 0), B0 = P(b, u0, 0), C0 = P(b, u1, 0), D0 = P(a, u1, 0);
        push(A0, D, A, A0, D0, D);  // innere Wand
        push(B0, B, C, B0, C, C0);  // äußere Wand
      }
      const A = P(a, t0, h), B = P(b, t0, h), A0 = P(a, t0, 0), B0 = P(b, t0, 0);
      push(A0, A, B, A0, B, B0);
      const C = P(b, t1, h), D = P(a, t1, h), C0 = P(b, t1, 0), D0 = P(a, t1, 0);
      push(D0, C, D, D0, C0, C);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.computeVertexNormals();
      return g;
    }

    const clayMat = (flat) => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: !!flat, roughness: 0.9, metalness: 0 });
    const glowMat = (c, k) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k == null ? 1.6 : k, roughness: 0.5, flatShading: true });

    // ---------- UFO bauen ----------
    function buildUfo(u) {
      const g = new THREE.Group(); g.name = u.name;
      const pal = u.palette.map((h) => new THREE.Color(h));
      const accent = new THREE.Color(u.accent), glow = new THREE.Color(u.glow);
      const f = u.form, R = u.radius, seg = f.segments, flat = f.flat;
      const body = new THREE.Group(); g.add(body); g.userData.spin = body;

      // Profil der Scheibe
      const prof = [];
      const top = u.hull.top, bot = u.hull.bottom, t = u.hull.rim, bulge = u.hull.bulge;
      const tiers = u.hull.tiers;   // [{at: r-Anteil, step: Höhe}]
      const domeR = u.dome ? u.dome.radius * R : 0;
      const topY = (x) => t / 2 + top * Math.pow(1 - x * x, f.puff);
      const topAt = (x) => topY(x) + tiers.reduce((s, q) => s + (q.at > x ? q.step : 0), 0);
      const botY = (x) => -t / 2 - bot * Math.pow(1 - x * x, f.puff);
      // oben: von Kuppelrand nach außen, mit Stufen
      const xs = []; for (let i = 0; i <= f.rings; i++) xs.push(i / f.rings);
      let x0 = domeR / R; prof.push({ r: 0, y: topY(0) + 0.0, zone: 'deck' });
      if (x0 > 0) prof.push({ r: x0 * R, y: topY(x0), zone: 'deck' });
      let zoneIdx = 0; let lift = tiers.reduce((s, q) => s + q.step, 0);
      const pts = xs.filter((x) => x > x0 + 0.02);
      const tierAt = tiers.map((q) => q.at).sort((a, b) => a - b);
      let ti = 0;
      const all = pts.concat(tierAt).sort((a, b) => a - b);
      for (const x of all) {
        const isTier = ti < tiers.length && Math.abs(x - tiers[ti].at) < 1e-9;
        const zn = 'top' + zoneIdx;
        if (isTier) {
          prof.push({ r: x * R, y: topY(x) + lift, zone: 'wall' + zoneIdx });
          lift -= tiers[ti].step; ti++; zoneIdx++;
          prof.push({ r: x * R, y: topY(x) + lift, zone: 'top' + zoneIdx });
        } else prof.push({ r: x * R, y: topY(x) + lift, zone: zn });
      }
      // Rand (Wulst)
      const rimPts = f.rimRound;
      for (let i = 1; i < rimPts; i++) {
        const a = Math.PI / 2 - Math.PI * i / rimPts;
        prof.push({ r: R + bulge * Math.cos(a), y: (t / 2) * Math.sin(a), zone: 'rim' });
      }
      // unten
      const coreR = u.core ? u.core.radius * R : 0;
      for (let i = f.rings; i >= 0; i--) {
        const x = i / f.rings; if (x * R < coreR - 1e-6) break;
        prof.push({ r: x * R, y: botY(x), zone: x > 0.72 ? 'under0' : 'under1' });
      }
      if (coreR > 0) { prof.push({ r: coreR, y: botY(coreR / R), zone: 'corewall' }); prof.push({ r: coreR * 0.92, y: botY(coreR / R) - u.core.depth, zone: 'core' }); prof.push({ r: 0, y: botY(coreR / R) - u.core.depth * 1.15, zone: 'core' }); }
      // Zonen -> Farbe
      const zc = u.zones;
      const colorOf = (zone, k) => {
        const z = zc[zone] != null ? zc[zone] : (zone.startsWith('wall') ? zc.wall : zone.startsWith('top') ? zc.top : 0);
        if (z === 'glow') return glow;
        if (z === 'accent') return accent;
        const pt = u.panels && u.panels[zone];
        if (pt) { const per = seg / pt.count; if (Math.floor(k / (per / 2)) % 2 === 1) return pal[pt.color % pal.length]; }
        return pal[z % pal.length];
      };
      const hull = new THREE.Mesh(lathe(prof, seg, colorOf, { flat }), clayMat(flat));
      body.add(hull);
      // Unterseite-Leuchtkern
      if (u.core) {
        const cg = new THREE.Mesh(new THREE.CircleGeometry(coreR * 0.9, Math.max(8, seg / 2)), glowMat(glow, 2.2));
        cg.rotation.x = Math.PI / 2; cg.position.y = botY(coreR / R) - u.core.depth * 1.15 - 0.02; body.add(cg);
      }
      // erhabene Platten
      (u.plates || []).forEach((pl) => {
        const zi = prof.findIndex((p) => p.zone === pl.zone);
        if (zi < 0) return;
        const a = prof[zi], b = prof[zi + 1];
        for (let k = 0; k < pl.count; k++) {
          const c0 = (k / pl.count) * Math.PI * 2 + pl.phase, w = (Math.PI * 2 / pl.count) * pl.width;
          const m = new THREE.Mesh(raisedPanel({ r: a.r + (b.r - a.r) * 0.12, y: a.y + (b.y - a.y) * 0.12 }, { r: a.r + (b.r - a.r) * 0.88, y: a.y + (b.y - a.y) * 0.88 }, c0, c0 + w, pl.height, Math.max(2, Math.round(seg * w / (Math.PI * 2)) * 2), pl.color === 'accent' ? accent : pal[pl.color % pal.length]), clayMat(true));
          body.add(m);
        }
      });
      // Kuppel
      if (u.dome) {
        const d = u.dome, dp = [], dr = domeR, baseY = topY(dr / R) + tiers.reduce((s, q) => s + q.step, 0) - 0.05;
        const n = f.domeRings;
        dp.push({ r: 0, y: baseY + dr * d.height, zone: 'glass' });
        for (let i = 1; i <= n; i++) { const a = (Math.PI / 2) * i / n; dp.push({ r: dr * Math.sin(a), y: baseY + dr * d.height * Math.cos(a), zone: (d.band && i === n - 1) ? 'band' : 'glass' }); }
        dp.push({ r: dr * 1.02, y: baseY - 0.05, zone: 'band' });
        const dc = (z, k) => (z === 'band' ? (d.windows && k % 4 < 2 ? glow : accent) : new THREE.Color(d.color));
        const dm = new THREE.Mesh(lathe(dp, seg, dc, { flat, phase: Math.PI / seg }), new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: !!flat, roughness: 0.35, metalness: 0, emissive: new THREE.Color(d.color), emissiveIntensity: d.glow }));
        body.add(dm);
        if (d.top) { // Antenne
          const ay = baseY + dr * d.height;
          const st = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, d.top, 6), clayMat(true)); st.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(st.geometry.attributes.position.count).fill(0).flatMap(() => [accent.r, accent.g, accent.b]), 3));
          st.position.y = ay + d.top / 2; body.add(st);
          const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 1), glowMat(glow, 2)); ball.position.y = ay + d.top + 0.15; body.add(ball);
        }
      }
      // Randlichter
      if (u.lights) {
        const L = u.lights;
        for (let i = 0; i < L.count; i++) {
          const a = (i / L.count) * Math.PI * 2;
          const m = new THREE.Mesh(new THREE.IcosahedronGeometry(L.size, f.flat ? 0 : 1), glowMat(i % 2 && L.alt ? glow : new THREE.Color(L.color), L.strength));
          m.position.set((R + bulge * 0.95) * Math.cos(a), 0, (R + bulge * 0.95) * Math.sin(a)); body.add(m);
        }
      }
      // Flossen
      (u.fins ? [u.fins] : []).forEach((fn) => {
        for (let i = 0; i < fn.count; i++) {
          const a = (i / fn.count) * Math.PI * 2 + 0.3;
          const r0 = R * 0.5, r1 = R * 0.96, h = fn.height, L = r1 - r0, y0 = topAt(0.5) - 0.12, y1 = topAt(0.96) - 0.12;
          const sh = new THREE.Shape(); sh.moveTo(0, y0); sh.lineTo(L * 0.5, topAt(0.73) - 0.12); sh.lineTo(L, y1); sh.lineTo(L * 0.35, y0 + h); sh.lineTo(0, y0 + h * 0.8);
          const eg = new THREE.ExtrudeGeometry(sh, { depth: 0.34, bevelEnabled: false }); eg.translate(0, 0, -0.17);
          const c = fn.color === 'accent' ? accent : pal[fn.color % pal.length];
          eg.setAttribute('color', new THREE.Float32BufferAttribute(new Array(eg.attributes.position.count).fill(0).flatMap(() => [c.r, c.g, c.b]), 3));
          const m = new THREE.Mesh(eg, clayMat(true));
          m.position.set(r0 * Math.cos(a), 0, r0 * Math.sin(a));
          m.rotation.y = -a; body.add(m);
        }
      });
      // Beine
      if (u.legs) {
        for (let i = 0; i < u.legs.count; i++) {
          const a = (i / u.legs.count) * Math.PI * 2 + 0.5, rr = R * 0.6;
          const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, u.legs.length, 6), clayMat(true));
          const c = pal[1 % pal.length]; m.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(m.geometry.attributes.position.count).fill(0).flatMap(() => [c.r, c.g, c.b]), 3));
          m.position.set(rr * Math.cos(a), botY(0.6) - u.legs.length / 2 + 0.2, rr * Math.sin(a)); m.rotation.z = 0.25 * Math.cos(a); m.rotation.x = -0.25 * Math.sin(a); body.add(m);
          const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.45, 0.14, 8), glowMat(accent, 0.2)); foot.position.set((rr + 0.3) * Math.cos(a), botY(0.6) - u.legs.length + 0.25, (rr + 0.3) * Math.sin(a)); body.add(foot);
        }
      }
      // Kristalle
      if (u.crystals) {
        const C = u.crystals, cr = rng(C.seed);
        for (let i = 0; i < C.count; i++) {
          const a = (i / C.count) * Math.PI * 2 + cr() * 0.2, len = C.length * (0.6 + cr() * 0.6);
          const m = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), glowMat(new THREE.Color(C.color), 0.9)); m.scale.set(0.28, len, 0.28);
          m.position.set((R + bulge + len * 0.55) * Math.cos(a), 0, (R + bulge + len * 0.55) * Math.sin(a));
          m.rotation.y = -a; m.rotation.z = -Math.PI / 2 + (cr() - 0.5) * 0.5; body.add(m);
        }
      }
      // Leucht-Fuge zwischen Stufen (Mythic)
      if (u.seam) {
        const tg = new THREE.TorusGeometry(R + bulge * 1.02, 0.08, 6, seg); tg.rotateX(Math.PI / 2);
        body.add(new THREE.Mesh(tg, glowMat(glow, 2.2)));
      }
      // Ringe (Legendary+)
      const rings = new THREE.Group(); g.add(rings); g.userData.rings = rings;
      (u.rings || []).forEach((rg, i) => {
        const pr = [];
        const w = rg.width, rr = rg.radius * R, th = rg.thickness;
        pr.push({ r: rr, y: th / 2, zone: 'a' }, { r: rr + w, y: th / 2, zone: 'w' }, { r: rr + w, y: -th / 2, zone: 'b' }, { r: rr, y: -th / 2, zone: 'w' }, { r: rr, y: th / 2, zone: 'w' });
        const ring = new THREE.Mesh(lathe(pr, seg, (z, k) => (z === 'w' ? accent : (rg.dashes && k % 4 < 2 ? glow : pal[rg.color % pal.length])), { flat: true, crease: 10 }), clayMat(true));
        ring.rotation.set(rg.tilt[0], 0, rg.tilt[1]); ring.userData.speed = rg.speed; rings.add(ring);
      });
      // Drohnen (kleine Mini-Untertassen)
      const drones = new THREE.Group(); g.add(drones); g.userData.drones = drones;
      (u.drones || []).forEach((d) => {
        const dp = [{ r: 0, y: 0.35, zone: 'a' }, { r: 0.5, y: 0.28, zone: 'a' }, { r: 0.9, y: 0.06, zone: 'b' }, { r: 0.95, y: 0, zone: 'b' }, { r: 0.9, y: -0.06, zone: 'b' }, { r: 0.4, y: -0.22, zone: 'c' }, { r: 0, y: -0.25, zone: 'c' }];
        const m = new THREE.Mesh(lathe(dp, Math.min(seg, 16), (z) => (z === 'a' ? glow : z === 'b' ? accent : pal[0]), { flat }), clayMat(flat));
        m.scale.setScalar(d.size); m.userData = d; drones.add(m);
      });
      g.rotation.set(u.tilt, 0, 0);
      g.userData.maxRadius = R + bulge + (u.crystals ? u.crystals.length * 1.2 : 0);
      (u.rings || []).forEach((rg) => { g.userData.maxRadius = Math.max(g.userData.maxRadius, rg.radius * R + rg.width); });
      (u.drones || []).forEach((d) => { g.userData.maxRadius = Math.max(g.userData.maxRadius, d.distance * R + d.size); });
      updateUfo(g, 0);
      return g;
    }

    function updateUfo(g, s) {
      g.userData.spin.rotation.y = s * 0.25;
      g.userData.rings.children.forEach((r) => { r.rotation.y = s * r.userData.speed; });
      g.userData.drones.children.forEach((m) => { const d = m.userData, a = d.phase + s * d.speed; m.position.set(Math.cos(a) * d.distance * 5, d.height + Math.sin(a * 2) * 0.2, Math.sin(a) * d.distance * 5); m.rotation.y = s; });
    }

    // ---------- Zufalls-UFO ----------
    const FORMS = {
      rund: { segments: 48, flat: false, puff: 1.0, rings: 7, rimRound: 6, domeRings: 8 },
      facette: { segments: 14, flat: true, puff: 1.0, rings: 4, rimRound: 3, domeRings: 4 },
      knete: { segments: 40, flat: false, puff: 0.55, rings: 7, rimRound: 10, domeRings: 8 }
    };
    function randomUfo(seed, rarity, opts) {
      const r = rng(seed), tier = Math.max(0, RARITIES.indexOf(rarity));
      const formName = (opts && opts.form) || 'rund', form = Object.assign({}, FORMS[formName]);
      const pick = (a) => a[Math.floor(r() * a.length)];
      const anyColor = () => '#' + Math.floor(r() * 0x1000000).toString(16).padStart(6, '0');
      const hsl = (h, s, l) => '#' + new THREE.Color().setHSL(((h % 1) + 1) % 1, s, l).getHexString();
      const nCol = 3 + Math.min(2, tier);
      const palette = (opts && opts.colors === 'harmonic')
        ? (() => { const h = r(); return Array.from({ length: nCol }, (_, i) => hsl(h + [0, 0.5, 0.08, 0.42, 0.16][i], 0.35 + 0.12 * tier, 0.35 + 0.4 * ((i * 0.37 + r() * 0.3) % 1))); })()
        : Array.from({ length: nCol }, anyColor);
      const R = 5;
      const knete = formName === 'knete';
      const u = {
        name: 'UFO ' + (seed >>> 0).toString(36).toUpperCase(), seed, rarity, radius: R, form,
        palette, accent: anyColor(), glow: RARITY_COLOR[rarity],
        tilt: 0,
        hull: { top: 0.9 + r() * 0.7, bottom: 0.6 + r() * 0.5, rim: knete ? 0.9 + r() * 0.3 : 0.35 + r() * 0.25, bulge: knete ? 0.55 : 0.2 + r() * 0.15, tiers: [] },
        zones: { deck: 0, top: 0, top0: 0, top1: 1, top2: 2, top3: 0, wall: 'accent', rim: 1, under0: 2 % nCol, under1: 0, corewall: 'accent', core: 'glow' },
        dome: { radius: 0.3 + r() * 0.14, height: 0.7 + r() * 0.5, color: anyColor(), glow: 0.15, band: tier >= 1, windows: tier >= 2, top: tier >= 2 && r() < 0.6 ? 0.8 + r() * 0.6 : 0 },
        core: tier >= 1 ? { radius: 0.18 + r() * 0.08, depth: 0.25 } : null,
        lights: tier >= 1 ? { count: [0, 10, 12, 16, 20][tier], size: 0.17 + 0.03 * tier, color: RARITY_COLOR[rarity], strength: 1.4 + 0.3 * tier, alt: tier >= 3 } : { count: 8, size: 0.14, color: '#fff2c4', strength: 0.5 },
        panels: {}, plates: [], rings: [], drones: [], fins: null, legs: null, crystals: null, seam: false
      };
      // Stufen: Common 1, Rare 1-2, Epic 2, Legendary/Mythic 2-3
      const nT = [1, 1 + (r() < 0.5 ? 1 : 0), 2, 2 + (r() < 0.5 ? 1 : 0), 3][tier];
      const ats = [0.5, 0.7, 0.85].slice(3 - nT).map((a) => a + (r() - 0.5) * 0.06);
      u.hull.tiers = ats.map(() => ({ step: knete ? 0.32 + r() * 0.15 : 0.22 + r() * 0.15 }));
      ats.forEach((a, i) => { u.hull.tiers[i].at = a; });
      // Felder-Muster rundum (Common: keins)
      if (tier >= 1) { const z = pick(['rim', 'top' + (nT - 1), 'under0']); u.panels[z] = { count: pick([6, 8, 12].filter((c) => form.segments % c === 0 || form.flat)), color: 3 % nCol }; if (form.flat) u.panels[z].count = 7; }
      if (tier >= 3) u.panels.top1 = { count: 8, color: 4 % nCol };
      // erhabene Platten (Epic+)
      if (tier >= 2) u.plates.push({ zone: 'top' + Math.max(0, nT - 1), count: [0, 0, 4, 6, 8][tier], width: 0.45, height: 0.18, phase: r() * 6, color: 'accent' });
      if (tier >= 4) u.plates.push({ zone: 'under0', count: 6, width: 0.4, height: 0.16, phase: r() * 6, color: 1 });
      if (tier >= 2 && r() < 0.55) u.fins = { count: tier >= 3 ? 4 : 3, height: 0.9 + r() * 0.5, color: 'accent' };
      if (tier === 0 && r() < 0.5) u.legs = { count: 3, length: 1.2 };
      if (tier >= 3) u.rings.push({ radius: 1.13, width: 0.34, thickness: 0.16, tilt: [0.25 + r() * 0.2, (r() - 0.5) * 0.3], speed: 0.4, color: 1, dashes: true });
      if (tier >= 4) u.rings.push({ radius: 1.27, width: 0.18, thickness: 0.12, tilt: [-0.35, 0.3], speed: -0.6, color: 2, dashes: false });
      if (tier >= 3) for (let i = 0; i < tier - 1; i++) u.drones.push({ size: 0.85, distance: 1.38 + 0.06 * i, height: 1.1 - i * 1.3, speed: 0.5, phase: i * 2.3 + r() });
      if (tier >= 4) { u.crystals = { count: 10, length: 1.0, color: RARITY_COLOR.mythic, seed: seed + 7 }; u.seam = true; }
      return u;
    }

    const KEY_DIR = new THREE.Vector3(-1.3, 1.1, 0.5).normalize();
    function attachStyleLights(camera) {
      const key = new THREE.DirectionalLight('#fff3df', 2.7); key.position.copy(KEY_DIR);
      const rim = new THREE.DirectionalLight('#7fa8ff', 3); rim.position.set(1.1, -0.6, -1.0);
      const amb = new THREE.HemisphereLight('#9fb2d9', '#2a2238', 2);
      camera.add(key, key.target, rim, rim.target, amb);
    }
    return { buildUfo, updateUfo, randomUfo, attachStyleLights, RARITIES, RARITY_COLOR, FORMS };
  }
  root.createUfoKit = createUfoKit;
})(typeof window !== 'undefined' ? window : globalThis);
