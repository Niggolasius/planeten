/*
 * Alpha – Spielregeln und Zahlen (Economy v3 „extrem simpel“, Nicolas 05.12.2026 17:45/18:01). Alles hier ist ein Regler.
 * Quelle: Projekt-Memory economy-v3. Drop-Chancen und Traits NICHT ohne Nicolas ändern.
 * "OFFEN" = Startwert von mir, ohne ausdrückliches Okay von Nicolas, frei änderbar.
 */
const RULES = {
  // Drop-Chancen (Nicolas 01.12.2026) – unverändert
  ODDS: { mythic: 0.002, legendary: 0.018, epic: 0.08, rare: 0.25, common: 0.65 },
  BONUS: { sun: 1 / 1e6, blackhole: 1 / 4e6 },
  DROP_MIN: 60,                  // ENTSCHIEDEN: jede Stunde 1 Signal-Karte, nur online

  // ---------- Mining: Truhen ----------
  // Jede volle Mining-Stunde legt der Platz 1 Truhe in der Seltenheit des Planeten ab. Truhen stapeln im Inventar, dort öffnen.
  DUST_H: { common: 1, rare: 2, epic: 4, legendary: 10, mythic: 25 },   // Common 1 = Nicolas, Rest mein Vorschlag (05.12.)
  CHEST_ROLL: [0.75, 1.25],      // alt (vor Kristallen), nicht mehr benutzt
  // Kristalle (ENTSCHIEDEN Nicolas 07.12.): jede Truhe gibt 1 Kristall, die Truhen-Seltenheit bestimmt die Chancen (C/R/E/L/M in %)
  CRYSTAL_VALUE: { common: 1, rare: 3, epic: 10, legendary: 40, mythic: 200 },   // Staub beim NPC
  CRYSTAL_ODDS: { common: [90, 8.5, 1.3, 0.19, 0.01], rare: [70, 24, 5, 0.9, 0.1], epic: [45, 38, 14, 2.6, 0.4], legendary: [20, 40, 30, 8.5, 1.5], mythic: [0, 30, 45, 20, 5] },
  CHEST_CAP: 10,                 // alt (bis v95): max 10 Truhen pro Platz. Nur noch Mindestwert, siehe STORE_H
  STORE_H: 10,                   // ENTSCHIEDEN 20.12. (Nicolas): Lager = 10 Stunden Truhen, egal welches Level; Pause erst danach
  STAR_CHESTS: { sun: 2, blackhole: 3 }, // ENTSCHIEDEN Nicolas 08.12.: Sonne/Schwarzes Loch im Platz = 2/3 Mythic-Truhen pro Takt

  // ---------- Plätze ----------
  START_SLOTS: 1,                // 06.12. Nicolas: Platz 2 + 3 schaltet das Tutorial mit 2 gebundenen Schlüsseln frei (Drop + Übungs-Burn)
  SLOT_CAP: 100,                 // ENTSCHIEDEN: max 100 Plätze pro Account
  slotKeys: () => 1,             // ENTSCHIEDEN: jeder weitere Platz = 1 Schlüssel
  SLOT_LVL_MAX: 10,              // ENTSCHIEDEN: Platz-Level bis 10
  SLOT_LVL_COST: [40, 65, 105, 170, 270, 430, 690, 1100, 1760], // 07.12. (Nicolas: „mach wie du denkst, muss sich gut anfühlen“): ~×1,6 je Stufe, Summe 4630. Alt: 40…3500
  SLOT_LVL_STEP: 0.1,            // alt, nur noch Anzeige-Rest
  SLOT_LVL_MIN: [60, 50, 43, 37, 33, 30, 27, 25, 22, 20], // 07.12.: Lvl 10 = 3 Truhen/h (vorher 2), ganze Minuten. Alt: [60,55,50,46,43,40,37,35,32,30] // Nicolas 06.12.: ganze Minuten je Truhe, Lvl 10 = genau 2 Truhen/h (Zwischenwerte von mir, OFFEN)

  // ---------- Schlüssel ----------
  KEY_SIG: 10,                   // ENTSCHIEDEN Startwert: 10 % je eingelöster Signal-Karte (vor Topf-Faktor)
  KEY_BURN: { common: 2, rare: 5, epic: 12, legendary: 35, mythic: 100 },  // OFFEN: % je verbranntem Planeten (vor Topf-Faktor)
  // Schlüssel-Umlauf-Topf (Prinzip Nicolas, Zahlen OFFEN, Simulation folgt): Faktor = (Ziel / Umlauf)², begrenzt
  POT: { perPlayer: 2, min: 0.1, max: 1.5 },

  // ---------- Verbrennen ----------
  BURN_STAUB: { common: 20, rare: 50, epic: 120, legendary: 400, mythic: 1500 }, // 07.12. großzügiger (Nicolas: „hauptsache fühlt sich gut an“). Alt C5 R15 E50 L200 M1000
  AM_CARD: 5,                    // 07.12. Nicolas: Händler tauscht Antimatter gegen 1 Signal-Karte; so gekaufte Karten geben KEIN Antimatter
  START_BURN_STAUB: 2,           // 06.12. Nicolas: erster Planet verbrennbar, wenig Staub, keine Schlüssel-Chance (Wert 2 von mir, OFFEN)
  TUT_BURN_STAUB: 40,            // Übungs-Planet gibt genau ein Platz-Level 2

  // ---------- Steam-Markt (simuliert, Preise = Vermutung) ----------
  STEAM_FEE: 0.15,
  STEAM_PRICE: { planet: { common: 0.08, rare: 0.25, epic: 1.2, legendary: 9.5, mythic: 60, sun: 2500, blackhole: 8000 }, key: 0.95 },
  WALLET_START: 25,
  // Saugstrahl in der Galaxie (Idee Nicolas 05.12.): alt, ersetzt durch PVP unten (Loot = Truhen im Laderaum).
  SUCK: { staub: { common: 3, rare: 6, epic: 12, legendary: 25, mythic: 50 } },
  // ---------- Galaxie-PvP (Nicolas 06.12.) ----------
  // ENTSCHIEDEN (Nicolas): fremde Planeten looten (eigene nicht), danach 5 min Cooldown; 1x looten = 1 Truhe in Planeten-Seltenheit;
  // Laderaum 5, mit Schlüsseln bis 100; Einlagern 5 s (abbrechbar); Wurmloch mit Antimatter 3 s (abbrechbar, lagert sofort ein); Nitro ~3 s.
  PVP: {
    LOOT_S: 3,                   // Saugstrahl-Dauer (wie bisher)
    LOOT_CD_MIN: 5,              // ENTSCHIEDEN
    CARGO_START: 5, CARGO_MAX: 100, // ENTSCHIEDEN
    CARGO_KEY: 1,                // OFFEN: 1 Schlüssel = +1 Laderaum-Platz
    KEY_PCT: 1.5,                // OFFEN (Wahrscheinlichkeit, braucht Okay): % Schlüssel je Looten, vor Topf-Faktor; Schlüssel liegt im Laderaum und kann verloren gehen
    BANK_S: 5, HOLE_S: 3,        // ENTSCHIEDEN
    HOLE_AM: 1,                  // OFFEN: Antimatter je Wurmloch, wird erst beim Ankommen abgezogen
    // OFFEN: Einlager-Bonus je Planeten-Seltenheit, fest (kein Zufall): Bonus-Truhen = abgerundet(Anzahl × Satz), Rest wird gutgeschrieben
    BANK_BONUS: { common: 0, rare: 0.1, epic: 0.2, legendary: 0.34, mythic: 0.5 },
    NITRO_S: 3, NITRO_REFILL_S: 4, // Nitro ~3 s (Nicolas), Auffüllen 4 s OFFEN
    CRATE_LIFE_S: 90             // OFFEN: verlorene Kisten schweben 90 s
  },
  GALAXY_START: 2400
};

