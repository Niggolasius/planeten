/*
 * ExplodeSound – Klang der Burn-Explosion, erzeugt mit der Web Audio API.
 *
 *   const xs = createExplodeSound();
 *   const player = xs.createPlayer();
 *   player.play(plan, fromT, speed);   // plan = explodePlan(...) oder boom.plan; muss aus einem Klick kommen
 *   player.stop();
 *   await xs.renderWav(plan);           // Offline-Aufnahme als WAV (ArrayBuffer)
 *
 * Alles kommt aus plan.events (Zeiten, Art, Links/Rechts) und dem Planeten: Tonart und Grundton wie im
 * Planeten-Klang (Farbton der ersten Palettenfarbe), Seltenheit macht es länger, lauter und halliger.
 * Gleicher Plan -> gleicher Klang. Jede Art der Explosion hat eigene Klangbausteine.
 */
(function (root) {
  'use strict';

  function createExplodeSound() {
    const RAR = ['common', 'rare', 'epic', 'legendary', 'mythic'];
    const MINOR = [0, 3, 7, 10, 14, 15, 19];
    const freq = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

    function rng(seed) {
      let a = seed >>> 0;
      return function () {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    function hue(hex) {
      const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
      const n = m ? parseInt(m[1], 16) : 0x808080;
      const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
      if (d < 1e-6) return 0;
      const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return h / 6;
    }

    // ---------- Knister-Varianten (Asche) ----------
    // Jede Variante schreibt Klicks, Knacker und Resonanzen direkt in einen Stereo-Puffer. Gleicher Seed -> gleiches Knistern.
    const CRACKLES = {
      standard: 'Standard',
      lagerfeuer: 'Lagerfeuer',
      popcorn: 'Popcorn',
      luftpolster: 'Luftpolsterfolie',
      eis: 'Eis bricht',
      knusper: 'Knusper (Schnee/Chips)',
      zweige: 'Trockene Zweige',
      glut: 'Weiche Glut',
      elektrisch: 'Elektrische Funken',
      kristallsand: 'Kristallsand (tonal)',
      rhythmus: 'Knister-Groove'
    };
    function crackleVariant(ctx, kind, dur, seed, root) {
      const sr = ctx.sampleRate, len = Math.max(1, Math.floor(sr * dur));
      const b = ctx.createBuffer(2, len, sr), L = b.getChannelData(0), Rc = b.getChannelData(1);
      const r = rng(seed);
      const envAt = (t) => { const x = t / dur; return Math.min(1, x / 0.08) * (x > 0.65 ? Math.max(0, (1 - x) / 0.35) : 1); };
      const put = (i, v, pan) => { if (i < 0 || i >= len) return; L[i] += v * Math.sqrt((1 - pan) / 2); Rc[i] += v * Math.sqrt((1 + pan) / 2); };
      // kurzer Rauschstoß; tone 0 = dunkel .. 1 = hell
      const burst = (t, amp, ms, tone, pan, shape) => {
        const s0 = Math.floor(t * sr), n = Math.max(2, Math.floor(ms * sr / 1000)); let lp = 0; const a = 0.05 + 0.9 * (1 - tone);
        for (let i = 0; i < n; i++) { const x = r() * 2 - 1; lp += (1 - a) * (x - lp); const v = tone > 0.5 ? x - lp : lp; put(s0 + i, v * amp * Math.exp(-(shape || 5) * i / n), pan); }
      };
      // gedämpfter Sinus (Resonanz), optional mit Tonhöhen-Gleiten und Obertönen
      const ping = (t, amp, f, tau, pan, f2, parts) => {
        const s0 = Math.floor(t * sr), n = Math.floor(tau * 6 * sr); let ph = 0;
        for (let i = 0; i < n; i++) {
          const tt = i / sr, ff = f2 ? f + (f2 - f) * Math.min(1, tt / (tau * 2)) : f; ph += 2 * Math.PI * ff / sr;
          let v = Math.sin(ph); if (parts) parts.forEach(([m, g]) => { v += g * Math.sin(ph * m); });
          put(s0 + i, v * amp * Math.exp(-tt / tau), pan);
        }
      };
      // Rauschen durch Resonanzfilter (Holz, Knusper)
      const reso = (t, amp, ms, f, q, pan, att) => {
        const s0 = Math.floor(t * sr), n = Math.floor(ms * sr / 1000), w = 2 * Math.PI * f / sr, rr = Math.exp(-Math.PI * (f / q) / sr);
        const a1 = 2 * rr * Math.cos(w), a2 = rr * rr; let y1 = 0, y2 = 0;
        for (let i = 0; i < n; i++) {
          const e = (att ? Math.min(1, i / (att * sr / 1000)) : 1) * Math.exp(-4 * i / n);
          const y = (r() * 2 - 1) * (1 - rr) * 4 + a1 * y1 - a2 * y2; y2 = y1; y1 = y; put(s0 + i, y * amp * e, pan);
        }
      };
      const bed = (amp, tone, flutter) => { // leiser Untergrund
        let lp = 0, f = 0; const a = 0.05 + 0.9 * (1 - tone);
        for (let i = 0; i < len; i++) { const x = r() * 2 - 1; lp += (1 - a) * (x - lp); if (i % 64 === 0) f = flutter ? (r() < 0.5 ? 0.3 : 1) : 1; const v = (tone > 0.5 ? x - lp : lp) * amp * envAt(i / sr) * f; L[i] += v; Rc[i] += v * 0.9; }
      };
      // Poisson-Zeitpunkte mit Dichte-Funktion
      const times = (rate, fn) => { let t = 0; while (t < dur) { const ra = Math.max(0.01, rate(t)); t += -Math.log(1 - r()) / ra; if (t < dur && r() < envAt(t)) fn(t); } };
      const P = () => (r() * 2 - 1) * 0.8;
      const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

      switch (kind) {
        case 'lagerfeuer':
          bed(0.025, 0.2, false);
          times(() => 38, (t) => { const a = Math.pow(r(), 2.5); burst(t, 0.15 + a * 0.6, 1 + r() * 3, 0.8, P()); if (r() < 0.08) { burst(t, 0.9, 6, 0.6, P()); ping(t, 0.35, 1500 + r() * 1000, 0.008, P()); ping(t, 0.4, 180, 0.02, 0); } });
          break;
        case 'popcorn':
          times((t) => 3 + 42 * Math.sin(Math.PI * Math.min(1, t / dur)) ** 2, (t) => { const p = P(), a = 0.5 + r() * 0.5; burst(t, a * 0.7, 2, 0.8, p); ping(t, a * 0.45, 900 + r() * 600, 0.012, p); ping(t, a * 0.35, 260, 0.015, p, 120); });
          break;
        case 'luftpolster':
          times(() => 5, (t) => { const p = P(), n = 3 + Math.floor(r() * 5); let tt = t; for (let i = 0; i < n; i++) { burst(tt, 0.7 + r() * 0.3, 1.5, 0.95, p); ping(tt, 0.25, 3000 + r() * 1500, 0.003, p); tt += 0.015 + r() * 0.045; } });
          break;
        case 'eis':
          bed(0.008, 0.9, false);
          times(() => 12, (t) => ping(t, 0.18 + r() * 0.2, 2500 + r() * 3500, 0.03 + r() * 0.05, P(), 0, [[2.31, 0.4], [3.92, 0.2]]));
          times(() => 0.9, (t) => { ping(t, 0.5, 420, 0.15, P(), 110); burst(t, 0.6, 12, 0.3, 0); });
          times(() => 25, (t) => burst(t, 0.12, 0.6, 1, P()));
          break;
        case 'knusper':
          times(() => 18, (t) => { const p = P(), f = 1200 + r() * 1800, k = 1 + Math.floor(r() * 3); for (let i = 0; i < k; i++) reso(t + i * (0.006 + r() * 0.01), 0.5 + r() * 0.4, 8 + r() * 17, f * (0.8 + r() * 0.4), 4, p, 1); });
          break;
        case 'zweige':
          times(() => 6, (t) => { const p = P(); burst(t, 0.9, 1.5, 1, p); reso(t, 0.9, 15 + r() * 25, 400 + r() * 500, 6, p); if (r() < 0.35) { const t2 = t + 0.05 + r() * 0.12; burst(t2, 0.6, 1.2, 1, p); reso(t2, 0.6, 12 + r() * 15, 600 + r() * 500, 6, p); } });
          times(() => 15, (t) => burst(t, 0.1, 1, 0.9, P()));
          break;
        case 'glut':
          bed(0.015, 0.9, true);
          times(() => 9, (t) => { const p = P(); burst(t, 0.6 + r() * 0.3, 30 + r() * 50, 0.08, p, 3); ping(t, 0.25, 90 + r() * 60, 0.04, p); });
          times(() => 6, (t) => burst(t, 0.15, 1.2, 0.9, P()));
          break;
        case 'elektrisch':
          times(() => 4, (t) => { const p = P(), n = Math.floor((0.04 + r() * 0.11) * sr), s0 = Math.floor(t * sr), sw = 300 + r() * 1200; let on = 1, ph = 0;
            for (let i = 0; i < n; i++) { if (r() < sw / sr * 2) on = r() < 0.6 ? 1 : 0; const f = 2000 - 1600 * (i / n); ph += f / sr; put(s0 + i, ((r() * 2 - 1) * 0.6 + ((ph % 1) * 2 - 1) * 0.4) * on * 0.6 * Math.exp(-2 * i / n), p); } });
          times(() => 30, (t) => burst(t, 0.15, 0.5, 1, P()));
          break;
        case 'kristallsand': {
          const sc = [0, 3, 7, 10, 12, 15, 19, 22, 24];
          times(() => 40, (t) => { const m = (root || 45) + 36 + sc[Math.floor(r() * sc.length)]; const p = P(); ping(t, 0.12 + r() * 0.12, hz(m), 0.015 + r() * 0.025, p); burst(t, 0.15, 0.5, 1, p); });
          break;
        }
        case 'rhythmus': {
          const step = 60 / 128 / 4;
          for (let k = 0; k * step < dur; k++) {
            const t = k * step + (k % 2 ? step * 0.12 : 0), acc = k % 4 === 0, e = envAt(t);
            if (e <= 0 || r() > (acc ? 0.95 : 0.55)) continue;
            const p = P(), a = (acc ? 1 : 0.45 + r() * 0.3) * e;
            burst(t, a * 0.7, 3, 0.75, p); ping(t, a * 0.35, 1700 + r() * 300, 0.01, p);
            if (r() < 0.4) for (let g = 0; g < 3; g++) burst(t + step * (0.3 + g * 0.18), 0.12 * e, 0.8, 1, P());
          }
          break;
        }
      }
      // auf gleiche Spitze bringen
      let mx = 0; for (let i = 0; i < len; i++) mx = Math.max(mx, Math.abs(L[i]), Math.abs(Rc[i]));
      if (mx > 0) { const g = 0.9 / mx; for (let i = 0; i < len; i++) { L[i] *= g; Rc[i] *= g; } }
      return b;
    }

    // Rezept: reine Funktion des Plans
    function recipe(plan) {
      const p = plan.planet;
      const h = hue(p.color.palette[0]);
      const rootMidi = 33 + Math.floor(h * 12) % 12; // gleicher Grundton wie der Planeten-Klang
      const tier = plan.tier;
      return {
        seed: (p.seed * 13 + 7) | 0, root: rootMidi, tier, style: plan.style,
        reverb: 2.2 + tier * 0.7 + (plan.style === 'kristall' || plan.style === 'supernova' ? 1.5 : 0),
        wet: plan.style === 'kristall' ? 0.55 : plan.style === 'supernova' ? 0.5 : 0.35,
        volume: 0.8, events: plan.events, duration: plan.duration, crackle: (plan.opts && plan.opts.crackle) || 'standard'
      };
    }

    function noiseBuffer(ctx, seconds, seed) {
      const r = rng(seed), len = Math.floor(ctx.sampleRate * seconds);
      const b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = r() * 2 - 1;
      return b;
    }
    function impulse(ctx, seconds, seed) {
      const r = rng(seed), len = Math.floor(ctx.sampleRate * seconds);
      const b = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = b.getChannelData(c);
        let lp = 0;
        for (let i = 0; i < len; i++) {
          const x = i / len, a = 0.6 - 0.5 * x;
          lp += a * ((r() * 2 - 1) - lp);
          d[i] = lp * Math.pow(1 - x, 2) * (i < ctx.sampleRate * 0.015 ? i / (ctx.sampleRate * 0.015) : 1);
        }
      }
      return b;
    }
    // Knistern als fertiger Puffer: viele kurze Klicks, Dichte pro Sekunde, Hüllkurve über die Dauer
    function crackleBuffer(ctx, seconds, density, seed, shape) {
      const r = rng(seed), sr = ctx.sampleRate, len = Math.max(1, Math.floor(sr * seconds));
      const b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0);
      const n = Math.floor(density * seconds);
      for (let k = 0; k < n; k++) {
        const x = Math.pow(r(), shape || 1);
        const at = Math.floor(x * (len - sr * 0.01));
        const amp = (0.3 + r() * 0.7) * (1 - x * 0.7), L = Math.floor(sr * (0.001 + r() * 0.004));
        for (let i = 0; i < L; i++) d[at + i] += (r() * 2 - 1) * amp * Math.pow(1 - i / L, 2);
      }
      return b;
    }

    function shaper(ctx, k) {
      const ws = ctx.createWaveShaper(), n = 1024, c = new Float32Array(n);
      for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); }
      ws.curve = c; return ws;
    }

    // Baut alles in einen Kontext. from = Startzeit im Plan, speed = Abspieltempo, at = Kontextzeit für from.
    function build(ctx, dest, R, from, speed, at) {
      const r = rng(R.seed);
      const nodes = [];
      const noise = noiseBuffer(ctx, 3, R.seed ^ 0x51);
      const master = ctx.createGain(); master.gain.value = R.volume;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.knee.value = 8; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.25;
      master.connect(comp); comp.connect(dest);
      const verb = ctx.createConvolver(); verb.buffer = impulse(ctx, R.reverb, R.seed ^ 0x99);
      const wet = ctx.createGain(); wet.gain.value = R.wet;
      verb.connect(wet); wet.connect(master);
      const T = (t) => at + (t - from) / speed;          // Planzeit -> Kontextzeit
      const D = (d) => d / speed;                        // Dauer
      const chord = (i) => R.root + MINOR[i % MINOR.length] + 12 * Math.floor(i / MINOR.length);

      function out(pan, send) {
        const g = ctx.createGain();
        let last = g;
        if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); last = p; }
        last.connect(master);
        if (send !== 0) { const s = ctx.createGain(); s.gain.value = send == null ? 1 : send; last.connect(s); s.connect(verb); }
        return g;
      }
      function src(t, dur) {
        const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true;
        s.start(Math.max(ctx.currentTime, t), r() * 2.5); s.stop(t + dur + 0.05); nodes.push(s); return s;
      }
      function osc(type, f, t, dur) {
        const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
        o.start(Math.max(ctx.currentTime, t)); o.stop(t + dur + 0.05); nodes.push(o); return o;
      }
      function env(g, t, a, peak, d, curve) {
        g.gain.setValueAtTime(0.0001, t);
        if (curve === 'exp') g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
        else g.gain.linearRampToValueAtTime(peak, t + a);
        g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
      }
      function filt(type, f, q) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; return b; }

      // --- Bausteine ---
      function riser(t, dur, k, kind) {
        const tt = T(t), dd = D(dur);
        if (dd < 0.05) return;
        const o1 = out(0, 0.6);
        const n = src(tt, dd), bp = filt('bandpass', 300, 1.6), g = ctx.createGain();
        bp.frequency.setValueAtTime(kind === 'schwarzloch' ? 120 : 250, tt); bp.frequency.exponentialRampToValueAtTime(kind === 'supernova' ? 9000 : kind === 'schwarzloch' ? 900 : 5000, tt + dd);
        g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.35 * k, tt + dd); g.gain.setValueAtTime(0.35 * k, tt + dd); g.gain.linearRampToValueAtTime(0, tt + dd + 0.03);
        n.connect(bp); bp.connect(g); g.connect(o1);
        // Ton steigt (Kristall: hohes Flirren, Schwarzes Loch: tiefes Wummern)
        const g2 = ctx.createGain();
        if (kind === 'kristall') {
          for (let i = 0; i < 3; i++) {
            const o = osc('sine', freq(chord(i * 2) + 48), tt, dd), lfo = osc('sine', 7 + i * 2.3, tt, dd), lg = ctx.createGain();
            lg.gain.value = 0.5; lfo.connect(lg); const og = ctx.createGain(); og.gain.value = 0.5; lg.connect(og.gain); o.connect(og); og.connect(g2);
          }
        } else {
          const base = kind === 'schwarzloch' ? R.root - 12 : R.root + 12;
          [0, 7, 12].forEach((iv, i) => {
            const o = osc(kind === 'schwarzloch' ? 'sine' : 'sawtooth', freq(base + iv), tt, dd);
            o.detune.value = (i - 1) * 8;
            o.frequency.exponentialRampToValueAtTime(freq(base + iv + (kind === 'schwarzloch' ? 7 : 24)), tt + dd);
            o.connect(g2);
          });
        }
        const lp = filt('lowpass', 600); lp.frequency.setValueAtTime(500, tt); lp.frequency.exponentialRampToValueAtTime(kind === 'schwarzloch' ? 900 : 4500, tt + dd);
        const g3 = ctx.createGain();
        g3.gain.setValueAtTime(0.0001, tt); g3.gain.exponentialRampToValueAtTime((kind === 'kristall' ? 0.05 : 0.07) * k, tt + dd); g3.gain.setValueAtTime((kind === 'kristall' ? 0.05 : 0.07) * k, tt + dd); g3.gain.linearRampToValueAtTime(0, tt + dd + 0.04);
        g2.connect(lp); lp.connect(g3); g3.connect(o1);
      }

      // Brauner Rauschen (tiefes Grollen, kein Ton) – Grundstoff für alle Druckschläge
      const brown = (() => {
        const rb = rng(R.seed ^ 0xb40), len = ctx.sampleRate * 4, b = ctx.createBuffer(2, len, ctx.sampleRate);
        for (let c = 0; c < 2; c++) {
          const d = b.getChannelData(c); let x = 0, mx = 0;
          for (let i = 0; i < len; i++) { x = (x + 0.02 * (rb() * 2 - 1)) * 0.998; d[i] = x; mx = Math.max(mx, Math.abs(x)); }
          for (let i = 0; i < len; i++) d[i] /= mx;
        }
        return b;
      })();
      function bsrc(t, dur) {
        const s = ctx.createBufferSource(); s.buffer = brown; s.loop = true;
        s.start(Math.max(ctx.currentTime, t), r() * 3.5); s.stop(t + dur + 0.05); nodes.push(s); return s;
      }
      // weicher Hüllkurven-Anschlag ohne Klick (kein Trommel-Charakter)
      function swellEnv(g, t, a, peak, d) {
        g.gain.setValueAtTime(0.0001, t);
        g.gain.setTargetAtTime(peak, t, a / 3);
        g.gain.setTargetAtTime(0.0001, t + a, d / 4);
      }
      // Weltall-Explosion: Rückwärts-Sog, kurze Stille, riesiger weicher Druckschlag, Grollen, Reißen, Trümmer, Nachhall
      function boom(t, s, kind) {
        const tt = T(t), big = kind === 'supernova' ? 1.35 : kind === 'kristall' ? 0.55 : 1;
        const L = (3.5 + s * 1.5) * big;           // Länge des Nachgrollens
        // 1) Rückwärts-Sog direkt vor dem Knall, dann 40 ms Stille
        const pre = 0.7 * big, ps = src(tt - pre, pre), plp = filt('lowpass', 300, 0.7), pg = ctx.createGain();
        plp.frequency.setValueAtTime(250, tt - pre); plp.frequency.exponentialRampToValueAtTime(7000, tt - 0.04);
        pg.gain.setValueAtTime(0.0001, tt - pre); pg.gain.exponentialRampToValueAtTime(0.4 * s, tt - 0.045); pg.gain.linearRampToValueAtTime(0.0001, tt - 0.04);
        ps.connect(plp); plp.connect(pg); pg.connect(out(0, 0.6));
        // 2) Druckschlag: braunes Rauschen, Tiefpass schließt langsam, sanft gesättigt, links/rechts verschieden
        [-0.7, 0.7].forEach((pan) => {
          const b = bsrc(tt, L), lp = filt('lowpass', 900, 0.5), g = ctx.createGain(), ws = shaper(ctx, 3);
          lp.frequency.setValueAtTime(kind === 'kristall' ? 2500 : 1400, tt); lp.frequency.exponentialRampToValueAtTime(70, tt + L * 0.8);
          swellEnv(g, tt, 0.035, 1.1 * s, L);
          b.connect(lp); lp.connect(ws); ws.connect(g); g.connect(out(pan, 0.9));
        });
        // 2b) Körper: helleres Rauschen für Druck im Mittenbereich (Laptop-Lautsprecher)
        const bn = src(tt, L), blp = filt('lowpass', 3000, 0.5), bg = ctx.createGain(), bws = shaper(ctx, 2);
        blp.frequency.setValueAtTime(kind === 'kristall' ? 6000 : 3500, tt); blp.frequency.exponentialRampToValueAtTime(220, tt + L * 0.6);
        swellEnv(bg, tt, 0.03, 0.45 * s, L * 0.7);
        bn.connect(blp); blp.connect(bws); bws.connect(bg); bg.connect(out(0, 0.9));
        // 3) Sub-Grollen mit unruhiger Lautstärke (rollt nach)
        const sb = bsrc(tt, L * 1.2), slp = filt('lowpass', 55, 4), sg = ctx.createGain(), flut = ctx.createGain();
        swellEnv(sg, tt + 0.02, 0.08, 0.7 * s, L);
        const lfo = osc('sine', 3.1, tt, L * 1.2), lg = ctx.createGain(); lg.gain.value = 0.35; lfo.connect(lg); lg.connect(flut.gain); flut.gain.value = 0.75;
        const sws = shaper(ctx, 4); sb.connect(slp); slp.connect(sws); sws.connect(flut); flut.connect(sg); sg.connect(out(0, 0.3)); // Sättigung: Obertöne, damit man das Grollen auch auf kleinen Lautsprechern hört
        // 4) Reißen: verzerrtes Mittenrauschen, zerhackt (wie aufreißendes Gestein)
        const rn = src(tt, 2.5), bp = filt('bandpass', 500, 0.9), rws = shaper(ctx, 9), rg = ctx.createGain(), chop = ctx.createGain();
        bp.frequency.setValueAtTime(900, tt); bp.frequency.exponentialRampToValueAtTime(180, tt + 2.2);
        const cl = osc('square', 13 + r() * 6, tt, 2.5), cg = ctx.createGain(); cg.gain.value = 0.5; cl.connect(cg); cg.connect(chop.gain); chop.gain.value = 0.5;
        swellEnv(rg, tt, 0.02, 0.16 * s * (kind === 'kristall' ? 0.4 : 1), 2.2);
        rn.connect(bp); bp.connect(rws); rws.connect(chop); chop.connect(rg); rg.connect(out(0, 0.8));
        // 5) Luft und Trümmer: leises Zischen + verstreutes Knistern links/rechts
        hiss(t + 0.05, L * 0.7, 0.05 * s, 0, 6500);
        crackle(t + 0.15, L * 0.6, 55, 0.22 * s, -0.6, 1.8); crackle(t + 0.25, L * 0.6, 55, 0.22 * s, 0.6, 1.8);
        // 6) dunkle Fläche (Quinte tief) blendet erst nach dem Schlag ein – Kino-Gefühl statt Akkord-Stoß
        const dl = filt('lowpass', 400), dg = ctx.createGain();
        dg.gain.setValueAtTime(0.0001, tt); dg.gain.setTargetAtTime(0.05 * s, tt + 0.4, 0.6); dg.gain.setTargetAtTime(0.0001, tt + L * 0.5, L / 5);
        [R.root - 12, R.root - 5, R.root].forEach((m, i) => { const o = osc('sawtooth', freq(m), tt, L * 1.3); o.detune.value = (i - 1) * 9; o.connect(dl); });
        dl.connect(dg); dg.connect(out(0, 1));
        if (kind === 'kristall') shatter(t, s);
        if (kind === 'supernova') { choir(t + 0.6, 8, 0.06); hiss(t, 4, 0.07 * s, 0, 9000); }
      }
      // kleiner Druckschlag (statt Trommel) für Salven und Kettenreaktion
      function softHit(t, gain, pan, cut, dur) {
        const tt = T(t), b = bsrc(tt, dur), lp = filt('lowpass', cut, 0.5), g = ctx.createGain(), ws = shaper(ctx, 2);
        lp.frequency.setValueAtTime(cut, tt); lp.frequency.exponentialRampToValueAtTime(Math.max(60, cut * 0.15), tt + dur);
        swellEnv(g, tt, 0.018, gain, dur);
        b.connect(lp); lp.connect(ws); ws.connect(g); g.connect(out(pan, 0.8));
      }

      function shatter(t, s) {
        // Glas zerspringt: viele helle, unharmonische Pings auf einmal
        const tt = T(t);
        for (let i = 0; i < 26; i++) bell(t + Math.pow(r(), 2) * 0.5, chord(Math.floor(r() * 7)) + 48 + (r() < 0.3 ? 12 : 0), 0.05 * s, (r() - 0.5) * 1.6, 1.2 + r() * 1.5);
        const n = src(tt, 1), hp = filt('highpass', 4500), g = ctx.createGain();
        env(g, tt, 0.002, 0.3 * s, 0.6); n.connect(hp); hp.connect(g); g.connect(out(0, 0.8));
      }
      function bell(t, midi, gain, pan, dur) {
        const tt = T(t), o1 = out(pan, 0.9), f = freq(midi);
        [[1, 1], [2.76, 0.4], [5.4, 0.18], [8.93, 0.08]].forEach(([m, a]) => {
          if (f * m > 15000) return;
          const o = osc('sine', f * m, tt, dur), g = ctx.createGain();
          env(g, tt, 0.002, gain * a, dur / (1 + m * 0.3));
          o.connect(g); g.connect(o1);
        });
      }
      function choir(t, dur, gain) {
        const tt = T(t), dd = D(dur), o1 = out(0, 1);
        [0, 2, 4, 7].forEach((i, k) => {
          const o = osc('triangle', freq(chord(i) + 24), tt, dd), g = ctx.createGain();
          o.detune.value = (k - 1.5) * 6;
          g.gain.setValueAtTime(0.0001, tt); g.gain.linearRampToValueAtTime(gain, tt + 1.2); g.gain.exponentialRampToValueAtTime(0.0001, tt + dd);
          o.connect(g); g.connect(o1);
        });
      }
      function whoosh(t, k) {
        const tt = T(t), n = src(tt, 1.6), bp = filt('bandpass', 2500, 1.2), g = ctx.createGain();
        bp.frequency.setValueAtTime(2800, tt); bp.frequency.exponentialRampToValueAtTime(220, tt + 1.4);
        env(g, tt, 0.05, 0.22 * k, 1.3);
        n.connect(bp); bp.connect(g); g.connect(out(0, 0.5));
      }
      function whistle(t, dur, pan) {
        const tt = T(t), dd = D(dur), o = osc('sine', 600, tt, dd), g = ctx.createGain();
        o.frequency.exponentialRampToValueAtTime(1700 + r() * 400, tt + dd);
        g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.035, tt + dd * 0.7); g.gain.linearRampToValueAtTime(0, tt + dd);
        o.connect(g); g.connect(out(pan, 0.4));
      }
      function thump(t, f0, gain, pan) {
        const tt = T(t), o = osc('sine', f0, tt, 0.4), g = ctx.createGain();
        o.frequency.exponentialRampToValueAtTime(f0 * 0.35, tt + 0.25);
        env(g, tt, 0.003, gain, 0.3);
        const c = src(tt, 0.08), hp = filt('highpass', 1500), cg = ctx.createGain();
        env(cg, tt, 0.001, gain * 0.8, 0.06);
        const o1 = out(pan, 0.6);
        o.connect(g); g.connect(o1); c.connect(hp); hp.connect(cg); cg.connect(o1);
      }
      function crackle(t, dur, density, gain, pan, shape) {
        const tt = T(t), s = ctx.createBufferSource();
        s.buffer = crackleBuffer(ctx, dur, density, Math.floor(r() * 2 ** 31), shape);
        s.playbackRate.value = speed < 1 ? 0.85 : 1;
        const hp = filt('highpass', 1200), g = ctx.createGain(); g.gain.value = gain;
        s.connect(hp); hp.connect(g); g.connect(out(pan, 0.5));
        s.start(Math.max(ctx.currentTime, tt)); nodes.push(s);
      }
      function sparkle(t, n, gain, pan, spread) {
        for (let i = 0; i < n; i++) {
          const tt = T(t + r() * spread), o = osc('sine', freq(chord(Math.floor(r() * 7)) + 48 + (r() < 0.4 ? 12 : 0)), tt, 0.25), g = ctx.createGain();
          env(g, tt, 0.002, gain * (0.5 + r() * 0.5), 0.15 + r() * 0.1);
          o.connect(g); g.connect(out(pan + (r() - 0.5) * 0.4, 0.7));
        }
      }
      function hiss(t, dur, gain, pan, f) {
        const tt = T(t), dd = D(dur), n = src(tt, dd), hp = filt('highpass', f || 4000), g = ctx.createGain();
        env(g, tt, 0.05, gain, dd);
        n.connect(hp); hp.connect(g); g.connect(out(pan, 0.5));
      }
      function shell(e) {
        const k = 0.8 + R.tier * 0.06;
        softHit(e.t, 0.45 * k, e.pan * 0.7, 1500, 1.6);
        if (e.kind === 'pistil') { softHit(e.t + 0.12, 0.25 * k, e.pan * 0.7, 2200, 0.9); sparkle(e.t + 0.1, 10, 0.03, e.pan, 1.2); }
        else if (e.kind === 'ring') {
          const tt = T(e.t), o1 = out(e.pan * 0.5, 1);
          [0, 2, 4, 6].forEach((i) => {
            const o = osc('sine', freq(chord(i) + 36), tt, 3), g = ctx.createGain(), lfo = osc('sine', 5 + i, tt, 3), lg = ctx.createGain();
            o.detune.value = (r() - 0.5) * 10; lg.gain.value = 0.012; lfo.connect(lg); lg.connect(g.gain);
            env(g, tt, 0.04, 0.03 * k, 2.6); o.connect(g); g.connect(o1);
          });
        } else if (e.kind === 'crystal') { for (let i = 0; i < 6; i++) bell(e.t + r() * 0.6, chord(Math.floor(r() * 7)) + 48, 0.04 * k, e.pan, 1.4); }
        else if (e.kind === 'ember') crackle(e.t + 0.05, 2.4, 140, 0.35 * k, e.pan, 1.6);
        else if (e.kind === 'willow') { crackle(e.t + 0.3, 3.2, 90, 0.25 * k, e.pan, 1.2); hiss(e.t, 3.4, 0.05 * k, e.pan, 5000); }
        else { sparkle(e.t + 0.05, 14, 0.028, e.pan, 1.1); crackle(e.t + 0.4, 1.5, 80, 0.2 * k, e.pan, 1); }
      }
      function suck(t, dur) {
        const tt = T(t), dd = D(dur), o1 = out(0, 0.4);
        // tiefes Brummen, das hochzieht und immer schneller wabert
        const o = osc('sawtooth', freq(R.root - 12), tt, dd), lp = filt('lowpass', 200, 6), g = ctx.createGain();
        o.frequency.exponentialRampToValueAtTime(freq(R.root + 5), tt + dd);
        const lfo = osc('sine', 1.5, tt, dd), lg = ctx.createGain(); lfo.frequency.exponentialRampToValueAtTime(14, tt + dd); lg.gain.value = 260;
        lfo.connect(lg); lg.connect(lp.frequency);
        g.gain.setValueAtTime(0.0001, tt); g.gain.linearRampToValueAtTime(0.08, tt + 0.4); g.gain.exponentialRampToValueAtTime(0.35, tt + dd); g.gain.setValueAtTime(0.35, tt + dd); g.gain.linearRampToValueAtTime(0, tt + dd + 0.02);
        o.connect(lp); lp.connect(g); g.connect(o1);
        // Rauschen, das rückwärts anzuschwellen scheint
        const n = src(tt, dd), bp = filt('bandpass', 300, 1), ng = ctx.createGain();
        bp.frequency.setValueAtTime(200, tt); bp.frequency.exponentialRampToValueAtTime(3500, tt + dd);
        ng.gain.setValueAtTime(0.0001, tt); ng.gain.linearRampToValueAtTime(0.06, tt + 0.4); ng.gain.exponentialRampToValueAtTime(0.3, tt + dd); ng.gain.setValueAtTime(0.3, tt + dd); ng.gain.linearRampToValueAtTime(0, tt + dd + 0.02);
        n.connect(bp); bp.connect(ng); ng.connect(o1);
      }
      function jets(t, dur) {
        const tt = T(t), dd = D(dur);
        [-0.6, 0.6].forEach((pan, i) => {
          const n = src(tt, dd), bp = filt('bandpass', 1400 + i * 500, 0.8), g = ctx.createGain();
          bp.frequency.setValueAtTime(3000, tt); bp.frequency.exponentialRampToValueAtTime(700, tt + dd);
          env(g, tt, 0.02, 0.22, dd); n.connect(bp); bp.connect(g); g.connect(out(pan, 0.6));
        });
      }
      function crumble(t, dur) {
        const tt = T(t), dd = D(dur);
        if (R.crackle && R.crackle !== 'standard' && CRACKLES[R.crackle]) {
          const s = ctx.createBufferSource(); s.buffer = crackleVariant(ctx, R.crackle, dur, Math.floor(r() * 2 ** 31), R.root);
          const g = ctx.createGain(); g.gain.value = 0.75; s.connect(g); g.connect(out(0, 0.35));
          s.start(Math.max(ctx.currentTime, tt)); nodes.push(s);
        } else { crackle(t, dur, 260, 0.45, -0.3, 0.9); crackle(t + 0.2, dur, 200, 0.4, 0.35, 1.1); }
        // tiefes Grollen und heißer Wind
        const n = src(tt, dd), lp = filt('lowpass', 180), g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.5, tt + 0.8); g.gain.exponentialRampToValueAtTime(0.0001, tt + dd);
        n.connect(lp); lp.connect(g); g.connect(out(0, 0.3));
        const w = src(tt, dd), bp = filt('bandpass', 700, 0.7), wg = ctx.createGain(), lfo = osc('sine', 0.35, tt, dd), lg = ctx.createGain();
        lg.gain.value = 400; lfo.connect(lg); lg.connect(bp.frequency);
        env(wg, tt, 1.2, 0.12, dd); w.connect(bp); bp.connect(wg); wg.connect(out(0, 0.5));
        const o = osc('sine', freq(R.root), tt, dd), og = ctx.createGain();
        env(og, tt, 0.6, 0.18, dd); o.connect(og); og.connect(out(0, 0.5));
      }
      function remnant(t, dur) { choir(t, dur, 0.035 + R.tier * 0.008); }

      // --- Ereignisse einplanen ---
      const style = R.style, k = 0.75 + R.tier * 0.08;
      for (const e of R.events) {
        const end = e.t + (e.dur || 0.5);
        if (end < from) continue;
        const late = e.t < from - 0.02;
        if (late && !(e.type === 'charge' || e.type === 'suck' || e.type === 'crumble' || e.type === 'remnant')) continue;
        const t0 = late ? from : e.t, dur = late ? end - from : e.dur;
        switch (e.type) {
          case 'charge': if (!late || dur > 0.3) riser(t0, dur, k, style); break;
          case 'detonate': boom(e.t, e.strength, style); break;
          case 'pop': if (e.small) { softHit(e.t, 0.3, e.pan, 1800 + r() * 800, 0.8); crackle(e.t, 0.5, 60, 0.15, e.pan, 2); } else boom(e.t, e.strength, 'pop'); break;
          case 'wave': whoosh(e.t, style === 'kristall' ? 0.5 : 1); break;
          case 'launch': whistle(e.t, e.dur, e.pan); break;
          case 'shell': shell(e); break;
          case 'glint': bell(e.t, chord(Math.floor(r() * 7)) + 60, 0.03, e.pan, 1.8); break;
          case 'suck': suck(t0, dur); break;
          case 'jets': jets(e.t, e.dur); break;
          case 'crumble': crumble(t0, dur); break;
          case 'remnant': remnant(t0, dur); break;
        }
      }
      return {
        out: master,
        stop(when) {
          const t = when == null ? ctx.currentTime : when;
          master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(0, t + 0.12);
          nodes.forEach((n) => { try { n.stop(t + 0.15); } catch (e) { /* schon gestoppt */ } });
          setTimeout(() => { try { comp.disconnect(); } catch (e) { /* egal */ } }, 600);
        }
      };
    }

    function createPlayer() {
      let ctx = null, cur = null, muted = false, solo = null;
      const api = {
        get muted() { return muted; },
        setMuted(m) { muted = !!m; if (muted) api.stop(); },
        // im Klick aufrufen, wenn der Ton erst später startet (Browser-Regel)
        unlock() { try { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume(); } catch (e) { /* kein Ton */ } },
        async play(plan, fromT, speed) {
          if (muted) return;
          if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
          if (ctx.state !== 'running') { try { await ctx.resume(); } catch (e) { return; } }
          api.stop();
          cur = build(ctx, ctx.destination, recipe(plan), fromT || 0, speed || 1, ctx.currentTime + 0.03);
        },
        stop() { if (cur) { cur.stop(); cur = null; } if (solo) { try { solo.stop(); } catch (e) { /* egal */ } solo = null; } },
        // nur das Knistern einer Variante anhören (5 s)
        async previewCrackle(kind, seed, rootMidi) {
          if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
          if (ctx.state !== 'running') { try { await ctx.resume(); } catch (e) { return; } }
          api.stop();
          const s = ctx.createBufferSource(); s.buffer = crackleVariant(ctx, kind, 5, seed | 0, rootMidi || 45);
          const g = ctx.createGain(); g.gain.value = 0.8; s.connect(g); g.connect(ctx.destination); s.start(); solo = s;
        }
      };
      return api;
    }

    async function renderWav(plan, seconds, sampleRate) {
      const sr = sampleRate || 44100, secs = seconds || plan.duration + 2, len = Math.floor(sr * secs);
      const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const ctx = new OC(2, len, sr);
      build(ctx, ctx.destination, recipe(plan), 0, 1, 0);
      const buf = await ctx.startRendering();
      const ch = [buf.getChannelData(0), buf.getChannelData(1)];
      const out = new ArrayBuffer(44 + len * 4), v = new DataView(out);
      const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
      w(0, 'RIFF'); v.setUint32(4, 36 + len * 4, true); w(8, 'WAVE'); w(12, 'fmt ');
      v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, sr, true);
      v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, len * 4, true);
      let o = 44, peak = 0, sum = 0;
      for (let i = 0; i < len; i++) for (let c = 0; c < 2; c++) { const s = clamp(ch[c][i], -1, 1); peak = Math.max(peak, Math.abs(s)); sum += s * s; v.setInt16(o, s * 32767, true); o += 2; }
      return { wav: out, peak, rms: Math.sqrt(sum / (len * 2)) };
    }

    async function renderCrackle(kind, seconds, seed, rootMidi) {
      const sr = 44100, len = Math.floor(sr * seconds);
      const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const ctx = new OC(2, len, sr);
      const s = ctx.createBufferSource(); s.buffer = crackleVariant(ctx, kind, seconds, seed | 0, rootMidi || 45); s.connect(ctx.destination); s.start();
      const buf = await ctx.startRendering();
      const ch = [buf.getChannelData(0), buf.getChannelData(1)];
      const out = new ArrayBuffer(44 + len * 4), v = new DataView(out);
      const w = (o, s2) => { for (let i = 0; i < s2.length; i++) v.setUint8(o + i, s2.charCodeAt(i)); };
      w(0, 'RIFF'); v.setUint32(4, 36 + len * 4, true); w(8, 'WAVE'); w(12, 'fmt ');
      v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, sr, true);
      v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, len * 4, true);
      let o = 44; for (let i = 0; i < len; i++) for (let c = 0; c < 2; c++) { v.setInt16(o, clamp(ch[c][i], -1, 1) * 32767, true); o += 2; }
      return out;
    }
    return { recipe, createPlayer, renderWav, renderCrackle, CRACKLES };
  }

  if (typeof module === 'object' && module.exports) module.exports = { createExplodeSound };
  else root.createExplodeSound = createExplodeSound;
})(typeof self !== 'undefined' ? self : this);
