/* Alpha – Effekt- und Bedienklänge (Web Audio, alles erzeugt, keine Dateien). */
const Sfx = (() => {
  let ctx = null, out = null, nb = null, muted = false, vol = 0.8;
  try { muted = localStorage.getItem('planet-alpha-mute') === '1'; } catch (e) {}
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const c = ctx.createDynamicsCompressor(); c.threshold.value = -14; out = ctx.createGain(); out.gain.value = muted ? 0 : vol; out.connect(c); c.connect(ctx.destination);
  }
  const noise = () => { if (nb) return nb; nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return nb; };
  const env = (g, t, a, peak, dec) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0, t + a, dec); };
  const ok = () => ctx && !muted;
  function tone(f, dur, lvl, type, dly, glide) {
    if (!ok()) return; const t = ctx.currentTime + (dly || 0), o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
    env(g, t, 0.004, lvl, dur / 3); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur * 4 + 0.05);
  }
  function click(f, q, lvl, dec) {
    if (!ok()) return; const t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = noise();
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const g = ctx.createGain(); env(g, t, 0.001, lvl, dec);
    s.connect(bp); bp.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + 0.15);
  }
  // Sanfter Anschlag (Marimba/Glas): Sinus + leiser Oberton, tiefpass-gefiltert, schnelles Ausklingen
  // Metall-Klangfarben (Nicolas 21:43): unharmonische Teiltöne wie kleine Glocke/Klangschale
  // Metall-Klangfarben (Nicolas 21:43/21:54): unharmonische Teiltöne. p=[Faktor, Pegel, Ausklang-Anteil], att Einschwingen, dm Ausklang-Faktor,
  // det Schwebung (Hz), pit Tonhöhe, lp Filter, trem Vibrato-Tremolo (Hz), lv Pegel
  const MET = {
    metall: { p: [[1, 1, 1], [2.76, 0.32, 0.55], [5.4, 0.14, 0.3], [8.93, 0.05, 0.18]], att: 0.002, dm: 1.4, lv: 0.85, lp: 7000 },
    metallruhig: { p: [[1, 1, 1], [2.0, 0.18, 0.8], [2.76, 0.22, 0.7], [4.07, 0.08, 0.5]], att: 0.018, dm: 4.5, lv: 0.6, det: 2.2, lp: 2600 },
    rm2: { p: [[1, 1, 1], [2.32, 0.3, 0.7], [4.25, 0.12, 0.45], [6.63, 0.05, 0.3]], att: 0.012, dm: 4, lv: 0.6, det: 1.2, lp: 3600 },
    rm3: { p: [[1, 1, 1], [2.76, 0.45, 0.6], [5.4, 0.2, 0.4], [8.93, 0.08, 0.25]], att: 0.006, dm: 3, lv: 0.55, det: 0.8, lp: 3000, pit: 0.5 },
    rm4: { p: [[1, 1, 1], [2, 0.4, 0.7], [3.01, 0.15, 0.4]], att: 0.01, dm: 2.6, lv: 0.65, det: 1.5, lp: 2000, pit: 0.5 },
    rm5: { p: [[1, 1, 1], [4, 0.2, 0.5], [10, 0.05, 0.2]], att: 0.005, dm: 3, lv: 0.6, lp: 4000, trem: 5.5 },
    rm6: { p: [[1, 1, 1], [3.9, 0.25, 0.4], [9.2, 0.08, 0.2]], att: 0.002, dm: 1.8, lv: 0.55, lp: 6500, pit: 2 },
    rm7: { p: [[1, 1, 1], [2.76, 0.3, 0.6], [5.4, 0.1, 0.35]], att: 0.003, dm: 3.5, lv: 0.45, det: 3, lp: 5000, pit: 1.5, echo: 0.11 },
    rm8: { p: [[1, 1, 1], [2.0, 0.25, 0.8], [3.0, 0.12, 0.6], [4.16, 0.06, 0.4]], att: 0.025, dm: 4, lv: 0.55, det: 1, lp: 5000, pit: 1.25 },
    rm9: { p: [[1, 1, 1], [1.48, 0.5, 0.8], [2.09, 0.3, 0.6], [2.56, 0.15, 0.4]], att: 0.03, dm: 5, lv: 0.6, det: 0.7, lp: 1500, pit: 0.5 },
    rm10: { p: [[1, 1, 1], [5.9, 0.12, 0.25]], att: 0.002, dm: 1.4, lv: 0.75, lp: 4000 }
  };
  // Mischungen „Sanft“ + ruhig metallisch: w = Anteil Metall
  const MIX = { mx1: ['metallruhig', 0.5], mx2: ['rm2', 0.35], mx3: ['rm5', 0.5], mx4: ['rm8', 0.4], mx5: ['rm4', 0.6] };
  function metal(m, f, lvl, dly, dec) {
    const t = ctx.currentTime + (dly || 0), F = f * (m.pit || 1), D = Math.min(4, (dec || 0.12) * m.dm + (m.det ? 0.6 : 0.15)), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = m.lp || 4000;
    let dst = lp; if (m.trem) { const tg = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(); tg.gain.value = 0.75; lfo.frequency.value = m.trem; lg.gain.value = 0.25; lfo.connect(lg); lg.connect(tg.gain); lp.connect(tg); tg.connect(out); lfo.start(t); lfo.stop(t + D + 0.1); } else lp.connect(out);
    const hit = (t0, L0) => m.p.forEach(([k, a, dd]) => [0, m.det || 0].forEach((dt, j) => { if (j && !m.det) return; const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = F * k + dt; const L = L0 * m.lv * a * (m.det ? 0.6 : 1);
      g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(L, t0 + m.att); g.gain.exponentialRampToValueAtTime(0.0001, t0 + D * dd); o.connect(g); g.connect(dst); o.start(t0); o.stop(t0 + D + 0.05); }));
    hit(t, lvl); if (m.echo) hit(t + m.echo, lvl * 0.4);
  }
  function mallet(f, lvl, dly, dec, bright) {
    if (!ok()) return; if (MET[prof]) return metal(MET[prof], f, lvl, dly, dec); if (MIX[prof]) { const [mk, w] = MIX[prof]; metal(MET[mk], f, lvl * w, dly, dec); lvl *= 1 - w * 0.6; } const t = ctx.currentTime + (dly || 0), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = bright || 3200; lp.Q.value = 0.3;
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + (dec || 0.12));
    [[1, 1], [3.98, 0.12], [2.0, 0.08]].forEach(([m, a]) => { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f * m, t); og.gain.value = a; o.connect(og); og.connect(lp); o.start(t); o.stop(t + (dec || 0.12) + 0.05); });
    lp.connect(g); g.connect(out);
  }
  // Weiches Tippen: kurzer, gedämpfter Holz-/Glas-Tick ohne Rauschen-Schärfe
  function tap(f, lvl, dly) { if (!ok()) return; const M = MET[prof]; if (M) return metal(M, prof === 'metall' ? f * 1.5 : f * 0.75 / (M.pit || 1), lvl * (prof === 'metall' ? 0.45 : 0.5), dly, prof === 'metall' ? 0.05 : 0.12); if (MIX[prof]) { const [mk, w] = MIX[prof]; metal(MET[mk], f * 0.75 / (MET[mk].pit || 1), lvl * 0.5 * w, dly, 0.12); lvl *= 1 - w * 0.5; } const t = ctx.currentTime + (dly || 0), o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.03); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.08); }
  // Klang-Profile je Design: überschreiben nur die Bedienklänge (Hover/Drücken/Tabs/Ok/Fehler/Öffnen)
  let prof = 'soft';
  const PROF = {
    mech: { hover() {}, press() { click(900, 0.9, 0.3, 0.02); click(4200, 3, 0.08, 0.004); }, tab() { click(1400, 1.2, 0.2, 0.015); }, ok() { click(700, 1, 0.25, 0.03); tone(330, 0.05, 0.05, 'square'); }, open() { click(500, 1, 0.2, 0.04); }, close() { click(800, 1, 0.15, 0.02); } },
    chip: { hover() { tone(1760, 0.015, 0.02, 'square'); }, press() { tone(440, 0.03, 0.06, 'square', 0, 880); }, tab() { tone(990, 0.03, 0.05, 'square'); }, ok() { [523, 784, 1047].forEach((f, i) => tone(f, 0.05, 0.05, 'square', i * 0.05)); }, open() { tone(330, 0.04, 0.05, 'square', 0, 660); }, close() { tone(660, 0.04, 0.05, 'square', 0, 330); }, error() { tone(110, 0.15, 0.08, 'square'); } },
    paper: { hover() {}, press() { click(2400, 0.7, 0.12, 0.03); }, tab() { click(3600, 0.8, 0.1, 0.02); }, ok() { click(1200, 0.6, 0.22, 0.05); click(300, 1, 0.2, 0.05); }, open() { click(2000, 0.5, 0.1, 0.08); }, close() { click(2800, 0.5, 0.08, 0.05); } },
    beep: { hover() {}, press() { tone(1200, 0.03, 0.05, 'sine'); }, tab() { tone(1600, 0.025, 0.04, 'sine'); }, ok() { tone(1000, 0.05, 0.06, 'sine'); tone(1500, 0.06, 0.05, 'sine', 0.06); }, open() { tone(800, 0.04, 0.04, 'sine'); }, close() { tone(600, 0.04, 0.04, 'sine'); }, error() { tone(400, 0.12, 0.08, 'sawtooth'); tone(400, 0.12, 0.08, 'sawtooth', 0.16); } },
    deep: { hover() { click(1800, 3, 0.02, 0.01); }, press() { tone(140, 0.08, 0.16, 'sine', 0, 70); click(900, 1, 0.08, 0.01); }, tab() { tone(220, 0.06, 0.08, 'sine', 0, 160); }, ok() { tone(392, 0.2, 0.07, 'sine'); tone(587, 0.25, 0.06, 'sine', 0.09); }, open() { tone(196, 0.15, 0.07, 'sine', 0, 294); }, close() { tone(294, 0.12, 0.06, 'sine', 0, 196); } },
    bounce: { hover() { tone(1320, 0.02, 0.025, 'triangle'); }, press() { tone(300, 0.06, 0.12, 'triangle', 0, 600); }, tab() { tone(520, 0.05, 0.07, 'triangle', 0, 900); }, ok() { [660, 880, 1320].forEach((f, i) => tone(f, 0.07, 0.06, 'triangle', i * 0.06)); }, open() { tone(400, 0.08, 0.06, 'triangle', 0, 800); }, close() { tone(800, 0.08, 0.05, 'triangle', 0, 400); } },
    // „Sanft“ (Nicolas 05.12.): befriedigend und leise, wie Handy-Bedienklänge
    sanft: { hover() {}, press() { tap(1150, 0.16); tap(520, 0.07); }, release() {}, tab() { tap(1700, 0.08); },
      ok() { mallet(1318.5, 0.11); mallet(1975.5, 0.09, 0.075, 0.22); }, open() { mallet(880, 0.07, 0, 0.1); mallet(1318.5, 0.06, 0.05, 0.16); }, close() { mallet(1318.5, 0.05, 0, 0.08); mallet(880, 0.05, 0.04, 0.12); },
      error() { tap(330, 0.16); tap(300, 0.13, 0.09); }, toggle(on) { tap(on ? 1500 : 1100, 0.12); },
      coin(n) { for (let i = 0; i < Math.min(4, n || 1); i++) mallet(2093 * Math.pow(2, [0, 4, 7, 12][i] / 12), 0.07, i * 0.06, 0.28, 5000); },
      unlock() { [1046.5, 1318.5, 1568, 2093].forEach((f, i) => mallet(f, 0.08, i * 0.08, 0.4, 4200)); }, tick() { tap(2200, 0.06); } },
    // „Sanft + Bass“ (Nicolas 05.12. 21:36): gleiche weiche Klänge, darunter ein runder, tiefer Puls
    sanftbass: null,
    quiet: { hover() {}, press() { click(2200, 1.5, 0.06, 0.008); }, tab() { click(2600, 2, 0.05, 0.008); } }
  };
  function thump(f, lvl, dly, dec) { if (!ok()) return; const t = ctx.currentTime + (dly || 0), o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220;
    o.type = 'sine'; o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.06); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(lvl, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + (dec || 0.22)); o.connect(lp); lp.connect(g); g.connect(out); o.start(t); o.stop(t + (dec || 0.22) + 0.05); }
  Object.keys(MET).concat(Object.keys(MIX)).forEach((k) => { PROF[k] = PROF.sanft; });
  PROF.sanftbass = Object.fromEntries(Object.entries(PROF.sanft).map(([k, fn]) => [k, function () { fn.apply(null, arguments);
    const B = { press: [70, 0.34, 0.16], tab: [82, 0.16, 0.12], ok: [65, 0.36, 0.35], open: [58, 0.3, 0.3], close: [62, 0.2, 0.2], error: [55, 0.36, 0.3], toggle: [75, 0.2, 0.14], coin: [65, 0.24, 0.3], unlock: [49, 0.42, 0.7], tick: [90, 0.08, 0.08] }[k];
    if (B) thump(B[0], B[1], 0, B[2]); }]));
  const P = (k, fb) => function () { const o = PROF[prof]; return (o && o[k] ? o[k] : fb).apply(null, arguments); };
  const api = {
    voiceAs(k, f, lvl, dly, dec) { if (!ok() || !MET[k]) return false; metal(MET[k], f, lvl, dly, dec); return true; },
    voice(f, lvl, dly, dec) { if (!ok()) return false; if (prof === 'sanft' || prof === 'sanftbass' || !(MET[prof] || MIX[prof])) return false; mallet(f, lvl, dly, dec); return true; },
    init, setProfile(p) { prof = p || 'soft'; }, get profile() { return prof; }, get ctx() { return ctx; }, get muted() { return muted; },
    setMuted(m) { muted = m; try { localStorage.setItem('planet-alpha-mute', m ? '1' : '0'); } catch (e) {} if (out) out.gain.setTargetAtTime(m ? 0 : vol, ctx.currentTime, 0.05); },
    // Bedienung: weich und kurz
    hover: P('hover', function () { click(5200, 4, 0.035, 0.006); }),
    press: P('press', function () { if (!ok()) return; click(1800, 1.4, 0.22, 0.012); tone(180, 0.05, 0.12, 'sine', 0, 110); }),
    release: P('release', function () { click(3400, 2.2, 0.1, 0.008); }),
    tab: P('tab', function () { click(2600, 2, 0.14, 0.01); tone(660, 0.04, 0.04, 'triangle'); }),
    toggle: P('toggle', function (on) { tone(on ? 740 : 520, 0.05, 0.07, 'triangle'); tone(on ? 1110 : 390, 0.05, 0.05, 'triangle', 0.045); }),
    ok: P('ok', function () { tone(784, 0.09, 0.08, 'triangle'); tone(1175, 0.12, 0.07, 'triangle', 0.07); }),
    coin: P('coin', function (n) { for (let i = 0; i < Math.min(5, n || 1); i++) { tone(1568 + i * 90, 0.05, 0.05, 'square', i * 0.05); tone(2093 + i * 90, 0.08, 0.04, 'triangle', i * 0.05 + 0.02); } }),
    error: P('error', function () { tone(220, 0.08, 0.1, 'square', 0, 180); tone(196, 0.1, 0.08, 'square', 0.08, 150); }),
    open: P('open', function () { tone(392, 0.08, 0.06, 'triangle'); tone(587, 0.1, 0.05, 'triangle', 0.05); }),
    close: P('close', function () { tone(587, 0.06, 0.04, 'triangle'); tone(392, 0.08, 0.04, 'triangle', 0.04); }),
    unlock: P('unlock', function () { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 0.07, 'triangle', i * 0.07)); }),
    beep(f, dur, lvl) { tone(f, dur, lvl || 0.2); },
    bell(f, lvl, dly) { if (!ok()) return; [1, 2.01, 3.0].forEach((m, i) => tone(f * m, 0.9 / (1 + i), (lvl || 0.15) / (1 + i * 2), 'sine', dly)); },
    // Saugstrahl: tiefer, anschwellender Bass mit Wabern, Rauschen steigt, am Ende Schlag
    suck(dur) {
      if (!ok()) return; const t = ctx.currentTime, D = dur || 3;
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.55, t + 0.35); g.gain.setValueAtTime(0.55, t + D - 0.25); g.gain.linearRampToValueAtTime(0, t + D + 0.05);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(140, t); lp.frequency.exponentialRampToValueAtTime(900, t + D); lp.Q.value = 6;
      const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), o3 = ctx.createOscillator();
      o1.type = 'sawtooth'; o1.frequency.setValueAtTime(38, t); o1.frequency.exponentialRampToValueAtTime(62, t + D);
      o2.type = 'sawtooth'; o2.frequency.setValueAtTime(38.6, t); o2.frequency.exponentialRampToValueAtTime(63, t + D);
      o3.type = 'sine'; o3.frequency.setValueAtTime(30, t); o3.frequency.exponentialRampToValueAtTime(46, t + D);
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.setValueAtTime(3, t); lfo.frequency.linearRampToValueAtTime(11, t + D); lg.gain.value = 0.35; lfo.connect(lg); lg.connect(g.gain);
      const sub = ctx.createGain(); sub.gain.value = 0.9; o3.connect(sub); sub.connect(g);
      o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(out);
      [o1, o2, o3, lfo].forEach((o) => { o.start(t); o.stop(t + D + 0.2); });
      api.whoosh(D, 0.18);
      setTimeout(() => { if (!ok()) return; const t2 = ctx.currentTime; tone(55, 0.6, 0.5, 'sine', 0, 32); click(180, 0.8, 0.5, 0.12); [392, 587, 784].forEach((f, i) => tone(f, 0.5, 0.05, 'triangle', 0.05 + i * 0.05)); }, D * 1000);
    },
    tick: P('tick', function () { click(3200, 2, 0.22, 0.012); }),
    // Verbrennen kurz + sanft (Nicolas 06.12.): weicher Luft-Puff, tiefer Plopp, kleines Glitzern je Seltenheit
    burnPop: function (tier) { init(); if (!ok()) return; tier = Math.max(0, Math.min(4, tier | 0)); const t = ctx.currentTime + 0.01, s = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
      s.buffer = noise(); lp.type = 'lowpass'; lp.Q.value = 0.6; lp.frequency.setValueAtTime(1500, t); lp.frequency.exponentialRampToValueAtTime(200, t + 0.4);
      env(g, t, 0.008, 0.18 + tier * 0.02, 0.1); s.connect(lp); lp.connect(g); g.connect(out); s.start(t); s.stop(t + 0.8);
      thump(96, 0.34 + tier * 0.03, 0, 0.11);
      [784, 1175, 1568, 2093, 2637].slice(0, tier + 1).forEach((f, i) => tap(f, 0.07, 0.06 + i * 0.055)); },
    whoosh(dur, lvl) { if (!ok()) return; const t = ctx.currentTime, s = ctx.createBufferSource(); s.buffer = noise(); s.loop = true; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2; bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(3500, t + dur); const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl || 0.25, t + dur * 0.6); g.gain.linearRampToValueAtTime(0, t + dur); s.connect(bp); bp.connect(g); g.connect(out); s.start(t); s.stop(t + dur + 0.1); },
    impact(rootF, tier) {
      if (!ok()) return; const t = ctx.currentTime;
      const o = ctx.createOscillator(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.6); const g = ctx.createGain(); env(g, t, 0.005, 0.9, 0.5); o.connect(g); g.connect(out); o.start(t); o.stop(t + 3);
      const s = ctx.createBufferSource(); s.buffer = noise(); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(6000, t); lp.frequency.exponentialRampToValueAtTime(200, t + 1.2); const sg = ctx.createGain(); env(sg, t, 0.003, 0.5, 0.35); s.connect(lp); lp.connect(sg); sg.connect(out); s.start(t); s.stop(t + 2);
      [0, 7, 12, 15, 19, 24].slice(0, 3 + Math.min(3, tier)).forEach((st, i) => api.bell(rootF * 4 * Math.pow(2, st / 12), 0.16, 0.05 + i * 0.07));
    },
    spinTone(g, f) {
      if (!ctx) return;
      if (!api._st) { const o = ctx.createOscillator(); o.type = 'triangle'; const o2 = ctx.createOscillator(); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; const gg = ctx.createGain(); gg.gain.value = 0; o.connect(lp); o2.connect(lp); lp.connect(gg); gg.connect(out); o.start(); o2.start(); api._st = { o, o2, gg }; }
      const t = ctx.currentTime, st = api._st; st.gg.gain.setTargetAtTime(muted ? 0 : g, t, 0.08); if (f) { st.o.frequency.setTargetAtTime(f, t, 0.1); st.o2.frequency.setTargetAtTime(f * 1.5, t, 0.1); }
    },
    engine(level, pitch) {
      if (!ctx) return;
      if (!api._en) { const s = ctx.createBufferSource(); s.buffer = noise(); s.loop = true; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300; const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 55; const og = ctx.createGain(); og.gain.value = 0.05; const lp2 = ctx.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 240; const g = ctx.createGain(); g.gain.value = 0; s.connect(lp); lp.connect(g); o.connect(lp2); lp2.connect(og); og.connect(g); g.connect(out); s.start(); o.start(); api._en = { g, lp, o }; }
      const t = ctx.currentTime, e = api._en; e.g.gain.setTargetAtTime(muted ? 0 : level, t, 0.15); e.lp.frequency.setTargetAtTime(200 + pitch * 900, t, 0.2); e.o.frequency.setTargetAtTime(45 + pitch * 40, t, 0.2);
    },
    step() { click(900 + Math.random() * 300, 1.5, 0.08, 0.02); }
  };
  addEventListener('pointerdown', init, { capture: true });
  addEventListener('keydown', init, { capture: true });
  return api;
})();
