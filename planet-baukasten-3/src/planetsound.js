/*
 * PlanetSound – Hintergrundklang eines Planeten, erzeugt mit der Web Audio API.
 *
 *   const snd = createPlanetSound();
 *   const P = snd.soundParams(planetJson);   // reine Funktion: gleiches JSON -> gleiches Klang-Rezept
 *   const player = snd.createPlayer();
 *   player.start(P);  player.stop();          // start() muss aus einem Klick kommen (Browser-Regel)
 *   await snd.renderWav(P, 12);               // Offline-Aufnahme als WAV (ArrayBuffer)
 *
 * Klangbild: ruhig, dunkel, sauber. Alles liegt auf einem langsamen Takt (62-76 BPM), alle Töne kommen
 * aus dem gerade klingenden Moll-Akkord, ein Tiefpass auf der Summe nimmt die scharfen Höhen weg.
 * Jedes Merkmal des Planeten wird zu einer Klangschicht:
 *   Grundton, Tonart, Akkordfolge <- Palette (Farbton, Helligkeit)   Bass + Sub <- immer
 *   Flächen-Akkorde    <- immer                                  Wind     <- Relief (leise, dunkel)
 *   Pulse              <- Monde (im Takt)                        Knistern + Grollen <- Leuchtrisse
 *   Glasklänge         <- Kristalle (Akkordtöne)                 Ticken   <- Trümmergürtel
 *   längeres Echo      <- Krater                                 schwebende Tonhöhe <- Zersplittert
 *   Glitzern           <- Ringe, Atmosphäre                      Hall     <- Atmosphäre, Seltenheit
 *   Chor               <- Mythic
 */