const RAR = ['common', 'rare', 'epic', 'legendary', 'mythic'];
const RAR_LABEL = { common: 'Common', rare: 'Rare', epic: 'Epic', legendary: 'Legendary', mythic: 'Mythic', sun: 'Sun', blackhole: 'Black Hole' };
const RAR_COLOR = { common: '#b8c0cc', rare: '#4da3ff', epic: '#b05cff', legendary: '#ffb02e', mythic: '#ff3d6e', sun: '#ffd23f', blackhole: '#b06bff' };
const CHESTS = RAR.map((r) => 'ch_' + r);
const CRYS = RAR.map((r) => 'cr_' + r);
const GOODS = {
  staub: { label: 'Stardust', short: 'Dust', color: '#c9b8ff', icon: 'staub' },
  key: { label: 'Key', short: 'Keys', color: '#ff5a5a', icon: 'key', steam: true },
  sig: { label: 'Signal Card', short: 'Signals', color: '#f0a020', icon: 'sigcard' },
  sigT: { label: 'Trader Signal Card', short: 'Trader Signals', color: '#a9b8d4', icon: 'sigcardT' }, // 08.12.: beim Händler gekauft, gibt kein Antimatter
  am: { label: 'Antimatter', short: 'Antimatter', color: '#ff6ad5', icon: 'am' } // Nicolas 06.12.: genau 1 pro Planeten-Drop, egal welche Seltenheit; Verwendung kommt später
};
RAR.forEach((r) => { GOODS['cr_' + r] = { label: RAR_LABEL[r] + ' Crystal', short: RAR_LABEL[r], color: RAR_COLOR[r], icon: 'crystal', crystal: r }; });
RAR.forEach((r) => { GOODS['ch_' + r] = { label: RAR_LABEL[r] + ' Chest', short: RAR_LABEL[r], color: RAR_COLOR[r], icon: 'chest', chest: r }; });
const EXPLODE_STYLES = ['supernova', 'asche', 'kristall', 'feuerwerk', 'schwarzloch', 'kette'];

