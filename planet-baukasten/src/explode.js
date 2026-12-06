/*
 * Explode – Burn-Explosion für Planeten aus der Planeten-JSON.
 *
 *   const ex = createExploder(THREE, kit);
 *   const boom = ex.explodePlanet(planetJson, group, opts);  // group = kit.buildPlanet(planetJson)
 *   scene.add(boom.object); group.visible = false;
 *   boom.update(t);           // t = Sekunden seit Start. Reine Funktion der Zeit: gleiches t -> gleiches Bild.
 *   boom.shake(t)             // Kamera-Wackeln als {x,y,z}
 *   boom.dispose();
 *   ex.explodePlan(planetJson, opts)  // nur Daten: Zeiten, Farben, Ereignisse (für Server und Klang)
 *
 * opts.style wählt die Art der Explosion (STYLES): feuerwerk, supernova, kristall, schwarzloch, asche, kette.
 * Alles hängt nur von der Planeten-JSON (inkl. Seed) und den Optionen ab, nicht von globalem Zufall.
 * Online heißt das: der Server schickt "Planet + Art + Startzeit", jeder Client rechnet dieselbe Explosion.
 * Brocken und Funken laufen komplett im Shader, die CPU setzt pro Bild nur ein paar Uniforms.
 */
(function (root) {
  'use strict';

  function createExploder(THREE, kit) {
    const TIERS = ['common', 'rare', 'epic', 'legendary', 'mythic'];

    // Regler. 1 = Standard. Jede Stil-Änderung hat hier einen Wert.
    const EXPLODE_DEFAULTS = {
      style: 'feuerwerk', // Art der Explosion, siehe STYLES
      power: 1,      // Gesamtstärke (Wurfweite, Schockwelle, Wackeln)
      chunks: 1,     // Anzahl Brocken
      sparks: 1,     // Funkenmenge
      shells: 1,     // Anzahl Feuerwerk-Salven
      charge: 1,     // Dauer des Aufladens vor dem Knall
      vivid: 0.6,    // 0 = exakt Planetfarben, 1 = kräftig aufgehellt
      bright: 1,     // Leuchtkraft der Funken
      trail: 1,      // Schweiflänge
      droop: 0.3,    // Absinken der Funken (Feuerwerk-Gefühl)
      linger: 1,     // Nachglühen / Lebensdauer
      shock: 1,      // Schockwelle
      flash: 1,      // Blitz und Feuerball
      heat: 1,       // Glut in den Brocken
      shape: 'round',// Funkenform: 'round' | 'diamond'
      crackle: 'standard', // Knister-Variante (Asche). Entscheidung 30.11.: Standard bleibt, Varianten nur noch zum Ausprobieren
      tier: null     // Stufe 0..4 erzwingen, null = aus Seltenheit
    };

    // Was jede Seltenheit bekommt. Höher = länger, mehr, heller, neue Effekte.
    const PROFILE = [
      { charge: 1.0, chunks: 34, shells: 2, per: 150, main: 450, inflow: 0, implode: 0, waves: 1, glitter: 0, shift: 0, remnant: 0, fireball: 1.6 },
      { charge: 1.2, chunks: 46, shells: 4, per: 180, main: 650, inflow: 60, implode: 0, waves: 1, glitter: 0.15, shift: 0, remnant: 0, fireball: 1.9 },
      { charge: 1.5, chunks: 60, shells: 6, per: 210, main: 900, inflow: 140, implode: 0.04, waves: 1, glitter: 0.35, shift: 0.5, remnant: 0, fireball: 2.2 },
      { charge: 2.0, chunks: 78, shells: 9, per: 240, main: 1200, inflow: 320, implode: 0.12, waves: 2, glitter: 0.55, shift: 1, remnant: 250, fireball: 2.7 },
      { charge: 2.6, chunks: 96, shells: 14, per: 260, main: 1600, inflow: 650, implode: 0.22, waves: 3, glitter: 0.8, shift: 1, remnant: 700, fireball: 3.6 }
    ];

    // Sechs Arten. Jede baut Brocken, Funken, Wellen und Klang anders.
    //  frag.mode: 'voronoi' = große Brocken, 'tri' = jedes Dreieck einzeln, 'suck' = in die Mitte gesogen
    //  frag.delay: 'none' alle zugleich, 'sweep' Brandfront über den Planeten, 'chain' Kettenreaktion
    //  span: Sekunden zwischen Beginn und Hauptknall (Kette, Sog, Brandfront)
    const STYLES = {
      feuerwerk: {
        label: 'Feuerwerk', desc: 'Planet platzt, Brocken fliegen, dann Salven in seinen Farben.',
        charge: 1, span: 0, bangAtEnd: false, core: 'glow', fire: 1, flashK: 1, waves: 1, extent: 7,
        frag: { mode: 'voronoi', k: 1, speed: [1.7, 3.7], drag: 0.75, life: [2.4, 4.6], spin: 1, heat: 1, front: 0, glint: 0, wind: 0, delay: 'none' },
        sparks: ['inflow', 'main', 'shells', 'remnant'], sound: 'feuerwerk'
      },
      supernova: {
        label: 'Supernova', desc: 'Langes Einsaugen, greller Kern, riesige Lichtschalen, Nebel bleibt stehen.',
        charge: 1.6, span: 0, bangAtEnd: false, core: 'glow', fire: 2.2, flashK: 2.6, waves: 3, waveK: 1.4, extent: 9,
        frag: { mode: 'voronoi', k: 0.6, speed: [5, 8], drag: 0.7, life: [0.7, 1.5], spin: 2, heat: 3, front: 0, glint: 0, wind: 0, delay: 'none' },
        sparks: ['inflow2', 'nova', 'novaRings', 'nebula'], sound: 'supernova'
      },
      kristall: {
        label: 'Kristallbruch', desc: 'Kein Feuer. Der Planet zerspringt wie Glas, Splitter schweben glitzernd davon.',
        charge: 0.9, span: 0, bangAtEnd: false, core: 'none', fire: 0, flashK: 0.5, waves: 1, waveK: 0.7, waveThin: true, extent: 5.5,
        frag: { mode: 'voronoi', k: 2.2, speed: [0.45, 1.2], drag: 0.18, life: [6, 9], spin: 0.35, heat: 0.15, front: 0, glint: 1, wind: 0, delay: 'none' },
        sparks: ['dust', 'glints'], sound: 'kristall', defaults: { shape: 'diamond' }
      },
      schwarzloch: {
        label: 'Schwarzes Loch', desc: 'Der Planet wird in einem Strudel verschluckt, zum Schluss schießen zwei Strahlen heraus.',
        charge: 0.8, span: 3.4, bangAtEnd: true, core: 'black', fire: 0, flashK: 0.8, waves: 1, waveK: 0.8, waveAtEnd: true, extent: 6,
        frag: { mode: 'suck', k: 1.4, speed: [0, 0], drag: 1, life: [1.6, 3.2], spin: 1, heat: 1.2, front: 0, glint: 0, wind: 0, delay: 'none', swirl: 7 },
        sparks: ['inflow', 'disk', 'jets'], sound: 'schwarzloch'
      },
      asche: {
        label: 'Asche', desc: 'Eine Brandfront läuft über den Planeten, er zerfällt Dreieck für Dreieck zu Glut und Asche.',
        charge: 0.6, span: 2.8, bangAtEnd: false, core: 'glow', fire: 0, flashK: 0, waves: 0, extent: 6,
        frag: { mode: 'tri', k: 1, speed: [0.12, 0.5], drag: 0.3, life: [2.4, 4.2], spin: 3, heat: 1.6, front: 3, glint: 0, wind: 0.35, delay: 'sweep' },
        sparks: ['embers'], sound: 'asche', defaults: { droop: 0 }
      },
      kette: {
        label: 'Kettenreaktion', desc: 'Stück für Stück platzen kleine Explosionen über den Planeten, am Ende der große Knall.',
        charge: 0.5, span: 2.8, bangAtEnd: true, core: 'glow', fire: 0.8, flashK: 1, waves: 1, waveAtEnd: true, extent: 7,
        frag: { mode: 'voronoi', k: 1.1, speed: [1.4, 3], drag: 0.8, life: [2.2, 3.8], spin: 1.2, heat: 1.2, front: 2, glint: 0, wind: 0, delay: 'chain' },
        sparks: ['pops', 'main', 'shells'], shellK: 0.5, sound: 'kette'
      }
    };
    const STYLE_KEYS = Object.keys(STYLES);

    const rng = kit._noise.rng;
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
    const col = (hex) => { const c = new THREE.Color(); try { c.set(hex); } catch (e) { c.set('#ffffff'); } return c; };

    function options(o) {
      const out = Object.assign({}, EXPLODE_DEFAULTS, o || {});
      if (!STYLES[out.style]) out.style = 'feuerwerk';
      for (const k of Object.keys(EXPLODE_DEFAULTS)) if (typeof EXPLODE_DEFAULTS[k] === 'number') out[k] = num(out[k], EXPLODE_DEFAULTS[k]);
      return out;
    }
    // Regler-Werte, die eine Art mitbringt (für "Art wählen" im Werkzeug)
    function styleDefaults(style) { return Object.assign({}, EXPLODE_DEFAULTS, (STYLES[style] && STYLES[style].defaults) || {}, { style }); }

    // ---------- Farben aus dem Planeten ----------
    function lift(c, vivid, minL) {
      const h = {}; c.getHSL(h);
      const s = h.s + (Math.max(h.s, 0.8) - h.s) * vivid;
      let l = h.l + (clamp(h.l, 0.52, 0.68) - h.l) * vivid;
      l = Math.max(l, minL);
      return new THREE.Color().setHSL(h.h, s, l);
    }
    function punch(c) { const h = {}; c.getHSL(h); return h.s * (1 - Math.abs(h.l - 0.5) * 1.4); }

    function planetColors(p, o) {
      const raw = { palette: p.color.palette.map(col), extra: [] };
      if (p.relief && p.relief.sea != null && p.color.sea) raw.extra.push(col(p.color.sea));
      const hotSrc = (p.glow && p.glow.color) || (p.shatter && p.shatter.core) || (p.spikes && p.spikes.glow > 0 && p.spikes.color) || null;
      const crystal = p.spikes ? col(p.spikes.color) : null;
      const air = p.atmosphere ? col(p.atmosphere.color) : null;
      const ringCols = []; (p.rings || []).forEach((r) => (r.bands || []).forEach((b) => ringCols.push(col(b))));
      const all = raw.palette.concat(raw.extra, ringCols, crystal ? [crystal] : [], air ? [air] : []);
      const hot = hotSrc ? col(hotSrc) : all.slice().sort((a, b) => punch(b) - punch(a))[0];
      const L = (c) => lift(c, o.vivid, 0.4);
      const hotL = lift(hot, Math.max(o.vivid, 0.7), 0.5);
      return {
        palette: raw.palette.map(L), all: all.map(L), hot: hotL,
        crystal: crystal && L(crystal), air: air && L(air), rings: ringCols.map(L),
        hex: { palette: p.color.palette.slice(), hot: '#' + hotL.getHexString() }
      };
    }

    function tierOf(p, o) {
      if (o.tier != null && o.tier !== '' && isFinite(o.tier)) return clamp(Math.round(o.tier), 0, 4);
      const i = TIERS.indexOf(p.rarity);
      return i < 0 ? 1 : i;
    }

    const rdirOf = (r) => { const z = r() * 2 - 1, ph = r() * Math.PI * 2, q = Math.sqrt(1 - z * z); return [q * Math.cos(ph), z, q * Math.sin(ph)]; };
    const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

    // ---------- Ablaufplan (reine Daten) ----------
    // Liefert Zeiten, Salven, Brocken-Verzögerungen, Farben und Ereignisse. Läuft auch ohne Grafik (Server, Klang).
    function explodePlan(json, opts) {
      const p = kit.normalizePlanet(json);
      const o = options(opts);
      const S = STYLES[o.style];
      const tier = tierOf(p, o);
      const P = PROFILE[tier];
      const R = p.shape.radius;
      const r = rng((p.seed ^ 0x2c1b3c6d ^ (STYLE_KEYS.indexOf(o.style) * 0x9e3779b1)) | 0);
      const colors = planetColors(p, o);
      const tDet = P.charge * o.charge * S.charge;
      const span = S.span * (0.85 + 0.15 * tier / 4) * (S.frag.delay === 'sweep' ? 1 : 1);
      const tMain = tDet + (S.bangAtEnd ? span : 0);

      // Brocken-Richtungen (Voronoi auf der Kugel)
      const K = Math.max(6, Math.round(P.chunks * o.chunks * S.frag.k));
      const seeds = [];
      for (let i = 0; i < K; i++) {
        const y = 1 - 2 * (i + 0.5) / K, q = Math.sqrt(1 - y * y), ph = i * 2.399963 + r() * 0.6;
        const v = [q * Math.cos(ph) + (r() - 0.5) * 0.25, y + (r() - 0.5) * 0.25, q * Math.sin(ph) + (r() - 0.5) * 0.25];
        const l = Math.hypot(v[0], v[1], v[2]); seeds.push(v.map((x) => x / l));
      }
      // Verzögerung je Brocken
      const sweepFrom = rdirOf(r);
      const seedDelay = new Array(K).fill(0);
      if (S.frag.delay === 'chain') {
        // 2-3 Ketten laufen gleichzeitig los und springen immer zum nächsten noch heilen Brocken
        const nCh = 2 + Math.floor(r() * 2), done = new Array(K).fill(false), heads = [];
        for (let c = 0; c < nCh; c++) { let i = Math.floor(r() * K); while (done[i]) i = (i + 1) % K; done[i] = true; heads.push(i); seedDelay[i] = 0; }
        let n = nCh, step = 0;
        while (n < K) {
          step++;
          for (let c = 0; c < heads.length && n < K; c++) {
            let best = -1, bd = -2;
            for (let j = 0; j < K; j++) if (!done[j]) { const d = dot3(seeds[heads[c]], seeds[j]); if (d > bd) { bd = d; best = j; } }
            done[best] = true; heads[c] = best; n++;
            seedDelay[best] = step;
          }
        }
        for (let i = 0; i < K; i++) seedDelay[i] = (seedDelay[i] / Math.max(1, step)) * span * 0.92 + r() * 0.06;
      } else if (S.frag.delay === 'sweep') {
        for (let i = 0; i < K; i++) seedDelay[i] = span * (1 - dot3(seeds[i], sweepFrom)) / 2;
      }
      const sweepDelay = (d) => span * (1 - dot3(d, sweepFrom)) / 2;

      // Feuerwerk-Salven
      const nShells = S.sparks.includes('shells') ? Math.max(0, Math.round(P.shells * o.shells * (S.shellK || 1))) : 0;
      const types = ['peony', 'peony', 'pistil'];
      if (p.rings && p.rings.length) types.push('ring', 'ring');
      if (p.spikes) types.push('crystal', 'crystal');
      if (p.glow) types.push('ember', 'ember');
      if (p.atmosphere) types.push('willow');
      if (p.moons && p.moons.length) types.push('pistil');
      if (tier >= 2) types.push('willow');
      const spanSh = 1.1 + 0.28 * nShells;
      const shells = [];
      for (let i = 0; i < nShells; i++) {
        let f = (i + 0.3 + r() * 0.5) / Math.max(1, nShells);
        if (tier >= 3 && i >= nShells * 0.7) f = 0.82 + r() * 0.12; // Finale: die letzten Salven fast gleichzeitig
        const z = r() * 2 - 1, ph = r() * Math.PI * 2, q = Math.sqrt(1 - z * z);
        const dir = [q * Math.cos(ph), z * 0.8, q * Math.sin(ph)];
        const dist = R * (1.9 + r() * 1.9) * (0.8 + 0.2 * o.power);
        const type = types[Math.floor(r() * types.length)];
        const pal = type === 'crystal' && colors.crystal ? [colors.crystal] : type === 'ember' ? [colors.hot] : colors.all;
        const c1 = pal[Math.floor(r() * pal.length)];
        const c2 = P.shift && r() < P.shift ? colors.all[Math.floor(r() * colors.all.length)] : c1;
        shells.push({ t: tMain + 0.25 + f * spanSh, launch: 0.28 + r() * 0.12, pos: dir.map((d) => d * dist), type, c1: '#' + c1.getHexString(), c2: '#' + c2.getHexString(), seed: Math.floor(r() * 2 ** 31) });
      }
      shells.sort((a, b) => a.t - b.t);

      // Glitzer-Zeitpunkte (Kristallbruch)
      const glints = [];
      if (S.sparks.includes('glints')) {
        const n = 10 + tier * 6;
        for (let i = 0; i < n; i++) glints.push({ t: tDet + 0.3 + Math.pow(r(), 1.3) * 6 * o.linger, pos: rdirOf(r).map((x) => x * R * (1.2 + r() * 2.5)), seed: Math.floor(r() * 2 ** 31) });
        glints.sort((a, b) => a.t - b.t);
      }

      const lastShell = shells.length ? shells[shells.length - 1].t : tMain;
      const fragEnd = tMain + (S.frag.delay !== 'none' ? 0 : 0) + S.frag.life[1] * o.linger + (S.bangAtEnd ? 0 : span);
      let duration = Math.max(fragEnd + 0.5, lastShell + 3.6 * o.linger, tMain + 3);
      if (S.sparks.includes('remnant') && P.remnant) duration = Math.max(duration, tMain + 7 * o.linger);
      if (S.sparks.includes('nebula')) duration = Math.max(duration, tMain + 8 * o.linger);
      if (S.sparks.includes('jets')) duration = Math.max(duration, tMain + 3.2 * o.linger);
      if (glints.length) duration = Math.max(duration, glints[glints.length - 1].t + 1);

      // Ereignisse (für Klang und Server). pan = -1 links .. 1 rechts (aus x-Lage)
      const ext = R * S.extent;
      const pan = (pos) => clamp(pos[0] / ext * 1.6, -1, 1);
      const events = [{ t: 0, type: 'charge', dur: tDet, style: o.style, tier }];
      if (o.style === 'schwarzloch') { events.push({ t: tDet, type: 'suck', dur: span }); events.push({ t: tMain, type: 'pop', strength: 0.7 + tier * 0.1 }); events.push({ t: tMain + 0.05, type: 'jets', dur: 2.5 }); }
      else if (o.style === 'asche') { events.push({ t: tDet, type: 'crumble', dur: span + 2.5 }); }
      else if (o.style === 'kette') {
        seeds.forEach((s, i) => events.push({ t: tDet + seedDelay[i], type: 'pop', strength: 0.25 + r() * 0.15, pan: clamp(s[0] * 0.8, -1, 1), small: true }));
        events.push({ t: tMain, type: 'detonate', strength: 0.8 + tier * 0.1 });
      } else events.push({ t: tDet, type: 'detonate', strength: (o.style === 'supernova' ? 1.2 : o.style === 'kristall' ? 0.5 : 0.8) + tier * 0.1 });
      const nW = S.waves === 1 ? (o.style === 'feuerwerk' ? P.waves : 1) : S.waves;
      for (let w = 0; w < nW; w++) events.push({ t: tMain + w * 0.22, type: 'wave' });
      shells.forEach((s) => { events.push({ t: s.t - s.launch, type: 'launch', dur: s.launch, pan: pan(s.pos) }); events.push({ t: s.t, type: 'shell', kind: s.type, pan: pan(s.pos), color: s.c1, seed: s.seed }); });
      glints.forEach((g) => events.push({ t: g.t, type: 'glint', pan: pan(g.pos), seed: g.seed }));
      if ((S.sparks.includes('remnant') && P.remnant) || S.sparks.includes('nebula')) events.push({ t: tMain + 0.4, type: 'remnant', dur: duration - tMain - 0.4 });
      events.sort((a, b) => a.t - b.t);
      return { planet: p, opts: o, style: o.style, S, tier, profile: P, R, tDet, tMain, span, duration, shells, glints, seeds, seedDelay, sweepFrom, sweepDelay, events, colors, waves: nW };
    }

    // ---------- Brocken ----------
    const FRAG_VS_HEAD = `
      attribute vec3 aCenter; attribute vec4 aVel; attribute vec4 aAxis; attribute vec4 aLife; attribute vec3 aGlowCol;
      uniform float uT; uniform float uTime; uniform float uCrack; uniform float uShake; uniform float uScaleAll; uniform float uR;
      uniform float uHeat; uniform float uSuck; uniform float uSwirl; uniform vec3 uWind; uniform float uFront; uniform float uGlint;
      varying float vHeatF; varying float vHeatB; varying vec3 vGlowCol;
      vec3 rotAx(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
    `;
    // aVel: xyz Geschwindigkeit, w Luftwiderstand. aAxis: xyz Achse, w Drehung. aLife: x Verzögerung, y Lebensdauer, z Hitze, w Leuchtrisse.
    const FRAG_VS_BODY = `
      float aAge = max(0.0, uT - aLife.x);
      float aRel = step(0.0, uT - aLife.x);
      vec3 aDir = normalize(aCenter + vec3(1e-4));
      vec3 aC = aCenter + aDir * uCrack * uR + sin(vec3(37.0, 53.0, 71.0) * uTime + aLife.x * 91.0 + aCenter.x) * uShake;
      vec3 transformed;
      if (uSuck > 0.5) {
        float f = clamp(aAge / aLife.y, 0.0, 1.0);
        float g = f * f;
        float rr = length(aCenter) / uR;
        vec3 c = aC * (1.0 - g);
        c.y *= 1.0 - f * 0.85;
        c = rotAx(c, vec3(0.0, 1.0, 0.0), uSwirl * g / (0.35 + 0.4 * rr));
        float aAng = aAxis.w * aAge * 2.0;
        transformed = (c + rotAx(position - aCenter, aAxis.xyz, aAng) * (1.0 - g) * (1.0 - 0.6 * f)) * uScaleAll;
      } else {
        float aS = (1.0 - exp(-aVel.w * aAge)) / aVel.w + aAge * 0.05;
        float aAng = aAxis.w * aS;
        float aShr = 1.0 - smoothstep(aLife.y * 0.3, aLife.y, aAge);
        transformed = (aC + rotAx(position - aCenter, aAxis.xyz, aAng) * aShr) * uScaleAll + aVel.xyz * aS + uWind * aAge * aAge * 0.5;
      }
      float pre = smoothstep(-0.4, 0.0, uT - aLife.x) * (1.0 - aRel);
      float glint = uGlint * aRel * pow(max(0.0, sin(uTime * 2.3 + aCenter.x * 3.1 + aCenter.z * 2.3 + aLife.x * 17.0)), 30.0) * 5.0;
      vHeatF = uHeat * aLife.z * exp(-aAge * 1.3) * aRel + aLife.w + uFront * pre + glint;
      vHeatB = uHeat * (aRel < 0.5 ? (uT < 0.0 ? 1.4 : 1.4 + 1.5 * pre) : 1.6 * exp(-aAge * 0.45));
      vGlowCol = aGlowCol;
    `;

    function triKind(mesh, group) {
      let o = mesh, kind = 'planet', key = 0;
      while (o && o !== group) {
        if (o.name === 'ring') kind = 'ring';
        else if (o.name === 'debris') kind = 'debris';
        else if (/^moon\d+$/.test(o.name)) { kind = 'moon'; key = parseInt(o.name.slice(4), 10); }
        else if (o.name === 'atmosphere' || o.name === 'core') return null;
        o = o.parent;
      }
      return { kind, key };
    }
    function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h | 0; }

    function buildFragments(plan, group) {
      const { planet: p, R, opts: o, colors, S, seeds, seedDelay, sweepDelay, span } = plan;
      const FR = S.frag;
      group.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
      const rel = new THREE.Matrix4(), nm = new THREE.Matrix3();
      const v = new THREE.Vector3(), n = new THREE.Vector3();
      const glowCol = p.glow ? col(p.glow.color) : colors.hot;
      const K = seeds.length;

      const tris = [];
      const moonCenters = {};
      const ringUp = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
      const ringSkip = (P9, m) => {
        ringUp.set(0, 1, 0).transformDirection(m);
        e1.set(P9[3] - P9[0], P9[4] - P9[1], P9[5] - P9[2]); e2.set(P9[6] - P9[0], P9[7] - P9[1], P9[8] - P9[2]);
        const fn = e1.cross(e2);
        return fn.lengthSq() > 0 && fn.normalize().dot(ringUp) < 0.5;
      };
      group.traverse((m) => {
        if (!m.isMesh || !m.geometry || !m.geometry.attributes.position) return;
        const k = triKind(m, group); if (!k) return;
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry;
        rel.multiplyMatrices(inv, m.matrixWorld);
        nm.getNormalMatrix(rel);
        const pa = g.attributes.position, ca = g.attributes.color, na = g.attributes.normal;
        const mc = Array.isArray(m.material) ? m.material[0].color : m.material.color;
        const glowRanges = (g.groups || []).filter((gr) => gr.materialIndex === 1).map((gr) => [gr.start, gr.start + gr.count]);
        if (k.kind === 'moon') moonCenters[k.key] = new THREE.Vector3().setFromMatrixPosition(rel);
        for (let t = 0; t < pa.count / 3; t++) {
          const P9 = [], N9 = [], C9 = [];
          for (let j = 0; j < 3; j++) {
            const i = t * 3 + j;
            v.fromBufferAttribute(pa, i).applyMatrix4(rel); P9.push(v.x, v.y, v.z);
            if (na) { n.fromBufferAttribute(na, i).applyMatrix3(nm).normalize(); N9.push(n.x, n.y, n.z); }
            if (ca) C9.push(ca.getX(i), ca.getY(i), ca.getZ(i)); else C9.push(mc.r, mc.g, mc.b);
          }
          if (k.kind === 'ring' && ringSkip(P9, rel)) continue; // Ring nur einlagig, sonst flimmern Ober- und Unterseite
          const glow = glowRanges.some(([a, b]) => t * 3 >= a && t * 3 < b) ? 1 : 0;
          tris.push({ p: P9, n: na ? N9 : null, c: C9, kind: k.kind, key: k.key, glow });
        }
        if (g !== m.geometry) g.dispose();
      });

      // Brocken zuordnen
      const chunkOf = new Map();
      const chunks = [];
      const getChunk = (id, kind, extra, seedIdx) => {
        if (!chunkOf.has(id)) { chunkOf.set(id, chunks.length); chunks.push({ id, kind, extra, seedIdx, sum: new THREE.Vector3(), n: 0 }); }
        return chunkOf.get(id);
      };
      const cen = new THREE.Vector3(), d = new THREE.Vector3();
      tris.forEach((t, ti) => {
        cen.set((t.p[0] + t.p[3] + t.p[6]) / 3, (t.p[1] + t.p[4] + t.p[7]) / 3, (t.p[2] + t.p[5] + t.p[8]) / 3);
        let id, si = -1;
        if (t.kind === 'planet') {
          d.copy(cen).normalize();
          let best = 0, bd = -2;
          for (let i = 0; i < K; i++) { const s = seeds[i][0] * d.x + seeds[i][1] * d.y + seeds[i][2] * d.z; if (s > bd) { bd = s; best = i; } }
          si = best;
          id = FR.mode === 'tri' ? 't' + ti : 'p' + best;
        } else if (t.kind === 'moon') {
          const mc = moonCenters[t.key]; d.copy(cen).sub(mc);
          id = FR.mode === 'tri' ? 't' + ti : 'm' + t.key + '_' + (d.x > 0 ? 1 : 0) + (d.y > 0 ? 1 : 0) + (d.z > 0 ? 1 : 0);
        } else {
          const cs = t.kind === 'ring' ? R * (FR.mode === 'tri' ? 0.08 : 0.22) : R * 0.09;
          id = t.kind[0] + Math.floor(cen.x / cs) + '_' + Math.floor(cen.y / cs) + '_' + Math.floor(cen.z / cs);
        }
        t.chunk = getChunk(id, t.kind, t.key, si);
        chunks[t.chunk].sum.add(cen); chunks[t.chunk].n++;
      });

      // Bewegung je Brocken (aus Seed)
      const Rm = R * 7 * o.power * (S.waveK || 1);
      const shockReach = (dist) => (dist >= Rm * 0.98 ? 1.5 : -Math.log(1 - dist / Rm) / 2.2);
      const tOff = plan.tMain - plan.tDet; // Hauptknall relativ zum Beginn
      const lerp = (a, b, x) => a + (b - a) * x;
      chunks.forEach((c) => {
        c.center = c.sum.multiplyScalar(1 / c.n);
        const dir = c.center.clone().normalize();
        const rr = rng(((p.seed * 31) ^ (c.id.length * 7919) ^ hashStr(c.id)) | 0);
        const jitter = new THREE.Vector3(rr() - 0.5, rr() - 0.5, rr() - 0.5).multiplyScalar(0.5);
        let speed = R * lerp(FR.speed[0], FR.speed[1], rr()) * o.power, drag = FR.drag, delay = 0;
        let life = lerp(FR.life[0], FR.life[1], rr()) * o.linger, heat = 0.6 + rr() * 0.6;
        const dist = c.center.length();
        if (c.kind === 'planet') {
          if (FR.delay === 'chain') delay = seedDelay[c.seedIdx];
          else if (FR.delay === 'sweep') delay = sweepDelay([dir.x, dir.y, dir.z]) + (FR.mode === 'tri' ? rr() * 0.25 : 0);
          if (FR.mode === 'suck') delay = rr() * 0.4 * span;
        } else {
          // Ringe, Monde, Trümmer: Druckwelle trifft sie (beim Sog: außen zuletzt)
          if (FR.mode === 'suck') delay = clamp((dist / R - 1) * 0.35, 0, 0.6 * span) + rr() * 0.2;
          else if (FR.delay === 'sweep') delay = sweepDelay([dir.x, dir.y, dir.z]) * 0.6 + span * 0.4 + rr() * 0.4;
          else delay = tOff + shockReach(dist);
          if (c.kind === 'moon') {
            const mc = moonCenters[c.extra];
            const own = c.center.clone().sub(mc).normalize();
            dir.copy(mc).normalize().multiplyScalar(0.8).add(own.multiplyScalar(0.7)).normalize();
            speed *= 1.1; heat = 0.9;
          } else { speed *= 0.5; jitter.multiplyScalar(0.6); heat = 0.5; }
        }
        if (FR.mode === 'suck') life = lerp(FR.life[0], FR.life[1], rr()) * Math.max(0.3, Math.min(1, (span - delay) / FR.life[1]));
        dir.add(jitter).normalize();
        c.vel = dir.multiplyScalar(speed);
        c.drag = drag;
        c.axis = new THREE.Vector3(rr() - 0.5, rr() - 0.5, rr() - 0.5).normalize();
        c.spin = (0.25 + rr() * 0.7) * (rr() < 0.5 ? -1 : 1) / R * 4 * FR.spin;
        c.delay = delay; c.life = life; c.heat = heat;
      });

      // Geometrie füllen
      const N = tris.length * 3;
      const A = {
        position: new Float32Array(N * 3), normal: new Float32Array(N * 3), color: new Float32Array(N * 3),
        aCenter: new Float32Array(N * 3), aVel: new Float32Array(N * 4), aAxis: new Float32Array(N * 4), aLife: new Float32Array(N * 4), aGlowCol: new Float32Array(N * 3)
      };
      const glowStrength = num(p.glow && p.glow.strength, 1.4);
      let vi = 0;
      const a3 = new THREE.Vector3(), b3 = new THREE.Vector3(), c3 = new THREE.Vector3();
      for (const t of tris) {
        const c = chunks[t.chunk];
        let nn = t.n;
        if (!nn) {
          a3.set(t.p[0], t.p[1], t.p[2]); b3.set(t.p[3], t.p[4], t.p[5]); c3.set(t.p[6], t.p[7], t.p[8]);
          const fn = b3.sub(a3).cross(c3.sub(a3)).normalize(); nn = [fn.x, fn.y, fn.z, fn.x, fn.y, fn.z, fn.x, fn.y, fn.z];
        }
        for (let j = 0; j < 3; j++, vi++) {
          A.position[vi * 3] = t.p[j * 3]; A.position[vi * 3 + 1] = t.p[j * 3 + 1]; A.position[vi * 3 + 2] = t.p[j * 3 + 2];
          A.normal[vi * 3] = nn[j * 3]; A.normal[vi * 3 + 1] = nn[j * 3 + 1]; A.normal[vi * 3 + 2] = nn[j * 3 + 2];
          A.color[vi * 3] = t.c[j * 3]; A.color[vi * 3 + 1] = t.c[j * 3 + 1]; A.color[vi * 3 + 2] = t.c[j * 3 + 2];
          A.aCenter.set([c.center.x, c.center.y, c.center.z], vi * 3);
          A.aVel.set([c.vel.x, c.vel.y, c.vel.z, c.drag], vi * 4);
          A.aAxis.set([c.axis.x, c.axis.y, c.axis.z, c.spin], vi * 4);
          A.aLife.set([c.delay, c.life, c.heat, t.glow ? glowStrength : 0], vi * 4);
          A.aGlowCol.set([glowCol.r, glowCol.g, glowCol.b], vi * 3);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(A.position, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(A.normal, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(A.color, 3));
      geo.setAttribute('aCenter', new THREE.BufferAttribute(A.aCenter, 3));
      geo.setAttribute('aVel', new THREE.BufferAttribute(A.aVel, 4));
      geo.setAttribute('aAxis', new THREE.BufferAttribute(A.aAxis, 4));
      geo.setAttribute('aLife', new THREE.BufferAttribute(A.aLife, 4));
      geo.setAttribute('aGlowCol', new THREE.BufferAttribute(A.aGlowCol, 3));
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R * 40);

      const wd = rdirOf(rng(p.seed ^ 0x77));
      const U = {
        uT: { value: -1 }, uTime: { value: 0 }, uCrack: { value: 0 }, uShake: { value: 0 }, uScaleAll: { value: 1 }, uR: { value: R },
        uHeat: { value: o.heat * FR.heat }, uHot: { value: colors.hot.clone() }, uSuck: { value: FR.mode === 'suck' ? 1 : 0 }, uSwirl: { value: FR.swirl || 0 },
        uWind: { value: new THREE.Vector3(wd[0] * 0.4, 1, wd[2] * 0.4).normalize().multiplyScalar(R * FR.wind) }, uFront: { value: FR.front * o.heat }, uGlint: { value: FR.glint }
      };
      const smooth = (p.shape.smooth || 0) > 0 && FR.mode !== 'tri';
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: !smooth, roughness: FR.glint ? 0.35 : 0.9, metalness: FR.glint ? 0.2 : 0, side: THREE.DoubleSide });
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, U);
        sh.vertexShader = FRAG_VS_HEAD + sh.vertexShader
          .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
            { float bAge = max(0.0, uT - aLife.x); float bS = uSuck > 0.5 ? bAge * 2.0 : (1.0 - exp(-aVel.w * bAge)) / aVel.w + bAge * 0.05; objectNormal = rotAx(objectNormal, aAxis.xyz, aAxis.w * bS); }`)
          .replace('#include <begin_vertex>', FRAG_VS_BODY);
        sh.fragmentShader = 'uniform vec3 uHot; varying float vHeatF; varying float vHeatB; varying vec3 vGlowCol;\n' + sh.fragmentShader
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
            totalEmissiveRadiance += gl_FrontFacing ? uHot * vHeatF * 0.9 : uHot * vHeatB;`);
      };
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.name = 'fragments';
      return { mesh, uniforms: U, count: chunks.length, triangles: tris.length, chunks };
    }

    // ---------- Funken ----------
    const SPARK_VS = `
      uniform float uTime; uniform float uPix; uniform float uDroop; uniform float uTrailDt; uniform float uBright;
      attribute vec3 aStart; attribute vec4 aVel; attribute vec3 aCol; attribute vec3 aCol2; attribute vec4 aP; attribute vec3 aX; attribute vec2 aM;
      varying vec3 vCol; varying float vA;
      vec3 rotY(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z); }
      void main() {
        // aP: t0, Lebensdauer, Größe, Zufall. aX: Schweif-Index, Schweif-Anteil, Glitzern. aVel.w: Luftwiderstand.
        // aM: x Bewegungsart (0 gerade, 1 Umlauf), y Absink-Faktor (negativ = steigt)
        float age = uTime - aP.x - aX.x * uTrailDt;
        if (age < 0.0 || age > aP.y) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vA = 0.0; vCol = vec3(0.0); return; }
        vec3 p;
        if (aM.x > 0.5) {
          // Umlauf um die y-Achse (Strudel), Radius schrumpft
          float shrink = exp(-aVel.y * age);
          float rad = length(aStart.xz) * shrink;
          p = rotY(vec3(aStart.x * shrink, aStart.y * shrink, aStart.z * shrink), aVel.x * age / pow(max(rad, 0.2), 1.2) * 10.0);
        } else {
          float s = (1.0 - exp(-aVel.w * age)) / aVel.w;
          p = aStart + aVel.xyz * s;
          p.y -= uDroop * aM.y * age * age * 0.5;
        }
        float f = age / aP.y;
        vCol = mix(aCol, aCol2, smoothstep(0.25, 0.85, f));
        float fade = pow(1.0 - f, 1.4) * smoothstep(0.0, 0.04, age);
        float tr = 1.0 - aX.y;
        float gl = aX.z > 0.0 ? mix(1.0, step(0.45, fract(sin(aP.w * 91.7 + floor(uTime * 24.0) * 13.1) * 43758.5)) * 1.6, aX.z * smoothstep(0.3, 0.6, f)) : 1.0;
        vA = fade * tr * gl * uBright;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = max(1.0, aP.z * uPix * (0.35 + 0.65 * tr) * (0.55 + 0.45 * fade) / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`;
    const SPARK_FS = `
      uniform float uDiamond;
      varying vec3 vCol; varying float vA;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = mix(length(q) * 2.0, (abs(q.x) + abs(q.y)) * 2.0, uDiamond);
        float a = 1.0 - smoothstep(mix(0.15, 0.75, uDiamond), 1.0, d);
        if (a <= 0.0) discard;
        vec3 c = mix(vCol, vec3(1.0), (1.0 - smoothstep(0.0, 0.35, d)) * 0.55);
        gl_FragColor = vec4(c * vA * a, 1.0);
      }`;

    function ringNormal(ring) {
      const t = Array.isArray(ring.tilt) ? ring.tilt : [0.5, 0.35];
      return new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(num(t[0], 0.5), 0, num(t[1], 0.35)));
    }
    function planeDirs(nrm) {
      const u = new THREE.Vector3(1, 0, 0); if (Math.abs(nrm.x) > 0.9) u.set(0, 0, 1);
      const e1 = u.clone().cross(nrm).normalize(), e2 = nrm.clone().cross(e1);
      return (a) => { const w = e1.clone().multiplyScalar(Math.cos(a)).add(e2.clone().multiplyScalar(Math.sin(a))); return [w.x, w.y, w.z]; };
    }

    function buildSparks(plan) {
      const { planet: p, R, tier, profile: P, opts: o, colors, tDet, tMain, span, shells, glints, S, seeds, seedDelay, sweepDelay } = plan;
      const r = rng((p.seed ^ 0x7f4a7c15) | 0);
      const list = [];
      // s, vel, drag, c1, c2, t0, life, size, trailN, glitter, mode, droopK
      const add = (s, vel, drag, c1, c2, t0, life, size, trailN, glitter, mode, droopK) =>
        list.push([s[0], s[1], s[2], vel[0], vel[1], vel[2], drag, c1.r, c1.g, c1.b, c2.r, c2.g, c2.b, t0, life, size, r(), trailN, glitter, mode || 0, droopK == null ? 1 : droopK]);
      const rdir = () => rdirOf(r);
      const trail = (n) => Math.max(1, Math.round(n * o.trail));
      const amt = o.sparks;
      const white = new THREE.Color(1, 1, 1);
      const pick = (arr) => arr[Math.floor(r() * arr.length)];
      const has = (k) => S.sparks.includes(k);

      // Zufluss beim Aufladen: Funken werden in den Planeten gesogen
      if (has('inflow') || has('inflow2')) {
        const nIn = Math.round(Math.max(has('inflow2') ? 250 : 0, P.inflow) * amt * (has('inflow2') ? 2.2 : 1));
        for (let i = 0; i < nIn; i++) {
          const d = rdir(), dur = 0.5 + r() * 0.7, R0 = R * (2.6 + r() * 2.4), t0 = tDet - dur - r() * 0.3 * tDet;
          const c = pick(colors.all);
          add([d[0] * R0, d[1] * R0, d[2] * R0], [-d[0] * R0 * 0.92 / dur, -d[1] * R0 * 0.92 / dur, -d[2] * R0 * 0.92 / dur], 0.001, c, colors.hot, Math.max(0, t0), dur, R * 0.035, trail(4), 0, 0, 0);
        }
      }

      // Hauptexplosion: die Farben des Planeten fliegen in alle Richtungen
      if (has('main')) {
        const nMain = Math.round(P.main * amt * (o.style === 'kette' ? 0.8 : 1));
        for (let i = 0; i < nMain; i++) {
          const d = rdir(), sp = R * (3 + r() * 4.5) * o.power;
          const c = pick(colors.palette);
          add([d[0] * R * 0.9, d[1] * R * 0.9, d[2] * R * 0.9], [d[0] * sp, d[1] * sp, d[2] * sp], 0.95, c, r() < 0.3 ? colors.hot : c, tMain + r() * 0.08, (1.3 + r() * 1.2) * o.linger, R * (0.03 + r() * 0.025), trail(7), P.glitter * 0.5);
        }
      }

      // Supernova: grelle, sehr schnelle Lichtkugel und flache Lichtringe
      if (has('nova')) {
        const n = Math.round((1200 + P.main) * amt);
        for (let i = 0; i < n; i++) {
          const d = rdir(), sp = R * (7 + r() * 2.5) * o.power;
          const c = pick(colors.all);
          add([0, 0, 0], [d[0] * sp, d[1] * sp, d[2] * sp], 0.8, white, c, tMain + r() * 0.05, (1.6 + r() * 1.2) * o.linger, R * (0.035 + r() * 0.03), trail(8), P.glitter, 0, 0.3);
        }
      }
      if (has('novaRings')) {
        const nR = 2 + Math.min(3, tier);
        for (let k = 0; k < nR; k++) {
          const nrm = k === 0 && p.rings && p.rings.length ? ringNormal(p.rings[0]) : new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
          const at = planeDirs(nrm), c = colors.all[k % colors.all.length], n = Math.round(500 * amt);
          for (let i = 0; i < n; i++) {
            const w = at(i / n * Math.PI * 2), sp = R * (8 + r() * 0.6) * o.power * (1 - k * 0.12);
            add([0, 0, 0], [w[0] * sp, w[1] * sp, w[2] * sp], 0.9, white, c, tMain + 0.05 + k * 0.12, (2 + r() * 0.6) * o.linger, R * 0.045, trail(5), 0.3, 0, 0);
          }
        }
      }
      if (has('nebula')) {
        const n = Math.round((900 + P.remnant) * amt);
        for (let i = 0; i < n; i++) {
          const d = rdir(), sp = R * (0.8 + r() * 3.2) * o.power;
          const c = r() < 0.4 && colors.air ? colors.air : pick(colors.all);
          add([0, 0, 0], [d[0] * sp, d[1] * sp, d[2] * sp], 0.35, colors.hot, c, tMain + 0.3 + r() * 0.8, (5 + r() * 3) * o.linger, R * (0.05 + r() * 0.07), 1, 0.25, 0, 0);
        }
      }

      // Kristallbruch: feiner Glitzerstaub aus den Bruchkanten, plus einzelne Funkelsterne
      if (has('dust')) {
        const n = Math.round((700 + tier * 250) * amt);
        const cs = colors.crystal ? [colors.crystal].concat(colors.palette) : colors.palette;
        for (let i = 0; i < n; i++) {
          const d = rdir(), sp = R * (0.2 + r() * 0.9) * o.power;
          const c = pick(cs);
          add([d[0] * R, d[1] * R, d[2] * R], [d[0] * sp, d[1] * sp, d[2] * sp], 0.4, white, c, tDet + r() * 0.2, (3 + r() * 4) * o.linger, R * (0.02 + r() * 0.02), 1, 1, 0, 0);
        }
        // kurzer heller Riss-Blitz
        for (let i = 0; i < Math.round(300 * amt); i++) {
          const d = rdir(), sp = R * (2.5 + r() * 2);
          add([d[0] * R, d[1] * R, d[2] * R], [d[0] * sp, d[1] * sp, d[2] * sp], 3, white, pick(cs), tDet, 0.5 + r() * 0.3, R * 0.03, trail(4), 0, 0, 0);
        }
      }
      for (const g of glints) {
        const c = colors.crystal || pick(colors.all);
        for (let i = 0; i < 4; i++) add(g.pos, [0, 0, 0], 1, white, c, g.t, 0.35 + i * 0.05, R * (0.5 - i * 0.1), 1, 0, 0, 0);
      }

      // Schwarzes Loch: Strudel-Scheibe und zwei Strahlen
      if (has('disk')) {
        const n = Math.round((1500 + tier * 400) * amt);
        const tilt = p.rings && p.rings.length ? 0 : 0;
        for (let i = 0; i < n; i++) {
          const a = r() * Math.PI * 2, rad = R * (1.3 + Math.pow(r(), 0.7) * 3.2);
          const c = pick(colors.all);
          const t0 = tDet + r() * span * 0.95;
          const life = Math.min(span + tDet - t0 + 0.3, 1.2 + r() * 2.5);
          add([Math.cos(a) * rad, (r() - 0.5) * R * 0.12 + tilt, Math.sin(a) * rad], [0.9 + r() * 0.3, 0.25 + r() * 0.35, 0, 1], 1, c, colors.hot, t0, life, R * (0.03 + r() * 0.03), trail(4), 0.2, 1, 0);
        }
      }
      if (has('jets')) {
        const n = Math.round((900 + tier * 300) * amt);
        for (let i = 0; i < n; i++) {
          const up = r() < 0.5 ? 1 : -1, sp = R * (3.5 + r() * 4) * o.power, spr = 0.08 + r() * 0.08, a = r() * Math.PI * 2;
          const v = [Math.cos(a) * spr, up, Math.sin(a) * spr];
          const c = r() < 0.5 ? colors.hot : pick(colors.all);
          add([0, 0, 0], [v[0] * sp, v[1] * sp, v[2] * sp], 0.6, white, c, tMain + Math.pow(r(), 1.5) * 2.4, (0.9 + r() * 0.9) * o.linger, R * (0.03 + r() * 0.03), trail(6), 0.3, 0, 0);
        }
        // kleiner Ring-Blitz beim Ausspucken
        const at = planeDirs(new THREE.Vector3(0, 1, 0));
        for (let i = 0; i < Math.round(400 * amt); i++) {
          const w = at(i / 400 * Math.PI * 2), sp = R * (4 + r() * 0.5);
          add([0, 0, 0], [w[0] * sp, w[1] * sp, w[2] * sp], 1.2, white, pick(colors.all), tMain, 1.3 * o.linger, R * 0.04, trail(4), 0.2, 0, 0);
        }
      }

      // Asche: Glut steigt entlang der Brandfront auf
      if (has('embers')) {
        const n = Math.round((2500 + tier * 700) * amt);
        const wd = rdirOf(rng(p.seed ^ 0x77));
        for (let i = 0; i < n; i++) {
          const d = rdir(), t0 = tDet + sweepDelay(d) + r() * 0.3;
          const sp = R * (0.15 + r() * 0.5);
          const c = r() < 0.6 ? colors.hot : pick(colors.palette);
          const dark = c.clone().multiplyScalar(0.15);
          add([d[0] * R, d[1] * R, d[2] * R], [d[0] * sp + wd[0] * R * 0.2, d[1] * sp, d[2] * sp + wd[2] * R * 0.2], 0.5, c, dark, t0, (1.6 + r() * 2.2) * o.linger, R * (0.02 + r() * 0.03), trail(2), 0.7, 0, -0.9 - r() * 0.8);
        }
      }

      // Kettenreaktion: kleine Explosion an jedem Brocken
      if (has('pops')) {
        seeds.forEach((s, k) => {
          const t0 = tDet + seedDelay[k], c = pick(colors.palette), n = Math.round((22 + tier * 6) * amt);
          const pos = [s[0] * R * 1.02, s[1] * R * 1.02, s[2] * R * 1.02];
          for (let i = 0; i < n; i++) {
            const d = rdir(), sp = R * (0.8 + r() * 1.2);
            const v = [d[0] * sp + s[0] * sp * 0.8, d[1] * sp + s[1] * sp * 0.8, d[2] * sp + s[2] * sp * 0.8];
            add(pos, v, 2, white, c, t0, 0.5 + r() * 0.5, R * 0.03, trail(4), 0.2, 0, 0.5);
          }
          for (let i = 0; i < 3; i++) add(pos, [0, 0, 0], 1, white, colors.hot, t0, 0.12 + i * 0.03, R * 0.22, 1, 0, 0, 0);
        });
      }

      // Feuerwerk-Salven
      for (const s of shells) {
        const sr = rng(s.seed);
        const c1 = col(s.c1), c2 = col(s.c2);
        add([0, 0, 0], [s.pos[0] / s.launch, s.pos[1] / s.launch, s.pos[2] / s.launch], 0.001, white.clone().lerp(c1, 0.4), c1, s.t - s.launch, s.launch, R * 0.05, trail(8), 0, 0, 0);
        const n = Math.round(P.per * amt * (0.8 + sr() * 0.4));
        const base = R * (2.0 + sr() * 0.8) * o.power;
        const at = s.type === 'ring' ? planeDirs(p.rings && p.rings.length ? ringNormal(p.rings[0]) : new THREE.Vector3(sr() - 0.5, 1, sr() - 0.5).normalize()) : null;
        for (let i = 0; i < n; i++) {
          let d, sp = base, life = 1.7 + sr() * 0.7, drag = 1.1, size = R * 0.04, tn = trail(6), gl = P.glitter, cc1 = c1, cc2 = c2, dk = 1;
          if (s.type === 'ring') { d = at((i / n) * Math.PI * 2 + sr() * 0.02); sp *= 1.25 + sr() * 0.06; }
          else if (s.type === 'willow') { d = rdir(); sp *= 0.75 + sr() * 0.2; life = 3.2 + sr() * 1.2; drag = 1.8; tn = trail(9); size = R * 0.035; gl = Math.max(gl, 0.4); dk = 1.6; }
          else if (s.type === 'crystal') { d = rdir(); sp *= 1.4 + sr() * 0.3; life = 1.0 + sr() * 0.5; drag = 2.2; tn = trail(2); size = R * 0.055; gl = 1; }
          else if (s.type === 'ember') { d = rdir(); sp *= 0.35 + sr() * 0.5; life = 2.5 + sr() * 1.5; drag = 0.9; tn = trail(2); size = R * 0.04; gl = 0.6; dk = -0.6; }
          else if (s.type === 'pistil') {
            d = rdir();
            if (i < n * 0.3) { sp *= 0.45; cc1 = colors.all[(colors.all.indexOf(c1) + 1) % colors.all.length] || white; cc2 = cc1; }
            sp *= 0.95 + sr() * 0.1;
          } else { d = rdir(); sp *= 0.93 + sr() * 0.12; }
          add(s.pos, [d[0] * sp, d[1] * sp, d[2] * sp], drag, cc1, cc2, s.t, life * o.linger, size, tn, gl, 0, dk);
        }
        for (let i = 0; i < 6; i++) add(s.pos, [0, 0, 0], 1, white, c1, s.t, 0.18 + i * 0.02, R * 0.35, 1, 0, 0, 0);
      }

      // Nachglühen (Feuerwerk ab Legendary)
      if (has('remnant')) {
        const nRem = Math.round(P.remnant * amt);
        for (let i = 0; i < nRem; i++) {
          const d = rdir(), sp = R * (0.6 + r() * 2.2) * o.power;
          const c = r() < 0.5 && colors.air ? colors.air : pick(colors.all);
          add([0, 0, 0], [d[0] * sp, d[1] * sp, d[2] * sp], 0.5, colors.hot, c, tMain + 0.2 + r() * 0.6, (4 + r() * 3) * o.linger, R * (0.04 + r() * 0.05), 1, 0.3, 0, 0.3);
        }
      }

      // Schweif-Kopien
      let total = 0; for (const s of list) total += s[17];
      const B = {
        aStart: new Float32Array(total * 3), aVel: new Float32Array(total * 4), aCol: new Float32Array(total * 3), aCol2: new Float32Array(total * 3),
        aP: new Float32Array(total * 4), aX: new Float32Array(total * 3), aM: new Float32Array(total * 2), position: new Float32Array(total * 3)
      };
      let k = 0;
      for (const s of list) {
        const tn = s[17];
        for (let j = 0; j < tn; j++, k++) {
          B.aStart.set([s[0], s[1], s[2]], k * 3); B.aVel.set([s[3], s[4], s[5], s[6]], k * 4);
          B.aCol.set([s[7], s[8], s[9]], k * 3); B.aCol2.set([s[10], s[11], s[12]], k * 3);
          B.aP.set([s[13], s[14], s[15], s[16]], k * 4); B.aX.set([j, tn > 1 ? j / tn : 0, s[18]], k * 3); B.aM.set([s[19], s[20]], k * 2);
        }
      }
      const geo = new THREE.BufferGeometry();
      const sizes = { aVel: 4, aP: 4, aM: 2 };
      for (const key of Object.keys(B)) geo.setAttribute(key, new THREE.BufferAttribute(B[key], sizes[key] || 3));
      geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), R * 40);
      const U = { uTime: { value: 0 }, uPix: { value: 600 }, uDroop: { value: o.droop * R * 0.4 }, uTrailDt: { value: 0.04 }, uBright: { value: 2.4 * o.bright }, uDiamond: { value: o.shape === 'diamond' ? 1 : 0 } };
      const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: SPARK_VS, fragmentShader: SPARK_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false; pts.name = 'sparks';
      return { points: pts, uniforms: U, count: total };
    }

    // ---------- Schockwelle ----------
    const WAVE_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
    const WAVE_FS = `uniform vec3 uCol; uniform float uA; uniform float uSharp; varying vec2 vUv;
      void main(){ float e = 1.0 - abs(vUv.y - 0.5) * 2.0; gl_FragColor = vec4(uCol * uA * pow(e, uSharp), 1.0); }`;
    function waveMesh(color, thin) {
      const S = 40, inner = thin ? 0.95 : 0.82, outer = thin ? 1.03 : 1.12, P = [], UV = [], I = [];
      for (let i = 0; i <= S; i++) {
        const a = i / S * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        P.push(c * inner, 0, s * inner, c, 0, s, c * outer, 0, s * outer);
        UV.push(i / S, 0, i / S, 0.5, i / S, 1);
        if (i < S) { const b = i * 3; I.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 5); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I);
      const U = { uCol: { value: color.clone() }, uA: { value: 0 }, uSharp: { value: thin ? 2.5 : 1.5 } };
      const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader: WAVE_VS, fragmentShader: WAVE_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      m.frustumCulled = false;
      return { mesh: m, U };
    }

    function explodePlanet(json, group, opts) {
      const plan = explodePlan(json, opts);
      const { planet: p, R, tier, profile: P, opts: o, colors, tDet, tMain, span, duration, S } = plan;
      const root = new THREE.Group();
      root.name = 'explosion';
      root.position.copy(group.position); root.quaternion.copy(group.quaternion); root.scale.copy(group.scale);

      const frag = buildFragments(plan, group);
      root.add(frag.mesh);
      const sparks = buildSparks(plan);
      root.add(sparks.points);

      // Kern: glüht beim Aufladen durch die Risse, wird beim Knall zum Feuerball. Beim Schwarzen Loch: schwarze Kugel.
      const coreMat = new THREE.MeshBasicMaterial({ color: colors.hot.clone(), transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending });
      coreMat.toneMapped = false;
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(R, 4), coreMat);
      core.name = 'fireball';
      root.add(core);
      const flashMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      const flashShell = new THREE.Mesh(new THREE.IcosahedronGeometry(R, 5), flashMat);
      root.add(flashShell);
      let hole = null, holeRim = null;
      if (S.core === 'black') {
        hole = new THREE.Mesh(new THREE.IcosahedronGeometry(R, 2), new THREE.MeshBasicMaterial({ color: 0x000000 }));
        holeRim = new THREE.Mesh(new THREE.IcosahedronGeometry(R, 2), new THREE.MeshBasicMaterial({ color: colors.hot.clone(), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide }));
        root.add(hole, holeRim);
      }

      // Schockwellen
      const waves = [];
      const r = rng((p.seed ^ 0x3c6ef372) | 0);
      for (let w = 0; w < plan.waves; w++) {
        const wc = w === 0 ? (S.frag.glint ? new THREE.Color(1, 1, 1) : colors.air || colors.hot) : colors.all[Math.floor(r() * colors.all.length)];
        const wv = waveMesh(wc, !!S.waveThin);
        let nrm = w === 0 && p.rings && p.rings.length ? ringNormal(p.rings[0]) : new THREE.Vector3(r() - 0.5, 1.4, r() - 0.5).normalize();
        if (o.style === 'schwarzloch') nrm = new THREE.Vector3(0, 1, 0);
        if (w === 1) nrm = new THREE.Vector3(1, 0.2, r() - 0.5).normalize();
        if (w === 2) nrm = new THREE.Vector3(r() - 0.5, 0.3, 1).normalize();
        wv.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm);
        root.add(wv.mesh);
        waves.push(Object.assign(wv, { delay: w * 0.22 }));
      }

      const light = new THREE.PointLight(colors.hot.clone(), 0, R * 14, 1.2);
      root.add(light);

      // Atmosphäre: eigene Kopie, glüht beim Aufladen auf und wird beim Knall weggeblasen
      const atmSrc = group.getObjectByName('atmosphere');
      let atm = null;
      if (atmSrc) {
        atm = atmSrc.clone(true);
        atm.traverse((x) => { if (x.material) { x.material = x.material.clone(); x.userData.k0 = x.material.uniforms && x.material.uniforms.k ? x.material.uniforms.k.value : 1; } });
        root.add(atm);
      }

      const spin = num(p.motion && p.motion.spin, 0);
      const baseRotY = root.rotation.y;
      const ease = (x) => x * x * (3 - 2 * x);
      const white = new THREE.Color(1, 1, 1);

      function update(t) {
        const a = t - tDet;            // seit Beginn der Zerstörung
        const am = t - tMain;          // seit dem Hauptknall
        const u = clamp(t / tDet, 0, 1);
        root.rotation.y = baseRotY + spin * Math.min(t, tDet);
        const F = frag.uniforms;
        F.uT.value = a; F.uTime.value = t;
        F.uCrack.value = a < 0 ? 0.035 * ease(clamp((u - 0.15) / 0.85, 0, 1)) * (S.frag.mode === 'tri' ? 0.3 : 1) : 0;
        F.uShake.value = a < 0 ? R * 0.01 * u * u : 0;
        const imp = (o.style === 'supernova' ? P.implode + 0.12 : o.style === 'feuerwerk' ? P.implode : 0) * ease(clamp((u - 0.65) / 0.35, 0, 1));
        F.uScaleAll.value = a < 0 ? 1 - imp : 1;
        sparks.uniforms.uTime.value = t;

        // Kern / Feuerball
        if (S.core === 'black') {
          core.visible = false;
          const grow = a < 0 ? 0 : ease(clamp(a / span, 0, 1));
          const pop = am >= 0 ? Math.exp(-am * 1.5) : 1;
          const hr = R * (0.05 + 0.4 * grow) * (am >= 0 ? pop : 1);
          hole.visible = holeRim.visible = hr > R * 0.02;
          hole.scale.setScalar(hr / R); holeRim.scale.setScalar(hr / R * 1.25);
          holeRim.material.opacity = 0.35 + 0.4 * grow;
        } else if (S.core === 'none') {
          core.visible = a < 0 && u > 0.2;
          core.scale.setScalar(0.85);
          coreMat.opacity = 0.6 * u;
          coreMat.color.copy(white).lerp(colors.crystal || colors.hot, 0.4).multiplyScalar(1 + u);
        } else if (am < 0) {
          // vor dem Hauptknall (Aufladen, bei Kette/Asche auch während des Zerfalls)
          const uu = a < 0 ? u : 1;
          core.visible = true;
          core.scale.setScalar(0.9 * (1 - imp) * (S.frag.mode === 'tri' && a >= 0 ? Math.max(0, 1 - a / (span + 1)) : 1));
          coreMat.opacity = 0.25 + 0.75 * uu;
          coreMat.color.copy(colors.hot).multiplyScalar(1 + 2 * uu * uu);
        } else {
          const fb = Math.min(P.fireball * S.fire, 4.5) * o.flash;
          const g = 1 - Math.exp(-am * 5);
          core.scale.setScalar(0.9 + fb * g);
          const fade = (o.style === 'supernova' ? Math.exp(-am * 1.6) : Math.exp(-am * 3.2)) * 0.85 * (fb > 0 ? 1 : 0);
          core.visible = fade > 0.01;
          coreMat.opacity = fade;
          coreMat.color.copy(colors.hot).lerp(white, Math.exp(-am * (o.style === 'supernova' ? 3 : 10))).multiplyScalar(1.1 * fade);
        }
        // Blitz-Hülle
        const fk = S.flashK * o.flash;
        if (am >= 0 && am < 0.6 && fk > 0) {
          flashShell.visible = true;
          flashShell.scale.setScalar(1 + am * 6 * fk * (0.6 + tier * 0.15));
          flashMat.opacity = Math.max(0, 1 - am / 0.6) ** 3 * 0.22 * Math.min(fk, 1.5);
        } else flashShell.visible = false;
        // Schockwellen
        for (const w of waves) {
          const aw = am - w.delay;
          if (aw < 0 || o.shock <= 0) { w.mesh.visible = false; continue; }
          const Rm = R * 7 * o.power * (0.8 + 0.2 * o.shock) * (S.waveK || 1);
          const rad = Rm * (1 - Math.exp(-aw * 2.2));
          const al = Math.max(0, 1 - aw / 1.8) ** 2 * 1.8 * o.shock;
          w.mesh.visible = al > 0.003;
          w.mesh.scale.set(Math.max(0.001, rad), 1, Math.max(0.001, rad));
          w.U.uA.value = al;
        }
        if (atm) {
          const sc = am < 0 ? 1 : 1 + 1.3 * o.power * (1 - Math.exp(-am * 4));
          let kk = a < 0 ? 1 + 1.2 * u * u : am < 0 ? 2.2 : (1 + 1.2 * Math.exp(-am * 5)) * Math.exp(-am * 2.8);
          if (o.style === 'schwarzloch' && a >= 0) kk = 2.2 * Math.max(0, 1 - a / span);
          atm.scale.setScalar(o.style === 'schwarzloch' && a >= 0 ? Math.max(0.05, 1 - ease(clamp(a / span, 0, 1))) : sc);
          atm.visible = kk > 0.01;
          atm.traverse((x) => { if (x.material && x.material.uniforms && x.material.uniforms.k) x.material.uniforms.k.value = x.userData.k0 * kk; });
        }
        // Licht
        if (o.style === 'schwarzloch') light.intensity = a < 0 ? 2 * u : am < 0 ? 2 + 4 * (a / span) : 10 * Math.exp(-am * 2);
        else if (o.style === 'asche') light.intensity = a < 0 ? 2 * u : 3 * Math.exp(-a * 0.4);
        else light.intensity = a < 0 ? 3 * u * u : am < 0 ? 3 : (14 * Math.exp(-am * 2.2) + 1.5 * Math.exp(-am * 0.5)) * (S.fire > 0 ? 1 : 0.4);
      }

      // Kamera-Wackeln: reine Funktion der Zeit
      function shake(t) {
        const a = t - tDet, am = t - tMain;
        let amp = 0;
        if (a < 0) amp = R * 0.004 * (t / tDet) ** 2;
        else if (am < 0) amp = R * (o.style === 'schwarzloch' ? 0.006 + 0.012 * (a / span) : 0.008);
        else amp = R * 0.06 * o.power * (0.6 + tier * 0.15) * Math.exp(-am * 3.5) * (o.style === 'kristall' ? 0.3 : o.style === 'supernova' ? 1.5 : 1);
        if (o.style === 'asche') amp *= 0.3;
        return { x: amp * Math.sin(t * 47.3), y: amp * Math.sin(t * 59.1 + 1.3), z: amp * Math.sin(t * 41.7 + 2.1) };
      }

      function setView(heightPx, fovDeg) { sparks.uniforms.uPix.value = heightPx * 0.5 / Math.tan(fovDeg * Math.PI / 360); }
      function dispose() { root.traverse((x) => { if (x.geometry) x.geometry.dispose(); if (x.material) x.material.dispose(); }); }

      update(0);
      return {
        object: root, update, shake, setView, dispose, plan,
        duration, tDet, tMain, extent: R * S.extent * o.power,
        stats: { chunks: frag.count, triangles: frag.triangles, sparks: sparks.count, shells: plan.shells.length }
      };
    }

    return {
      EXPLODE_DEFAULTS, PROFILE, STYLES, STYLE_KEYS, styleDefaults, explodePlan, explodePlanet,
      planetColors: (j, o) => planetColors(kit.normalizePlanet(j), options(o))
    };
  }

  if (typeof module === 'object' && module.exports) module.exports = { createExploder };
  else root.createExploder = createExploder;
})(typeof self !== 'undefined' ? self : this);