(function (root) {
  'use strict';

  function createPlanetSound() {
    const SOUND_DEFAULTS = { style: 'auto', seed: null, volume: 0.7, pitch: 0, drone: 1, pad: 1, wind: 1, shimmer: 1, pulse: 1, crackle: 1, pings: 1, clicks: 1, echo: 1, reverb: 1, bright: 1, tempo: 1 };
    // Bewusst nur dunkle, aber weiche Tonarten. Melodietöne kommen immer aus dem gerade klingenden Akkord.
    const MODES = { 'Moll': [0, 2, 3, 5, 7, 8, 10], 'Dorisch': [0, 2, 3, 5, 7, 9, 10] };
    // Akkorde als 4-stimmige Lage, Halbtöne über (Grundton + 12). Grundton bleibt im Bass liegen.
    const CHORDS = {
      i: [3, 7, 10, 14],   // m9 ohne Grundton
      VI: [3, 7, 8, 12],   // maj7 auf der 6. Stufe
      iv: [3, 5, 8, 12],   // m7 auf der 4. Stufe
      IV: [3, 5, 9, 12],   // Dur-IV (dorisch)
      VII: [2, 5, 10, 14], // Dur auf der 7. Stufe
      v: [2, 5, 7, 10],    // m7 auf der 5. Stufe
      III: [3, 7, 10, 14], // maj7 auf der 3. Stufe (Bass trägt den Unterschied)
      VIb: [0, 3, 7, 10]   // VI mit Grundton oben (für Klavier)
    };
    const PROGS = {
      'Moll': [['i', 'VI'], ['i', 'iv'], ['i', 'VI', 'iv', 'i'], ['i', 'VII', 'VI', 'i'], ['i', 'v', 'VI', 'iv']],
      'Dorisch': [['i', 'IV'], ['i', 'IV', 'VII', 'i'], ['i', 'v', 'IV', 'i']]
    };
    // Dur-Akkorde für die helle Richtung (Halbtöne über Grundton + 12)
    const MAJ = { I: [4, 7, 11, 14], II: [2, 6, 9, 14], IV: [4, 5, 9, 12], V: [2, 7, 11, 14], vi: [4, 9, 12, 16] };
    const MAJ_PROGS = [['I', 'II'], ['I', 'vi', 'IV', 'V'], ['I', 'IV'], ['I', 'V', 'vi', 'IV']];
    // Grundton des Akkords (für Basslinien)
    const CHORD_ROOT = { III: 3, VIb: -4, i: 0, VI: -4, iv: 5, IV: 5, VII: -2, v: 7, I: 0, II: 2, V: 7, vi: 9 };
    // Feste Zuordnung (Nicolas, 01.12.2026): Common = Nacht, Rare/Epic = Tiefsee, Legendary/Mythic = Orgel
    const RARITY_STYLE = { common: 'nacht', rare: 'tiefsee', epic: 'tiefsee', legendary: 'orgel', mythic: 'orgel', sun: 'orgel', blackhole: 'tiefsee' };  // Sonne/Loch: Vorschlag, noch nicht abgesegnet
    const STYLE_NAMES = { nacht: 'Nacht', tiefsee: 'Tiefsee', orgel: 'Orgel', horizont: 'Ereignishorizont', schneefall: 'Schneefall', polarlicht: 'Polarlicht', erinnerung: 'Erinnerung' };
    // Obertöne der Klangfarben (Stärke je Teilton 1, 2, 3 ...)
    const TIMBRES = { orgel: [1, 0.7, 0.3, 0.45, 0.08, 0.2, 0, 0.12], klavier: [1, 0.45, 0.22, 0.12, 0.06, 0.04], blech: [1, 0.8, 0.6, 0.45, 0.35, 0.25, 0.18, 0.12, 0.08] };
    const NOTE_NAMES = ['C', 'Cis', 'D', 'Dis', 'E', 'F', 'Fis', 'G', 'Gis', 'A', 'Ais', 'H'];
    const RAR = ['common', 'rare', 'epic', 'legendary', 'mythic'];
    const freq = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);

    function rng(seed) {
      let a = seed >>> 0;
      return function () {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    function hexInfo(hex) {
      const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
      const n = m ? parseInt(m[1], 16) : 0x808080;
      const r = (n >> 16 & 255) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
      let h = 0;
      if (d > 1e-6) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return { h: h / 6, s: d < 1e-6 ? 0 : d / (1 - Math.abs(2 * l - 1)), l };
    }

    function setBpm(P, bpm) { P.bpm = clamp(Math.round(bpm * P.tempo), 30, 220); P.beat = 60 / P.bpm; }

    // Fünf weitere Klang-Richtungen. Jede nimmt das Grund-Rezept und baut es um.
    const STYLES = {
      // tiefe Unterwasser-Fläche ohne Takt: Walgesang, Sonar, Blasen, riesiger Hall
      tiefsee(P, r, c) {
        P.mode = 'Moll'; P.scale = MODES.Moll; P.chords = [CHORDS.i, CHORDS.VI]; P.chordRoots = [0, -4]; P.prog = 'i–VI'; P.barsPerChord = 8; setBpm(P, 50);
        P.master.cutoff = clamp(1900 * c.f('bright'), 300, 16000);
        Object.assign(P.drone, { level: 0.3 * c.f('drone'), cutoff: 140, detune: 2, lfo: 0.015 }); P.sub.level = 0.14 * c.f('drone');
        Object.assign(P.pad, { wave: 'sine', cutoff: 380, level: 0.06 * c.f('pad'), breathe: 0.02 });
        P.pulses.forEach((m) => { m.octave = 1; m.every *= 2; m.level *= 0.7; });
        P.pings = null; P.clicks = null; P.shimmer = null;
        P.sonar = { every: 64, level: 0.03 * c.f('pings') };
        P.whale = { chance: 0.3, level: 0.055 * c.f('shimmer') };
        P.bubbles = { chance: 0.03 + (c.p.debris ? 0.07 : 0), level: 0.035 * c.f('clicks') };
        P.wind.level *= 1.6; P.wind.cutoff = 180;
        P.reverb = { wet: clamp(0.72 * c.f('reverb'), 0, 1), seconds: 8 + c.tier };
        P.echo = { time: P.beat * 1.5, wet: 0.45 * c.f('echo'), feedback: 0.5, tone: 900 };
      },
      // Orgel und Uhr: Pfeifenorgel, kreisendes Achtel-Motiv, tickende Uhr, Wellen, die über 16 Takte anwachsen
      orgel(P, r, c) {
        const progs = [['i', 'VI', 'III', 'VII'], ['i', 'VI', 'iv', 'v'], ['i', 'iv', 'VI', 'VII']];
        const pr = progs[Math.floor(r() * progs.length)];
        P.mode = 'Moll'; P.scale = MODES.Moll; P.chords = pr.map((k) => CHORDS[k]); P.chordRoots = pr.map((k) => CHORD_ROOT[k]); P.prog = pr.join('–');
        P.barsPerChord = 2; setBpm(P, 84 + r() * 12);
        P.master.cutoff = clamp(7000 * c.f('bright'), 400, 16000);
        P.drone.level = 0.14 * c.f('drone'); P.sub.level = 0.12 * c.f('drone');
        Object.assign(P.pad, { wave: 'orgel', cutoff: 2600, level: 0.065 * c.f('pad'), detune: 3, breathe: 0.02, glide: 0.25 });
        P.pedal = { level: 0.09 * c.f('drone'), wave: 'orgel' };
        P.ostinato = { level: 0.07 * c.f('pulse'), wave: 'orgel', octave: 2, pair: r() < 0.5 ? [0, 2] : [1, 3] };
        P.clock = { level: 0.03 * c.f('clicks') };
        P.swell = { bars: 16, low: 0.35 };
        P.pulses = []; P.clicks = null; P.pings = null;
        P.wind.level *= 0.4;
        P.reverb = { wet: clamp(0.62 * c.f('reverb'), 0, 1), seconds: 7 + c.tier * 0.5 };
        P.echo = { time: P.beat * 1.5, wet: 0.18 * c.f('echo'), feedback: 0.3, tone: 2000 };
      },
      // Epischer Aufbau: Blech-Fläche öffnet sich, Pauken auf dem Akkordwechsel, Riser, dann Abfall
      horizont(P, r, c) {
        const progs = [['i', 'VI', 'III', 'VII'], ['i', 'VII', 'VI', 'VII'], ['VI', 'VII', 'i', 'i']];
        const pr = progs[Math.floor(r() * progs.length)];
        P.mode = 'Moll'; P.scale = MODES.Moll; P.chords = pr.map((k) => CHORDS[k]); P.chordRoots = pr.map((k) => CHORD_ROOT[k]); P.prog = pr.join('–');
        P.barsPerChord = 2; setBpm(P, 70 + r() * 8);
        P.master.cutoff = clamp(6000 * c.f('bright'), 400, 16000);
        P.drone.level = 0.2 * c.f('drone'); P.sub.level = 0.16 * c.f('drone');
        Object.assign(P.pad, { wave: 'blech', cutoff: 700, level: 0.06 * c.f('pad'), detune: 9, breathe: 0.015, glide: 0.6 });
        P.pedal = { level: 0.08 * c.f('drone'), wave: 'blech' };
        P.swell = { bars: 8, low: 0.3, filter: 2600 };
        P.boom = { level: 0.42 * c.f('pulse') };
        P.riser = { level: 0.03 * c.f('wind') };
        P.ostinato = { level: 0.035 * c.f('pulse'), wave: 'klavier', octave: 3, pair: [0, 2], every: 2 };
        P.pulses = []; P.clicks = null; P.pings = null;
        P.wind.level *= 0.6;
        P.reverb = { wet: clamp(0.58 * c.f('reverb'), 0, 1), seconds: 7.5 };
        P.echo = { time: P.beat * 0.75, wet: 0.2 * c.f('echo'), feedback: 0.35, tone: 1800 };
      },
      // Schneefall: weiches Klavier in viel Hall, Fläche atmet im Takt mit, Band-Leiern, Knistern, kein Schlagzeug
      schneefall(P, r, c) {
        const progs = [['VI', 'VII', 'i', 'i'], ['i', 'VI', 'III', 'VII'], ['iv', 'VI', 'i', 'VII']];
        const pr = progs[Math.floor(r() * progs.length)];
        P.mode = 'Moll'; P.scale = MODES.Moll; P.chords = pr.map((k) => CHORDS[k]); P.chordRoots = pr.map((k) => CHORD_ROOT[k]); P.prog = pr.join('–');
        P.barsPerChord = 1; setBpm(P, 64 + r() * 8);
        P.master.cutoff = clamp(5200 * c.f('bright'), 400, 16000);
        P.drone.level = 0.12 * c.f('drone'); P.sub.level = 0.1 * c.f('drone');
        Object.assign(P.pad, { wave: 'sine', cutoff: 1500, level: 0.085 * c.f('pad'), detune: 8, breathe: 0.03, glide: 0.4 });
        P.pump = { every: 4, depth: 0.45 };
        P.piano = { level: 0.09 * c.f('pings'), mode: 'arp', chance: 0.85, octave: 2 };
        P.wobble = 0.0018; P.vinyl = { level: 0.03 * c.f('crackle'), rate: 14 };
        P.shimmer = { level: 0.02 * c.f('shimmer'), chance: 0.5 };
        P.pulses = []; P.clicks = null; P.pings = null; P.crackle = null;
        P.wind = { level: 0.02 * c.f('wind'), cutoff: 1400, swell: 0.03 };
        P.reverb = { wet: clamp(0.68 * c.f('reverb'), 0, 1), seconds: 7 };
        P.echo = { time: P.beat * 0.75, wet: 0.3 * c.f('echo'), feedback: 0.42, tone: 2400 };
      },
      // Polarlicht: breite Streicher, langsame Rückwärts-Schwellen in jeden Akkordwechsel, einzelne hohe Klaviertöne
      polarlicht(P, r, c) {
        const progs = [['i', 'III', 'VII', 'VI'], ['i', 'VI', 'III', 'VII'], ['VI', 'III', 'VII', 'i']];
        const pr = progs[Math.floor(r() * progs.length)];
        P.mode = 'Moll'; P.scale = MODES.Moll; P.chords = pr.map((k) => CHORDS[k]); P.chordRoots = pr.map((k) => CHORD_ROOT[k]); P.prog = pr.join('–');
        P.barsPerChord = 2; setBpm(P, 60 + r() * 6);
        P.master.cutoff = clamp(6500 * c.f('bright'), 400, 16000);
        P.drone.level = 0.14 * c.f('drone'); P.sub.level = 0.12 * c.f('drone');
        Object.assign(P.pad, { wave: 'sawtooth', cutoff: 1500, level: 0.05 * c.f('pad'), detune: 16, breathe: 0.025, glide: 1.6, unison: 3 });
        P.pedal = { level: 0.07 * c.f('drone'), wave: 'sine' };
        P.reverse = { level: 0.05 * c.f('shimmer') };
        P.piano = { level: 0.05 * c.f('pings'), mode: 'sparse', chance: 0.12, octave: 3 };
        P.pulses = []; P.clicks = null; P.pings = null; P.shimmer = null;
        P.wind.level *= 0.5;
        P.reverb = { wet: clamp(0.7 * c.f('reverb'), 0, 1), seconds: 9 };
        P.echo = { time: P.beat * 1.5, wet: 0.35 * c.f('echo'), feedback: 0.45, tone: 2200 };
      },
      // Erinnerung: Lo-Fi mit Klavier-Akkorden, gedämpfter Beat, Band-Leiern, Knistern
      erinnerung(P, r, c) {
        const progs = [['i', 'VI', 'III', 'VII'], ['iv', 'VII', 'III', 'VI'], ['i', 'iv', 'VII', 'III']];
        const pr = progs[Math.floor(r() * progs.length)];
        P.mode = 'Moll'; P.scale = MODES.Moll; P.chords = pr.map((k) => CHORDS[k]); P.chordRoots = pr.map((k) => CHORD_ROOT[k]); P.prog = pr.join('–');
        P.barsPerChord = 1; setBpm(P, 72 + r() * 8);
        P.master.cutoff = clamp(4200 * c.f('bright'), 400, 16000);
        P.drone.level = 0.08 * c.f('drone'); P.sub.level = 0.06 * c.f('drone');
        Object.assign(P.pad, { wave: 'triangle', cutoff: 900, level: 0.06 * c.f('pad') });
        P.duck = 0.4;
        P.kick = { pattern: [0, 10], level: 0.55 * c.f('pulse') };
        P.clap = { steps: [4, 12], level: 0.035 * c.f('pulse') };
        P.hats = { steps: [0, 2, 4, 6, 8, 10, 12, 14], level: 0.014 * c.f('clicks'), tone: 5200 };
        P.bass = { steps: [0, 7, 10], level: 0.11 * c.f('drone'), cutoff: 260, wave: 'sine' };
        P.piano = { level: 0.1 * c.f('pings'), mode: 'chords', chance: 0.3, octave: 2 };
        P.wobble = 0.0025; P.vinyl = { level: 0.04 * c.f('crackle'), rate: 18 };
        P.swingAmt = 0.22;
        P.pulses = []; P.clicks = null; P.pings = null; P.crackle = null; P.shimmer = null;
        P.wind.level *= 0.3;
        P.reverb = { wet: clamp(0.35 * c.f('reverb'), 0, 1), seconds: 3.5 };
        P.echo = { time: P.beat * 0.75, wet: 0.18 * c.f('echo'), feedback: 0.3, tone: 2000 };
      }
    };

    // Klang-Rezept aus dem Planeten. Erwartet ein (normalisiertes) Planeten-JSON.
    function soundParams(planet) {
      const p = planet || {};
      const s = Object.assign({}, SOUND_DEFAULTS, p.sound || {});
      const f = (k) => clamp(num(s[k], 1), 0, 4);
      const seed = typeof s.seed === 'number' ? s.seed | 0 : ((p.seed | 0) * 7 + 13) | 0;
      const r = rng(seed);
      const special = p.kind === 'sun' ? 'sun' : p.kind === 'blackhole' ? 'blackhole' : null;
      const pal = ((special === 'sun' && p.sun && p.sun.colors) || (special === 'blackhole' && p.hole && p.hole.colors) || (p.color && p.color.palette) || ['#808080']).map(hexInfo);
      const avgL = pal.reduce((a, c) => a + c.l, 0) / pal.length;
      const tier = special ? 4 : Math.max(0, RAR.indexOf(p.rarity));
      const relief = p.relief || {};
      const rings = p.rings || [], moons = p.moons || [];

      const mode = avgL > 0.55 && r() < 0.6 ? 'Dorisch' : 'Moll';
      const progs = PROGS[mode];
      const prog = progs[Math.floor(r() * progs.length)];
      // Grundton tief (A1 bis Gis2), aus dem Farbton der ersten Palettenfarbe
      const rootMidi = 33 + Math.floor(pal[0].h * 12) % 12 + Math.round(num(s.pitch, 0));
      const tempo = clamp(num(s.tempo, 1), 0.1, 4);
      const bpm = clamp(Math.round((62 + r() * 14) * tempo), 30, 200);
      const beat = 60 / bpm;

      const P = {
        seed, mode, scale: MODES[mode], root: rootMidi, rootName: NOTE_NAMES[((rootMidi % 12) + 12) % 12] + (Math.floor(rootMidi / 12) - 1),
        volume: clamp(num(s.volume, 0.7), 0, 1), tempo, bpm, beat, tier,
        chords: prog.map((c) => CHORDS[c]), chordRoots: prog.map((c) => CHORD_ROOT[c]), prog: prog.join('–'), barsPerChord: r() < 0.5 ? 2 : 4,
        master: { cutoff: clamp((3800 + avgL * 2500) * f('bright'), 400, 16000) },
        drone: {
          level: 0.30 * f('drone'), cutoff: 170 + avgL * 220 + r() * 80,
          detune: 3 + r() * 4, lfo: 0.025 + r() * 0.04, fifth: r() < 0.6, drift: p.shatter ? 14 : 0
        },
        sub: { level: 0.16 * f('drone') },
        pad: {
          level: 0.075 * f('pad'), cutoff: 520 + avgL * 520 + r() * 200, breathe: 0.035 + r() * 0.035,
          detune: 5 + r() * 5, glide: 0.6 + r() * 0.8
        },
        wind: {
          level: (0.03 + num(relief.strength, 0.06) * 0.6 + num(relief.ridged, 0) * 0.04) * f('wind'),
          cutoff: 260 + r() * 380, swell: 0.02 + r() * 0.03
        },
        echo: {
          time: beat * (r() < 0.5 ? 0.75 : 1.5), wet: 0.32 * f('echo'),
          feedback: clamp(0.32 + (p.craters ? 0.14 + Math.min(0.1, num(p.craters.count, 3) * 0.03) : 0), 0, 0.7), tone: 1800 + r() * 900
        },
        hollow: !!p.craters,
        shimmer: (rings.length || p.atmosphere) ? { level: (0.022 * Math.min(3, rings.length) + (p.atmosphere ? 0.02 : 0)) * f('shimmer'), chance: 0.35 + r() * 0.3 } : null,
        pulses: moons.slice(0, 4).map((m, i) => ({
          every: [16, 24, 32, 12, 20][Math.floor(clamp(1.6 / (Math.abs(num(m.speed, 0.4)) + 0.2), 0, 4.99))], // in Sechzehnteln
          offset: (i * 6 + Math.floor(r() * 4) * 2) % 16, voice: i % 4, octave: num(m.size, 0.1) < 0.1 ? 2 : 1,
          level: 0.085 * f('pulse'), pan: (r() * 2 - 1) * 0.5
        })),
        crackle: p.glow ? { level: 0.035 * f('crackle') * clamp(num(p.glow.strength, 1.6) / 1.6, 0.3, 1.6), rumble: 0.11 * f('crackle'), rate: 2 + r() * 3 } : null,
        pings: p.spikes ? { level: 0.05 * f('pings'), chance: clamp(num(p.spikes.count, 100) / 600, 0.06, 0.3), octave: num(p.spikes.glow, 0) > 0.3 ? 3 : 2 } : null,
        clicks: p.debris ? { level: 0.03 * f('clicks'), chance: clamp(num(p.debris.count, 80) / 1500, 0.08, 0.45), tone: 1400 + r() * 1200 } : null,
        reverb: { wet: clamp((0.38 + (p.atmosphere ? 0.14 : 0) + tier * 0.04) * f('reverb'), 0, 1), seconds: 4.5 + tier * 0.6 + (p.atmosphere ? 1.5 : 0) },
        choir: tier >= 4 ? { level: 0.04 } : null
      };
      const style = STYLE_NAMES[s.style] ? s.style : (RARITY_STYLE[special || p.rarity] || 'nacht');
      P.style = style; P.styleName = STYLE_NAMES[style];
      // Eigener Zufall pro Richtung, damit "Nacht" exakt gleich bleibt
      if (style !== 'nacht') STYLES[style](P, rng((seed ^ 0x5bd1e995) + style.length * 977), { avgL, tier, p, f, tempo });
      P.rootName = NOTE_NAMES[((P.root % 12) + 12) % 12] + (Math.floor(P.root / 12) - 1);
      const L = ['Bass'];
      if (P.pad) L.push('Akkorde ' + P.prog);
      if (P.wind.level > 0.04) L.push('Wind');
      if (P.hollow) L.push('Krater-Echo');
      if (P.shimmer) L.push('Glitzern');
      if (P.pulses.length) L.push(P.pulses.length + '× Mond-Puls');
      if (P.crackle) L.push('Knistern + Grollen');
      if (P.pings) L.push('Glasklänge');
      if (P.clicks) L.push('Ticken');
      if (P.drone.drift) L.push('schwebend');
      if (P.choir) L.push('Chor');
      [['arp', 'Arpeggio'], ['kick', 'Kick'], ['clap', 'Clap'], ['hats', 'Hi-Hats'], ['bass', 'Basslinie'], ['toms', 'Trommeln'], ['shaker', 'Rassel'],
        ['flute', 'Flöte'], ['pedal', 'Pedalton'], ['ostinato', 'Motiv'], ['clock', 'Uhr'], ['swell', 'Anschwellen'], ['boom', 'Pauken'], ['riser', 'Riser'],
        ['piano', 'Klavier'], ['pump', 'Atmen im Takt'], ['wobble', 'Band-Leiern'], ['vinyl', 'Platten-Knistern'], ['reverse', 'Rückwärts-Schwellen'], ['whale', 'Walgesang'], ['bubbles', 'Blasen'], ['sonar', 'Sonar'], ['bleeps', 'Funksignale'], ['sweep', 'Radar'], ['radio', 'Funkrauschen']]
        .forEach(([k, n]) => { if (P[k]) L.push(n); });
      P.layers = L;
      return P;
    }

    // ---------- Klangerzeugung ----------
    function noiseBuffer(ctx, seconds, seed) {
      const r = rng(seed), len = Math.floor(ctx.sampleRate * seconds);
      const b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = r() * 2 - 1;
      return b;
    }
    // Dunkler Hall: Rauschen, das im Verlauf immer stärker tiefpassgefiltert wird (Höhen klingen zuerst aus)
    function impulse(ctx, seconds, seed) {
      const r = rng(seed), len = Math.floor(ctx.sampleRate * seconds);
      const b = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = b.getChannelData(c);
        let lp = 0;
        for (let i = 0; i < len; i++) {
          const x = i / len, a = 0.55 - 0.5 * x; // Glättung: anfangs offen, später dumpf
          lp += a * ((r() * 2 - 1) - lp);
          d[i] = lp * Math.pow(1 - x, 2.2) * (i < ctx.sampleRate * 0.02 ? i / (ctx.sampleRate * 0.02) : 1);
        }
      }
      return b;
    }

    // Baut den Klang in einen AudioContext (live oder offline). Gibt { out, stopAll, schedule } zurück.
    function build(ctx, P) {
      const nodes = [];
      const keep = (n) => { nodes.push(n); return n; };
      // Master: Pegel -> Tiefpass (Helligkeit) -> sanfter Kompressor
      const out = ctx.createGain(); out.gain.value = 0;
      const mLP = ctx.createBiquadFilter(); mLP.type = 'lowpass'; mLP.frequency.value = P.master.cutoff; mLP.Q.value = 0.5;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 2.5; comp.attack.value = 0.03; comp.release.value = 0.4;
      out.connect(mLP); mLP.connect(comp); comp.connect(ctx.destination);
      // Summe -> trocken + Hall
      const bus = ctx.createGain(), mix = ctx.createGain();
      const dry = ctx.createGain(); dry.gain.value = 1 - P.reverb.wet * 0.45;
      const conv = ctx.createConvolver(); conv.buffer = impulse(ctx, P.reverb.seconds, P.seed + 5);
      const wet = ctx.createGain(); wet.gain.value = P.reverb.wet * 1.1;
      mix.connect(dry); dry.connect(out); mix.connect(conv); conv.connect(wet); wet.connect(out);
      if (P.wobble) { // Band-Leiern: alles durch eine ganz leicht schwankende Verzögerung
        const wd = ctx.createDelay(0.1); wd.delayTime.value = 0.02; bus.connect(wd); wd.connect(mix);
        const wl = keep(ctx.createOscillator()); wl.frequency.value = 0.45; const wg = ctx.createGain(); wg.gain.value = P.wobble; wl.connect(wg); wg.connect(wd.delayTime); wl.start(ctx.currentTime);
        const wl2 = keep(ctx.createOscillator()); wl2.frequency.value = 0.13; const wg2 = ctx.createGain(); wg2.gain.value = P.wobble * 0.7; wl2.connect(wg2); wg2.connect(wd.delayTime); wl2.start(ctx.currentTime);
      } else bus.connect(mix);
      // Ereignis-Bus mit Ping-Pong-Echo (links/rechts im Takt)
      const ev = ctx.createGain(); ev.connect(bus);
      const eIn = ctx.createGain(); eIn.gain.value = P.echo.wet; ev.connect(eIn);
      const dA = ctx.createDelay(4), dB = ctx.createDelay(4); dA.delayTime.value = P.echo.time; dB.delayTime.value = P.echo.time;
      const eLP = ctx.createBiquadFilter(); eLP.type = 'lowpass'; eLP.frequency.value = P.echo.tone; eLP.Q.value = 0.4;
      const eHP = ctx.createBiquadFilter(); eHP.type = 'highpass'; eHP.frequency.value = 180;
      const fbA = ctx.createGain(), fbB = ctx.createGain(); fbA.gain.value = P.echo.feedback; fbB.gain.value = P.echo.feedback;
      const pan = (v) => { const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; if (p) p.pan.value = v; return p; };
      const route = (from, to, pv) => { const pn = pan(pv); if (pn) { from.connect(pn); pn.connect(to); } else from.connect(to); };
      eIn.connect(eLP); eLP.connect(eHP); eHP.connect(dA);
      route(dA, bus, -0.7); dA.connect(fbA); fbA.connect(dB);
      route(dB, bus, 0.7); dB.connect(fbB); fbB.connect(dA);

      // Dauerklänge laufen über "sus", damit eine Kick sie pumpen lassen kann
      const sus = ctx.createGain(), swl = ctx.createGain(); sus.connect(swl); swl.connect(bus);
      const waves = {};
      const timbre = (o, name) => { if (TIMBRES[name]) { if (!waves[name]) { const a = [0].concat(TIMBRES[name]); waves[name] = ctx.createPeriodicWave(new Float32Array(a.length), new Float32Array(a)); } o.setPeriodicWave(waves[name]); } else o.type = name || 'sine'; };
      const noise = noiseBuffer(ctx, 3, P.seed + 9);
      const t0 = ctx.currentTime;
      const lfo = (rate, depth, target, type) => { const o = keep(ctx.createOscillator()); o.type = type || 'sine'; o.frequency.value = rate; const g = ctx.createGain(); g.gain.value = depth; o.connect(g); g.connect(target); o.start(t0); return o; };

      // Bass: Grundton (Sinus + weiches Dreieck), Oktave, evtl. Quinte, durch dunklen, atmenden Tiefpass
      const dF = ctx.createBiquadFilter(); dF.type = 'lowpass'; dF.frequency.value = P.drone.cutoff; dF.Q.value = 0.3;
      const dG = ctx.createGain(); dG.gain.value = P.drone.level;
      dF.connect(dG); dG.connect(sus);
      lfo(P.drone.lfo, P.drone.cutoff * 0.35, dF.frequency);
      lfo(P.drone.lfo * 0.7, P.drone.level * 0.25, dG.gain);
      const parts = P.drone.parts || [[0, 'sine', 0.55], [0, 'triangle', 0.25], [12, 'sine', 0.28]].concat(P.drone.fifth ? [[19, 'sine', 0.08]] : []);
      parts.forEach(([st, type, lv], i) => {
        [-1, 1].forEach((side) => {
          const o = keep(ctx.createOscillator()); o.type = type;
          o.frequency.value = freq(P.root + st); o.detune.value = side * P.drone.detune;
          if (P.drone.drift) lfo(0.04 + i * 0.011, P.drone.drift, o.detune);
          const g = ctx.createGain(); g.gain.value = lv / 2;
          o.connect(g); route(g, dF, side * 0.25);
          o.start(t0);
        });
      });
      // Sub: reiner Sinus eine Oktave tiefer (trägt den Klang, ohne zu matschen)
      { const o = keep(ctx.createOscillator()); o.frequency.value = freq(P.root - 12);
        const g = ctx.createGain(); g.gain.value = P.sub.level; o.connect(g); g.connect(sus); o.start(t0); }

      // Flächen-Akkorde: 4 Stimmen, je 2 leicht verstimmte Dreiecke, langsam atmender Tiefpass
      let padVoices = [], padF = null;
      if (P.pad) {
      padF = ctx.createBiquadFilter(); padF.type = 'lowpass'; padF.frequency.value = P.pad.cutoff; padF.Q.value = 0.6;
      const padG = ctx.createGain(); padG.gain.value = P.pad.level;
      padF.connect(padG); padG.connect(sus);
      lfo(P.pad.breathe, P.pad.cutoff * 0.45, padF.frequency);
      lfo(P.pad.breathe * 0.61, P.pad.level * 0.3, padG.gain);
      padVoices = [0, 1, 2, 3].map((v) => {
        const vo = [];
        (P.pad.unison === 3 ? [-1, 0, 1] : [-1, 1]).forEach((side) => {
          const o = keep(ctx.createOscillator()); timbre(o, P.pad.wave || 'triangle');
          o.frequency.value = freq(P.root + 12 + P.chords[0][v]); o.detune.value = side * P.pad.detune;
          const g = ctx.createGain(); g.gain.value = 0.25;
          o.connect(g); route(g, padF, side * (0.2 + v * 0.15));
          o.start(t0); vo.push(o);
        });
        return vo;
      });
      }
      // Orgelpedal: tiefe Stimme, die dem Grundton des Akkords folgt
      let pedal = null;
      if (P.pedal) {
        pedal = keep(ctx.createOscillator()); timbre(pedal, P.pedal.wave); pedal.frequency.value = freq(P.root + P.chordRoots[0]);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
        const g = ctx.createGain(); g.gain.value = P.pedal.level; pedal.connect(lp); lp.connect(g); g.connect(sus); pedal.start(t0);
      }

      // Funkrauschen (Signal): schmalbandiges Rauschen, das langsam auf- und zugeht
      if (P.radio) {
        const src = keep(ctx.createBufferSource()); src.buffer = noise; src.loop = true; src.playbackRate.value = 0.93;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = P.radio.center; bp.Q.value = 2.5;
        const g = ctx.createGain(); g.gain.value = P.radio.level * 0.5;
        lfo(0.13, P.radio.level * 0.5, g.gain); lfo(0.07, P.radio.center * 0.3, bp.frequency);
        src.connect(bp); bp.connect(g); route(g, bus, 0.3); src.start(t0);
      }

      // Wind: sehr leises, dunkles Rauschen, das langsam an- und abschwillt
      if (P.wind.level > 0.001) {
        const src = keep(ctx.createBufferSource()); src.buffer = noise; src.loop = true;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = P.wind.cutoff; lp.Q.value = 0.4;
        const g = ctx.createGain(); g.gain.value = P.wind.level * 0.6;
        lfo(P.wind.swell, P.wind.cutoff * 0.4, lp.frequency);
        lfo(P.wind.swell * 1.3, P.wind.level * 0.45, g.gain);
        src.connect(lp); lp.connect(g); route(g, bus, 0);
        src.start(t0);
      }

      // Grollen (Lava): tiefer Sinus, der langsam anschwillt
      if (P.crackle) {
        const o = keep(ctx.createOscillator()); o.frequency.value = freq(P.root - 5);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 120;
        const g = ctx.createGain(); g.gain.value = P.crackle.rumble * 0.5;
        lfo(0.06, P.crackle.rumble * 0.45, g.gain);
        o.connect(lp); lp.connect(g); g.connect(bus); o.start(t0);
      }

      // Chor (Mythic): weiche Vokal-Fläche, dunkel ("oh")
      if (P.choir) {
        const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 460; f1.Q.value = 5;
        const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 820; f2.Q.value = 6;
        const g = ctx.createGain(); g.gain.value = P.choir.level;
        lfo(0.045, P.choir.level * 0.7, g.gain);
        f1.connect(g); f2.connect(g); g.connect(bus);
        [0, 7, 15].forEach((st, i) => {
          const o = keep(ctx.createOscillator()); o.type = 'sawtooth'; o.frequency.value = freq(P.root + 24 + st); o.detune.value = (i - 1) * 6;
          lfo(4.2 + i * 0.35, 5, o.detune);
          const og = ctx.createGain(); og.gain.value = 0.5; o.connect(og);
          og.connect(f1); og.connect(f2); o.start(t0);
        });
      }

      // ---------- Ereignisse im Takt (Sechzehntel-Raster) ----------
      const er = rng(P.seed + 77);
      const tone = (t, f, dur, lvl, type, pv, attack, cutoff) => {
        const o = ctx.createOscillator(); timbre(o, type || 'sine'); o.frequency.value = f;
        const g = ctx.createGain(); g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(lvl, t + (attack || 0.01));
        g.gain.setTargetAtTime(0, t + (attack || 0.01), dur / 4.5);
        let last = g;
        if (cutoff) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cutoff; lp.Q.value = 0.5; g.connect(lp); last = lp; }
        o.connect(g); route(last, ev, pv || 0);
        o.start(t); o.stop(t + (attack || 0.01) + dur + 0.1);
      };
      const tick = (t, lvl, f, pv, dur, dest) => {
        const s = ctx.createBufferSource(); s.buffer = noise;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 1.2;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = f * 1.3;
        const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + 0.002); g.gain.setTargetAtTime(0, t + 0.002, dur);
        s.connect(bp); bp.connect(lp); lp.connect(g); route(g, dest || ev, pv);
        s.start(t, er() * 2.5); s.stop(t + dur * 6 + 0.02);
      };
      const kickAt = (t, lvl) => {
        const o = ctx.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(44, t + 0.12);
        const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + 0.004); g.gain.setTargetAtTime(0, t + 0.004, 0.09);
        o.connect(g); g.connect(dry); o.start(t); o.stop(t + 0.6);
        if (P.duck) { sus.gain.setValueAtTime(1 - P.duck, t); sus.gain.setTargetAtTime(1, t + 0.02, P.beat * 0.22); }
      };
      const tom = (t, f, lvl, pv) => {
        const o = ctx.createOscillator(); o.frequency.setValueAtTime(f * 1.7, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.07);
        const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + 0.003); g.gain.setTargetAtTime(0, t + 0.003, 0.13);
        o.connect(g); route(g, ev, pv); o.start(t); o.stop(t + 0.8);
        tick(t, lvl * 0.25, 900, pv, 0.01, bus);
      };
      const flute = (t, f, dur, lvl) => {
        const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
        const vib = ctx.createOscillator(); vib.frequency.value = 5.2; const vg = ctx.createGain(); vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * 0.012, t + dur * 0.6);
        vib.connect(vg); vg.connect(o.frequency);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = f * 3;
        const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + 0.09); g.gain.setValueAtTime(lvl, t + dur * 0.8); g.gain.linearRampToValueAtTime(0, t + dur);
        o.connect(lp); lp.connect(g); route(g, ev, -0.2);
        o.start(t); vib.start(t); o.stop(t + dur + 0.05); vib.stop(t + dur + 0.05);
        tick(t, lvl * 0.35, f * 2, -0.2, 0.05);
      };
      const glide = (t, f1, f2, dur, lvl, pv) => {
        const o = ctx.createOscillator(); o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur * 0.7);
        const vib = ctx.createOscillator(); vib.frequency.value = 3.5; const vg = ctx.createGain(); vg.gain.value = f1 * 0.01; vib.connect(vg); vg.connect(o.frequency);
        const o2 = ctx.createOscillator(); o2.frequency.setValueAtTime(f1 * 2, t); o2.frequency.exponentialRampToValueAtTime(f2 * 2, t + dur * 0.7);
        const g2 = ctx.createGain(); g2.gain.value = 0.18; o2.connect(g2);
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
        const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + dur * 0.3); g.gain.linearRampToValueAtTime(0, t + dur);
        o.connect(lp); g2.connect(lp); lp.connect(g); route(g, ev, pv);
        [o, o2, vib].forEach((x) => { x.start(t); x.stop(t + dur + 0.05); });
      };
      const sweepUp = (t, f1, f2, dur, lvl, type) => {
        const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
        const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + dur * 0.15); g.gain.linearRampToValueAtTime(0, t + dur);
        o.connect(g); route(g, ev, er() * 1.2 - 0.6); o.start(t); o.stop(t + dur + 0.05);
      };
      const fm = (t, f, ratio, dur, lvl, pv) => {
        const c = ctx.createOscillator(); c.frequency.value = f;
        const m = ctx.createOscillator(); m.frequency.value = f * ratio;
        const mg = ctx.createGain(); mg.gain.setValueAtTime(f * 1.5, t); mg.gain.setTargetAtTime(0, t, dur / 3);
        m.connect(mg); mg.connect(c.frequency);
        const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + 0.004); g.gain.setTargetAtTime(0, t + 0.004, dur / 4);
        c.connect(g); route(g, ev, pv); c.start(t); m.start(t); c.stop(t + dur + 0.05); m.stop(t + dur + 0.05);
      };
      const scaleNote = (deg, oct) => { const n = P.scale.length, o = Math.floor(deg / n); return P.root + 12 * (oct + o) + P.scale[((deg % n) + n) % n]; };
      // Klavier: harter Anschlag, Filz-Tiefpass schließt sich, langer Ausklang, kleines Hammer-Geräusch
      const piano = (t, f, lvl, pv, len) => {
        const o = ctx.createOscillator(); timbre(o, 'klavier'); o.frequency.value = f; o.detune.value = (er() - 0.5) * 6;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.3;
        lp.frequency.setValueAtTime(Math.min(9000, f * 7), t); lp.frequency.setTargetAtTime(f * 1.8, t + 0.01, 0.6);
        const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + 0.004); g.gain.setTargetAtTime(lvl * 0.35, t + 0.004, 0.25); g.gain.setTargetAtTime(0, t + 0.5, len || 1.6);
        o.connect(lp); lp.connect(g); route(g, ev, pv); o.start(t); o.stop(t + 0.5 + (len || 1.6) * 5);
        tick(t, lvl * 0.12, 1200, pv, 0.008);
      };
      // Pauke / tiefer Schlag
      const boom = (t, f, lvl) => {
        const o = ctx.createOscillator(); o.frequency.setValueAtTime(f * 2.2, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.18);
        const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + 0.006); g.gain.setTargetAtTime(0, t + 0.006, 0.7);
        o.connect(g); g.connect(mix); o.start(t); o.stop(t + 4);
        tick(t, lvl * 0.3, 260, 0, 0.12, mix);
      };
      // Rückwärts-Schwelle: Ton wächst bis genau auf den Zielzeitpunkt und reißt dort ab
      const reverseSwell = (tEnd, f, dur, lvl, pv) => {
        const t = tEnd - dur;
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 1.2, t); lp.frequency.exponentialRampToValueAtTime(f * 8, tEnd);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(lvl, tEnd - 0.02); g.gain.linearRampToValueAtTime(0, tEnd + 0.04);
        o.connect(lp); lp.connect(g); route(g, ev, pv); o.start(t); o.stop(tEnd + 0.1);
      };
      // Riser: Rauschen, dessen Filter über die ganze Welle nach oben wandert
      const riser = (t, dur, lvl) => {
        const sN = ctx.createBufferSource(); sN.buffer = noise; sN.loop = true;
        const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.5; bp.frequency.setValueAtTime(200, t); bp.frequency.exponentialRampToValueAtTime(5000, t + dur);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(lvl, t + dur - 0.05); g.gain.linearRampToValueAtTime(0, t + dur + 0.05);
        sN.connect(bp); bp.connect(g); g.connect(bus); sN.start(t); sN.stop(t + dur + 0.1);
      };
      let arpI = 0, arpDir = 1, flutePhrase = {}, bleepRun = 0, bleepNote = 0;
      const six = P.beat / 4;
      const start = t0 + 0.4;
      const stepsPerChord = 16 * P.barsPerChord;
      const chordIdx = (step) => Math.floor(step / stepsPerChord) % P.chords.length;
      const chordAt = (step) => P.chords[chordIdx(step)];
      const pick = (arr) => arr[Math.floor(er() * arr.length)];
      let step = 0, nextCrackle = t0 + 0.5, nextVinyl = t0 + 0.2;
      function schedule(until) {
        while (start + step * six < until) {
          const t = start + step * six, ch = chordAt(step);
          const swing = step % 2 ? six * (P.swingAmt || 0.08) : 0; // leichter Schwung auf den Off-Sechzehnteln
          if (step % stepsPerChord === 0 && step > 0) {
            padVoices.forEach((vo, v) => vo.forEach((o) => { o.frequency.setTargetAtTime(freq(P.root + 12 + ch[v]), t, P.pad.glide / 3); }));
            if (pedal) pedal.frequency.setTargetAtTime(freq(P.root + P.chordRoots[chordIdx(step)]), t, 0.08);
          }
          const s16 = step % 16, cRoot = P.chordRoots[chordIdx(step)];
          if (P.swell && step % (P.swell.bars * 16) === 0) { // Welle: langsam an, am Ende abrupt zurück
            const dur = P.swell.bars * 16 * six;
            [swl.gain, ev.gain].forEach((gp) => { gp.setValueAtTime(P.swell.low, t); gp.linearRampToValueAtTime(1.15, t + dur * 0.97); gp.linearRampToValueAtTime(P.swell.low, t + dur); });
            if (P.swell.filter && padF) { padF.frequency.setValueAtTime(P.pad.cutoff, t); padF.frequency.exponentialRampToValueAtTime(P.swell.filter, t + dur * 0.97); padF.frequency.exponentialRampToValueAtTime(P.pad.cutoff, t + dur); }
            if (P.riser) riser(t + dur * 0.5, dur * 0.5, P.riser.level);
          }
          if (P.boom && step % stepsPerChord === 0) boom(t, freq(P.root + cRoot), P.boom.level * (step % (stepsPerChord * 2) === 0 ? 1 : 0.6));
          if (P.boom && step % stepsPerChord === stepsPerChord - 2 && er() < 0.4) boom(t, freq(P.root + cRoot + 7), P.boom.level * 0.35);
          if (P.pump && step % P.pump.every === 0) { sus.gain.setValueAtTime(1 - P.pump.depth, t); sus.gain.setTargetAtTime(1, t + 0.03, P.beat * 0.3); }
          if (P.clock && step % 4 === 0) tick(t, P.clock.level * (step % 8 === 0 ? 1 : 0.7), step % 8 === 0 ? 3200 : 2600, step % 8 === 0 ? -0.35 : 0.35, 0.006, mix);
          if (P.ostinato && step % (P.ostinato.every || 2) === 0) { // zwei Töne im Wechsel, immer aus dem aktuellen Akkord
            const k = P.ostinato.pair[(step / (P.ostinato.every || 2)) % 2];
            tone(t, freq(P.root + 12 * P.ostinato.octave + ch[k]), P.beat * 0.9, P.ostinato.level, P.ostinato.wave, k ? 0.3 : -0.3, 0.02, 3000);
          }
          if (P.reverse && step % stepsPerChord === stepsPerChord - 8) {
            const nx = chordAt(step + 8);
            reverseSwell(t + 8 * six, freq(P.root + 24 + nx[3]), 8 * six, P.reverse.level, 0.4);
            reverseSwell(t + 8 * six, freq(P.root + 24 + nx[1]), 8 * six, P.reverse.level * 0.7, -0.4);
          }
          if (P.piano) {
            const pr = P.piano, base = P.root + 12 * pr.octave;
            if (pr.mode === 'arp' && step % 2 === 0 && er() < pr.chance * (step % 4 === 0 ? 1 : 0.5)) {
              const notes = [ch[0], ch[1], ch[2], ch[3], ch[1] + 12, ch[2] + 12];
              piano(t, freq(base + notes[(step / 2) % 6]), pr.level * (step % 8 === 0 ? 1 : 0.7), Math.sin(step * 0.4) * 0.5, 1.8);
            }
            if (pr.mode === 'sparse' && step % 4 === 0 && er() < pr.chance) piano(t, freq(base + pick(ch) + (er() < 0.4 ? 12 : 0)), pr.level, er() * 1.2 - 0.6, 3);
            if (pr.mode === 'chords') {
              if (s16 === 0 || (s16 === 10 && er() < 0.5)) ch.forEach((x, k) => piano(t + swing + k * 0.018, freq(base + x), pr.level * 0.6, (k - 1.5) * 0.25, 1.2));
              else if (step % 2 === 0 && er() < pr.chance) piano(t + swing, freq(base + 12 + pick(ch)), pr.level * 0.8, er() * 0.8 - 0.4, 1.4);
            }
          }
          P.pulses.forEach((m) => {
            if ((step - m.offset) % m.every === 0 && step >= m.offset) {
              const f = freq(P.root + 12 * m.octave + (m.voice % 2 ? 7 : 0));
              tone(t, f, 1.8, m.level, 'sine', m.pan, 0.006, 900);
              tone(t, f * 2, 0.9, m.level * 0.25, 'triangle', m.pan, 0.006, 1400);
            }
          });
          if (P.pings && step % 2 === 0 && er() < P.pings.chance * (step % 8 === 0 ? 1.6 : 1)) {
            const f = freq(P.root + 12 * P.pings.octave + pick(ch) + (er() < 0.3 ? 12 : 0));
            const lvl = P.pings.level * (0.55 + er() * 0.45), pv = er() * 1.4 - 0.7;
            tone(t, f, 2.4 + er() * 1.5, lvl, 'sine', pv, 0.004, 4000);
            tone(t, f * 3, 0.5, lvl * 0.12, 'sine', pv, 0.004, 4000);
          }
          if (P.shimmer && step % 16 === 0 && er() < P.shimmer.chance) {
            const f = freq(P.root + 36 + pick(ch)), pv = er() * 1.2 - 0.6;
            tone(t, f, 7 + er() * 4, P.shimmer.level, 'sine', pv, 2 + er() * 1.5);
            tone(t + 0.03, f * 1.5, 6, P.shimmer.level * 0.4, 'sine', -pv, 2.5);
          }
          if (P.clicks && er() < P.clicks.chance * (step % 4 === 2 ? 1.5 : step % 2 ? 0.6 : 1)) {
            tick(t + swing, P.clicks.level * (step % 4 === 2 ? 1 : 0.55) * (0.6 + er() * 0.4), P.clicks.tone * (0.8 + er() * 0.4), er() * 1.4 - 0.7, 0.012);
          }
          if (P.kick && (P.kick.pattern ? P.kick.pattern.includes(s16) : step % P.kick.every === 0)) kickAt(t + (s16 % 2 ? swing : 0), P.kick.level);
          if (P.clap && P.clap.steps.includes(s16)) { tick(t, P.clap.level, 1400, 0.1, 0.05); tick(t + 0.012, P.clap.level * 0.7, 1700, -0.1, 0.06); }
          if (P.hats && P.hats.steps.includes(s16)) tick(t, P.hats.level, P.hats.tone, 0.3, 0.015, bus);
          if (P.bass && P.bass.steps.includes(s16)) {
            const f = freq(P.root + 12 + cRoot);
            tone(t + (s16 % 2 ? swing : 0), f, P.beat * 0.45, P.bass.level, P.bass.wave || 'sawtooth', 0, 0.005, P.bass.cutoff);
          }
          if (P.arp && step % P.arp.every === 0) {
            const notes = []; [0, 12].forEach((o) => ch.forEach((x) => notes.push(x + o)));
            if (P.arp.pattern === 'up') arpI = (arpI + 1) % notes.length;
            else { arpI += arpDir; if (arpI >= notes.length - 1 || arpI <= 0) arpDir = -arpDir; arpI = clamp(arpI, 0, notes.length - 1); }
            const f = freq(P.root + 12 * P.arp.octave + 12 + notes[arpI]);
            tone(t, f, P.arp.decay, P.arp.level * (s16 % 4 === 0 ? 1 : 0.7), P.arp.wave, Math.sin(step * 0.7) * 0.5, 0.004, P.arp.cutoff);
          }
          if (P.toms) {
            const h = P.toms.pattern[s16];
            if (h) tom(t + swing, freq(P.root + (h === 1 ? 12 : 19)), P.toms.level * (s16 % 4 === 0 ? 1 : 0.6), h === 1 ? -0.25 : 0.3);
          }
          if (P.shaker && step % 2 === 0) tick(t, P.shaker.level * (s16 % 4 === 2 ? 1 : 0.45), 6500, 0.45, 0.03, bus);
          if (P.flute) {
            if (step % 32 === 0 && er() < P.flute.chance) { // neue Phrase: 3-6 Töne, schrittweise in der Pentatonik
              flutePhrase = {}; let pos = 0, deg = Math.floor(er() * 5) + 2; const n = 3 + Math.floor(er() * 4);
              for (let k = 0; k < n && pos < 28; k++) { const len = [2, 4, 4, 6, 8][Math.floor(er() * 5)]; flutePhrase[step + pos] = { deg, len }; pos += len; deg += Math.floor(er() * 5) - 2; }
            }
            const fn = flutePhrase[step];
            if (fn) flute(t, freq(scaleNote(fn.deg, P.flute.octave)), fn.len * six * 0.95, P.flute.level);
          }
          if (P.whale && step % 16 === 0 && er() < P.whale.chance) {
            const a = P.root + 24 + pick(ch), b = a + [-5, -3, 2, 5, 7][Math.floor(er() * 5)];
            glide(t, freq(a), freq(b), 4 + er() * 3, P.whale.level, er() * 1.2 - 0.6);
          }
          if (P.bubbles && er() < P.bubbles.chance) { const f = 280 + er() * 400; sweepUp(t, f, f * 2.6, 0.05 + er() * 0.04, P.bubbles.level); }
          if (P.sonar && step % P.sonar.every === 0) tone(t, freq(P.root + 48 + 7), 3.5, P.sonar.level, 'sine', 0, 0.004);
          if (P.sweep && step % P.sweep.every === 32) sweepUp(t, 180, 2400, 1.6, P.sweep.level, 'triangle');
          if (P.bleeps) {
            if (!bleepRun && er() < P.bleeps.chance) { bleepRun = 3 + Math.floor(er() * 6); bleepNote = Math.floor(er() * 6); }
            if (bleepRun) { bleepRun--; if (er() < 0.7) fm(t, freq(scaleNote(bleepNote + Math.floor(er() * 3), 5)), P.bleeps.ratio, 0.08 + er() * 0.12, P.bleeps.level, er() * 1.4 - 0.7); }
          }
          step++;
        }
        if (P.crackle) while (nextCrackle < until) { // Knistern wie alte Schallplatte: zufällig, leise, ohne Echo
          tick(nextCrackle, P.crackle.level * (0.25 + er() * er()), 1800 + er() * 2200, er() * 1.2 - 0.6, 0.003 + er() * 0.004, bus);
          nextCrackle += -Math.log(1 - er()) / P.crackle.rate;
        }
        if (P.vinyl) while (nextVinyl < until) {
          tick(nextVinyl, P.vinyl.level * (0.2 + er() * er()), 2500 + er() * 3000, er() * 1.2 - 0.6, 0.002 + er() * 0.003, mix);
          nextVinyl += -Math.log(1 - er()) / P.vinyl.rate;
        }
      }
      function stopAll(at) { nodes.forEach((n) => { try { n.stop(at); } catch (e) { /* schon gestoppt */ } }); }
      return { out, stopAll, schedule };
    }

    function createPlayer() {
      let ctx = null, cur = null, timer = 0;
      const api = {
        get playing() { return !!cur; },
        async start(P) {
          if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
          if (ctx.state !== 'running') await ctx.resume();
          if (cur) api.stop(1.2);
          const b = build(ctx, P);
          const t = ctx.currentTime;
          b.out.gain.setValueAtTime(0, t);
          b.out.gain.linearRampToValueAtTime(P.volume * 1.8, t + 2);
          b.schedule(t + 0.3);
          clearInterval(timer);
          timer = setInterval(() => b.schedule(ctx.currentTime + 0.3), 100);
          cur = b;
        },
        stop(fade) {
          if (!cur || !ctx) return;
          const b = cur; cur = null; clearInterval(timer);
          const t = ctx.currentTime, f = fade || 0.8;
          b.out.gain.cancelScheduledValues(t); b.out.gain.setValueAtTime(b.out.gain.value, t); b.out.gain.linearRampToValueAtTime(0, t + f);
          b.stopAll(t + f + 0.1);
          setTimeout(() => { try { b.out.disconnect(); } catch (e) { /* egal */ } }, (f + 0.5) * 1000);
        },
        setVolume(v) { if (cur && ctx) { const t = ctx.currentTime; cur.out.gain.cancelScheduledValues(t); cur.out.gain.setTargetAtTime(v * 1.8, t, 0.1); } }
      };
      return api;
    }

    // Offline-Aufnahme: gibt eine WAV-Datei (ArrayBuffer, 16 Bit Stereo) zurück.
    async function renderWav(P, seconds, sampleRate) {
      const sr = sampleRate || 44100, len = Math.floor(sr * seconds);
      const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const ctx = new OC(2, len, sr);
      const b = build(ctx, P);
      b.out.gain.setValueAtTime(0, 0); b.out.gain.linearRampToValueAtTime(P.volume * 1.8, 2);
      b.out.gain.setValueAtTime(P.volume * 1.8, seconds - 2); b.out.gain.linearRampToValueAtTime(0, seconds);
      b.schedule(seconds);
      const buf = await ctx.startRendering();
      const ch = [buf.getChannelData(0), buf.getChannelData(1)];
      const out = new ArrayBuffer(44 + len * 4), v = new DataView(out);
      const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
      w(0, 'RIFF'); v.setUint32(4, 36 + len * 4, true); w(8, 'WAVE'); w(12, 'fmt ');
      v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, sr, true);
      v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, len * 4, true);
      let o = 44, peak = 0;
      for (let i = 0; i < len; i++) for (let c = 0; c < 2; c++) { const s = clamp(ch[c][i], -1, 1); peak = Math.max(peak, Math.abs(s)); v.setInt16(o, s * 32767, true); o += 2; }
      return { wav: out, peak };
    }

    return { SOUND_DEFAULTS, RARITY_STYLE, soundParams, createPlayer, renderWav };
  }

  if (typeof module === 'object' && module.exports) module.exports = { createPlanetSound };
  else root.createPlanetSound = createPlanetSound;
})(typeof self !== 'undefined' ? self : this);