function mulberry(a) { a = a >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const irange = (a, b, r) => a + Math.floor(r() * (b - a + 1));
const lerp = (ab, q) => ab[0] + (ab[1] - ab[0]) * q;

function rollRarity(r) { let x = r(); for (const k of Object.keys(RULES.ODDS)) if ((x -= RULES.ODDS[k]) < 0) return k; return 'common'; }
function rollBonus(r) { for (const k of Object.keys(RULES.BONUS)) if (r() < RULES.BONUS[k]) return k; return null; }
// Truhen-Tempo eines Platzes (Truhen pro Stunde)
const slotMin = (lvl) => RULES.SLOT_LVL_MIN[Math.min(RULES.SLOT_LVL_MAX, Math.max(1, lvl || 1)) - 1];
const slotRate = (lvl) => 60 / slotMin(lvl);
// Lager-Grenze eines Platzes: so viele Truhen, wie in STORE_H Stunden entstehen (Lvl 1 = 10, Lvl 10 = 30; Sonne/Loch × Truhen je Takt)
const chestCap = (lvl, rarity) => Math.max(RULES.CHEST_CAP, Math.round(RULES.STORE_H * 60 / slotMin(lvl))) * Math.max(1, chestsPerTick(rarity));
// Werte eines Planeten: hängen nur von der Seltenheit (und dem Platz-Level) ab
// Truhen-Art und Truhen je Takt: normale Planeten 1 Truhe ihrer Seltenheit, Sonne/Loch mehrere Mythic-Truhen
const mineChest = (r) => (RAR.includes(r) ? r : RULES.STAR_CHESTS[r] ? 'mythic' : null);
const chestsPerTick = (r) => (RAR.includes(r) ? 1 : RULES.STAR_CHESTS[r] || 0);
function pstats(it, lvl) {
  if (!it || !mineChest(it.rarity)) return null;
  const rate = slotRate(lvl), per = chestsPerTick(it.rarity), dust = RULES.DUST_H[mineChest(it.rarity)] * per;
  return { dust, rate, dustH: dust * rate, chestMin: 60 / rate, per, chest: mineChest(it.rarity) };
}

// Planeten-Seeds über 32 Bit (Nicolas 05.12. 21:57 abgesegnet). Baukasten B2 rechnet mit 32-Bit-Seeds (≈4,3 Mrd. Planeten).
// Ab Seed 2^32 gilt kv 'B3': Parameter (Form, Farben, Traits) aus dem unteren Teil, Oberflächen-/Mond-/Rausch-Seeds aus beiden Teilen.
// (lo, hi) -> (lo, lo ^ hi*φ) ist umkehrbar, also bleibt jeder Planet eindeutig. Seeds < 2^32 sind unverändert (B2).
const SEED32 = 4294967296;
const kvOf = (seed) => seed >= SEED32 ? 'B3' : 'B2';
function wrapB3(fn) {
  return function (seed, rarity, opts) {
    if (!(seed >= SEED32)) return fn(seed, rarity, opts);
    const lo = seed % SEED32, hi = Math.floor(seed / SEED32), j = fn(lo, rarity, opts);
    if (j && typeof j === 'object') { j.seed = (lo ^ Math.imul(hi, 0x9E3779B1)) | 0; j.kv = 'B3'; if (typeof j.name === 'string') j.name = j.name.replace(/\S+$/, seed.toString(36).toUpperCase()); }
    return j;
  };
}

// Kristall aus einer Truhe würfeln
function rollCrystal(chestR, r) { const o = RULES.CRYSTAL_ODDS[chestR]; let x = (r || Math.random)() * 100; for (let i = RAR.length - 1; i >= 0; i--) { if ((x -= o[i]) < 0) return RAR[i]; } return RAR[o.findIndex((p) => p > 0)]; }
