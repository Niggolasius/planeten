/* AUTOMATISCH aus src/ui/*.js zusammengesetzt (build.py). Dort bearbeiten. */
/* Alpha – Oberfläche "Werkzeug": Tabellen, Mehrfachauswahl, Inspektor, Befehlszeile. Laufende Werte über data-b/-p/-en/-show/-cls. */
const UI = (() => {
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => [...(el || document).querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const de = (n, d) => Number(n).toLocaleString('en-US', { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 });
  const S = () => Game.S;
  const pad2 = (n) => String(n).padStart(2, '0');
  function dur(ms, long) {
    ms = Math.max(0, ms); const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    if (long) return h ? h + ' h ' + pad2(m) + ' min' : m + ' min';
    return h ? h + ':' + pad2(m) + ':' + pad2(x) : m + ':' + pad2(x);
  }
  const ser = (n) => '#' + String(n).padStart(5, '0');
  const rname = (it) => it.t === 'ufo' ? it.name : (RAR_LABEL[it.rarity] + ' ' + ser(it.serial));
  // Seltenheit nur am Namen (Nicolas 05.12.): farbiges Seltenheits-Wort, Rest einheitlich
  const rnameH = (it) => it.t === 'ufo' ? String(it.name).replace(/[<>&]/g, '') : `<span class="rw r-${it.rarity}" style="--rwc:${RAR_COLOR[it.rarity]}">${RAR_LABEL[it.rarity]}</span> <span class="sn">${ser(it.serial)}</span>`;
  const wzOn = () => (document.documentElement.dataset.wz || '0') !== '0';

  // ---------- Icons ----------
  const IC = {
    expand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/></svg>',
    am: '<svg viewBox="0 0 24 24"><defs><radialGradient id="gAm" cx=".38" cy=".34" r=".72"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#ffb3ec"/><stop offset=".7" stop-color="#c2259c"/><stop offset="1" stop-color="#3d0838"/></radialGradient></defs><g transform="rotate(-28 12 12)"><path d="M1.6 12A10.4 4.1 0 0 1 22.4 12" fill="none" stroke="#ff9be6" stroke-width="1.2" opacity=".55"/></g><circle cx="12" cy="12" r="5.7" fill="url(#gAm)" stroke="#ffd9f5" stroke-width=".8"/><path d="M9.5 12h5" stroke="#3d0838" stroke-width="1.7" stroke-linecap="round"/><g transform="rotate(-28 12 12)"><path d="M1.6 12A10.4 4.1 0 0 0 22.4 12" fill="none" stroke="#ff9be6" stroke-width="1.3"/><circle cx="22.4" cy="12" r="1.35" fill="#fff"/></g></svg>',
    amL: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4.6"/><path d="M10 12h4"/><ellipse cx="12" cy="12" rx="10" ry="3.8" transform="rotate(-28 12 12)" opacity=".75"/></svg>',
    keyL: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="12" r="4.2"/><path d="M12.2 12H21M17.5 12v3.2M20.5 12v2.4"/></svg>',
    sigL: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2.8" width="14" height="18.4" rx="1.4"/><circle cx="12" cy="13" r="1.4" fill="currentColor"/><path d="M9 10a4.2 4.2 0 0 1 6 0M7.2 8a6.8 6.8 0 0 1 9.6 0"/></svg>',
    galaxy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 12c3-4 9-3 9 1s-6 7-10 6-7-5-5-9 7-6 10-4"/><path d="M12 12c-2 2-5 1-5-1"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/></svg>',
    ufo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 10a4 4 0 0 1 8 0"/><ellipse cx="12" cy="12.5" rx="10" ry="3.3"/><path d="M7 17l-1.5 3M17 17l1.5 3M12 16v4"/></svg>',
    staub: '<svg viewBox="0 0 24 24"><path fill="#c9b8ff" d="M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8z"/><path fill="#fff" opacity=".85" d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8zM5 15l.6 1.4L7 17l-1.4.6L5 19l-.6-1.4L3 17l1.4-.6z"/></svg>',
    ore: (c) => `<svg viewBox="0 0 24 24"><path fill="${c}" d="M4 15l3-8 6-3 6 4 1 8-6 5-7-1z"/><path fill="#fff" opacity=".35" d="M7 7l6-3 6 4-6 2z"/><path fill="#000" opacity=".22" d="M13 10l7 6-6 5-1-11z"/></svg>`,
    gem: (c) => `<svg viewBox="0 0 24 24"><path fill="${c}" d="M6 4h12l4 6-10 11L2 10z"/><path fill="#fff" opacity=".45" d="M6 4h12l-3 6H9zM2 10h7l3 11z"/><path fill="#000" opacity=".18" d="M15 10h7L12 21z"/></svg>`,
    part: (c) => `<svg viewBox="0 0 24 24"><path fill="${c}" d="M10.3 2h3.4l.6 2.6 2.2.9 2.3-1.4 2.4 2.4-1.4 2.3.9 2.2 2.6.6v3.4l-2.6.6-.9 2.2 1.4 2.3-2.4 2.4-2.3-1.4-2.2.9-.6 2.6h-3.4l-.6-2.6-2.2-.9-2.3 1.4-2.4-2.4 1.4-2.3-.9-2.2L1.4 13.7v-3.4L4 9.7l.9-2.2-1.4-2.3 2.4-2.4 2.3 1.4 2.2-.9z"/><circle cx="12" cy="12" r="4" fill="#0b0e1f"/><circle cx="12" cy="12" r="2" fill="${c}" opacity=".7"/></svg>`,
    frag: '<svg viewBox="0 0 24 24"><defs><linearGradient id="gFr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#ffd9d4"/><stop offset=".58" stop-color="#d0182c"/><stop offset="1" stop-color="#4a0610"/></linearGradient></defs><g transform="translate(-3.2 3.4)"><path d="M12 1.5L21 10l-4.2 1.6-1.7 3.6-2.3-2.7-3.6-3.1z" fill="url(#gFr)" stroke="#fff4f0" stroke-width="1" stroke-linejoin="round"/><path d="M9.2 9.4H21M12 1.5l3 8.5" fill="none" stroke="#7a0a16" stroke-width=".6" opacity=".7"/><path d="M12.6 4.6l-1.1 1.8" stroke="#fff" stroke-width=".9" stroke-linecap="round"/></g><circle cx="6.2" cy="17.5" r=".8" fill="#ffd9d4"/><circle cx="19.5" cy="18.6" r=".6" fill="#d0182c"/></svg>',
    refill: '<svg viewBox="0 0 24 24"><path fill="#7b2a45" d="M9 2h6v3H9z"/><path fill="#ff3d6e" d="M8 5h8v3l3 5v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3v-6l3-5z"/><path fill="#ffd0dc" opacity=".7" d="M7 14h10v4a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z"/><circle cx="10" cy="16" r="1" fill="#fff"/></svg>',
    key: '<svg viewBox="0 0 24 24"><defs><linearGradient id="gKy" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="#ffd9d4"/><stop offset=".58" stop-color="#d0182c"/><stop offset="1" stop-color="#4a0610"/></linearGradient></defs><path d="M12 1.5L21 10l-9 12.5L3 10z" fill="url(#gKy)" stroke="#fff4f0" stroke-width="1" stroke-linejoin="round"/><path d="M3 10h18M12 1.5L9 10l3 12.5M12 1.5l3 8.5-3 12.5" fill="none" stroke="#7a0a16" stroke-width=".6" opacity=".7"/><path d="M12 1.5L9 10h6z" fill="#fff" opacity=".55"/><path d="M9.6 5.2l1.5-2" stroke="#fff" stroke-width=".9" stroke-linecap="round"/></svg>',
    tok: '<svg viewBox="0 0 24 24"><defs><linearGradient id="gSig" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a4cff"/><stop offset=".55" stop-color="#2a1a5e"/><stop offset="1" stop-color="#f0a020"/></linearGradient></defs><path d="M5 3.5h9.5l-2.2 4.2 3.4 2.1-4.6 4 1.6 6.7L5 21z" fill="url(#gSig)" stroke="#ffd27a" stroke-width="1.1" stroke-linejoin="round"/><path d="M7 6h4" stroke="#fff3d6" stroke-width="1" stroke-linecap="round" opacity=".7"/></svg>',
    crystal: (c) => `<svg viewBox="0 0 24 24"><path d="M12 2l6 6.5-6 13.5-6-13.5z" fill="${c}" fill-opacity=".55" stroke="${c}" stroke-width="1.3" stroke-linejoin="round"/><path d="M12 2l-2.4 6.5L12 22l2.4-13.5z" fill="#fff" fill-opacity=".32"/><path d="M6 8.5h12" stroke="#fff" stroke-opacity=".6" stroke-width="1"/><path d="M4 14l2.6-1.2L8 16.5zM20 14l-2.6-1.2L16 16.5z" fill="${c}" fill-opacity=".8"/></svg>`,
    chest: (c) => `<svg viewBox="0 0 24 24"><path d="M3.5 10.5h17v9a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1z" fill="${c}" fill-opacity=".28" stroke="${c}" stroke-width="1.4" stroke-linejoin="round"/><path d="M3.5 10.5V8a4.5 3.5 0 0 1 4.5-3.5h8A4.5 3.5 0 0 1 20.5 8v2.5z" fill="${c}" fill-opacity=".5" stroke="${c}" stroke-width="1.4" stroke-linejoin="round"/><path d="M3.5 10.5h17" stroke="#fff" stroke-opacity=".55" stroke-width="1"/><rect x="10" y="9" width="4" height="4.2" rx=".6" fill="#fff" stroke="${c}" stroke-width="1"/><path d="M7.5 4.8v15.7M16.5 4.8v15.7" stroke="${c}" stroke-opacity=".7" stroke-width="1"/></svg>`,
    trophy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
    charge: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 10v4M11 9l-2 3h4l-2 3"/></svg>',
    steam: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-9.96 9.1l5.36 2.2a2.8 2.8 0 0 1 1.6-.5h.15l2.38-3.45v-.05a3.77 3.77 0 1 1 3.77 3.77h-.09l-3.4 2.42v.13a2.83 2.83 0 0 1-5.6.57L2.4 14.6A10 10 0 1 0 12 2zm-4.2 15.2l-1.23-.5a2.12 2.12 0 1 0 1.16-2.9l1.27.53a1.56 1.56 0 1 1-1.2 2.87zm9.5-7.9a2.5 2.5 0 1 0-2.5 2.5 2.5 2.5 0 0 0 2.5-2.5zm-4.38 0a1.88 1.88 0 1 1 1.88 1.88 1.88 1.88 0 0 1-1.88-1.88z"/></svg>',
    hangar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c3 2 4 6 4 9l-4 4-4-4c0-3 1-7 4-9z"/><circle cx="12" cy="9" r="1.6"/><path d="M8 12l-3 2 1 4 3-2M16 12l3 2-1 4-3-2M10 18l2 3 2-3"/></svg>',
    inv: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="3" y="3" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2"/></svg>',
    sigcard: '<svg viewBox="0 0 24 24"><defs><linearGradient id="sgc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a3cff"/><stop offset=".55" stop-color="#2a1a5e"/><stop offset="1" stop-color="#f0a020"/></linearGradient></defs><rect x="4" y="2.5" width="16" height="19" rx="1.6" fill="url(#sgc)" stroke="#ffd27a" stroke-width="1.2"/><circle cx="12" cy="13" r="1.6" fill="#fff"/><path d="M9 10.2a4 4 0 0 0 0 5.6M15 10.2a4 4 0 0 1 0 5.6M7.2 8.4a6.5 6.5 0 0 0 0 9.2M16.8 8.4a6.5 6.5 0 0 1 0 9.2" fill="none" stroke="#ffe7b0" stroke-width="1.2" stroke-linecap="round"/><path d="M6.5 5h5" stroke="#ffd27a" stroke-width="1.2" stroke-linecap="round" opacity=".8"/></svg>',
    sigcardT: '<svg viewBox="0 0 24 24"><defs><linearGradient id="sgt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6b7a99"/><stop offset=".55" stop-color="#1d2436"/><stop offset="1" stop-color="#8ea3c4"/></linearGradient></defs><rect x="4" y="2.5" width="16" height="19" rx="1.6" fill="url(#sgt)" stroke="#d5deec" stroke-width="1.2"/><circle cx="12" cy="13" r="1.6" fill="#fff"/><path d="M9 10.2a4 4 0 0 0 0 5.6M15 10.2a4 4 0 0 1 0 5.6M7.2 8.4a6.5 6.5 0 0 0 0 9.2M16.8 8.4a6.5 6.5 0 0 1 0 9.2" fill="none" stroke="#eef3fb" stroke-width="1.2" stroke-linecap="round"/><path d="M6.5 5h5" stroke="#d5deec" stroke-width="1.2" stroke-linecap="round" opacity=".8"/></svg>',
    history: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>',
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/></svg>',
    slots: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-20 12 12)"/><path d="M12 2v2M12 20v2"/></svg>',
    market: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l2-5h14l2 5"/><path d="M4 9v11h16V9"/><path d="M3 9h18c0 2-2 3-3 3s-3-1-3-3c0 2-2 3-3 3s-3-1-3-3c0 2-2 3-3 3S3 11 3 9z"/><path d="M10 20v-5h4v5"/></svg>',
    workshop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8 6.2 21l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/></svg>',
    base: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l4.5-3 4.5 2 4.5-3L21 9.5 18 13H6z"/><path d="M8 13l1.5 5M16 13l-1.5 4"/><circle cx="12" cy="6" r="1.4"/></svg>',
    bp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 9h18M8 4v16" opacity=".45"/><circle cx="14.5" cy="14.5" r="3.2"/></svg>',
    grave: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 21V10a6 6 0 0 1 12 0v11"/><path d="M4 21h16M12 8v6M9.5 10.5h5"/></svg>',
    pick: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4c3 0 6 2 7 5-3-1-6-1-9 1"/><path d="M14 4c-1 3-1 6 1 9"/><path d="M12 10L3 19l2 2 9-9"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    fire: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-4 1-6 1-9z"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="5" y="10" width="14" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
    sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>',
    mute: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>',
    flask: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/><path d="M7.5 15h9"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>',
    warn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/></svg>',
    arrowR: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    rent: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l3-3 4 4 3-3h4"/><path d="M7 12v6h10v-6"/></svg>',
    gem2: '<svg viewBox="0 0 20 20"><path d="M10 1.5 17.5 7 10 18.5 2.5 7Z"/></svg>',
    signal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M5 19l5-9"/><path d="M4 13a8 8 0 0 0 7-7"/><circle cx="14" cy="10" r="1.5"/><path d="M17 7a4 4 0 0 1 0 6M19.5 4.5a8 8 0 0 1 0 11"/></svg>',
    replay: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v5h5"/></svg>',
    test: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M10 2h4M12 2v3"/></svg>'
  };
  function gIcon(k) { const g = GOODS[k]; if (!g) return ''; const f = IC[g.icon]; return typeof f === 'function' ? f(g.color) : f; }
  function npcPortrait(n, cls) {
    const c = RAR_COLOR[n.rarity], h = Math.round((n.hue || 0) * 360), v = `hsl(${h} 80% 62%)`, v2 = `hsl(${(h + 40) % 360} 80% 40%)`;
    const ant = (n.seed & 1) ? '<path d="M50 18 L50 6" stroke="#9aa3c7" stroke-width="3"/><circle cx="50" cy="6" r="4" fill="' + v + '"/>' : '<path d="M36 22 L28 8 M64 22 L72 8" stroke="#9aa3c7" stroke-width="3"/><circle cx="28" cy="8" r="3.5" fill="' + v + '"/><circle cx="72" cy="8" r="3.5" fill="' + v + '"/>';
    const gid = 'g' + n.seed;
    return `<svg class="portrait ${cls || ''}" viewBox="0 0 100 100"><defs><linearGradient id="${gid}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${v}"/><stop offset="1" stop-color="${v2}"/></linearGradient></defs>
      <circle cx="50" cy="54" r="46" fill="${c}" opacity=".14"/><circle cx="50" cy="54" r="45" fill="none" stroke="${c}" stroke-width="2.5" opacity=".7"/>${ant}
      <path d="M22 92 Q50 70 78 92" fill="#3a4266"/><rect x="24" y="20" width="52" height="50" rx="24" fill="#d9deef"/><rect x="24" y="20" width="52" height="50" rx="24" fill="none" stroke="#8e97bd" stroke-width="2"/>
      <rect x="30" y="32" width="40" height="26" rx="13" fill="url(#${gid})"/><path d="M36 38 Q44 34 52 37" stroke="#fff" stroke-width="3" fill="none" opacity=".75" stroke-linecap="round"/>
      <circle cx="24" cy="46" r="5" fill="#a9b1d0"/><circle cx="76" cy="46" r="5" fill="#a9b1d0"/></svg>`;
  }
  const rb = (r) => `<span class="rb" style="--rc:${RAR_COLOR[r]}">${IC.gem2}${RAR_LABEL[r]}</span>`;
  const lootChips = (l) => { const k = Object.keys(l || {}).filter((x) => l[x] > 0); return k.length ? k.map((x) => `<span class="chip">${gIcon(x)}${l[x]}× ${GOODS[x].label}</span>`).join('') : '<span class="muted small">nothing yet</span>'; };
  const costChips = (c) => Object.keys(c).map((k) => `<span class="chip">${gIcon(k)}${c[k]}</span>`).join('');
  Object.assign(IC, {
    post: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 2h6l1-2h5"/></svg>',
    planet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="6"/><path d="M3 15c-1.5 2 1 3 5 2.2M21 9c1.5-2-1-3-5-2.2"/></svg>',
    npc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="5" y="5" width="14" height="12" rx="5"/><path d="M8.5 10h7"/><path d="M12 5V2M7 21c1-2 3-3 5-3s4 1 5 3"/></svg>',
    stack: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/></svg>',
    log: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 3h12v18H6z"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>',
    cmd: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    keyb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/></svg>',
    font: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20L10 4l6 16M6.5 14h7"/><path d="M17 20v-6a2.5 2.5 0 0 1 5 0v6M17 17h5"/></svg>',
    sell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12l9-9h8v8l-9 9z"/><circle cx="16" cy="8" r="1.5"/></svg>'
  });


  // ======================================================================
  // Rückmeldung: Klang, Toasts (mit Rückgängig), Flug-Zahlen
  // ======================================================================
  let lastHover = 0, hoverEl = null;
  document.addEventListener('pointerover', (e) => {
    const b = e.target.closest('.btn,.nav,.tb,.fl,.seg button,.ba,.pi,.palbtn');
    if (b && b !== hoverEl) { hoverEl = b; const t = performance.now(); if (t - lastHover > 60 && !b.disabled) { lastHover = t; Sfx.hover(); } }
    if (!b) hoverEl = null;
  });
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.btn,.ba,.tb,.cmd'); if (b && !b.disabled) { Sfx.press(); return; }
    if (e.target.closest('.nav,.seg button,.fl,.cb,.palbtn')) Sfx.tab();
  });
  let lastErr = 0, lastUndo = null;
  function popTile(id) { requestAnimationFrame(() => { const el = $(`[data-id="${CSS.escape(id)}"].tile`) || $(`[data-id="${CSS.escape(id)}"].irow`); if (el) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } }); }
  function toast(msg, kind, icon, undo, act) {
    const t = document.createElement('div'); t.className = 'toast ' + (kind || '');
    t.innerHTML = (icon || (kind === 'err' ? IC.warn : kind === 'ok' ? IC.check : '')) + '<span>' + esc(msg) + '</span>';
    if (kind === 'err') { Sfx.error(); lastErr++; }
    if (undo) {
      const u = document.createElement('button'); u.className = 'undo'; u.innerHTML = 'Undo<kbd>Ctrl Z</kbd>';
      const run = () => { if (t._done) return; t._done = true; lastUndo = null; u.disabled = true; Sfx.close(); undo(); kill(); };
      u.onclick = run; t.append(u); lastUndo = run;
    }
    if (act) { const b = document.createElement('button'); b.className = 'undo'; b.textContent = act.label; b.onclick = () => { kill(); act.run(); }; t.append(b); }
    const kill = () => { t.classList.add('out'); setTimeout(() => t.remove(), 240); if (undo && lastUndo && t._run === lastUndo) lastUndo = null; };
    t._run = lastUndo;
    $('#toasts').append(t); setTimeout(kill, undo || act ? 6000 : kind === 'err' ? 2800 : 2300);
    while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove();
  }
  function res(r, okMsg) { if (!r.ok) { toast(r.msg, 'err'); return false; } if (okMsg) toast(okMsg, 'ok'); return true; }
  function flyGain(from, gains) {
    if (!from || !from.isConnected) from = $('#main');
    const r = from.getBoundingClientRect(); let i = 0;
    for (const k in gains) {
      if (!gains[k]) continue; const pill = $('.pill[data-g="' + (GOODS[k] && GOODS[k].chest ? 'chests' : k) + '"]'); const el = document.createElement('div'); el.className = 'fly'; el.innerHTML = gIcon(k) + '+' + de(gains[k]); el.style.color = GOODS[k].color; document.body.append(el);
      const x0 = r.left + r.width / 2 - 20, y0 = r.top - 6 - i * 4; const pr = pill && pill.offsetParent ? pill.getBoundingClientRect() : null;
      const anim = el.animate(pr ? [{ transform: `translate(${x0}px,${y0}px)`, opacity: 1 }, { transform: `translate(${x0}px,${y0 - 24}px)`, opacity: 1, offset: .3 }, { transform: `translate(${pr.left}px,${pr.top + 4}px) scale(.7)`, opacity: .3 }]
        : [{ transform: `translate(${x0}px,${y0}px)`, opacity: 1 }, { transform: `translate(${x0}px,${y0 - 46}px)`, opacity: 0 }], { duration: 820 + i * 80, easing: 'cubic-bezier(.4,0,.2,1)' });
      anim.onfinish = () => { el.remove(); if (pill) { pill.classList.remove('bump'); void pill.offsetWidth; pill.classList.add('bump'); } };
      i++;
    }
    if (i) Sfx.coin(i);
  }

  // ======================================================================
  // Fenster (Modal) und "Bist du sicher?"
  // ======================================================================
  function modal(title, body, foot, opts) {
    closeModal(true); opts = opts || {};
    const bg = document.createElement('div'); bg.className = 'modal-bg'; bg.id = 'modal';
    bg.innerHTML = `<div class="modal ${opts.wide ? 'wide' : ''} ${opts.cls || ''}" role="dialog" aria-modal="true">${title !== null ? `<div class="mh"><h3>${title}</h3><span class="sp"></span><button class="btn ghost icon sm" data-act="closeModal" aria-label="Close">${IC.x}</button></div>` : ''}<div class="mb ${opts.flush ? 'flush' : ''}">${body}</div>${foot ? `<div class="mf">${foot}</div>` : ''}</div>`;
    bg.addEventListener('pointerdown', (e) => { if (e.target === bg) closeModal(); });
    document.body.append(bg); if (!opts.silent) Sfx.open(); bind(bg); return bg;
  }
  function closeModal(quiet) { const m = $('#modal'); if (m) { m.remove(); if (quiet !== true) Sfx.close(); } }
  // Ja/Nein-Abfrage. Enter = Ja, Esc = Nein. Ja zeigt kurz "lädt".
  function confirmBox(title, text, okLabel, kind, onOk) {
    const m = modal(title, `<p style="margin:0">${text}</p>`, `<span class="hint">Enter = ${okLabel} · Esc = Cancel</span><button class="btn" data-act="closeModal">No</button><button class="btn ${kind || 'primary'}" id="cOk">${okLabel}</button>`);
    const ok = $('#cOk', m);
    let done = false; ok.onclick = () => { if (done) return; done = true; closeModal(true); onOk(); }; // sofort, kein Lade-Kreis (Nicolas 06.12.)
    m._enter = () => ok.click(); setTimeout(() => ok.focus(), 30);
  }

  // ======================================================================
  // Bindungen (laufende Werte)
  // ======================================================================
  const slot = (id) => Game.slotById(id) || {};
  let serverMs = 38;
  const hm = (h) => { h = Math.max(0, h); const d = Math.floor(h / 24); return d >= 2 ? d + ' d ' + Math.floor(h % 24) + ' h' : dur(h * 3600e3, true); };
  const pct = (v) => de(v, v < 1 ? 3 : 2) + ' %';
  const B = {
    bag: (k) => de(k === 'chests' ? Game.chestCount() : S().bag[k] || 0),
    amTotal: () => de(S().stats.am || 0),
    canCard: () => (S().bag.am || 0) >= RULES.AM_CARD,
    wallet: () => Game.euro(S().wallet),
    post: () => S().post,
    hasPost: () => S().post > 0,
    noPost: () => S().post <= 0,
    dropLeft: () => S().online ? dur(Game.interval() - S().dropMs) : 'paused',
    dropP: () => S().dropMs / Game.interval(),
    online: () => S().online,
    offline: () => !S().online,
    interval: () => dur(Game.interval(), true),
    clock: () => { const d = new Date(Game.now()); return d.toLocaleDateString('en-US', { weekday: 'short', day: '2-digit', month: '2-digit' }) + ' ' + d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }); },
    skipped: () => S().skip > 1000 ? '+' + hm(S().skip / 3600e3) : '–',
    isSkipped: () => S().skip > 1000,
    canKey: () => false,
    canBuild: () => Game.chestCount() > 0,
    hasChest: () => Game.chestCount() > 0,
    hasCrys: () => Game.crystalCount() > 0,
    crysVal: () => de(Game.crystalValue()),
    chestN: () => de(Game.chestCount()),
    keyChance: () => de(Game.pot().sig, 1) + ' %',
    potTxt: () => { const p = Game.pot(); return de(p.circ) + ' in circulation · target ' + de(p.target); },
    potF: () => '×' + de(Game.pot().f, 2),
    hasSig: () => S().bag.sig > 0,
    hasSigTr: () => (S().bag.sigT || 0) > 0,
    hasAnySig: () => Game.sigAll() > 0,
    invBadge: () => Game.sigAll() > 0 ? Game.sigAll() + ' Signal' + (Game.sigAll() > 1 ? 's' : '') : Game.chestCount() ? Game.chestCount() + (Game.chestCount() > 1 ? ' Chests' : ' Chest') : S().items.filter((x) => x.t === 'planet').length,
    claimTxt: () => S().post ? 'Collect card' + (S().post > 1 ? ' ×' + S().post : '') : S().online ? 'Signal in ' + dur(Game.interval() - S().dropMs) : 'Signal paused',
    heroCan: () => S().post > 0 || Game.sigAll() > 0,
    heroTxt: () => S().post > 0 ? 'Collect' : Game.sigAll() > 0 ? 'Open card' : 'On its way',
    claimTxtP: () => 'Collect card' + (S().post > 1 ? ' ×' + S().post : ''),
    sigWord: () => Game.sigAll() === 1 ? 'Signal Card in inventory' : 'Signal Cards in inventory',
    maxKeys: () => '0',
    keysTxt: () => '',
    postWord: () => S().post === 1 ? 'new Signal Card' : 'new Signal Cards',
    mineDustS: (id) => { const st = Game.store(slot(id)); return st.n ? '+' + st.n : ''; },
    // Platz
    mineAmt: (id) => { const st = Game.store(slot(id)); return st.it ? st.chests + ' / ' + st.cap + ' chests' : ''; },
    mineDust: (id) => { const st = Game.store(slot(id)); if (!st.it) return ''; return st.n ? st.n + (st.n > 1 ? ' chests' : ' chest') + ' ready' : 'next in ' + Math.ceil(st.toNextMin) + ' min'; },
    mineP: (id) => { const st = Game.store(slot(id)); return st.it ? (st.chests + (st.full ? 0 : st.prog)) / st.cap : 0; },
    mineFull: (id) => Game.store(slot(id)).full,
    mineLeft: (id) => { const st = Game.store(slot(id)); if (!st.it) return ''; return st.full ? 'Full · paused until collected' : 'full in ' + hm(st.toFullMin / 60); },
    nextP: (id) => { const st = Game.store(slot(id)); return st.it ? st.prog : 0; },
    slotLvl: (id) => 'Lvl ' + slot(id).lvl,
    canCollect: (id) => Game.store(slot(id)).n >= 1,
    canTempo: (id) => { const c = Game.lvlCost(slot(id)); return c != null && S().bag.staub >= c; },
    tempoCost: (id) => { const c = Game.lvlCost(slot(id)); return c == null ? 'max' : de(c); },
    mineTotal: () => { let n = 0; for (const s of S().slots) n += Game.store(s).n; return n ? n + (n > 1 ? ' chests' : ' chest') + ' ready' : 'no chests yet'; },
    anyCollect: () => S().slots.some((s) => Game.store(s).n >= 1),
    mineRate: () => { let d = 0, n = 0; for (const s of S().slots) { const it = s.pid && Game.byId(s.pid); const st = it && pstats(it, s.lvl); if (st) { d += st.dustH; n++; } } return n ? 'Mining ≈ ' + de(d, 1) + ' Dust/h' : 'Mining off'; },
    readyN: () => S().slots.filter((x) => Game.store(x).full).length,
    hasReady: () => B.readyN() > 0,
    canUnlock: () => Game.nextSlotN() <= RULES.SLOT_CAP && Game.canPay(Game.slotCost(Game.nextSlotN())),
    unlockTxt: () => { const n = Game.nextSlotN(); if (n > RULES.SLOT_CAP) return 'Maximum'; return '1 Key'; },
    supplyA: (id) => { const it = Game.byId(id); if (!it) return ''; const s = Game.supply(it.rarity); return de(s.alive) + ' <span class="muted">of ' + de(s.dropped) + '</span>'; },
    supplyB: (id) => { const it = Game.byId(id); if (!it) return ''; return de(Game.supply(it.rarity).burned); },
    supply: (id) => { const it = Game.byId(id); if (!it) return ''; const s = Game.supply(it.rarity); return de(s.dropped) + ' / ' + de(s.alive) + ' / ' + de(s.burned); },
    canSteam: (id) => { const L = S().steam && S().steam.list.find((x) => x.id === id); return !!L && S().wallet + 1e-9 >= L.price; },
    has: (k) => (S().bag[k] || 0) > 0,
    none: (k) => !((S().bag[k] || 0) > 0),
    keyFree: () => (S().bag.key || 0) - (S().keyB || 0) > 0,
    keyBTxt: () => S().keyB ? S().keyB + ' account-bound (not tradable, used first)' : 'none',
    hasN: (k) => de(S().bag[k] || 0),
    srv: () => S().online ? 'Online · Server ' + serverMs + ' ms' : 'Offline · drop timer paused',
    postTxt: () => S().post ? '✦ ' + B.claimTxtP() : Game.sigAll() ? Game.sigAll() + ' Signal Card' + (Game.sigAll() > 1 ? 's' : '') + ' in inventory' : 'no Signal Cards',
    slotsUsed: () => S().slots.filter((x) => x.pid).length + ' / ' + S().slots.length,
    nPlanets: () => S().items.filter((x) => x.t === 'planet').length,
    nGraves: () => S().graves.length,
    nBp: () => (S().bp || []).length,
    nSteam: () => (S().steam ? S().steam.list.length : 0)
  };
  const rankBadge = () => '';
  function lifeBar(it) { const st = pstats(it); return st ? `<small>${de(st.dust)} Dust/h</small>` : '<span class="muted">Collectible</span>'; }
  function callB(spec) { const i = spec.indexOf(':'), k = i < 0 ? spec : spec.slice(0, i), a = i < 0 ? undefined : spec.slice(i + 1); const f = B[k]; if (!f) return undefined; try { return f(a); } catch (e) { return undefined; } }
  function bind(root) {
    root = root || document;
    $$('[data-b]', root).forEach((el) => { const v = callB(el.dataset.b); if (v !== undefined && el.textContent !== String(v)) el.textContent = v; });
    $$('[data-bh]', root).forEach((el) => { const v = callB(el.dataset.bh); if (v !== undefined && el._h !== v) { el._h = v; el.innerHTML = v; } });
    $$('[data-p]', root).forEach((el) => { const v = callB(el.dataset.p); if (v !== undefined) el.style.setProperty('--p', Math.max(0, Math.min(1, v)).toFixed(4)); });
    $$('[data-en]', root).forEach((el) => { const v = !!callB(el.dataset.en); if (el.disabled === v) el.disabled = !v; });
    $$('[data-show]', root).forEach((el) => { const v = !!callB(el.dataset.show); if (el.hidden === v) el.hidden = !v; });
    $$('[data-cls]', root).forEach((el) => { const [c, spec] = el.dataset.cls.split('|'); el.classList.toggle(c, !!callB(spec)); });
  }

  // ======================================================================
  // Bausteine für Tabellen
  // ======================================================================
  const seen = new Set();
  const isNew = (it) => Game.now() - it.got < 10 * 60e3 && !seen.has(it.id);
  // NEU verschwindet, sobald man mit der Maus drüberfährt (oder die Zeile auswählt)
  document.addEventListener('mouseover', (e) => {
    const r = e.target.closest && e.target.closest('[data-row][data-id]'); if (!r || seen.has(r.dataset.id)) return;
    const b = r.querySelectorAll('.new'); seen.add(r.dataset.id); if (!b.length) return;
    b.forEach((n) => { n.style.transition = 'opacity .12s ease-in, transform .12s ease-in'; n.style.opacity = '0'; n.style.transform = 'scale(.8)'; setTimeout(() => n.remove(), 130); });
  }, { passive: true });
  const rr = (r) => `<span class="rr"><i style="background:${RAR_COLOR[r]}"></i>${RAR_LABEL[r]}</span>`;
  const thumb = (it) => Gfx.thumbImg(it);
  const plCell = (it, sub) => `<div class="pl"><span class="pic">${thumb(it)}</span><span class="nm">${rnameH(it)}${isNew(it) ? ' <span class="job new">NEW</span>' : ''}${sub ? `<span class="sub">${sub}</span>` : ''}</span></div>`;
  const cbx = (id, on) => `<td class="cbx"><button class="cb ${on ? 'on' : ''}" data-mark="${id}" aria-label="select"></button></td>`;
  const kb = (k) => `<kbd>${k}</kbd>`;
  const euroNet = (v) => Game.euro(v * (1 - RULES.STEAM_FEE));
  function jobTag(it) {
    const so = Game.slotOf(it.id);
    if (so) { const st = Game.store(so.slot); return st.full ? '<span class="job ok">10 chests · full</span>' : `<span class="job m">${IC.pick.replace('<svg', '<svg style="width:12px;height:12px"')}mining · Slot ${S().slots.indexOf(so.slot) + 1}</span>`; }
    if (it.t === 'ufo') return S().ship === it.id ? '<span class="job ok">active ship</span>' : '<span class="job">in hangar</span>';
    if (it.lock === 'burn') return '<span class="job h">Practice · burn</span>';
    if (!RAR.includes(it.rarity)) return '<span class="job">Collectible · idle</span>';
    return '<span class="job">idle</span>';
  }
  const lockTag = (it) => it.lock === 'start' ? '<span class="job">First Planet · bound</span>' : it.lock === 'burn' ? '<span class="job h">Practice Planet</span>' : '';
  const ORD = ['common', 'rare', 'epic', 'legendary', 'mythic', 'sun', 'blackhole'];

  // Auswahl pro Bildschirm: Cursor (eine Zeile, zeigt Details) und Markierungen (Mehrfachauswahl)
  const SEL = {};
  const sel = () => SEL[cur] || (SEL[cur] = { cur: null, marks: new Set(), anchor: null });
  function rowsOf() { const sc = SCREENS[cur]; return sc && sc.rows ? sc.rows() : []; }
  function fixCursor() { const s = sel(), L = rowsOf(); if (!L.length) { s.cur = null; return; } if (!L.includes(s.cur)) s.cur = L[0]; for (const m of [...s.marks]) if (!L.includes(m)) s.marks.delete(m); }
  function setCursor(id, scroll) {
    const s = sel(); if (s.cur === id) return; s.cur = id; seen.add(id);
    $$('#main [data-row]').forEach((tr) => tr.classList.toggle('cur', tr.dataset.id === id));
    if (scroll) { const tr = $(`#main tr[data-id="${CSS.escape(id)}"]`); if (tr) tr.scrollIntoView({ block: 'nearest' }); }
    renderInsp(); Sfx.tick && Sfx.tick();
  }
  function toggleMark(id, range) {
    if (String(id).slice(0, 2) === 'i:') return;
    const s = sel(), L = rowsOf().filter((x) => String(x).slice(0, 2) !== 'i:');
    if (range && s.anchor && L.includes(s.anchor)) { const a = L.indexOf(s.anchor), b = L.indexOf(id); const on = !s.marks.has(id); for (let i = Math.min(a, b); i <= Math.max(a, b); i++) on ? s.marks.add(L[i]) : s.marks.delete(L[i]); }
    else { s.marks.has(id) ? s.marks.delete(id) : s.marks.add(id); s.anchor = id; }
    paintMarks();
  }
  function markAll(on) { const s = sel(); if (on) rowsOf().forEach((id) => { if (String(id).slice(0, 2) !== 'i:' && id !== 'lock') s.marks.add(id); }); else s.marks.clear(); paintMarks(); }
  function paintMarks() {
    const s = sel();
    $$('#main [data-row]').forEach((tr) => { const on = s.marks.has(tr.dataset.id); tr.classList.toggle('sel', on); const c = $('.cb', tr); if (c) c.classList.toggle('on', on); });
    const all = $('#main [data-markall]'); if (all) { const n = s.marks.size, t = rowsOf().filter((x) => String(x).slice(0, 2) !== 'i:').length; all.classList.toggle('on', n && n === t); all.classList.toggle('part', n > 0 && n < t); }
    renderBulk();
  }
  function renderBulk() {
    const host = $('#bulk'); if (!host) return; const sc = SCREENS[cur], s = sel(), ids = [...s.marks];
    if (!ids.length || !sc.bulk) { host.hidden = true; host.innerHTML = ''; return; }
    const acts = sc.bulk(ids);
    host.hidden = false;
    host.innerHTML = `<b>${ids.length} selected</b>${acts.map((a) => `<button class="ba ${a.d ? 'd' : ''}" data-bulk="${a.k}" ${a.off ? 'disabled title="' + esc(a.off) + '"' : ''}>${kb(a.k)}${a.label}</button>`).join('')}<span class="sp"></span><button class="ba" data-bulk="Esc">${kb('Esc')}clear</button>`;
  }
  function runBulk(k) {
    const sc = SCREENS[cur], ids = [...sel().marks]; if (k === 'Esc') { markAll(false); Sfx.close(); return; }
    const a = sc.bulk && sc.bulk(ids).find((x) => x.k === k); if (!a) return;
    if (a.off) { toast(a.off, 'err'); return; }
    a.run(ids);
  }
  // Kopf einer sortierbaren Tabelle
  const SORT = {};
  function th(key, label, cls) { const s = SORT[cur]; return `<th data-sort="${key}" class="${cls || ''} ${s && s.k === key ? 's' + (s.dir > 0 ? ' up' : '') : ''}">${label}</th>`; }
  function sorted(L, getters, def) {
    const s = SORT[cur] || (SORT[cur] = def); const g = getters[s.k]; if (!g) return L;
    return L.slice().sort((a, b) => { const x = g(a), y = g(b); return (x < y ? -1 : x > y ? 1 : 0) * s.dir; });
  }

  // ======================================================================
  // Router, Inspektor, Seitenleiste
  // ======================================================================
  const SCREENS = {};
  let cur = 'planets';
  function go(name, opts) {
    if (!SCREENS[name]) return;
    if (SCREENS[cur] && SCREENS[cur].leave && cur !== name) SCREENS[cur].leave();
    cur = name; document.documentElement.classList.remove('side-open');
    $$('.nav').forEach((b) => b.classList.toggle('on', b.dataset.go === name));
    if (opts && opts.cur) { sel().cur = opts.cur; }
    render();
    try { localStorage.setItem('planet-alpha-screen', name); } catch (e) {}
  }
  function render() {
    const sc = SCREENS[cur]; fixCursor();
    document.documentElement.dataset.insp = sc.insp ? 'on' : 'off';
    const host = $('#main'); const oldBody = $('.body', host); const keep = host.firstElementChild && host.firstElementChild.dataset.s === cur; const st = keep && oldBody ? oldBody.scrollTop : 0;
    const el = document.createElement('div'); el.className = 'screen'; el.dataset.s = cur; if (keep) el.style.animation = 'none';
    el.innerHTML = sc.html() + (sc.bulk ? '<div class="bulk" id="bulk" hidden></div>' : '');
    host.replaceChildren(el); const nb = $('.body', el); if (keep && nb) nb.scrollTop = st;
    if (sc.mount) sc.mount(el);
    const s = sel(); $$('[data-row]', el).forEach((tr) => { tr.classList.toggle('cur', tr.dataset.id === s.cur); });
    el.classList.add('noanim'); paintMarks(); bind(el); renderInsp(); renderTut(); try { tutHi(); } catch (e) {} requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('noanim')));
  }
  let inspKey = '';
  function renderInsp(force) {
    const sc = SCREENS[cur], host = $('#insp'); if (!sc.insp) { if (dViewer) dViewer.clear(); host.innerHTML = ''; inspKey = ''; return; }
    const id = sel().cur; const key = cur + ':' + id;
    const html = sc.insp(id);
    host.innerHTML = `<button class="btn ghost icon sm inspx" data-act="inspClose" aria-label="Close details">${IC.x}</button><div class="in" ${key === inspKey && !force ? 'style="animation:none"' : ''}>${html}</div>`; inspKey = key;
    const slotEl = $('#dvslot', host);
    if (slotEl) { const it = Game.byId(id) || (sc.viewItem && sc.viewItem(id)); if (it) { slotEl.replaceWith(ensureViewer()); if (!dViewer.item || dViewer.item.id !== it.id || dViewer.item.seed !== it.seed || !dViewer.g) dViewer.set(it); } }
    else if (dViewer) dViewer.clear();
    let ft = host.querySelector('.in > .btns');
    if (!ft) { const lose = [...host.querySelectorAll('.in > .btn')]; if (lose.length) { ft = document.createElement('div'); ft.className = 'btns'; lose.forEach((b) => { b.classList.add('full'); ft.append(b); }); $('.in', host).append(ft); } }
    if (ft) { ft.classList.add('foot'); const hd = host.querySelector('.in > .sub') || host.querySelector('.in > h2'); if (hd && hd.parentElement === ft.parentElement) hd.after(ft); } // Haupt-Knöpfe direkt unter den Titel (Nicolas 06.12.: unten fand man sie schlecht)
    if (sc.inspMount) sc.inspMount(host);
    host.classList.add('noanim'); bind(host); requestAnimationFrame(() => requestAnimationFrame(() => host.classList.remove('noanim')));
  }
  let dViewer = null, dHost = null;
  function ensureViewer() {
    if (!dHost) { dHost = document.createElement('div'); dHost.className = 'dview'; dHost.innerHTML = `<div class="hint">Drag to rotate</div><button class="btn sm dvbig" data-act="viewBig" data-key="e" title="View large (E)">${kb('E')}${IC.expand || ''}View</button>`; dViewer = new Gfx.Viewer(dHost); }
    return dHost;
  }
  // Early Access (Nicolas 08.12.): Base und Blueprints raus aus der Navigation; Blueprints werden weiter unsichtbar mitgeschrieben (Game.S.bp)
  const NAV = [
    ['Station', [['home', 'Overview', IC.home, ''], ['slots', 'Slots', IC.slots, '<span class="c" data-cls="y|hasReady" data-b="slotsUsed"></span>'], ['galaxy', 'Galaxy', IC.galaxy, '']]],
    ['Inventory', [['planets', 'Inventory', IC.planet, '<span class="c" data-cls="y|hasAnySig" data-b="invBadge"></span>'], ['history', 'History', IC.history, '']]],
    ['Trade', [['smarket', 'Steam Market', IC.steam, '<span class="c" data-b="nSteam"></span>']]],
    ['Archive', [['graves', 'Graveyard', IC.grave, '<span class="c" data-b="nGraves"></span>'], ['log', 'Log', IC.log, '']]],
    ['Settings', [['fonts', 'Fonts', IC.font, '<span class="c" data-b="nFonts"></span>']]]
  ];
  const NAVKEYS = ['home', 'slots', 'planets', 'history', 'smarket', 'galaxy', 'graves', 'log'];
  function renderSide() {
    $('#side').innerHTML = NAV.map(([g, L]) => `<div class="grp">${g}</div>` + L.map(([k, l, i, c]) => `<button class="nav" data-go="${k}" title="${l}${NAVKEYS.indexOf(k) >= 0 ? ' (key ' + ((NAVKEYS.indexOf(k) + 1) % 10) + ')' : ''}">${i}<span>${l}</span>${c}</button>`).join('')).join('') +
      `<div class="foot">Ctrl+K for everything · ? shortcuts</div>`;
  }
  const PILLS = [['staub', 'Dust'], ['key', 'Keys'], ['am', 'Antimatter'], ['chests', 'Chests']];
  function renderTop() {
    $('#wallet').innerHTML = `<button class="claim" data-act="claim" data-cls="ready|hasPost" title="Collect Signal Cards">${IC.sigcard}<span data-b="claimTxt"></span></button>` + PILLS.map(([k, l], i) => `<span class="pill" data-g="${k}" ${k === 'staub' ? '' : k === 'chests' ? 'data-go="planets"' : `data-act="openItem" data-id="i:${k}"`} title="${k === 'chests' ? 'Chests in inventory' : GOODS[k].long || GOODS[k].label}">${l} <b data-b="bag:${k}">0</b></span>`).join('') +
      `<span class="pill" data-g="wallet" title="Steam Wallet (simulated)">Steam <b data-b="wallet">0</b></span>`;
    $('.cmd').innerHTML = `${IC.cmd}<span>Command or serial number …</span><kbd>Ctrl</kbd><kbd>K</kbd>`;
    $('#testBtn').innerHTML = IC.test + '<span>Test</span>';
    renderFs();
    renderPalBtn(); renderMute();
  }
  function renderStatus() {
    $('#status').innerHTML = `<span class="srv f1" data-cls="ok|online" data-b="srv"></span><span class="f2">Next signal <b data-b="dropLeft"></b></span><button class="f3" data-act="statusSig" data-cls="w|hasPost" data-b="postTxt"></button><span class="f4" data-b="mineRate"></span><span class="f5"><span data-show="isSkipped">Game time <b data-b="clock"></b></span></span>
      <span class="sp"></span><button data-act="palPick" id="stPal"></button><button data-act="help">? Shortcuts</button>`;
  }
  const FS_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
  const FS_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  function renderFs() { const b = $('#fsBtn'); if (!b) return; const on = !!fsEl(); b.innerHTML = (on ? FS_OFF : FS_ON) + '<span>' + (on ? 'Window' : 'Fullscreen') + '</span>'; b.classList.toggle('on', on); }
  document.addEventListener('fullscreenchange', () => { renderFs(); Sfx.tab(); window.dispatchEvent(new Event('resize')); });
  document.addEventListener('webkitfullscreenchange', renderFs);
  function renderMute() { const b = $('#muteBtn'); if (b) b.innerHTML = Sfx.muted ? IC.mute : IC.sound; }

  // ======================================================================
  // Farbwelten und eigene Schriften
  // ======================================================================
  const PALS = [['a', 'Afterglow', 0, ['#2a1640', '#f08a24', '#f6f3ef', '#e0452b']], ['b', 'Northern Lights', 1, ['#0b0d12', '#22c3ee', '#15171d', '#8b5cf6']], ['c', 'Cobalt', 0, ['#1530c9', '#ffe14d', '#f2f4f8', '#1530c9']], ['d', 'Mission Control', 1, ['#060c17', '#ffb000', '#0d1626', '#ffb000']],
    ['e', 'Petrol & Coral', 0, ['#123c46', '#ef5b45', '#fbf8f3', '#ef5b45']], ['f', 'Synthwave', 1, ['#3a1260', '#ff3d9a', '#161024', '#5ff3ff']], ['g', 'Ice', 0, ['#dbe6f5', '#5b5bf0', '#ffffff', '#7a6cff']], ['h', 'Graphite & Lime', 1, ['#0a0a0b', '#c6f432', '#16171a', '#c6f432']],
    ['i', 'Graphite & Orange', 1, ['#0b0b0c', '#ff7a1a', '#141416', '#ffb02e']], ['j', 'Graphite & Cyan', 1, ['#0a0b0d', '#2de2e6', '#131518', '#7cf7ff']], ['k', 'Ink & Lime', 1, ['#080d1a', '#b6f23a', '#101624', '#e4ff6b']], ['l', 'Night Violet & Mint', 1, ['#120c20', '#3df5b4', '#1c152b', '#5ff3ff']], ['m', 'Polar Night', 1, ['#071318', '#5ff0d0', '#0f1d22', '#8b5cf6']], ['n', 'Sunset', 1, ['#170d24', '#ffb84d', '#21162e', '#ff4f8b']], ['o', 'Ozone', 1, ['#081020', '#4d8bff', '#10192b', '#7cc4ff']], ['p', 'Ember', 1, ['#110c0b', '#ff5a3c', '#1b1514', '#ffa23c']], ['q', 'Graphite & Gold', 1, ['#0c0c0d', '#ffcc33', '#161516', '#ffe38a']], ['r', 'Neon on Graphite', 1, ['#0c0b10', '#ff4fd8', '#16141b', '#8b5cf6']]];
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  // Werkzeug-Neugestaltungen (Nicolas 05.12.): html[data-wz], 0 = bisher
  const WZ = [['0', 'Original'], ['1', 'Calm'], ['2', 'List'], ['3', 'Two Columns'], ['4', 'Tiles'], ['5', 'Grid'], ['6', 'Ring'], ['7', 'Numbers'], ['8', 'Flat'], ['9', 'Control Room'], ['10', 'Quiet']];
  document.documentElement.dataset.wz = lsGet('wz-var2', '4'); document.documentElement.dataset.myth = lsGet('wz-myth', '2'); document.documentElement.dataset.cbg = lsGet('wz-cbg', '2'); document.documentElement.dataset.btn = lsGet('wz-btn', 'sanft');
  function setWz(v, quiet) { if (!WZ.some((x) => x[0] === v)) return; document.documentElement.dataset.wz = v; lsSet('wz-var2', v); render(); if (!quiet) { Sfx.tab(); toast('Layout variant: ' + WZ.find((x) => x[0] === v)[1], 'ok'); } }
  const palNow = () => document.documentElement.dataset.pal || 'b';
  function setPal(k, quiet) {
    const p = PALS.find((x) => x[0] === k); if (!p) return; document.documentElement.dataset.pal = k; lsSet('planet-alpha-pal', k); lsSet(p[2] ? 'planet-alpha-pal-dark' : 'planet-alpha-pal-light', k);
    renderPalBtn(); $$('.palbtn').forEach((b) => b.classList.toggle('on', b.dataset.pal === k)); if (!quiet) { Sfx.tab(); toast('Color theme: ' + p[1] + (p[2] ? ' (dark)' : ' (light)'), 'ok'); }
  }
  function toggleDark() { const p = PALS.find((x) => x[0] === palNow()); const want = p && p[2] ? lsGet('planet-alpha-pal-light', 'c') : lsGet('planet-alpha-pal-dark', 'b'); setPal(want); }
  function renderPalBtn() { const p = PALS.find((x) => x[0] === palNow()) || PALS[1]; const b = $('#palBtn'); if (b) b.innerHTML = `<span class="sw" style="background:${p[3][2]}"><i style="background:${p[3][0]}"></i><i style="background:${p[3][1]}"></i></span><span>${p[0].toUpperCase()} · ${p[1]}</span>`; const s = $('#stPal'); if (s) s.textContent = 'Palette ' + p[0].toUpperCase() + ' ' + p[1]; }
  const GF = 'https://fonts.googleapis.com/css2?display=swap&family=';
  function link(id, href) { let l = document.getElementById(id); if (!href) { if (l) l.remove(); return; } if (!l) { l = document.createElement('link'); l.id = id; l.rel = 'stylesheet'; document.head.append(l); } if (l.href !== href) l.href = href; }
  function applyFonts() {
    const u = lsGet('planet-alpha-font-u', ''), m = lsGet('planet-alpha-font-m', ''); const fam = [u, m].filter(Boolean).map((f) => encodeURIComponent(f).replace(/%20/g, '+'));
    link('userFonts', fam.length ? GF + fam.join('&family=') : null); link('userFonts2', fam.length ? GF + fam.map((f) => f + ':wght@400;500;600;700').join('&family=') : null);
    const H = document.documentElement.style, q = (f) => `'${f.replace(/'/g, '')}', system-ui, sans-serif`;
    if (u) H.setProperty('--font-ui', q(u)); else H.removeProperty('--font-ui');
    if (m) H.setProperty('--font-mono', q(m)); else H.removeProperty('--font-mono');
  }
  function palModal() {
    const cur0 = palNow();
    const m = modal('Color Theme and Font', `<div class="lab">Color theme · press D to switch light/dark</div><div class="palgrid">${PALS.map(([k, n, dk, c]) => `<button class="palbtn ${k === cur0 ? 'on' : ''}" data-pal="${k}"><span class="pv"><i style="background:${c[0]}"></i><em><i style="background:${dk ? c[0] : c[2]};opacity:.85"></i><i style="background:${c[2]};--x:${c[1]}"></i></em></span>${k.toUpperCase()} · ${esc(n)}<small>${dk ? 'dark' : 'light'}</small></button>`).join('')}</div>
      <div class="lab" style="margin-top:18px">Font</div><p class="note">Custom fonts (drop a file or ZIP) and Google Fonts names are in the <b>Fonts</b> tab.</p>`,
      `<span class="sp"></span><button class="btn primary" data-go="fonts" data-act="closeModal">Go to Fonts ${IC.arrowR}</button>`, { wide: true });
    m.addEventListener('click', (e) => { const b = e.target.closest('.palbtn'); if (b) setPal(b.dataset.pal); });
    m._enter = () => closeModal();
  }

  // ======================================================================
  // Befehlspalette (Strg+K): springen, handeln, Planeten per Seriennummer finden
  // ======================================================================
  function commands() {
    const L = [];
    NAV.forEach(([g, items]) => items.forEach(([k, l, i]) => L.push({ g: 'Go to', t: l, ic: i, d: g, run: () => go(k) })));
    const A = (t, ic, d, run, en) => L.push({ g: 'Actions', t, ic, d, run, off: en === false });
    A('Collect Signal Card', IC.sigcard, '', () => runAction('claim'), S().post > 0);
    A('Open Signal Card', IC.sigcard, 'O', () => runAction('openSignal', { k: 'sig' }), S().bag.sig > 0);
    A('Open Trader Signal Card', IC.sigcardT, 'no Antimatter', () => runAction('openSignal', { k: 'sigT' }), (S().bag.sigT || 0) > 0);
    A('Collect all (mining)', IC.pick, 'A', () => runAction('collectAll'), B.anyCollect());
    A('Trade Antimatter for a Signal Card', IC.sigcard, RULES.AM_CARD + ' Antimatter', () => runAction('buyCard'), B.canCard());
    A('Sell all crystals', IC.crystal, B.crysVal() + ' Dust', () => runAction('sellCrystals', { k: 'all' }), B.hasCrys());
    A('Open all chests', IC.chest, B.chestN() + ' chests', () => runAction('openChests', { k: 'all' }), B.hasChest());
    A('Unlock slot', IC.lock, B.unlockTxt(), () => runAction('unlock'), B.canUnlock());
    A(S().online ? 'Go offline' : 'Go online', IC.signal, '', () => runAction('online'));
    A('Toggle light / dark', IC.inv, 'D', toggleDark);
    A('Color theme and font …', IC.font, 'P', palModal);
    A(Sfx.muted ? 'Sound on' : 'Sound off', IC.sound, '', () => runAction('mute'));
    A('Test tools', IC.test, 'T', () => runAction('testToggle'));
    [[60, '+1 h'], [180, '+3 h'], [600, '+10 h']].forEach(([mm, l]) => A('Fast-forward ' + l, IC.clock, 'Test', () => { Game.skip(mm * 60e3); toast('Fast-forwarded: ' + l, 'ok', IC.clock); }));
    A('Fullscreen on/off', IC.inv, 'Shift+F', () => ACT.fullscreen());
    A('Show keyboard shortcuts', IC.keyb, '?', helpModal);
    S().items.filter((it) => it.t === 'planet').forEach((it) => L.push({ g: 'Inventory', t: rname(it), ic: thumb(it), d: RAR_LABEL[it.rarity], q: String(it.serial) + ' ' + it.seed, run: () => go('planets', { cur: it.id }) }));
    ['sig', 'sigT', 'key', 'am', ...CHESTS].forEach((k) => L.push({ g: 'Inventory', t: GOODS[k].label, ic: gIcon(k), d: '×' + de(S().bag[k]), q: GOODS[k].short, run: () => go('planets', { cur: 'i:' + k }) }));
    return L;
  }
  function palette() {
    if ($('#modal .pal')) return;
    const m = modal(null, `<div class="pin">${IC.cmd}<input id="pq" placeholder="Command, section or serial number …" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></div><div class="pl-list" id="plist"></div><div class="pf"><span>${kb('↑')}${kb('↓')} select</span><span>${kb('Enter')} run</span><span>Type a serial number, e.g. 58</span></div>`, null, { cls: 'pal', flush: true });
    const inp = $('#pq', m), list = $('#plist', m); let items = [], idx = 0; const all = commands();
    const draw = () => {
      const q = inp.value.trim().toLowerCase().replace('#', '');
      items = (q ? all.filter((c) => (c.t + ' ' + c.d + ' ' + (c.q || '') + ' ' + c.g).toLowerCase().includes(q)) : all.filter((c) => c.g !== 'Inventory')).slice(0, 60);
      idx = Math.min(idx, Math.max(0, items.length - 1)); let g = '';
      list.innerHTML = items.length ? items.map((c, i) => (c.g !== g ? `<div class="pg">${(g = c.g)}</div>` : '') + `<button class="pi ${i === idx ? 'on' : ''}" data-i="${i}" ${c.off ? 'style="opacity:.45"' : ''}><span class="ic">${c.ic || ''}</span>${esc(c.t)}<span class="d">${esc(c.d || '')}</span></button>`).join('') : '<div class="empty"><b>Nothing found</b>Try another word or a serial number.</div>';
      const on = $('.pi.on', list); if (on) on.scrollIntoView({ block: 'nearest' });
    };
    const runI = (i) => { const c = items[i]; if (!c) return; if (c.off) { toast('Not possible right now: ' + c.t, 'err'); return; } closeModal(true); Sfx.ok(); c.run(); };
    inp.oninput = () => { idx = 0; draw(); };
    inp.onkeydown = (e) => {
      if (['ArrowDown', 'ArrowUp', 'Enter'].includes(e.key)) e.stopPropagation();
      if (e.key === 'ArrowDown') { idx = Math.min(items.length - 1, idx + 1); draw(); Sfx.tick && Sfx.tick(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { idx = Math.max(0, idx - 1); draw(); Sfx.tick && Sfx.tick(); e.preventDefault(); }
      else if (e.key === 'Enter') { runI(idx); e.preventDefault(); }
    };
    list.addEventListener('click', (e) => { const b = e.target.closest('.pi'); if (b) runI(+b.dataset.i); });
    list.addEventListener('pointermove', (e) => { const b = e.target.closest('.pi'); if (b && +b.dataset.i !== idx) { idx = +b.dataset.i; $$('.pi', list).forEach((x) => x.classList.toggle('on', x === b)); } });
    draw(); setTimeout(() => inp.focus(), 10);
  }
  function helpModal() {
    const K = (l, ...k) => `<div>${l}<span>${k.map(kb).join('')}</span></div>`;
    modal('Keyboard Shortcuts', `<div class="keys"><h4>Everywhere</h4>${K('Commands and search', 'Ctrl', 'K')}${K('Keyboard shortcuts', '?')}${K('Section 1–9, 0', '1', '…', '0')}${K('Open Signal Card', 'O')}${K('Collect all', 'A')}${K('Light / Dark', 'D')}${K('Color theme and font', 'P')}${K('Test tools', 'T')}${K('Fullscreen on/off', 'Shift', 'F')}${K('Undo', 'Ctrl', 'Z')}
      <h4>In tables and grids</h4>${K('Row down / up', 'J', 'K')}${K('Tiles with arrow keys', '←', '↑', '↓', '→')}${K('Select', 'X')}${K('Select range', 'Shift', 'Click')}${K('Select all', 'Ctrl', 'A')}${K('Clear selection', 'Esc')}${K('Main action of the row', 'Enter')}
      <h4>Planets and slots</h4>${K('Place on a slot', 'M')}${K('Sell on Steam', 'V')}${K('Burn', 'B')}${K('Remove from slot', 'U')}${K('Collect', 'C')}${K('Buy slot level', 'G')}${K('Show in the Galaxy', 'F')}${K('Planet sound', 'L')}${K('View large', 'E')}</div>`, `<span class="hint">Keys act on the selected rows, otherwise on the current row.</span><button class="btn primary" data-act="closeModal">Got it</button>`, { wide: true });
  }

  // ======================================================================
  // Tastatur
  // ======================================================================
  const typing = () => { const a = document.activeElement; return a && (a.matches('input,select,textarea') || a.isContentEditable); };
  document.addEventListener('keydown', (e) => {
    const k = e.key, mod = e.ctrlKey || e.metaKey;
    if (mod && k.toLowerCase() === 'k') { e.preventDefault(); if ($('#modal .pal')) closeModal(); else palette(); return; }
    if (Flow.busy && Flow.busy()) return;
    const m = $('#modal');
    if (m) { if (k === 'Escape') { e.preventDefault(); closeModal(); } else if (k === 'Enter' && m._enter && !e.target.matches('textarea,select,button,#pq')) { e.preventDefault(); m._enter(); } return; }
    if (mod && k.toLowerCase() === 'z' && !typing()) { if (lastUndo) { e.preventDefault(); lastUndo(); } return; }
    if (typing()) { if (k === 'Escape') document.activeElement.blur(); return; }
    if (cur === 'galaxy' && k !== 'Escape' && !/^[0-9]$/.test(k)) return;
    if (!$('#testp').hidden && k === 'Escape') { $('#testp').hidden = true; Sfx.close(); return; }
    const sc = SCREENS[cur], s = sel(), L = rowsOf();
    if (mod && k.toLowerCase() === 'a' && sc.bulk) { e.preventDefault(); markAll(true); Sfx.tab(); return; }
    if (mod || e.altKey) return;
    const lk = k.length === 1 ? k.toLowerCase() : k;
    if (e.shiftKey && lk === 'f') { e.preventDefault(); ACT.fullscreen(); return; }
    if (['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(k) && gridMove(k)) { e.preventDefault(); return; }
    if (lk === 'j' || k === 'ArrowDown' || lk === 'k' || k === 'ArrowUp') {
      if (!L.length) return; e.preventDefault(); const d = (lk === 'j' || k === 'ArrowDown') ? 1 : -1; const i = Math.max(0, Math.min(L.length - 1, L.indexOf(s.cur) + d)); setCursor(L[i], true); if (e.shiftKey && sc.bulk) toggleMark(L[i]); return;
    }
    if ((lk === 'x' || k === ' ') && sc.bulk && s.cur) { e.preventDefault(); toggleMark(s.cur); Sfx.tab(); return; }
    if (k === 'Escape') { if (s.marks.size) { markAll(false); Sfx.close(); } document.documentElement.classList.remove('insp-open', 'side-open'); return; }
    if (k === 'Enter' && sc.enter && s.cur) { e.preventDefault(); sc.enter(s.cur); return; }
    if (k === '?') { helpModal(); return; }
    if (/^[0-9]$/.test(k)) { const t = NAVKEYS[(+k + 9) % 10]; if (t) { go(t); Sfx.tab(); } return; }
    // Bildschirm-Tasten: erst auf Markierte (Massenaktion), sonst auf die aktuelle Zeile
    const KU = lk.toUpperCase();
    if (s.marks.size && sc.bulk) { const a = sc.bulk([...s.marks]).find((x) => x.k === KU); if (a) { e.preventDefault(); runBulk(KU); return; } }
    if (lk === 'e' && !e.ctrlKey && !e.metaKey) { const vb = $('#insp .dvbig, #insp [data-act=bpView]'); if (vb) { e.preventDefault(); vb.click(); return; } }
    if (sc.keys && sc.keys[lk] && (s.cur || sc.keysNoCur)) { e.preventDefault(); const btn = $(`#insp [data-key="${lk}"]`) || $(`#main [data-key="${lk}"]`); if (btn && btn.disabled) { nope(btn); return; } if (btn) { btn.click(); return; } sc.keys[lk](s.cur); return; }
    if (lk === 'o') { runAction('openSignal'); return; }
    if (lk === 'a') { runAction('collectAll'); return; }
    if (lk === 'd') { toggleDark(); return; }
    if (lk === 'p') { palModal(); return; }
    if (lk === 't') { runAction('testToggle'); return; }
  });
  // Kacheln (Inventar, Plätze): Pfeile springen zur nächsten Kachel in dieser Richtung
  function gridMove(k) {
    const s = sel(), curEl = s.cur && $(`#main [data-row][data-id="${CSS.escape(s.cur)}"]`);
    if (!curEl || curEl.tagName === 'TR') return false;
    const r0 = curEl.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
    let best = null, bd = 1e9;
    $$('#main [data-row]').forEach((el) => { if (el === curEl) return; const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, dx = x - cx, dy = y - cy;
      const ok = k === 'ArrowRight' ? dx > 4 && Math.abs(dy) < r0.height / 2 : k === 'ArrowLeft' ? dx < -4 && Math.abs(dy) < r0.height / 2 : k === 'ArrowDown' ? dy > 4 : dy < -4;
      if (!ok) return; const d = k === 'ArrowLeft' || k === 'ArrowRight' ? Math.abs(dx) : Math.abs(dy) * 4 + Math.abs(dx); if (d < bd) { bd = d; best = el; } });
    if (best) setCursor(best.dataset.id, true);
    return true;
  }
  // Aktion so ausführen, als hätte man den passenden Knopf gedrückt (gleiche Rückmeldung)
  function runAction(act, data) {
    const b = $(`.btn[data-act="${act}"]`);
    if (b && !data) { if (b.disabled) { nope(b); return; } b.click(); return; }
    const fake = document.createElement('button'); Object.assign(fake.dataset, data || {}); fake.dataset.act = act;
    const e0 = lastErr; ACT[act] && ACT[act](fake); if (lastErr !== e0) Sfx.error();
  }


  // ======================================================================
  // Gemeinsame Aktionen für Planeten (einzeln und markiert)
  // ======================================================================
  const freeSlot = () => S().slots.find((s) => !s.pid);
  const placeable = (it) => it && it.t === 'planet' && mineChest(it.rarity) && it.lock !== 'burn' && !Game.slotOf(it.id);
  // Setzt Planeten auf freie Plätze. Rückgängig nimmt genau diese wieder herunter.
  function assignMany(ids) {
    const done = []; let why = '';
    for (const id of ids) {
      const it = Game.byId(id); if (!placeable(it)) { if (it && it.lock === 'burn') why = 'The Practice Planet can only be burned.'; continue; }
      const f = freeSlot(); if (!f) break;
      if (Game.assign(f.id, id).ok) done.push([f.id, id]);
    }
    if (!done.length) { toast(why || (freeSlot() ? 'Nothing here can be placed.' : 'No free slot. Unlock one (Slots).'), 'err'); return 0; }
    Sfx.ok();
    const skipped = ids.length - done.length;
    toast((done.length === 1 ? rname(Game.byId(done[0][1])) + ' is now mining on Slot ' + (S().slots.findIndex((x) => x.id === done[0][0]) + 1) + '.' : done.length + ' planets placed on slots.') + (skipped ? ' ' + skipped + ' left over.' : ''), 'ok', null,
      () => { done.forEach(([sid]) => Game.unassign(sid)); toast('Undone', 'ok'); });
    flashRows(done.map((d) => d[1]));
    return done.length;
  }
  function unassignUndo(sid) {
    const id = slot(sid).pid;
    const r = Game.unassign(sid); if (!res(r)) return;
    const nCh = r.got ? Object.values(r.got).reduce((a, b) => a + b, 0) : 0; Sfx.close(); toast('Removed from slot' + (nCh ? ' · ' + nCh + (nCh > 1 ? ' chests' : ' chest') + ' moved to inventory' : ''), 'ok', null, () => { if (res(Game.assign(sid, id))) toast('Placed again', 'ok'); });
  }
  function flashRows(ids) { requestAnimationFrame(() => setTimeout(() => ids.forEach((id) => { const tr = $(`#main [data-row][data-id="${CSS.escape(id)}"]`); if (tr) { tr.classList.remove('flash'); void tr.offsetWidth; tr.classList.add('flash'); } }), 60)); }
  function sellMany(ids) {
    const L = ids.map((id) => Game.byId(id)).filter((it) => it && it.t === 'planet' && !Game.slotOf(it.id) && !it.lock);
    if (!L.length) { toast('None of these can be sold (on a slot or account-bound).', 'err'); return; }
    const sum = L.reduce((a, it) => a + Game.steamValue(it) * (1 - RULES.STEAM_FEE), 0);
    confirmBox('Sell on the Steam Market?', `Sell ${L.length === 1 ? '<b>' + esc(rname(L[0])) + '</b>' : '<b>' + L.length + ' planets</b>'} now for <b>${Game.euro(sum)}</b> (after the ${RULES.STEAM_FEE * 100}% fee, simulated).${L.length < ids.length ? '<br><span class="muted">' + (ids.length - L.length) + ' selected stay (on a slot or account-bound).</span>' : ''}`, 'Yes, sell', 'steam', () => {
      let n = 0, v = 0; for (const it of L) { const r = Game.steamSell(it.id); if (r.ok) { n++; v += r.v; } }
      sel().marks.clear(); Sfx.coin(3); toast(n + ' sold for ' + Game.euro(v), 'ok', IC.steam);
    });
  }
  function burnMany(ids) {
    const all = ids.map((id) => Game.byId(id)).filter(Boolean), L = all.filter((it) => !Game.canBurn(it));
    if (!L.length) { toast(all.length === 1 ? Game.canBurn(all[0]) : 'None of these can be burned (on a slot, account-bound, Sun or Black Hole).', 'err'); return; }
    if (L.length === 1) { Flow.openBurn(L[0]); return; }
    const sum = { staub: 0 }; L.forEach((it) => { sum.staub += Game.burnGain(it.rarity, it).staub; });
    confirmBox('Are you sure?', `<b>${L.length} planets</b> will be burned forever. You get <b>${de(sum.staub)} Stardust</b> and a Key chance for each planet. You can still look at them in the Graveyard.${L.length < all.length ? '<br><span class="muted">' + (all.length - L.length) + ' selected stay (on a slot or not burnable).</span>' : ''}`, 'Yes, burn them', 'danger', () => {
      const style = lsGet('planet-alpha-burnstyle', 'supernova');
      let keys = 0; for (const it of L) { const r = Game.burn(it.id, style); if (r.ok) { keys += r.res.key; sum.staub = sum.staub; } }
      sel().marks.clear(); Sfx.burnPop(Math.max(...L.map((x) => RAR.indexOf(x.rarity)))); toast(L.length + ' burned: +' + de(sum.staub) + ' Dust' + (keys ? ', +' + keys + (keys > 1 ? ' Keys!' : ' Key!') : ''), 'gold', IC.fire); if (keys) sum.key = keys;
      flyGain($('#main'), sum);
    });
  }
  function flyTo(it) { if (!it || it.gi == null) { toast('This item has no location in the Galaxy.', 'err'); return; } go('galaxy'); setTimeout(() => { try { GMap.focus(it.gi, 60); } catch (e) {} }, 400); }
  const fmtH = (h) => h >= 1 ? de(h, 1) + ' h' : Math.round(h * 60) + ' min';
  const statCols = (it, lvl) => { const st = pstats(it, lvl); if (!st) return '<td class="n">–</td><td></td>'; return `<td class="n">${de(st.dustH, 1)}</td><td class="nw"><span class="muted small">${st.per > 1 ? st.per + '× ' : ''}${RAR_LABEL[st.chest]} Chest</span></td>`; };
  const chestAvg = (r) => RULES.CRYSTAL_ODDS[r].reduce((a, p, i) => a + p / 100 * RULES.CRYSTAL_VALUE[RAR[i]], 0);
  const oddsFmt = (p) => p >= 1 ? de(p, p % 1 ? 1 : 0) : String(p).replace('.', '.');
  const chestRange = (r) => { const lo = Math.max(1, Math.round(RULES.DUST_H[r] * RULES.CHEST_ROLL[0])), hi = Math.max(1, Math.round(RULES.DUST_H[r] * RULES.CHEST_ROLL[1])); return lo === hi ? String(lo) : lo + '–' + hi; };
  // Werte eines Planeten (Inspektor): nur noch Seltenheit → Staub/h und Truhen-Takt
  function statDl(it, lvl) {
    const st = pstats(it, lvl); if (!st) return '';
    return `<dt>Contents</dt><dd>1 Crystal per chest (≈ ${de(chestAvg(it.rarity), 1)} Dust)</dd>
      <dt>Chest</dt><dd><span class="chipc" style="--rc:${RAR_COLOR[st.chest]}">${IC.chest(RAR_COLOR[st.chest])}${st.per > 1 ? st.per + '× ' : ''}${RAR_LABEL[st.chest]} Chest</span> every ${fmtH(st.chestMin / 60)}</dd>
      <dt>Yield</dt><dd>≈ ${de(st.dustH, 1)} Dust/h${lvl > 1 ? ' <span class="muted small">(Slot Lvl ' + lvl + ')</span>' : ''}</dd>`;
  }

  // ======================================================================
  // Planeten
  // ======================================================================
  const RF = { planets: new Set(), station: new Set() }; let invQ = '';
  function planetList() {
    let L = S().items.filter((x) => x.t === 'planet');
    if (RF.planets.size) L = L.filter((x) => RF.planets.has(x.rarity));
    if (invQ) { const q = invQ.toLowerCase().replace('#', ''); L = L.filter((x) => (rname(x) + ' ' + x.serial + ' ' + x.seed).toLowerCase().includes(q)); }
    const ps = (x) => pstats(x) || {};
    return sorted(L, { rar: (x) => ORD.indexOf(x.rarity) * 1e6 + (1e6 - x.serial), name: (x) => x.serial, dust: (x) => ps(x).dustH || 0, steam: (x) => Game.steamValue(x), job: (x) => Game.slotOf(x.id) ? 1 : 0 }, { k: 'rar', dir: -1 });
  }
  function rfBar(key, base) {
    const all = base.length, cnt = (r) => base.filter((x) => x.rarity === r).length; const rars = ORD.filter((r) => RAR.includes(r) || cnt(r));
    return `<button class="fl ${RF[key].size ? '' : 'on'}" data-act="rfil" data-k="${key}" data-v="">All <span class="c">${all}</span></button>` + rars.map((r) => `<button class="fl ${RF[key].has(r) ? 'on' : ''}" data-act="rfil" data-k="${key}" data-v="${r}"><i style="background:${RAR_COLOR[r]}"></i>${RAR_LABEL[r]} <span class="c">${cnt(r)}</span></button>`).join('');
  }
  // Inventar: oben Items (Key, Fragmente, Splitter) als Kacheln, darunter Planeten als Raster oder Liste
  const ITEMS = ['sig', 'sigT', 'key', 'am', ...CHESTS, ...CRYS];
  const isItem = (id) => typeof id === 'string' && id.slice(0, 2) === 'i:';
  let invView = lsGet('planet-alpha-invview', 'grid');
  const MAT = { sig: 'sigc', sigT: 'sigc sigt', key: 'dmc', am: 'amc' }; CHESTS.forEach((c) => { MAT[c] = 'chc'; }); CRYS.forEach((c) => { MAT[c] = 'chc crc'; });
  function itemTile(k, small, row) {
    const can = k === 'sig' ? 'hasSig' : k === 'sigT' ? 'hasSigTr' : GOODS[k].chest ? 'has:' + k : '';
    return `<div class="tile it ${MAT[k]} ${small ? 'sm' : ''}" ${small && !row ? `data-act="openItem" data-id="i:${k}"` : `data-row data-id="i:${k}"`} style="--rc:${GOODS[k].color}" title="${GOODS[k].label}">
      <span class="ic">${wzOn() ? (k === 'key' ? IC.key : k === 'am' ? IC.amL : gIcon(k)) : gIcon(k)}</span><b class="cnt" data-b="bag:${k}"></b><span class="nm">${(GOODS[k].chest || GOODS[k].crystal) && wzOn() ? `<span class="rw r-${GOODS[k].chest || GOODS[k].crystal}" style="--rwc:${GOODS[k].color}">${GOODS[k].short}</span>` : GOODS[k].short}</span>${can ? `<span class="ready" data-show="${can}">open</span>` : ''}</div>`;
  }
  // 08.12. Nicolas „ordentlicher“: Items als drei kompakte Listen (Karten · Truhen · Kristalle) statt Kachel-Wänden
  function irow(k) {
    const g = GOODS[k], r = g.chest || g.crystal, ic = k === 'key' ? IC.key : k === 'am' ? IC.amL : gIcon(k);
    const nm = r ? `<span class="rw r-${r}" style="--rwc:${g.color}">${RAR_LABEL[r]}</span>` : k === 'sigT' ? 'Trader Card' : g.label;
    const act = k === 'sig' || k === 'sigT' ? `<button class="btn xs" data-act="openSignal" data-k="${k}" data-en="${k === 'sig' ? 'hasSig' : 'hasSigTr'}">Open</button>` : '';
    const sub = k === 'sig' ? '+1 Antimatter' : k === 'sigT' ? 'no Antimatter' : '';
    return `<div class="irow ${k === 'sigT' ? 'trd' : ''}" data-row data-id="i:${k}" data-cls="z|none:${k}" style="--rc:${g.color}" title="${g.label}"><span class="ic">${ic}</span><span class="nm">${nm}${sub ? `<small>${sub}</small>` : ''}</span><b class="cnt" data-b="bag:${k}"></b>${act}</div>`;
  }
  function itemPanels() {
    return `<div class="ipn">
      <div class="ipg"><div class="iph"><span>Cards &amp; currency</span></div>${['sig', 'sigT', 'key', 'am'].map(irow).join('')}</div>
      <div class="ipg"><div class="iph"><span>Chests</span><button class="lk" data-act="openChests" data-k="all" data-en="hasChest">Open all</button></div>${CHESTS.map(irow).join('')}</div>
      <div class="ipg"><div class="iph"><span>Crystals</span><button class="lk" data-act="sellCrystals" data-k="all" data-en="hasCrys">Sell all · <span data-b="crysVal"></span> Dust</button></div>${CRYS.map(irow).join('')}</div>
    </div>`;
  }
  function planetTile(it, opt) {
    opt = opt || {}; const st = pstats(it), so = Game.slotOf(it.id), s = sel(), on = !opt.link && s.marks.has(it.id);
    const tag = so ? `<span class="tg m">${IC.pick}Slot ${S().slots.indexOf(so.slot) + 1}</span>` : it.lock === 'burn' ? '<span class="tg h">Practice</span>' : it.lock === 'start' ? '<span class="tg">bound</span>' : '';
    const life = '';
    return `<div class="tile pt ${on ? 'sel' : ''}" ${opt.link ? `data-act="openItem" data-id="${it.id}"` : `data-row data-id="${it.id}"`} style="--rc:${RAR_COLOR[it.rarity]}" title="${esc(rname(it))}">
      ${opt.link ? '' : `<button class="cb ${on ? 'on' : ''}" data-mark="${it.id}" aria-label="select"></button>`}
      <span class="art">${thumb(it)}</span><span class="nm">${opt.link ? ser(it.serial) : rnameH(it)}</span><span class="meta">${isNew(it) ? '<span class="tg new">NEW</span>' : tag || (st ? '<span class="muted">' + de(st.dustH, 1) + ' Dust/h</span>' : '<span class="muted">Collectible</span>')}</span>${life}</div>`;
  }
  SCREENS.planets = {
    insp: true, rows: () => ITEMS.map((k) => 'i:' + k).concat(planetList().map((x) => x.id)),
    html: () => {
      const base = S().items.filter((x) => x.t === 'planet'), L = planetList(), s = sel();
      const seg = `<div class="seg"><button class="${invView === 'grid' ? 'on' : ''}" data-act="invView" data-v="grid">Grid</button><button class="${invView === 'list' ? 'on' : ''}" data-act="invView" data-v="list">List</button></div>`;
      const planets = !L.length ? `<div class="empty"><b>${base.length ? 'No planet matches the filter' : 'No planets yet'}</b>${base.length ? 'Set the filter to “All”.' : 'Open a Signal Card (key O).'}</div>`
        : invView === 'grid' ? `<div class="tiles">${L.map((it) => planetTile(it)).join('')}</div>`
        : `<table class="tbl inv"><thead><tr><th class="cbx"><button class="cb" data-markall aria-label="select all"></button></th>${th('rar', 'Planet')}${th('dust', 'Dust/h', 'r')}<th>Chest</th>${th('job', 'Status')}${th('steam', 'Steam', 'r')}</tr></thead><tbody>
        ${L.map((it) => { const so = Game.slotOf(it.id); return `<tr data-row data-id="${it.id}">${cbx(it.id, s.marks.has(it.id))}<td>${plCell(it)}</td>${statCols(it, so ? so.slot.lvl : 1)}<td>${jobTag(it)}</td><td class="n">${it.lock ? '<span class="muted">bound</span>' : Game.euro(Game.steamValue(it))}</td></tr>`; }).join('')}</tbody></table>`;
      return `<div class="hd"><h1>Inventory</h1><div class="r"><div class="search">${IC.search}<input class="input" id="invQ" placeholder="Search serial no." value="${esc(invQ)}"></div>${seg}</div></div><div class="tbar">${rfBar('planets', base)}</div>
      <div class="body"><div class="sec"><div class="lab">Items <span class="muted">· stack without limit</span></div>${itemPanels()}</div>
        <div class="sec"><div class="lab">Planets <span class="muted">· ${L.length}</span><span class="sp"></span><button class="lk" data-markall ${invView === 'grid' && L.length ? '' : 'style="visibility:hidden"'}>select all</button></div>${planets}</div></div>`;
    },
    mount: (el) => { const q = $('#invQ', el); if (q) q.oninput = () => { invQ = q.value; const p = q.selectionStart; render(); const q2 = $('#invQ'); q2.focus(); q2.setSelectionRange(p, p); }; Gfx.prioritize(planetList().slice(0, 40).map((it) => it.rarity + ':' + it.seed)); },
    insp: (id) => isItem(id) ? itemInsp(id.slice(2)) : planetInsp(Game.byId(id)),
    viewItem: (id) => isItem(id) ? null : Game.byId(id),
    enter: (id) => { if (isItem(id)) { const b = $('#insp [data-main]'); if (b) b.disabled ? nope(b) : b.click(); return; } const it = Game.byId(id); const so = it && Game.slotOf(id); if (so) go('slots', { cur: so.slot.id }); else if (it) assignMany([id]); },
    keys: { m: (id) => !isItem(id) && assignMany([id]), v: (id) => !isItem(id) && sellMany([id]), b: (id) => !isItem(id) && burnMany([id]), f: (id) => !isItem(id) && flyTo(Game.byId(id)), l: () => ACT.detailSound($('[data-act=detailSound]') || document.createElement('i')), u: (id) => { const so = !isItem(id) && Game.slotOf(id); if (so) unassignUndo(so.slot.id); } },
    bulk: (ids) => {
      ids = ids.filter((id) => !isItem(id));
      const free = ids.filter((id) => !Game.slotOf(id)).length;
      const v = ids.map(Game.byId).filter((it) => it && !Game.slotOf(it.id) && !it.lock).reduce((a, it) => a + Game.steamValue(it) * (1 - RULES.STEAM_FEE), 0);
      return [{ k: 'M', label: 'Place on slots', run: (L) => { assignMany(L); sel().marks.clear(); }, off: !free && 'All selected are already mining.' },
        { k: 'V', label: 'Sell ' + Game.euro(v), run: sellMany, off: !free && 'Remove them from their slots first.' },
        { k: 'B', label: 'Burn', d: 1, run: burnMany, off: !free && 'Remove them from their slots first.' }];
    },
    leave: () => stopDetailSound()
  };
  function planetInsp(it) {
    if (!it) return `<div class="empty"><b>Nothing selected</b>Pick a planet on the left (J/K or click).</div>`;
    const so = Game.slotOf(it.id), star = !RAR.includes(it.rarity), tr = Gfx.traits(it), bw = Game.canBurn(it), g = star ? null : Game.burnGain(it.rarity, it);
    const d = new Date(it.got).toLocaleString('en-US', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    let btns;
    if (so) btns = `<button class="btn primary" data-act="toSlotView" data-id="${it.id}">${kb('Enter')}Go to slot</button><button class="btn" data-key="u" data-act="unassign" data-slot="${so.slot.id}">${kb('U')}Remove</button>`;
    else if (star) btns = `<button class="btn primary" data-key="m" data-act="toSlot" data-id="${it.id}">${kb('M')}Place on a slot</button><button class="btn steam full" data-key="v" data-act="sellOne" data-id="${it.id}">${kb('V')}Sell · ${euroNet(Game.steamValue(it))}</button>`;
    else btns = `${it.lock === 'burn' ? '' : `<button class="btn primary" data-key="m" data-act="toSlot" data-id="${it.id}">${kb('M')}Place on a slot</button>`}${it.lock ? '' : `<button class="btn" data-key="v" data-act="sellOne" data-id="${it.id}">${kb('V')}Sell</button>`}<button class="btn" data-key="f" data-act="flyTo" data-id="${it.id}">${kb('F')}Show in Galaxy</button>
          ${bw ? '' : `<button class="btn x ${it.lock === 'burn' ? 'primary' : ''} full" data-key="b" data-act="burn" data-id="${it.id}">${kb('B')}Burn …</button>`}`;
    return `<div id="dvslot"></div><h2>${rnameH(it)}</h2><div class="sub">seed ${it.seed} · ${it.lock === 'start' ? 'your first planet, bound to your account' : it.lock === 'burn' ? 'Practice Planet, for burning only' : it.bought ? 'from the Steam Market' : 'Steam item'}</div>
      <dl><dt>Rarity</dt><dd>${rr(it.rarity)}</dd>${statDl(it, so ? so.slot.lvl : 1)}<dt>Status</dt><dd>${jobTag(it)}</dd><dt>Traits</dt><dd><span class="traits">${tr.length ? tr.map((t) => `<span class="chip ${t[0] === '✦' ? 'hot' : ''}">${t}</span>`).join('') : '<span class="chip">plain</span>'}</span></dd>
        ${star ? '<dt>Type</dt><dd>Bonus drop, collectible, cannot be burned</dd>' : `<dt>Burn reward</dt><dd>${bw ? '<span class="muted">' + esc(bw) + '</span>' : `<span class="loot"><span class="chip">${IC.staub}${de(g.staub)}</span>${g.keyP ? `<span class="chip">${IC.key}${de(g.keyP, 1)} %</span>` : ''}</span>`}</dd>`}
        <dt>Found</dt><dd>${d}</dd><dt>In circulation</dt><dd data-bh="supplyA:${it.id}"></dd><dt>Burned</dt><dd data-b="supplyB:${it.id}"></dd>
        <dt>Steam (after fee)</dt><dd>${it.lock ? 'not tradable' : euroNet(Game.steamValue(it))}</dd></dl>
      <div class="btns">${btns}<button class="btn ghost full" data-key="l" data-act="detailSound">${kb('L')}${IC.sound} Planet sound</button></div>`;
  }
  // Planet groß ansehen (Nicolas 06.12.: es gab nirgends einen Knopf dafür): Vollbild, ziehen = drehen, Mausrad = zoomen, ◀ ▶ blättern
  let pv = null;
  function viewBig(it, list) {
    if (!it || it.t !== 'planet') return;
    const L = list || S().items.filter((x) => x.t === 'planet'); let i = Math.max(0, L.findIndex((x) => x.id === it.id));
    if (pv) pv.close(true);
    const o = document.createElement('div'); o.className = 'pview';
    o.innerHTML = `<div class="pv-stage"><div class="pv-hint">Drag to rotate · scroll to zoom</div></div><aside class="pv-side"><div class="pv-info"></div><div class="pv-nav"><button class="btn" data-pv="prev">${kb('◀')}Back</button><span class="pv-n"></span><button class="btn" data-pv="next">Next${kb('▶')}</button></div><button class="btn ghost full" data-pv="snd">${kb('L')}${IC.sound} Sound</button><button class="btn primary full" data-pv="close">${kb('Esc')}Close</button></aside>`;
    document.body.append(o);
    const stage = $('.pv-stage', o), v = new Gfx.Viewer(stage, { dist: 0.8, spin: true, y: 0.12 });
    const show = () => { const x = L[i]; const so = Game.slotOf(x.id), tr = Gfx.traits(x);
      $('.pv-info', o).innerHTML = `<div class="lab">${rr(x.rarity)}</div><h2>${rnameH(x)}</h2><div class="sub">${x.dead ? 'Burned · ' + grvDate(x) : 'seed ' + x.seed + (so ? ' · on Slot ' + (S().slots.indexOf(so.slot) + 1) : '')}</div><dl>${x.dead ? `<dt>Yield</dt><dd>+${de(x.staub)} Dust${x.key ? ' · +1 Key' : ''}</dd><dt>Seed</dt><dd>${x.seed}</dd>` : statDl(x, so ? so.slot.lvl : 1)}<dt>Traits</dt><dd><span class="traits">${tr.length ? tr.map((t) => `<span class="chip ${t[0] === '✦' ? 'hot' : ''}">${t}</span>`).join('') : '<span class="chip">plain</span>'}</span></dd></dl>`;
      $('.pv-n', o).textContent = (i + 1) + ' / ' + L.length; o.style.setProperty('--rc', RAR_COLOR[x.rarity] || '#888');
      v.o.dist = 0.8; v.d = null; v.set(x); if (snd) { stopSnd(); playSnd(); } };
    let snd = null; const stopSnd = () => { if (snd) { try { snd.stop(0.4); } catch (e) {} snd = null; } };
    const playSnd = async () => { try { snd = Gfx.snd.createPlayer(); const P = Gfx.snd.soundParams(Gfx.planetJson(L[i])); P.volume = Sfx.muted ? 0 : 0.45; await snd.start(P); } catch (e) {} };
    const step = (d) => { if (L.length < 2) return; i = (i + d + L.length) % L.length; Sfx.tab(); show(); };
    const close = (quiet) => { stopSnd(); removeEventListener('keydown', key, true); o.classList.add('out'); setTimeout(() => { v.dispose(); o.remove(); }, quiet ? 0 : 160); pv = null; if (!quiet) Sfx.close(); };
    const key = (e) => { const k = e.key; if (k === 'Escape' || k === 'Enter' || k === 'e' || k === 'E') close(); else if (k === 'ArrowLeft' || k === 'ArrowUp') step(-1); else if (k === 'ArrowRight' || k === 'ArrowDown') step(1); else if (k === 'l' || k === 'L') o.querySelector('[data-pv=snd]').click(); else return; e.preventDefault(); e.stopPropagation(); };
    addEventListener('keydown', key, true);
    stage.addEventListener('wheel', (e) => { e.preventDefault(); v.o.dist = Math.max(0.42, Math.min(1.8, v.o.dist * (e.deltaY > 0 ? 1.1 : 0.9))); v.d = null; }, { passive: false });
    o.addEventListener('click', (e) => { const b = e.target.closest('[data-pv]'); if (!b) { if (e.target === o) close(); return; } const a = b.dataset.pv; if (a === 'close') close(); else if (a === 'prev') step(-1); else if (a === 'next') step(1); else if (a === 'snd') { if (snd) { stopSnd(); b.classList.remove('on'); } else { playSnd(); b.classList.add('on'); } } });
    pv = { close }; stopDetailSound(); show(); Sfx.open();
  }
  let detailSound = null;
  function stopDetailSound() { if (detailSound) { try { detailSound.stop(0.5); } catch (e) {} detailSound = null; } }

  // ======================================================================
  // Verlauf: alle gefundenen Planeten (auch verbrannte), einmal an einer Stelle
  // ======================================================================
  function historyList() {
    const L = S().items.filter((x) => x.t === 'planet').map((it) => ({ id: it.id, it, at: it.got, st: Game.slotOf(it.id) ? 'mining' : 'in inventory' }));
    S().graves.forEach((g, i) => L.push({ id: 'g:' + i, g, at: g.gotAt || g.at, st: 'burned' }));
    return L.sort((a, b) => b.at - a.at);
  }
  SCREENS.history = {
    insp: true, rows: () => historyList().map((x) => x.id),
    html: () => { const L = historyList();
      return `<div class="hd"><h1>History</h1><span class="muted small">Every planet you have ever found · ${L.length}</span></div>
      <div class="body">${L.length ? `<table class="tbl hist"><thead><tr><th>Planet</th><th>Rarity</th><th>Found</th><th>Status</th></tr></thead><tbody>
        ${L.map((x) => x.it ? `<tr data-row data-id="${x.id}"><td>${plCell(x.it)}</td><td>${rr(x.it.rarity)}</td><td class="muted small">${new Date(x.at).toLocaleString('en-US', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td><td>${jobTag(x.it)}</td></tr>`
          : `<tr data-row data-id="${x.id}" class="dim"><td><div class="pl"><span class="pic">${Gfx.thumbImg(x.g)}</span>${RAR_LABEL[x.g.rarity]} ${ser(x.g.serial)}</div></td><td>${rr(x.g.rarity)}</td><td class="muted small">${new Date(x.at).toLocaleString('en-US', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td><td><span class="job x">burned</span></td></tr>`).join('')}</tbody></table>`
        : '<div class="empty"><b>Nothing found yet</b>Open a Signal Card in your inventory.</div>'}</div>`; },
    insp: (id) => { if (String(id).slice(0, 2) === 'g:') { const g = S().graves[+id.slice(2)]; return g ? `<h2>${RAR_LABEL[g.rarity]} ${ser(g.serial)}</h2><div class="sub">burned on ${new Date(g.at).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' })}</div><div class="btns"><button class="btn primary wide" data-act="grvView" data-id="${g.id}">${kb('E')}View planet</button></div>` : ''; } return planetInsp(Game.byId(id)); },
    viewItem: (id) => Game.byId(id),
    enter: (id) => { const it = Game.byId(id); if (it) go('planets', { cur: id }); }
  };

  // ======================================================================
  // Plätze: Karten. Level gehört zum PLATZ (mehr Truhen pro Stunde für jeden Planeten darauf).
  // ======================================================================
  const lvlPips = (n) => `<span class="tpips" title="Slot level ${n} of ${RULES.SLOT_LVL_MAX}">${Array.from({ length: RULES.SLOT_LVL_MAX - 1 }, (_, i) => `<i class="${i < n - 1 ? 'on' : ''}"></i>`).join('')}</span>`;
  const chestRow = (sid, it) => { const c = wzOn() ? 'currentColor' : RAR_COLOR[it.rarity]; return `<span class="chrow" style="--rc:${RAR_COLOR[it.rarity]}">${Array.from({ length: RULES.CHEST_CAP }, (_, i) => `<i data-cls="on|chestOn:${sid}:${i}" style="--i:${i}">${IC.chest(c)}</i>`).join('')}</span>`; };
  B.chestOn = (a) => { const [sid, i] = a.split(':'); return Game.store(slot(sid)).chests > +i; };
  function slotCard(s, i, link) {
    const it = s.pid && Game.byId(s.pid), st = it && pstats(it, s.lvl), on = link ? `data-act="openSlot" data-slot="${s.id}"` : `data-row data-id="${s.id}"`;
    const head = `<div class="sh"><b>Slot ${i + 1}</b><span class="sp"></span><span class="lvl${s.lvl >= RULES.SLOT_LVL_MAX ? ' max' : ''}">Lvl ${s.lvl}</span>${lvlPips(s.lvl)}</div>`;
    if (!it) return `<div class="scard free" ${on}>${head}<div class="fr">${IC.plus}<b>Empty</b><span>Place a planet here. It drops a chest every hour.</span></div><button class="btn primary wide" data-act="pickFor" data-slot="${s.id}">Place planet</button></div>`;
    return `<div class="scard" ${on} style="--rc:${RAR_COLOR[it.rarity]}" data-cls="full|mineFull:${s.id}">${head}
      <div class="who"><span class="art">${thumb(it)}</span><span class="nm"><b>${rnameH(it)}</b><span class="muted small pr">${de(st.dustH, 1)} Dust/h${wzOn() ? '' : ' · ' + RAR_LABEL[it.rarity] + ' Chests'}</span></span></div>
      <div class="lag"><div class="row"><span class="lab">Chests</span><span class="sp"></span><span class="small" data-b="mineAmt:${s.id}"></span></div>${chestRow(s.id, it)}<span class="meter thin"><i data-p="nextP:${s.id}"></i></span><div class="muted small st" data-b="mineDust:${s.id}"></div></div>
      <button class="btn gold wide" data-act="collect" data-slot="${s.id}" data-en="canCollect:${s.id}">Collect <span class="muted" data-b="mineDustS:${s.id}"></span></button></div>`;
  }
  function lockCard(link) {
    const n = Game.nextSlotN(); if (n > RULES.SLOT_CAP) return '';
    return `<div class="scard lock" ${link ? 'data-go="slots"' : 'data-row data-id="lock"'}><div class="sh"><b>Slot ${n}</b><span class="sp"></span>${IC.lock}</div><div class="fr">${wzOn() ? IC.key : IC.key}<b>Locked</b><span data-b="unlockTxt"></span></div><button class="btn gold wide" data-act="unlock" data-en="canUnlock">Unlock</button></div>`;
  }
  SCREENS.slots = {
    insp: true, rows: () => S().slots.map((x) => x.id).concat(Game.nextSlotN() <= RULES.SLOT_CAP ? ['lock'] : []),
    html: () => `<div class="hd"><h1>Slots</h1><span class="muted small">in use <b data-b="slotsUsed"></b> · max ${RULES.SLOT_CAP}</span><div class="r"><span class="muted small" data-b="mineTotal"></span><button class="btn gold" data-act="collectAll" data-en="anyCollect">${kb('A')}Collect all</button></div></div>
      <div class="body"><div class="scards">${S().slots.map((x, i) => slotCard(x, i)).join('')}${lockCard()}</div>
      <p class="note pad">Each planet drops one chest of its rarity per hour, a Sun ${RULES.STAR_CHESTS.sun} and a Black Hole ${RULES.STAR_CHESTS.blackhole} Mythic chests. At ${RULES.CHEST_CAP} chests the slot pauses until you collect. The level belongs to the <b>slot</b>: level 1 gives a chest every ${slotMin(1)} min, level ${RULES.SLOT_LVL_MAX} every ${slotMin(RULES.SLOT_LVL_MAX)} min (2 per hour).</p></div>`,
    insp: (id) => id === 'lock' ? lockInsp() : slotInsp(id),
    viewItem: (id) => { const s = slot(id); return s.pid ? Game.byId(s.pid) : null; },
    enter: (id) => { const b = $('#insp [data-main]'); if (b) { b.disabled ? nope(b) : b.click(); return; } if (slot(id).pid) runAction('collect', { slot: id }); },
    keys: { c: (id) => runAction('collect', { slot: id }), g: (id) => runAction('slotUp', { slot: id }), u: (id) => { if (slot(id).pid) unassignUndo(id); } }
  };
  function lockInsp() {
    const n = Game.nextSlotN();
    return `<div class="lab">Next slot</div><h2>Slot ${n}</h2><div class="sub">yours forever · up to ${RULES.SLOT_CAP} slots</div>
      <dl><dt>Cost</dt><dd>1 Key</dd><dt>You have</dt><dd><b data-b="bag:key"></b> Keys</dd>${S().keyB ? '<dt>Of these</dt><dd>' + S().keyB + ' account-bound</dd>' : ''}</dl>
      <button class="btn gold wide" data-main data-act="unlock" data-en="canUnlock">${kb('Enter')}${IC.key}Unlock</button>
      <p class="note">Every slot costs exactly 1 Key. You find Keys when opening Signal Cards (currently <b data-b="keyChance"></b>) and when burning planets, or you can buy them on the Steam Market.</p>`;
  }
  function candTable(sid) {
    const items = S().items.filter(placeable).sort((a, b) => ORD.indexOf(b.rarity) - ORD.indexOf(a.rarity));
    if (!items.length) return `<p class="note">No free planet. Open a Signal Card in your inventory or buy one on the Steam Market.</p>`;
    return `<table class="tbl cand"><tbody>${items.slice(0, 12).map((it, i) => { const st = pstats(it); return `<tr><td>${plCell(it, '≈ ' + de(st.dustH, 1) + ' Dust/h')}</td><td class="r"><button class="btn sm ${i === 0 ? 'primary' : ''}" ${i === 0 ? 'data-main' : ''} data-act="assignTo" data-slot="${sid}" data-id="${it.id}">${i === 0 ? kb('Enter') : ''}Place</button></td></tr>`; }).join('')}</tbody></table>`;
  }
  function slotInsp(sid) {
    const s = slot(sid); if (!s.id) return ''; const nr = S().slots.indexOf(s) + 1, max = s.lvl >= RULES.SLOT_LVL_MAX;
    const up = `<div class="upg"><div class="lvh"><span class="lvt">Slot level</span><span class="lvn"><b>${s.lvl}</b> / ${RULES.SLOT_LVL_MAX}</span></div><div class="lvbar" role="meter" aria-valuemin="1" aria-valuemax="${RULES.SLOT_LVL_MAX}" aria-valuenow="${s.lvl}">${Array.from({ length: RULES.SLOT_LVL_MAX }, (_, i) => `<i class="${i < s.lvl ? 'on' : ''}"></i>`).join('')}</div>
      <p class="note" style="margin:6px 0 8px">Belongs to <b>Slot ${nr}</b>, not to the planet. Now 1 chest every <b>${slotMin(s.lvl)} min</b>${max ? '.' : ', at level ' + (s.lvl + 1) + ' every ' + slotMin(s.lvl + 1) + ' min.'}</p>
      <button class="btn wide" data-key="g" data-act="slotUp" data-slot="${sid}" data-en="canTempo:${sid}">${kb('G')}${IC.bolt}${max ? 'Max level reached' : 'Upgrade to level ' + (s.lvl + 1) + ' · <span data-b="tempoCost:' + sid + '"></span> Dust'}</button></div>`;
    const it = s.pid && Game.byId(s.pid);
    if (!it) return `<div class="lab">Slot ${nr}</div><h2>Empty slot</h2><div class="sub">Pick a planet to place</div>${candTable(sid)}${up}`;
    return `<div id="dvslot"></div><h2>${rnameH(it)}</h2><div class="sub">on Slot ${nr}</div>
      ${chestRow(sid, it)}<div class="meter" style="height:6px;margin:6px 0;--c:#c9b8ff"><i data-p="nextP:${sid}"></i></div>
      <dl><dt>Chests</dt><dd data-b="mineAmt:${sid}"></dd><dt>Ready</dt><dd data-b="mineDust:${sid}"></dd><dt>Status</dt><dd data-b="mineLeft:${sid}"></dd></dl>
      <div class="btns"><button class="btn gold" data-main data-key="c" data-act="collect" data-slot="${sid}" data-en="canCollect:${sid}">${kb('C')}Collect</button><button class="btn" data-key="u" data-act="unassign" data-slot="${sid}">${kb('U')}Remove</button></div>
      ${up}<hr><div class="lab">Planet</div><dl>${statDl(it, s.lvl)}</dl><button class="btn ghost wide" data-act="openItem" data-id="${it.id}">Planet in inventory ${IC.arrowR}</button>`;
  }

  // ======================================================================
  // Item-Details (Signal-Karte, Schlüssel, Truhen)
  // ======================================================================
  function itemInsp(k) {
    const g = GOODS[k]; if (!g) return '';
    if (k === 'sigT') return `<div class="img"><div class="sigcard-big trd"><span class="sc-in">${IC.signal}</span><span class="sc-t">SIGNAL CARD</span><span class="sc-tr">TRADER</span><span class="sc-n">×<b data-b="bag:sigT"></b></span></div></div><h2>Trader Signal Card</h2><div class="sub">In-game item · stack <b data-b="bag:sigT"></b> · <b>no Antimatter</b></div>
      <div class="btns"><button class="btn primary full lg" data-main data-act="openSignal" data-k="sigT" data-en="hasSigTr">${kb('Enter')}Open Trader Signal Card</button><button class="btn ghost full" data-act="buyCard" data-en="canCard">Trade ${RULES.AM_CARD} Antimatter for 1 more</button></div>
      <dl><dt>Contains</dt><dd>exactly 1 planet, same odds as a normal Signal Card</dd><dt>Key chance</dt><dd data-b="keyChance"></dd><dt>Antimatter</dt><dd>none · only cards from drops give Antimatter</dd><dt>Comes from</dt><dd>the Trader · ${RULES.AM_CARD} Antimatter each</dd></dl>
      <p class="note">The silver frame marks cards you bought from the Trader. They work like normal Signal Cards, but opening them never gives Antimatter, so Antimatter can't be farmed in a loop.</p>`;
    if (k === 'sig') return `<div class="img"><div class="sigcard-big"><span class="sc-in">${IC.signal}</span><span class="sc-t">SIGNAL CARD</span><span class="sc-n">×<b data-b="bag:sig"></b></span></div></div><h2>Signal Card</h2><div class="sub">In-game item · stack <b data-b="bag:sig"></b> · gives 1 Antimatter</div>
      <div class="btns"><button class="btn primary full lg" data-main data-act="openSignal" data-k="sig" data-en="hasSig">${kb('Enter')}Open Signal Card</button></div>
      <div class="lab" style="margin-top:16px">What's inside</div><div class="odds">${RAR.slice().reverse().map((r) => `<div>${rr(r)}<span class="meter" style="--c:${RAR_COLOR[r]};--p:${Math.max(0.02, Math.sqrt(RULES.ODDS[r] / 0.65))}"><i></i></span><span>${de(RULES.ODDS[r] * 100, r === 'mythic' || r === 'legendary' ? 1 : 0)} %</span></div>`).join('')}
        <div><span class="kname">Key</span><span class="meter" style="--c:#ff5a5a;--p:${Math.max(0.02, Math.sqrt(Game.pot().sig / 100 / 0.65))}"><i></i></span><span data-b="keyChance"></span></div></div>
      <p class="note">Every card becomes exactly one planet, plus a chance at a Key. That chance drops when many Keys are in circulation and rises when there are few (now: <span data-b="potTxt"></span>). New cards arrive every hour while you're online.</p>`;
    if (g.chest) { const r = g.chest, o = RULES.CRYSTAL_ODDS[r], mx = Math.max(...o);
      return `<div class="img"><div class="chestbig" style="--rc:${g.color}">${IC.chest(g.color)}<span class="sc-n">×<b data-b="bag:${k}"></b></span></div></div><h2>${g.label}</h2><div class="sub">In-game item · Stack <b data-b="bag:${k}"></b></div>
      <div class="btns"><button class="btn gold" data-main data-act="openChests" data-k="${k}" data-n="1" data-en="has:${k}">${kb('Enter')}Open 1</button><button class="btn" data-act="openChests" data-k="${k}" data-n="all" data-en="has:${k}">Open all</button><button class="btn ghost full" data-act="openChests" data-k="all" data-en="hasChest">Open all Chests of every kind</button></div>
      <div class="lab" style="margin-top:16px">Contains 1 Crystal</div><div class="odds">${RAR.slice().reverse().map((x) => { const p = o[RAR.indexOf(x)]; return `<div>${rr(x)}<span class="meter" style="--c:${RAR_COLOR[x]};--p:${p ? Math.max(0.02, Math.sqrt(p / mx)) : 0}"><i></i></span><span>${p ? oddsFmt(p) + ' %' : '–'}</span></div>`; }).join('')}</div>
      <dl><dt>Average</dt><dd>≈ ${de(chestAvg(r), 1)} Dust</dd><dt>Comes from</dt><dd>${RAR_LABEL[r]} planets on a slot</dd></dl>`; }
    if (g.crystal) { const r = g.crystal, v = RULES.CRYSTAL_VALUE[r];
      return `<div class="img"><div class="chestbig crb" style="--rc:${g.color}">${IC.crystal(g.color)}<span class="sc-n">×<b data-b="bag:${k}"></b></span></div></div><h2><span class="rw r-${r}" style="--rwc:${g.color}">${g.label}</span></h2><div class="sub">In-game item · not tradable · Stack <b data-b="bag:${k}"></b></div>
      <div class="btns"><button class="btn gold" data-main data-act="sellCrystals" data-k="${k}" data-n="1" data-en="has:${k}">${kb('Enter')}Sell 1 · ${de(v)} Dust</button><button class="btn" data-act="sellCrystals" data-k="${k}" data-n="all" data-en="has:${k}">Sell all</button><button class="btn ghost full" data-act="sellCrystals" data-k="all" data-en="hasCrys">Sell all crystals · <span data-b="crysVal"></span> Dust</button></div>
      <dl><dt>Trader pays</dt><dd>${de(v)} Dust each</dd><dt>Comes from</dt><dd>Chests · the rarer the chest, the better the odds</dd></dl>
      <p class="note">Crystals stay in your inventory until you sell them. Nothing is converted automatically.</p>`; }
    if (k === 'am') return `<div class="img"><div class="chestbig amb" style="--rc:${g.color}">${IC.am}<span class="sc-n">×<b data-b="bag:am"></b></span></div></div><h2>Antimatter</h2><div class="sub">In-game currency · Stack <b data-b="bag:am"></b></div>
      <dl><dt>How to get it</dt><dd>exactly 1 with every planet drop, whatever the rarity</dd><dt>Collected</dt><dd><b data-b="amTotal"></b> in total</dd><dt>Trader</dt><dd>${RULES.AM_CARD} Antimatter = 1 Signal Card</dd></dl>
      <div class="btns"><button class="btn gold full" data-main data-act="buyCard" data-en="canCard">${kb('Enter')}Trade ${RULES.AM_CARD} Antimatter for 1 Signal Card</button></div>
      <p class="note">Antimatter only comes from drops, never from Chests, burning or the market. Signal Cards from the Trader give no Antimatter when you open them.</p>`;
    return `<div class="img"><div class="sigcard-big dm"><span class="sc-in">${gIcon(k)}</span><span class="sc-t">Key</span><span class="sc-n">×<b data-b="bag:${k}"></b></span></div></div><h2>Key</h2><div class="sub">Steam item · tradable · Stack <b data-b="bag:${k}"></b></div>
      <dl><dt>Used for</dt><dd>1 Key = 1 new slot</dd><dt>Account-bound</dt><dd data-b="keyBTxt"></dd><dt>Slots</dt><dd><span data-b="slotsUsed"></span> in use · max ${RULES.SLOT_CAP}</dd><dt>Chance per Signal</dt><dd data-b="keyChance"></dd><dt>In circulation</dt><dd data-b="potTxt"></dd><dt>Steam (estimate)</dt><dd>${euroNet(RULES.STEAM_PRICE.key)} after fee</dd></dl>
      <div class="btns"><button class="btn gold" data-main data-act="unlock" data-en="canUnlock">${kb('Enter')}Unlock slot</button><button class="btn steam" data-act="steamSellKey" data-en="keyFree">Sell 1 on Steam</button></div>
      <p class="note">You find Keys when opening Signal Cards and when burning planets. The more Keys are in circulation overall, the rarer new ones become, so they keep their value.</p>`;
  }

  // ======================================================================
  // Übersicht: Startseite mit Signal, Plätzen, Items
  // ======================================================================
  SCREENS.home = {
    html: () => `<div class="hd"><h1>Overview</h1><span class="muted small" data-b="mineRate"></span></div>
      <div class="body home">
        <div class="hero" data-cls="has|hasPost"><span class="ring">${IC.sigcard}</span>
          <div class="ht"><div class="lab">Signal Cards</div><div class="big"><span data-show="hasPost"><span data-b="post"></span><small data-b="postWord"></small></span><span data-show="noPost"><small>Next in</small> <span data-b="dropLeft"></span></span></div>
            <div class="nx"><span class="meter"><i data-p="dropP"></i></span><span class="muted small">every hour · online only · Key chance <b data-b="keyChance"></b></span></div></div>
          <div class="ha"><button class="btn primary lg" data-act="heroMain" data-en="heroCan"><span data-b="heroTxt"></span></button><button class="btn sm gold" data-act="openChests" data-k="all" data-en="hasChest">${IC.chest('currentColor')}Open Chests · <span data-b="chestN"></span></button></div></div>
        <div class="sec"><div class="lab">Slots <span class="muted">· <span data-b="slotsUsed"></span> in use · <span data-b="mineTotal"></span></span><span class="sp"></span><button class="btn gold sm" data-act="collectAll" data-en="anyCollect">${kb('A')}Collect all</button></div>
          <div class="scards">${S().slots.map((x, i) => slotCard(x, i)).join('')}${lockCard()}</div></div>
        <div class="sec"><div class="lab">Items<span class="sp"></span><button class="lk" data-go="planets">Inventory ${IC.arrowR}</button></div>${itemPanels()}</div>
      </div>`,
    enter: (id) => { if (id && isItem(id)) return SCREENS.planets.enter ? SCREENS.planets.enter(id) : null; if (id && id !== 'lock' && Game.slotById(id) && Game.slotById(id).pid) return runAction('collect', { slot: id }); runAction(S().post > 0 ? 'claim' : 'openSignal'); },
    // Nicolas 05.12. 21:35: Klick auf Platz/Item bleibt in der Übersicht, Details rechts im Inspektor
    rows: () => S().slots.map((x) => x.id).concat(Game.nextSlotN() <= RULES.SLOT_CAP ? ['lock'] : []).concat(ITEMS.map((k) => 'i:' + k)),
    insp: (id) => !id ? '<div class="empty"><b>Select a slot or item</b>Details and actions appear here.</div>' : isItem(id) ? SCREENS.planets.insp(id) : id === 'lock' ? lockInsp() : Game.slotById(id) ? slotInsp(id) : '',
    viewItem: (id) => { if (!id || isItem(id) || id === 'lock' || !Game.slotById(id)) return null; const s = slot(id); return s.pid ? Game.byId(s.pid) : null; },
    keys: { c: (id) => { if (id && Game.slotById(id)) runAction('collect', { slot: id }); }, g: (id) => { if (id && Game.slotById(id)) runAction('slotUp', { slot: id }); } }
  };
  // ======================================================================
  // Steam-Markt
  // ======================================================================
  let sTab = 'buy';
  const listingTitle = (x) => x.kind === 'planet' ? RAR_LABEL[x.rarity] + ' ' + ser(x.serial) : GOODS[x.kind].label;
  const listingArt = (x) => x.kind === 'planet' ? Gfx.thumbImg(x) : gIcon(x.kind);
  const listingSub = (x) => x.kind === 'planet' ? '≈ ' + de(pstats(x).dustH, 1) + ' Dust/h' : x.stock + ' listings';
  const mySellables = () => S().items.filter((x) => x.t === 'planet' && !Game.slotOf(x.id) && !x.lock);
  // Filter für Kaufen: Text, Art, Seltenheit, Rang, Zustand, Mindestwerte, Preisgrenze, Leistbar
  const MF = (() => { let o = {}; try { o = JSON.parse(lsGet('planet-alpha-mf3', '{}')) || {}; } catch (e) {} return { q: '', rar: new Set(o.rar || []), rank: new Set(), st: 'all', kind: o.kind || 'all', dust: '', life: '', pmax: o.pmax || '', afford: !!o.afford, live: !!o.live }; })();
  const mfSave = () => lsSet('planet-alpha-mf3', JSON.stringify({ rar: [...MF.rar], kind: MF.kind, pmax: MF.pmax, afford: MF.afford, live: MF.live }));
  const mfActive = () => MF.q || MF.rar.size || MF.kind !== 'all' || MF.pmax || MF.afford;
  const num = (v) => parseFloat(String(v).replace(',', '.'));
  let mktPend = 0;
  function mktMatch(x) {
    if (MF.kind !== 'all' && x.kind !== MF.kind) return false;
    if (MF.afford && x.price > S().wallet + 1e-9) return false;
    if (MF.pmax && x.price > num(MF.pmax)) return false;
    if (x.kind !== 'planet') return !(MF.rar.size || (MF.q && !'key keys'.includes(MF.q.toLowerCase())));
    if (MF.rar.size && !MF.rar.has(x.rarity)) return false;
    if (MF.q) { const q = MF.q.toLowerCase().replace('#', '').trim(); if (q && !(RAR_LABEL[x.rarity] + ' ' + ser(x.serial) + ' ' + x.serial).toLowerCase().includes(q)) return false; }
    return true;
  }
  function mktList() {
    const L = (S().steam ? S().steam.list : []).filter(mktMatch), ps = (x) => x.kind === 'planet' ? pstats(x) : null;
    return sorted(L, { new: (x) => x.kind === 'key' ? 9e15 : x.at, price: (x) => x.price, dust: (x) => ps(x) ? ps(x).dustH : -1, rar: (x) => x.rarity ? ORD.indexOf(x.rarity) : -1,
      ratio: (x) => ps(x) && ps(x).dustH > 0 ? -x.price / ps(x).dustH : -9e9 }, { k: 'new', dir: -1 });
  }
  const ago = (t) => { const m = Math.max(0, (Game.now() - t) / 60e3); return m < 1 ? 'just now' : m < 60 ? Math.floor(m) + ' min ago' : Math.floor(m / 60) + ' h ago'; };
  function mktRow(x, fresh) {
    const st = x.kind === 'planet' ? pstats(x) : null;
    return `<tr data-row data-id="${x.id}" class="${fresh ? 'livein' : ''}"><td><div class="pl"><span class="pic">${listingArt(x)}</span><span class="nm">${esc(listingTitle(x))}${fresh ? ' <span class="job new">NEW</span>' : ''}${x.kind === 'key' ? `<span class="sub">${x.stock} listings</span>` : ''}</span></div></td><td>${x.rarity ? rr(x.rarity) : '<span class="kname">Key</span>'}</td>
      <td class="n">${st ? de(st.dustH, 1) : '–'}</td>
      <td class="muted small nw">${x.kind === 'key' ? 'always' : ago(x.at)}</td><td class="n"><b>${Game.euro(x.price)}</b></td><td class="r"><button class="btn sm steam" data-act="steamBuy" data-id="${x.id}" data-en="canSteam:${x.id}">Buy</button></td></tr>`;
  }
  function mktFilters() {
    const P = (S().steam ? S().steam.list : []).filter((x) => x.kind === 'planet'), so = SORT.smarket || {};
    const chip = (k, v, label, on, extra) => `<button class="fl ${on ? 'on' : ''}" data-act="mf" data-k="${k}" data-v="${v}">${extra || ''}${label}</button>`;
    const fld = (k, ph, unit) => `<label class="mfi"><span>${ph}</span><input class="input" data-mf="${k}" inputmode="decimal" value="${esc(MF[k])}" placeholder="–">${unit ? `<em>${unit}</em>` : ''}</label>`;
    const sv = so.k === 'price' && so.dir > 0 ? 'cheap' : so.k === 'ratio' ? 'ratio' : so.k === 'dust' ? 'dust' : so.k === 'price' ? 'dear' : 'new';
    const opt = (v, l) => `<option value="${v}" ${sv === v ? 'selected' : ''}>${l}</option>`;
    return `<div class="mfbar">
      <div class="mfrow"><span class="mfl">Type</span>${chip('kind', 'all', 'All', MF.kind === 'all')}${chip('kind', 'planet', 'Planets', MF.kind === 'planet')}${chip('kind', 'key', 'Keys', MF.kind === 'key')}
        <span class="sp"></span>${mfActive() ? '<button class="lk" data-act="mfReset">Reset</button>' : ''}${chip('afford', '1', 'Affordable only', MF.afford)}</div>
      <div class="mfrow"><span class="mfl">Rarity</span>${RAR.map((r) => chip('rar', r, RAR_LABEL[r] + ` <span class="c">${P.filter((x) => x.rarity === r).length}</span>`, MF.rar.has(r), `<i style="background:${RAR_COLOR[r]}"></i>`)).join('')}
        <span class="sp"></span><label class="mfi sel"><span>Sort</span><select class="input" id="mfSortSel">${opt('new', 'Newest')}${opt('cheap', 'Cheapest')}${opt('dear', 'Most expensive')}${opt('ratio', 'Best value')}${opt('dust', 'Most Dust/h')}</select></label></div>
      <div class="mfrow">${fld('pmax', 'Max price', '€')}</div></div>`;
  }
  SCREENS.smarket = {
    insp: true,
    rows: () => sTab === 'buy' ? mktList().map((x) => x.id) : ['key'].concat(mySellables().map((x) => x.id)),
    html: () => { const L = S().steam ? S().steam.list : [], s = sel();
      const seg = `<div class="seg"><button class="${sTab === 'buy' ? 'on' : ''}" data-act="sTab" data-v="buy">Buy</button><button class="${sTab === 'sell' ? 'on' : ''}" data-act="sTab" data-v="sell">Sell</button></div>`;
      const head = `<div class="hd"><h1>Steam Market</h1>${seg}<span class="sim">simulated</span><div class="r"><b data-b="wallet" style="color:var(--ink)"></b></div></div>`;
      if (sTab === 'buy') { const M = mktList(); mktPend = 0;
        return head.replace('<div class="r">', `<div class="search">${IC.search}<input class="input" data-mf="q" placeholder="Serial no., rarity …" value="${esc(MF.q)}"></div><button class="livet ${MF.live ? 'on' : ''}" data-act="mfLive" title="On: new listings appear in the list right away. Off: the list stays still and a button at the top counts new ones.">${MF.live ? '<i class="dot"></i>Live on' : '<i class="dot"></i>Live off'}</button><div class="r">`) + mktFilters()
          + `<div class="body"><div class="pendwrap"><button class="pend" id="mktPend" data-act="mfShow" hidden></button></div><table class="tbl mkt" id="mktT"><thead><tr>${th('rar', 'Listing')}<th>Rarity</th>${th('dust', 'Dust/h', 'r')}${th('new', 'Listed')}${th('price', 'Price', 'r')}<th></th></tr></thead><tbody>
        ${M.map((x) => mktRow(x)).join('') || '<tr class="dim"><td colspan="6">No listings match your filters.</td></tr>'}</tbody></table><p class="note pad"><b id="mktN">${M.length}</b> results. Prices are estimates (base price per rarity). The market is simulated: every few seconds a listing is added and others get bought.</p></div>`; }
      const mine = mySellables();
      return head + `<div class="body"><table class="tbl sell"><thead><tr><th class="cbx"><button class="cb" data-markall></button></th><th>Item</th><th>Rarity</th><th class="r">Proceeds (after ${RULES.STEAM_FEE * 100} % fee)</th><th></th></tr></thead><tbody>
        <tr data-row data-id="key"><td></td><td><div class="pl"><span class="pic">${gIcon('key')}</span>Key <span class="muted small">· you have <b data-b="bag:key"></b></span></div></td><td>–</td><td class="n">${euroNet(RULES.STEAM_PRICE.key)}</td><td class="r"><button class="btn sm steam" data-act="steamSellKey" data-en="keyFree">Sell 1</button></td></tr>
        ${mine.map((it) => `<tr data-row data-id="${it.id}">${cbx(it.id, s.marks.has(it.id))}<td>${plCell(it)}</td><td>${rr(it.rarity)}</td><td class="n">${euroNet(Game.steamValue(it))}</td><td class="r"><button class="btn sm steam" data-act="sellOne" data-id="${it.id}">Sell</button></td></tr>`).join('')}</tbody></table>
        <p class="note pad">Planets on a slot and account-bound planets (Start and Practice Planet) aren't listed here.</p></div>`; },
    insp: (id) => {
      if (sTab === 'buy') { const x = S().steam && S().steam.list.find((y) => y.id === id); if (!x) return '<div class="empty"><b>Nothing selected</b></div>';
        const pseudo = x.kind === 'planet' ? { rarity: x.rarity } : null;
        return `<div class="img">${listingArt(x).replace('class="thumb"', 'class="thumb" style="width:190px;height:190px"').replace(/^<svg viewBox/, '<svg class="big" viewBox')}</div><h2>${esc(listingTitle(x))}</h2><div class="sub">${x.kind === 'planet' ? 'Planet' : 'Key'} · Steam Market</div>
          <dl>${x.rarity ? `<dt>Rarity</dt><dd>${rr(x.rarity)}</dd>` : ''}${pseudo ? statDl(pseudo, 1) : `<dt>Details</dt><dd>${listingSub(x)}</dd>`}<dt>Price</dt><dd>${Game.euro(x.price)}</dd><dt>Your balance</dt><dd data-b="wallet"></dd></dl>
          <button class="btn steam wide" data-act="steamBuy" data-id="${x.id}" data-en="canSteam:${x.id}">${kb('Enter')}Buy · ${Game.euro(x.price)}</button>`; }
      if (id === 'key') return `<div class="img"><div class="big">${gIcon('key')}</div></div><h2>Key</h2><div class="sub">Steam item</div><dl><dt>You have</dt><dd data-b="bag:key"></dd><dt>Price (estimate)</dt><dd>${Game.euro(RULES.STEAM_PRICE.key)}</dd></dl><p>1 Key = 1 new slot.</p><button class="btn steam wide" data-act="steamSellKey" data-en="keyFree">Sell 1 · ${euroNet(RULES.STEAM_PRICE.key)}</button>`;
      const it = Game.byId(id); return it ? planetInsp(it) : '';
    },
    mount: (el) => { const ss = $('#mfSortSel', el); if (ss) ss.onchange = () => { const v = ss.value; SORT.smarket = v === 'cheap' ? { k: 'price', dir: 1 } : v === 'dear' ? { k: 'price', dir: -1 } : v === 'new' ? { k: 'new', dir: -1 } : { k: v, dir: -1 }; render(); }; $$('[data-mf]', el).forEach((q) => { q.oninput = () => { MF[q.dataset.mf] = q.value; mfSave(); const p = q.selectionStart, k = q.dataset.mf; render(); const q2 = $(`#main [data-mf="${k}"]`); if (q2) { q2.focus(); try { q2.setSelectionRange(p, p); } catch (e) {} } }; }); },
    viewItem: (id) => Game.byId(id),
    enter: (id) => { if (sTab === 'buy') runAction('steamBuy', { id }); else if (Game.byId(id)) sellMany([id]); },
    bulk: () => sTab === 'sell' ? [{ k: 'V', label: 'Sell', run: sellMany }] : []
  };

  // ======================================================================
  // Friedhof und Logbuch
  // ======================================================================
  // ======================================================================
  // Blaupausen: eigenes Inventar. Jede geöffnete Signal-Karte gibt 1 Blaupause des Planeten (Nicolas 06.12.), Nutzung später (Kulisse, Fähigkeits-Skins)
  // ======================================================================
  let bpF = '';
  const bpList = () => (S().bp || []).filter((b) => !bpF || b.rarity === bpF);
  const bpArt = (b, big) => `<span class="bpart${big ? ' big' : ''}">${Gfx.thumbImg(b)}</span>`;
  SCREENS.blueprints = {
    insp: true, rows: () => bpList().map((b) => b.id),
    html: () => { const all = S().bp || [], L = bpList();
      const chips = `<button class="fl ${bpF ? '' : 'on'}" data-act="bpF" data-v="">All <span class="c">${all.length}</span></button>` + RAR.concat(['sun', 'blackhole']).filter((r) => all.some((b) => b.rarity === r)).map((r) => `<button class="fl ${bpF === r ? 'on' : ''}" data-act="bpF" data-v="${r}"><i style="background:${RAR_COLOR[r]}"></i>${RAR_LABEL[r]} <span class="c">${all.filter((b) => b.rarity === r).length}</span></button>`).join('');
      return `<div class="hd"><h1>Blueprints</h1><span class="muted small">One blueprint for every planet you open · use comes later (backdrop, ability skins)</span></div>
      <div class="bpbar">${chips}</div>
      <div class="body">${L.length ? `<div class="sec"><div class="tiles bpt">${L.map((b) => `<div class="tile bp" data-row data-id="${b.id}" style="--rc:${RAR_COLOR[b.rarity]}" title="${esc(RAR_LABEL[b.rarity] + ' ' + ser(b.serial))}">${bpArt(b)}<span class="nm">${rr(b.rarity)}</span><span class="muted small mono">${ser(b.serial)}</span></div>`).join('')}</div></div>`
        : `<div class="empty"><b>${all.length ? 'No blueprint matches the filter' : 'No blueprints yet'}</b>${all.length ? 'Set the filter to “All”.' : 'Every Signal Card you open adds the blueprint of its planet here.'}</div>`}</div>`; },
    insp: (id) => { const b = (S().bp || []).find((x) => x.id === id); if (!b) return '<div class="empty"><b>Select a blueprint</b>Details appear here.</div>';
      return `<div class="img">${bpArt(b, true)}</div><h2>${RAR_LABEL[b.rarity]} ${ser(b.serial)}</h2><div class="sub">Blueprint · account-bound</div>
        <div class="btns"><button class="btn primary wide" data-main data-act="bpView" data-id="${b.id}">${kb('E')}View planet</button></div>
        <dl><dt>Rarity</dt><dd>${rr(b.rarity)}</dd><dt>Seed</dt><dd class="mono">${b.seed}</dd><dt>Received</dt><dd>${new Date(b.at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}</dd><dt>Used for</dt><dd>coming later</dd></dl>
        <p class="note">You keep the blueprint even if you burn or sell the planet.</p>`; },
    enter: (id) => bpView(id)
  };
  // Blaupause in Originaloptik ansehen: gleiche 3D-Ansicht wie Planeten, blättert durch die (gefilterten) Blaupausen
  function bpView(id) { const L = bpList().map((b) => Object.assign({ t: 'planet' }, b)); const it = L.find((x) => x.id === id) || L[0]; if (it) viewBig(it, L); }
  // Friedhof (Nicolas 09.12.): wichtig ist, verbrannte Planeten wieder ansehen zu können. Replay/Explosion und „left in circulation“ raus.
  const grvAll = () => S().graves.map((g) => Object.assign({ t: 'planet', dead: true }, g));
  const grvGet = (id) => grvAll().find((g) => g.id === id);
  function grvView(id) { const L = grvAll(); const it = L.find((x) => x.id === id) || L[0]; if (it) viewBig(it, L); }
  const grvDate = (g) => new Date(g.at).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' });
  SCREENS.graves = {
    insp: true, rows: () => S().graves.map((g) => g.id),
    html: () => { const G = grvAll();
      return `<div class="hd"><h1>Graveyard</h1><span class="muted small">${G.length ? G.length + ' burned ' + (G.length > 1 ? 'planets' : 'planet') + ' · select one to look at it again' : 'Burned planets stay here to look at'}</span></div>
      <div class="body">${G.length ? `<div class="sec"><div class="tiles grvt">${G.map((g) => `<div class="tile pt grv" data-row data-id="${g.id}" style="--rc:${RAR_COLOR[g.rarity]}" title="${esc(rname(g))}"><span class="art">${thumb(g)}</span><span class="nm">${rnameH(g)}</span><span class="meta"><span class="muted">${new Date(g.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span></span></div>`).join('')}</div></div>`
        : '<div class="empty"><b>Nothing here yet</b>Burned planets appear here, and you can look at them again any time.</div>'}</div>`; },
    insp: (id) => { const g = grvGet(id); if (!g) return '<div class="empty"><b>Select a planet</b>You can look at every burned planet again.</div>';
      return `<div id="dvslot"></div><h2>${rnameH(g)}</h2><div class="sub">Burned · ${grvDate(g)}</div>
        <div class="btns"><button class="btn primary full lg" data-main data-act="grvView" data-id="${g.id}">${kb('E')}View planet</button></div>
        <dl><dt>Rarity</dt><dd>${rr(g.rarity)}</dd><dt>Serial</dt><dd>${ser(g.serial)}</dd><dt>Yield</dt><dd>+${de(g.staub)} Dust${g.key ? ' · +1 Key' + (g.keyB ? ' (account-bound)' : '') : ''}</dd><dt>Seed</dt><dd class="mono">${g.seed}</dd></dl>`; },
    viewItem: (id) => grvGet(id) || null,
    enter: (id) => grvView(id),
    keys: { e: (id) => grvView(id) }
  };
  let logF = '';
  const LOGK = { drop: 'Find', chest: 'Chest', burn: 'Burn', key: 'Key', steam: 'Steam', info: 'Info' };
  SCREENS.log = {
    html: () => { const all = S().log, L = logF ? all.filter((l) => (l.kind || 'info') === logF) : all;
      return `<div class="hd"><h1>Log</h1><button class="fl ${logF ? '' : 'on'}" data-act="logF" data-v="">All <span class="c">${all.length}</span></button>${Object.keys(LOGK).filter((k) => all.some((l) => (l.kind || 'info') === k)).map((k) => `<button class="fl ${logF === k ? 'on' : ''}" data-act="logF" data-v="${k}">${LOGK[k]} <span class="c">${all.filter((l) => (l.kind || 'info') === k).length}</span></button>`).join('')}</div>
      <div class="body">${L.length ? `<table class="tbl logt"><thead><tr><th>Time</th><th>Type</th><th>Entry</th></tr></thead><tbody>${L.map((l) => `<tr><td class="n" style="text-align:left;width:140px">${new Date(l.at).toLocaleString('en-US', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td><td style="width:90px"><span class="job ${l.kind === 'drop' || l.kind === 'key' || l.kind === 'recharge' ? 'ok' : l.kind === 'empty' ? 'h' : l.kind === 'burn' ? 'x' : ''}">${LOGK[l.kind] || 'Info'}</span></td><td class="w">${esc(l.text)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty"><b>Nothing has happened yet</b>Open your first Signal (press O).</div>'}</div>`; }
  };

  // ======================================================================
  // Tutorial (Spielstart): schwebende Karte unten links
  // ======================================================================
  const TUT = [
    { t: 'Your first Signal Card', d: 'A Signal Card is waiting up top. Collect it, select it in your Inventory and open it. It becomes your first planet.', b: 'Collect and show', run: () => { if (S().post > 0) Game.claimSignals(); go('planets', { cur: 'i:sig' }); } },
    { t: 'Put your planet on a slot', d: 'Your planet is now in your Inventory. Select it and press “Place on a slot”. On a slot, it produces a Chest every hour.', b: 'Show planet', run: () => { const p = S().items.find((x) => x.lock === 'start'); go('planets', p ? { cur: p.id } : null); } },
    { t: 'Unlock Slot 2', d: 'Your first planet came with a Key. Every new slot costs 1 Key. This one is bound to your account (not tradable).', b: 'Go to Slots', run: () => go('slots', { cur: 'lock' }) },
    { t: 'Burn the Practice Planet', d: 'You can burn any planet, but you never have to. It is gone for good, and in return you get Stardust and a chance at a Key. The Practice Planet is guaranteed to give you one.', b: 'Show Practice Planet', run: () => { const p = S().items.find((x) => x.lock === 'burn'); go('planets', p ? { cur: p.id } : null); } },
    { t: 'Unlock Slot 3', d: 'So Keys come from Signal Cards and from burning. Use your second Key to unlock Slot 3.', b: 'Go to Slots', run: () => go('slots', { cur: 'lock' }) },
    { t: 'Raise a slot to Level 2', d: 'Use your 40 Dust to raise a slot to Level 2. Every level brings more Chests per hour.', b: 'Go to Slots', run: () => go('slots') }
  ];
  // Tutorial zeigt auf den genauen Knopf: pulsierender Rahmen (Nicolas 06.12.)
  const TUT_HI = [
    () => S().post > 0 ? ['#main [data-act=heroMain]', '#wallet [data-act=claim]', '#status [data-act=statusSig]'] : ['#insp [data-act=openSignal]', '#main [data-act=heroMain]', '#main [data-id="i:sig"]', '#side [data-go=planets]'],
    () => { const p = S().items.find((x) => x.lock === 'start'); const id = p ? p.id : '-'; return ['#insp .tbl.cand [data-id="' + id + '"]', '#insp [data-act=toSlot][data-id="' + id + '"]', '#main [data-id="' + id + '"]', '#main .scard.free [data-act=pickFor]', '#side [data-go=planets]']; },
    () => ['#insp [data-act=unlock]', '#main .scard.lock [data-act=unlock]', '#main .scard.lock', '#side [data-go=slots]'],
    () => { const p = S().items.find((x) => x.lock === 'burn'); const id = p ? p.id : '-'; return ['#insp [data-act=burn][data-id="' + id + '"]', '#main [data-id="' + id + '"]', '#side [data-go=planets]']; },
    () => ['#insp [data-act=unlock]', '#main .scard.lock [data-act=unlock]', '#main .scard.lock', '#side [data-go=slots]'],
    () => ['#insp [data-act=slotUp]', '#main .scard[data-row]:not(.free):not(.lock)', '#main .scard[data-act=openSlot]', '#side [data-go=slots]']
  ];
  let tutHiEl = null;
  function tutHi() {
    const te = $('#tut'); if (te) { const sw = document.getElementById('ui2sw'); const r = sw && !sw.hidden && getComputedStyle(sw).display !== 'none' ? sw.getBoundingClientRect() : null; const want = r && r.height > 0 ? Math.round(innerHeight - r.top + 10) + 'px' : ''; if (te.style.bottom !== want) te.style.bottom = want; } // Test-Umschalter unten verdeckt sonst den Tutorial-Knopf
    const st = S() && S().tut ? S().tut.step : 99; let t = null;
    const busy = (window.Flow && Flow.busy && Flow.busy()) || document.querySelector('.qb');
    if (st < TUT_HI.length && cur !== 'galaxy' && !busy && $('#modal')) { if (st >= 2 && st <= 4) t = $('#modal #cOk') || $('#modal #bYes') || $('#modal .btn.danger, #modal .btn.gold'); }
    else if (st < TUT_HI.length && cur !== 'galaxy' && !busy) {
      for (const q of TUT_HI[st]()) { if (!q) continue; const el = document.querySelector(q); if (!el || !el.offsetParent || el.disabled || el.classList.contains('off')) continue; const r = el.getBoundingClientRect(); if (r.width < 2 || r.bottom < 4 || r.top > innerHeight - 30) continue; const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); if (hit && !el.contains(hit) && hit.closest('#tut, #ui2sw, .toasts')) continue; t = el; break; }
      if (!t) t = document.querySelector('#tut [data-act=tutGo]');
    }
    if (t === tutHiEl) return;
    if (tutHiEl) tutHiEl.classList.remove('tut-hi');
    tutHiEl = t; if (t) t.classList.add('tut-hi');
  }
  setInterval(tutHi, 250);
  function renderTut() {
    let el = $('#tut'); const st = S().tut ? S().tut.step : 99;
    if (st >= TUT.length || cur === 'galaxy') { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'tut'; el.className = 'tut'; document.body.append(el); }
    const s = TUT[st]; if (el.dataset.k === String(st)) return; el.dataset.k = st;
    el.innerHTML = `<div class="th"><span class="step">Start ${st + 1} / ${TUT.length}</span><span class="sp"></span><button class="btn ghost sm" data-act="tutSkip">Skip</button></div><b>${s.t}</b><p>${s.d}</p><div class="bar">${TUT.map((_, i) => `<i class="${i < st ? 'done' : i === st ? 'on' : ''}"></i>`).join('')}</div><button class="btn primary sm" data-act="tutGo">${s.b} ${IC.arrowR}</button>`;
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  }


  // ======================================================================
  // Schriften: eigene Dateien (ttf, otf, woff, woff2 oder zip) einfach hineinziehen
  // Gespeichert in IndexedDB (nur in diesem Browser). Rollen: Überschriften, Text, Zahlen.
  // ======================================================================
  const FONT_EXT = ['ttf', 'otf', 'woff', 'woff2'];
  const FONT_ROLES = [['head', 'Headings', '--font-head', 'Titles, names, windows'], ['ui', 'Text', '--font-ui', 'Menus, tables, buttons'], ['mono', 'Numbers', '--font-mono', 'Stats, prices, timers']];
  const fdb = {
    open: () => new Promise((ok, no) => { try { const r = indexedDB.open('planet-alpha-fonts', 1); r.onupgradeneeded = () => r.result.createObjectStore('f', { keyPath: 'name' }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); } catch (e) { no(e); } }),
    async all() { const d = await fdb.open(); return new Promise((ok) => { const q = d.transaction('f').objectStore('f').getAll(); q.onsuccess = () => ok(q.result || []); q.onerror = () => ok([]); }); },
    async put(o) { const d = await fdb.open(); return new Promise((ok, no) => { const t = d.transaction('f', 'readwrite'); t.objectStore('f').put(o); t.oncomplete = () => ok(); t.onerror = () => no(t.error); }); },
    async del(n) { const d = await fdb.open(); return new Promise((ok) => { const t = d.transaction('f', 'readwrite'); t.objectStore('f').delete(n); t.oncomplete = () => ok(); t.onerror = () => ok(); }); }
  };
  let userFonts = [];
  const famOf = (n) => 'UF ' + n.replace(/['"]/g, '');
  const roleOf = (k) => lsGet('planet-alpha-role-' + k, '');
  async function loadFace(f) { if (f.face) return; const face = new FontFace(famOf(f.name), f.buf); await face.load(); document.fonts.add(face); f.face = face; }
  function applyRoles() {
    applyFonts(); // Google-Namen zuerst, Dateien gewinnen
    const H = document.documentElement.style;
    for (const [k, , v] of FONT_ROLES) {
      const n = roleOf(k), ok = n && userFonts.some((f) => f.name === n && f.face);
      if (ok) H.setProperty(v, `'${famOf(n)}', ${k === 'mono' ? 'ui-monospace, monospace' : 'system-ui, sans-serif'}`);
      else if (k === 'head') H.removeProperty(v);
    }
  }
  async function initFonts() {
    try { userFonts = await fdb.all(); } catch (e) { userFonts = []; }
    for (const f of userFonts) { try { await loadFace(f); } catch (e) {} }
    applyRoles(); bind(); if (cur === 'fonts') render();
  }
  // Kleiner ZIP-Leser ohne Bibliothek: Inhaltsverzeichnis lesen, "stored" direkt, "deflate" über DecompressionStream des Browsers.
  async function unzip(file) {
    const buf = await file.arrayBuffer(), v = new DataView(buf), u8 = new Uint8Array(buf), out = [];
    let eocd = -1; for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('not a ZIP');
    let p = v.getUint32(eocd + 16, true); const n = v.getUint16(eocd + 10, true), dec = new TextDecoder();
    for (let k = 0; k < n; k++) {
      if (v.getUint32(p, true) !== 0x02014b50) break;
      const method = v.getUint16(p + 10, true), csize = v.getUint32(p + 20, true), nlen = v.getUint16(p + 28, true), xlen = v.getUint16(p + 30, true), clen = v.getUint16(p + 32, true), loc = v.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen)); p += 46 + nlen + xlen + clen;
      out.push({ name, dir: name.endsWith('/'), async data() {
        const start = loc + 30 + v.getUint16(loc + 26, true) + v.getUint16(loc + 28, true), raw = u8.slice(start, start + csize);
        if (method === 0) return raw.buffer;
        if (method !== 8 || !window.DecompressionStream) throw new Error('Packart ' + method);
        return await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer();
      } });
    }
    return out;
  }
  // Welche Datei ist der "normale" Schnitt? Regular/Book im Namen, sonst der kürzeste Name (z. B. CONTF___ vor CONTFO__).
  function pickRegular(L) {
    const r = L.find((f) => /regular|book|normal|roman/i.test(f.name)); if (r) return r;
    const bad = /bold|italic|oblique|light|thin|black|heavy|medium|semi|extra|condensed/i;
    const pool = L.filter((f) => !bad.test(f.name)); const P = pool.length ? pool : L;
    return P.slice().sort((a, b) => a.name.replace(/[^a-z]/gi, '').length - b.name.replace(/[^a-z]/gi, '').length)[0];
  }
  async function addFont(fname, buf) {
    const name = fname.replace(/\.(ttf|otf|woff2?)$/i, '').trim();
    const f = { name, file: fname, buf, at: Date.now(), size: buf.byteLength };
    try { await loadFace(f); } catch (e) { toast(fname + ' could not be read as a font.', 'err'); return null; }
    userFonts = userFonts.filter((x) => x.name !== name).concat(f);
    try { await fdb.put({ name, file: fname, buf, at: f.at, size: f.size }); } catch (e) { toast('Saved only until reload (browser storage is blocked).', ''); }
    return f;
  }
  async function addFiles(files) {
    const added = [];
    for (const file of [...files]) {
      const ext = file.name.split('.').pop().toLowerCase();
      try {
        if (ext === 'zip') {
          toast('Unpacking ZIP …', '');
          let n = 0;
          for (const e of await unzip(file)) {
            const base = e.name.split('/').pop(), x = base.split('.').pop().toLowerCase();
            if (e.dir || e.name.includes('__MACOSX') || base.startsWith('.') || !FONT_EXT.includes(x)) continue;
            const f = await addFont(base, await e.data()); if (f) { added.push(f); n++; }
          }
          if (!n) toast(file.name + ': no font file found inside.', 'err');
        } else if (FONT_EXT.includes(ext)) { const f = await addFont(file.name, await file.arrayBuffer()); if (f) added.push(f); }
        else toast(file.name + ': not a font. Allowed: ttf, otf, woff, woff2 or zip.', 'err');
      } catch (e) { toast(file.name + ': could not be loaded' + (ext === 'zip' ? ' (ZIP unreadable, drop the font files in one by one)' : '') + '.', 'err'); }
    }
    if (!added.length) return;
    // Direkt übernehmen: der normale Schnitt wird Überschrift- und Text-Schrift
    const main = pickRegular(added);
    lsSet('planet-alpha-role-head', main.name); lsSet('planet-alpha-role-ui', main.name);
    applyRoles(); Sfx.unlock();
    toast(`“${main.name}” applied to headings and text` + (added.length > 1 ? ` (${added.length} files loaded, the others are in the Fonts tab)` : '') + '.', 'ok', IC.font,
      () => { lsSet('planet-alpha-role-head', null); lsSet('planet-alpha-role-ui', null); applyRoles(); if (cur === 'fonts') render(); toast('Back to the previous font', 'ok'); });
    if (cur !== 'fonts') go('fonts'); else render();
  }
  B.nFonts = () => userFonts.length || '';
  const SAMPLE = 'Mythic #00058 · 2.100 Sternenstaub · 0123456789';
  SCREENS.fonts = {
    html: () => {
      const opts = (k) => `<option value="">IBM Plex ${k === 'mono' ? 'Mono' : 'Sans'} (default)</option>` + userFonts.map((f) => `<option value="${esc(f.name)}" ${roleOf(k) === f.name ? 'selected' : ''}>${esc(f.name)}</option>`).join('');
      return `<div class="hd"><h1>Fonts</h1><span class="muted small">Drop a font file or ZIP here. It is applied right away and saved in this browser.</span></div>
      <div class="body">
        <label class="drop" id="fontDrop"><input type="file" id="fontFile" multiple accept=".ttf,.otf,.woff,.woff2,.zip" hidden>
          <b>${IC.font} Drop a font here</b><span>or click to choose · ttf, otf, woff, woff2 or zip</span></label>
        <div class="panels">${FONT_ROLES.map(([k, l, v, d]) => `<div class="panel"><div class="lab">${l}</div><select class="input" style="width:100%" data-role="${k}">${opts(k)}</select>
          <div class="fsample" style="font-family:var(${v})">${k === 'head' ? 'Planeten' : k === 'ui' ? 'Place planet on a slot' : '2:41:09 · €412.00'}</div><div class="muted small">${d}</div></div>`).join('')}</div>
        ${userFonts.length ? `<table class="tbl"><thead><tr><th>Font</th><th>Preview</th><th class="r">Size</th><th>Used for</th><th></th></tr></thead><tbody>
          ${userFonts.map((f) => { const roles = FONT_ROLES.filter(([k]) => roleOf(k) === f.name); return `<tr><td><b>${esc(f.name)}</b><span class="pl"><span class="sub">${esc(f.file)}</span></span></td><td style="font-family:'${famOf(f.name)}';font-size:16px">${SAMPLE}</td><td class="n">${de(f.size / 1024)} KB</td>
            <td>${roles.length ? roles.map((r) => `<span class="job ok">${r[1]}</span>`).join(' ') : '<span class="muted small">–</span>'}</td>
            <td class="r"><span class="acts">${FONT_ROLES.map(([k, l]) => `<button class="btn sm ${roleOf(k) === f.name ? 'primary' : ''}" data-act="fontRole" data-k="${k}" data-n="${esc(f.name)}">${l}</button>`).join('')}<button class="btn sm x" data-act="fontDel" data-n="${esc(f.name)}" title="Delete font">${IC.x}</button></span></td></tr>`; }).join('')}</tbody></table>`
          : '<div class="empty"><b>No custom fonts yet</b>Drop a .ttf, .otf or .zip file anywhere in the game.</div>'}
        <div class="sec" style="border-top:1px solid var(--line)"><div class="lab">Or by name from Google Fonts</div>
          <div class="fontrow" style="max-width:640px"><input class="input" id="fU" placeholder="Text font, e.g. Space Grotesk" value="${esc(lsGet('planet-alpha-font-u', ''))}"><input class="input" id="fM" placeholder="Number font, e.g. JetBrains Mono" value="${esc(lsGet('planet-alpha-font-m', ''))}"></div>
          <div class="row" style="margin-top:8px"><button class="btn sm primary" data-act="fontApply">Apply</button><button class="btn sm ghost" data-act="fontReset">Reset all to IBM Plex</button><span class="muted small">A dropped-in file takes priority over the Google name.</span></div></div>
      </div>`;
    },
    mount: (el) => {
      const inp = $('#fontFile', el); inp.onchange = () => { if (inp.files.length) addFiles(inp.files); };
      $$('[data-role]', el).forEach((s) => { s.onchange = () => { lsSet('planet-alpha-role-' + s.dataset.role, s.value || null); applyRoles(); Sfx.tab(); toast(FONT_ROLES.find((r) => r[0] === s.dataset.role)[1] + ': ' + (s.value || 'IBM Plex'), 'ok'); render(); }; });
    }
  };
  const FONT_ACT = {
    fontRole: (el) => { const k = el.dataset.k, n = el.dataset.n; lsSet('planet-alpha-role-' + k, roleOf(k) === n ? null : n); applyRoles(); Sfx.tab(); render(); },
    fontDel: (el) => { const n = el.dataset.n; confirmBox('Delete font?', `<b>${esc(n)}</b> is removed from the game. The file on your computer stays.`, 'Yes, delete', 'danger', async () => {
      const f = userFonts.find((x) => x.name === n); if (f && f.face) document.fonts.delete(f.face); userFonts = userFonts.filter((x) => x !== f); await fdb.del(n);
      FONT_ROLES.forEach(([k]) => { if (roleOf(k) === n) lsSet('planet-alpha-role-' + k, null); }); applyRoles(); render(); toast('Deleted', 'ok'); }); }
  };
  // Überall im Spiel: Datei hineinziehen
  let dragN = 0;
  const isFileDrag = (e) => e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files');
  document.addEventListener('dragenter', (e) => { if (!isFileDrag(e)) return; e.preventDefault(); dragN++; document.documentElement.classList.add('dragging'); });
  document.addEventListener('dragover', (e) => { if (!isFileDrag(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  document.addEventListener('dragleave', (e) => { if (!isFileDrag(e)) return; dragN = Math.max(0, dragN - 1); if (!dragN) document.documentElement.classList.remove('dragging'); });
  document.addEventListener('drop', (e) => { if (!isFileDrag(e)) return; e.preventDefault(); dragN = 0; document.documentElement.classList.remove('dragging'); if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });


  // ======================================================================
  // Aktionen (data-act)
  // ======================================================================
  const ACT = {
    closeModal, go: (el) => go(el.dataset.go),
    palette, help: helpModal, palPick: palModal,
    burn: (el) => burnMany([el.dataset.id]), sellOne: (el) => sellMany([el.dataset.id]), flyTo: (el) => flyTo(Game.byId(el.dataset.id)),
    menu: () => document.documentElement.classList.toggle('side-open'),
    fullscreen: async () => {
      const d = document, el = d.documentElement;
      try {
        if (d.fullscreenElement || d.webkitFullscreenElement) { await (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
        const req = el.requestFullscreen || el.webkitRequestFullscreen; if (!req) throw new Error('not supported');
        await req.call(el, { navigationUI: 'hide' }); toast('Fullscreen on · Esc or Shift+F to exit', 'ok');
      } catch (e) { toast('Your browser blocked fullscreen. Open the game in its own tab and try again there.', 'err'); }
    },
    inspClose: () => document.documentElement.classList.remove('insp-open'),
    fontApply: () => { lsSet('planet-alpha-font-u', ($('#fU') || {}).value ? $('#fU').value.trim() : null); lsSet('planet-alpha-font-m', ($('#fM') || {}).value ? $('#fM').value.trim() : null); applyRoles(); Sfx.ok(); toast('Font applied. Loading it from Google Fonts.', 'ok'); if (cur === 'fonts') render(); },
    fontReset: () => { lsSet('planet-alpha-font-u', null); lsSet('planet-alpha-font-m', null); if ($('#fU')) $('#fU').value = ''; if ($('#fM')) $('#fM').value = ''; FONT_ROLES.forEach(([k]) => lsSet('planet-alpha-role-' + k, null)); applyRoles(); Sfx.close(); toast('Back to IBM Plex', 'ok'); if (cur === 'fonts') render(); },
    openSignal: (el) => { const k = el && el.dataset && el.dataset.k === 'sigT' && S().bag.sigT > 0 ? 'sigT' : S().bag.sig > 0 ? 'sig' : 'sigT'; if (Game.sigAll() <= 0) { if (S().post > 0) { runAction('claim'); return; } toast('No Signal Card in your Inventory. The next one arrives in ' + B.dropLeft() + '.', 'err'); return; } const src = [$('#insp .sigcard-big'), $('#main [data-id="i:' + k + '"]')].find((e) => e && e.offsetParent); Flow.openSignal(src ? src.getBoundingClientRect() : null, k); },
    heroMain: (el) => (S().post > 0 ? ACT.claim : ACT.openSignal)(el),
    openFx: (el) => { try { localStorage.setItem('planet-alpha-openfx', el.dataset.v); } catch (e) {} $$('#fxSeg .btn').forEach((b) => b.classList.toggle('on', b === el)); Sfx.tab && Sfx.tab(); toast('Opening effect: ' + OPENFX.find((x) => x[0] === el.dataset.v)[1][0], 'ok'); },
    fxTry: () => { Game.cheat('sig'); ACT.openSignal(); },
    claim: (el) => { if (!S().post) { if (cur !== 'home') go('home'); return; } const n = S().post; const r = Game.claimSignals(); if (!res(r)) return; Sfx.coin(2); flyGain(el, { sig: n }); popTile('i:sig'); toast(n > 1 ? n + ' Signal Cards added to Inventory' : 'Signal Card added to Inventory', 'gold', IC.sigcard, null, { label: 'View', run: () => go('planets', { cur: 'i:sig' }) }); },
    statusSig: () => { if (S().post > 0) runAction('claim'); else go('planets', { cur: 'i:sig' }); },
    buyCard: (el) => { const r = Game.buyCard(); if (res(r)) { Sfx.coin(2); popTile('i:sigT'); toast('Traded ' + RULES.AM_CARD + ' Antimatter for 1 Trader Signal Card', 'gold', IC.sigcardT, null, { label: 'Open', run: () => runAction('openSignal', { k: 'sigT' }) }); } },
    sellCrystals: (el) => { const k = (el && el.dataset.k) || 'all', n = el && el.dataset.n === 'all' ? 'all' : +((el && el.dataset.n) || 1); const r = Game.sellCrystals(k, k === 'all' ? 'all' : n); if (res(r)) { Sfx.coin(2); flyGain(el, { staub: r.staub }); toast(r.n + (r.n > 1 ? ' Crystals' : ' Crystal') + ' sold · +' + de(r.staub) + ' Dust', 'gold', IC.staub); } },
    collectAll: (el) => { const r = Game.collectAll(); if (!r.n) { toast('No Chest is ready yet', 'err'); return; } gotChests(el, r.gain); },
    collect: (el) => { const r = Game.collect(el.dataset.slot); if (res(r)) gotChests(el, r.gain); },
    openChests: (el) => { if (lootOpen) return; const k = (el && el.dataset.k) || 'all', n = el && el.dataset.n === 'all' ? 'all' : +((el && el.dataset.n) || 1); const hold = lootHold(); const r = Game.openChests(k, k === 'all' ? 'all' : n); if (res(r)) lootShow(r, hold); else hold.release(); },


    invView: (el) => { invView = el.dataset.v; lsSet('planet-alpha-invview', invView); render(); },
    openSlot: (el) => go('slots', { cur: el.dataset.slot }),

    mf: (el) => { const k = el.dataset.k, v = el.dataset.v; if (k === 'rar' || k === 'rank') { MF[k].has(v) ? MF[k].delete(v) : MF[k].add(v); } else if (k === 'afford') MF.afford = !MF.afford; else MF[k] = v; mfSave(); Sfx.tab && Sfx.tab(); render(); },
    mfSort: (el) => { const v = el.dataset.v; SORT.smarket = v === 'cheap' ? { k: 'price', dir: 1 } : v === 'ratio' ? { k: 'ratio', dir: -1 } : v === 'dust' ? { k: 'dust', dir: -1 } : { k: 'new', dir: -1 }; Sfx.tab && Sfx.tab(); render(); },
    mfReset: () => { MF.q = ''; MF.rar.clear(); MF.kind = 'all'; MF.pmax = ''; MF.afford = false; mfSave(); render(); },
    mfLive: () => { MF.live = !MF.live; mfSave(); toast(MF.live ? 'Live on · new listings appear right away' : 'Live off · new listings collect at the top', '', IC.steam); render(); },
    mfShow: () => { const b = $('#main .body'); render(); const nb = $('#main .body'); if (nb) nb.scrollTop = 0; },
    rfil: (el) => { const set = RF[el.dataset.k], v = el.dataset.v; if (!v) set.clear(); else set.has(v) ? set.delete(v) : set.add(v); render(); },
    logF: (el) => { logF = el.dataset.v; render(); },
    sTab: (el) => { sTab = el.dataset.v; sel().marks.clear(); render(); },
    openItem: (el) => { if (isItem(el.dataset.id)) { go('planets', { cur: el.dataset.id }); return; } const it = Game.byId(el.dataset.id); if (it) go(it.t === 'ufo' ? 'galaxy' : 'planets', { cur: it.id }); },

    toSlotView: (el) => { const so = Game.slotOf(el.dataset.id); if (so) go('slots', { cur: so.slot.id }); },
    toSlot: (el) => assignMany([el.dataset.id]),
    assignTo: (el) => { const sid = el.dataset.slot; if (res(Game.assign(sid, el.dataset.id))) { Sfx.ok(); toast('Placed · producing now', 'ok', null, () => { Game.unassign(sid); toast('Undone', 'ok'); }); } },
    pickFor: (el) => { go('slots', { cur: el.dataset.slot }); const b = $('#insp [data-main]'); if (b) b.focus({ preventScroll: true }); },
    unassign: (el) => unassignUndo(el.dataset.slot),
    unlock: () => { const n = Game.nextSlotN(), c = Game.slotCost(n); confirmBox('Unlock Slot ' + n + '?', (S().keyB ? 'Costs your <b>account-bound Key</b>.' : 'Costs <b>1 Key</b>.') + ' The slot is yours for good.', 'Yes, unlock', 'gold', () => { if (res(Game.unlockSlot())) { Sfx.unlock(); toast('Slot ' + n + ' unlocked!', 'gold', IC.key); } }); },
    slotUp: (el) => { const s = Game.slotById(el.dataset.slot); if (!s) return; const r = Game.slotUp(s.id); if (res(r)) { Sfx.unlock(); toast('Slot ' + (S().slots.indexOf(s) + 1) + ' is now Level ' + r.lvl, 'ok', IC.bolt); } },
    tempoUp: (el) => ACT.slotUp(el),
    steamSellKey: () => { if (res(Game.steamSellKey(), 'Key sold')) Sfx.coin(2); },
    steamBuy: (el) => { const r = Game.steamBuy(el.dataset.id); if (res(r)) { Sfx.coin(3); toast('Bought! ' + (r.item ? 'It is in your Inventory.' : '+1 Key'), 'ok', IC.steam); } },
    tutGo: () => { const st = S().tut ? S().tut.step : 99; if (TUT[st]) { Sfx.tab(); TUT[st].run(); } },
    tutSkip: () => confirmBox('Skip the tutorial?', 'The steps will be done for you: your first planet is revealed and placed on a slot, and Slots 2 and 3 are unlocked with your account-bound Keys. The Practice Planet stays in your Inventory.', 'Yes, skip', 'primary', () => { Game.tutSkip(); renderTut(); toast('Tutorial skipped', 'ok'); }),
    replay: (el) => Flow.replay(S().graves[+el.dataset.i]),
    bpView: (el) => bpView(el.dataset.id),
    bpF: (el) => { bpF = el.dataset.v; Sfx.tab && Sfx.tab(); render(); },
    grvView: (el) => grvView(el.dataset.id),
    viewBig: () => { if (cur === 'graves') { grvView(sel().cur); return; } const it = Game.byId(sel().cur) || (dViewer && dViewer.item); viewBig(it && it.t === 'planet' ? it : dViewer && dViewer.item); },
    detailSound: async (el) => {
      if (detailSound) { stopDetailSound(); el.classList && el.classList.remove('on'); toast('Sound off', ''); return; }
      const it = Game.byId(sel().cur); if (!it || it.t !== 'planet') return; try { detailSound = Gfx.snd.createPlayer(); const P = Gfx.snd.soundParams(Gfx.planetJson(it)); P.volume = Sfx.muted ? 0 : 0.45; await detailSound.start(P); toast('Sound of ' + rname(it) + ' · L to stop', 'ok', IC.sound); } catch (e) {}
    },
    mute: () => { Sfx.setMuted(!Sfx.muted); renderMute(); toast(Sfx.muted ? 'Sound off' : 'Sound on', 'ok', Sfx.muted ? IC.mute : IC.sound); },
    online: () => { Game.setOnline(!S().online); Sfx.toggle(S().online); bind(); toast(S().online ? 'Online: the drop timer is running.' : 'Offline: drops are paused, mining keeps going.', S().online ? 'ok' : ''); },
    testToggle: () => { const p = $('#testp'); p.hidden = !p.hidden; $('#testBtn').classList.toggle('on', !p.hidden); p.hidden ? Sfx.close() : Sfx.open(); if (!p.hidden) bind(p); },
    skip: (el) => { Game.skip(+el.dataset.ms); Sfx.whoosh(0.4, 0.15); toast('Time skipped: +' + dur(+el.dataset.ms, true), 'ok', IC.clock); render(); },
    speed: (el) => { Game.setSpeed(+el.dataset.v); $$('#speedSeg button').forEach((b) => b.classList.toggle('on', b === el)); },
    cheat: (el) => { Game.cheat(el.dataset.v); Sfx.coin(1); toast('Granted', 'ok'); },
    resetGame: () => confirmBox('Reset your save?', 'Everything is deleted and you start over, with the tutorial. This cannot be undone.', 'Yes, reset', 'danger', () => { Game.reset(); for (const k in SEL) delete SEL[k]; go('home'); renderTut(); toast('Started over', 'ok'); })
  };
  Object.assign(ACT, FONT_ACT);
  // Server-Aktionen zeigen kurz "lädt" (simulierte Antwortzeit), danach Erfolg oder Fehler direkt am Button.
  const LOAD = {}; // alles sofort, ohne Lade-Kreis (Nicolas 05.12.)
  function feedback(a, failed) {
    if (!a || !a.isConnected) return;
    const c = failed ? 'is-err' : 'is-done'; a.classList.remove('is-err', 'is-done'); void a.offsetWidth; a.classList.add(c);
    setTimeout(() => a.classList.remove(c), 650);
  }
  function runAct(a, e) {
    const f = ACT[a.dataset.act]; if (!f) return;
    const ms = LOAD[a.dataset.act];
    if (!ms || !a.classList.contains('btn')) { const e0 = lastErr; f(a, e); if (lastErr !== e0 && a.classList.contains('btn')) feedback(a, true); return; }
    if (a.classList.contains('is-loading')) return;
    a.style.minWidth = a.offsetWidth + 'px';
    a.classList.add('is-loading'); a.insertAdjacentHTML('afterbegin', '<span class="bspin" aria-hidden="true"></span>'); a.setAttribute('aria-busy', 'true');
    serverMs = 28 + Math.round(Math.random() * 24);
    setTimeout(() => {
      a.classList.remove('is-loading'); a.removeAttribute('aria-busy'); a.style.minWidth = ''; const sp = a.querySelector('.bspin'); if (sp) sp.remove();
      const e0 = lastErr; f(a, e); feedback(a, lastErr !== e0);
    }, ms);
  }
  // Auch ein gesperrter Button antwortet: wackeln + kurzer Grund.
  const WHY = { canCard: 'You need ' + RULES.AM_CARD + ' Antimatter.', hasPost: 'No new Signal Card right now.', hasSig: 'No Signal Card in your Inventory.', hasSigTr: 'No Trader Signal Card. Trade ' + RULES.AM_CARD + ' Antimatter for one.', anyCollect: 'No Chest is ready yet.', canCollect: 'No Chest is ready yet.', hasChest: 'No Chests in your Inventory.', canPassive: '', canUnlock: 'You need a Key for the next slot.', canTempo: 'Not enough Stardust, or already at max level.', canSteam: 'Not enough Steam Wallet funds.', has: 'You have none of these right now.' };
  function nope(d) {
    d.classList.remove('nope'); void d.offsetWidth; d.classList.add('nope'); setTimeout(() => d.classList.remove('nope'), 400);
    const k = (d.dataset.en || '').split(':')[0]; Sfx.error();
    const t = performance.now(); if (!d._why || t - d._why > 1500) { d._why = t; toast(WHY[k] || d.title || 'Not possible right now.', 'err'); }
  }
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.btn:not([disabled])')) return;
    const box = e.target.closest('td,.btns,.panel,.hd,.mf,.in,.sigbar,.row,.bulk') || e.target;
    const d = [...box.querySelectorAll('.btn[disabled],.ba[disabled]')].find((b) => { const r = b.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; });
    if (d) nope(d);
  });
  document.addEventListener('click', (e) => {
    const t = e.target;
    const mk = t.closest('[data-mark]'); if (mk) { e.preventDefault(); toggleMark(mk.dataset.mark, e.shiftKey); return; }
    if (t.closest('[data-markall]')) { markAll(!sel().marks.size); return; }
    const bk = t.closest('[data-bulk]'); if (bk && !bk.disabled) { runBulk(bk.dataset.bulk); return; }
    const so = t.closest('th[data-sort]'); if (so) { const s = SORT[cur] || {}; SORT[cur] = { k: so.dataset.sort, dir: s.k === so.dataset.sort ? -s.dir : -1 }; Sfx.tab(); render(); return; }
    const g = t.closest('[data-go]'); if (g && !t.closest('[data-act]')) { e.preventDefault(); go(g.dataset.go); return; }
    const a = t.closest('[data-act]'); if (a) { if (!a.disabled) runAct(a, e); return; }
    const tr = t.closest('#main [data-row]'); if (tr && !t.closest('button,input,select,a,.btn')) {
      if (e.shiftKey && SCREENS[cur].bulk) { toggleMark(tr.dataset.id, true); return; }
      setCursor(tr.dataset.id); if (window.innerWidth <= 960) document.documentElement.classList.add('insp-open');
    }
  });
  document.addEventListener('dblclick', (e) => { const tr = e.target.closest('#main [data-row]'); if (tr && !e.target.closest('button,input,select') && SCREENS[cur].enter) SCREENS[cur].enter(tr.dataset.id); });

  // ======================================================================
  // Neu zeichnen bei Spiel-Ereignissen
  // ======================================================================
  let rq = false;
  function soon() { if (rq) return; rq = true; requestAnimationFrame(() => { rq = false; if (cur === 'galaxy' || (Flow.sigOpen && Flow.sigOpen())) { bind(); return; } const a = document.activeElement; if (a && a.matches('input,select') && ($('#main').contains(a) || $('#insp').contains(a))) { bind(); return; } render(); }); }
  Game.on((ev) => {
    if (ev.t === 'tick') { bind(); return; }
    if (ev.t === 'post') { bind(); if (!Flow.busy()) { Sfx.unlock(); toast(ev.n > 1 ? ev.n + ' new Signal Cards · collect them up top' : 'New Signal Card · collect it up top', 'gold', IC.sigcard, null, { label: 'Collect', run: () => runAction('claim') }); } const c = $('.claim'); if (c) { c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); } }
    if (ev.t === 'claim' && ['home', 'planets'].includes(cur)) soon();
    if (['inv', 'slots', 'reset', 'skip'].includes(ev.t)) soon();
    if (ev.t === 'tut' || ev.t === 'reset') { renderTut(); if (ev.t === 'tut' && S().tut.step >= TUT.length) { Sfx.unlock(); toast('Tutorial complete! A bonus Signal Card is waiting for you. After that, a new one arrives every hour while you are online.', 'gold', IC.check); } }
    
    if (ev.t === 'mkt') { bind($('.side')); if (cur === 'smarket' && sTab === 'buy') mktLive(ev); return; }
    if (ev.t === 'bag') { bind(); if (['smarket', 'planets'].includes(cur)) soon(); }
  });
  // ======================================================================
  // Truhen öffnen: jede Truhe einzeln aufdecken, oben zählt der Staub mit
  // ======================================================================
  // Oben in der Leiste nichts verraten, bis aufgedeckt ist
  function lootHold() {
    const pills = $$('#wallet [data-b^="bag:"]'), old = pills.map((b) => [b, b.dataset.b, b.textContent]);
    pills.forEach((b) => { b.dataset.hold = b.dataset.b; b.removeAttribute('data-b'); });
    return { release: () => { old.forEach(([b, k]) => { b.dataset.b = k; delete b.dataset.hold; }); bind(); } };
  }
  let lootOpen = null;
  function gotChests(el, gain) {
    const n = Object.values(gain).reduce((x, y) => x + y, 0); Sfx.coin(2); flyGain(el, gain); Object.keys(gain).forEach((k) => popTile('i:' + k));
    toast(n + (n > 1 ? ' Chests' : ' Chest') + ' added to Inventory', 'gold', IC.chest('currentColor'), null, { label: 'Open', run: () => runAction('openChests', { k: 'all' }) });
  }
  // 09.12. Truhen-Öffnen: Varianten A Raster · B Bühne · C Ergebnis-Karte · D ohne Fenster · list = bisher (Test-Leiste „Chests“)
  const CHFX = () => { try { return localStorage.getItem('planet-alpha-chestfx') || 'A'; } catch (e) { return 'A'; } };
  function lootShow(r, hold) { const v = CHFX(); if (v === 'list') return lootList(r, hold); if (v === 'D') return lootFly(r, hold); return lootNew(r, hold, v); }
  const RI = (x) => RAR.indexOf(x);
  function lootNew(r, hold, v) {
    const rows = r.rows, N = rows.length, got = {}; RAR.forEach((x) => { got[x] = 0; }); let val = 0, n = 0, i = 0, timer = 0, fin = false;
    const cnt = {}; rows.forEach((x) => { cnt[x.rarity] = (cnt[x.rarity] || 0) + 1; }); const sub = RAR.filter((x) => cnt[x]).map((x) => cnt[x] + '× ' + RAR_LABEL[x]).join(' · ');
    const ov = document.createElement('div'); ov.className = 'chov v' + v;
    const tal = `<div class="ctal">${RAR.map((x) => `<div class="z" data-r="${x}" style="--c:${RAR_COLOR[x]}">${IC.crystal(RAR_COLOR[x])}<b>0</b><small>${RAR_LABEL[x]}</small></div>`).join('')}</div>`;
    const hd = (t) => `<div class="chd"><div><b>${t}</b><small>${sub}</small></div><span class="cpr">0 / ${N}</span></div>`;
    const ft = `<div class="cft"><button class="btn ghost" data-l="skip">Reveal all<kbd>Space</kbd></button><span class="sp"></span><button class="btn" data-l="sell" hidden>${IC.crystal('currentColor')}Sell crystals · <span class="csv">0</span> Dust</button><button class="btn primary" data-l="done" disabled>Done<kbd>Enter</kbd></button></div>`;
    const ttl = N > 1 ? 'Open ' + N + ' Chests' : 'Open Chest';
    let body = '';
    if (v === 'A') body = `${hd(ttl)}<div class="cgrid">${rows.map((x, k) => `<div class="cc" data-i="${k}" style="--c:${RAR_COLOR[x.rarity]};--k:${RAR_COLOR[x.cr]}"><span class="f">${IC.chest(RAR_COLOR[x.rarity])}</span><span class="b">${IC.crystal(RAR_COLOR[x.cr])}</span></div>`).join('')}</div>${tal}<div class="cval"><b class="cvn">0</b><small>Dust value · sell at the trader</small></div>`;
    if (v === 'B') body = `${hd(ttl)}<div class="cstage"><div class="cst"></div></div><div class="cq">${rows.map((x, k) => `<span data-i="${k}">${IC.chest(RAR_COLOR[x.rarity])}</span>`).join('')}</div>${tal}`;
    if (v === 'C') body = `<div class="chd"><div><b>${N > 1 ? 'Opening ' + N + ' Chests' : 'Opening Chest'}</b><small>${sub}</small></div></div><div class="cburst">${rows.slice(0, 9).map((x, k) => `<span style="--d:${k * 40}ms">${IC.chest(RAR_COLOR[x.rarity])}</span>`).join('')}</div><div class="cres" hidden></div>`;
    ov.innerHTML = `<div class="chbox" role="dialog" aria-label="Chests">${body}${ft}</div>`;
    document.body.append(ov); requestAnimationFrame(() => ov.classList.add('on'));
    const box = $('.chbox', ov), done = $('[data-l=done]', ov), skipB = $('[data-l=skip]', ov), sellB = $('[data-l=sell]', ov), prog = $('.cpr', ov);
    const bumpT = (x) => { const e = $(`.ctal [data-r="${x}"]`, ov); if (!e) return; e.classList.remove('z'); $('b', e).textContent = de(got[x]); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); };
    function count(x, fast) {
      n++; got[x.cr]++; val += x.staub; if (prog) prog.textContent = n + ' / ' + N; bumpT(x.cr); const cv = $('.cvn', ov); if (cv) cv.textContent = de(val);
      const up = RI(x.cr) > RI(x.rarity);
      if (!fast) { if (x.cr === 'mythic') { box.classList.remove('kflash'); void box.offsetWidth; box.classList.add('kflash'); Sfx.coin(3); } else if (up || RI(x.cr) >= 3) Sfx.coin(1); else if (n % 2) Sfx.tick && Sfx.tick(); }
      return up;
    }
    const wait = (x) => { const ci = RI(x.cr); return v === 'B' ? (ci >= 3 ? 1100 : ci > RI(x.rarity) ? 650 : Math.max(170, Math.min(650, 3200 / N))) : (ci >= 3 ? 700 : ci > RI(x.rarity) ? 260 : Math.max(45, Math.min(200, 2400 / N))); };
    function revealA(k, fast) { const x = rows[k], el = $(`.cc[data-i="${k}"]`, ov); el.classList.add('o'); if (count(x, fast)) el.classList.add('up'); if (RI(x.cr) >= 3) el.classList.add('hi'); if (!fast) { const g = $('.cgrid', ov); const t = el.offsetTop - g.clientHeight + el.offsetHeight + 8; if (t > g.scrollTop) g.scrollTop = t; } }
    function revealB(k, fast) {
      const x = rows[k]; const up = count(x, fast); const q = $(`.cq [data-i="${k}"]`, ov); if (q) { q.classList.add('d'); if (!fast) q.scrollIntoView({ block: 'nearest', inline: 'center' }); }
      if (fast) return; const st = $('.cst', ov); const c = RAR_COLOR[x.cr];
      const qk = wait(x) < 500 ? ' q' : ''; st.outerHTML = `<div class="cst run${qk}" style="--k:${c};--c:${RAR_COLOR[x.rarity]}"><div class="rays"></div><div class="big"><span class="bd">${IC.chest(RAR_COLOR[x.rarity])}</span><span class="ld">${IC.chest(RAR_COLOR[x.rarity])}</span><span class="cr">${IC.crystal(c)}</span></div><div class="cap"><b>${RAR_LABEL[x.cr]} Crystal</b><small>from a ${RAR_LABEL[x.rarity]} Chest${up ? ' · upgrade!' : ''}</small></div></div>`;
    }
    function revealC() {
      const best = rows.reduce((a, x) => (RI(x.cr) > RI(a.cr) ? x : a), rows[0]);
      const res = $('.cres', ov); res.hidden = false; $('.cburst', ov).remove();
      $('.chd b', ov).textContent = N > 1 ? N + ' Chests opened' : 'Chest opened';
      res.innerHTML = RAR.slice().reverse().map((x) => `<div class="cr ${got[x] ? '' : 'z'}" style="--c:${RAR_COLOR[x]}">${IC.crystal(RAR_COLOR[x])}<span class="n">${RAR_LABEL[x]} Crystal</span><span class="x">×${de(got[x])}</span><span class="v">${de(got[x] * RULES.CRYSTAL_VALUE[x])} Dust</span></div>`).join('')
        + `<div class="cbest" style="--c:${RAR_COLOR[best.cr]}">${IC.crystal(RAR_COLOR[best.cr])}<span>Best find: <b>${RAR_LABEL[best.cr]} Crystal</b> from a ${RAR_LABEL[best.rarity]} Chest</span></div><div class="cval"><b>${de(val)}</b><small>Dust value in total</small></div>`;
      if (best.cr === 'mythic') { box.classList.add('kflash'); Sfx.coin(3); } else Sfx.coin(RI(best.cr) >= 3 ? 3 : 2);
    }
    function next() {
      if (i >= N) return finish();
      if (v === 'C') { rows.forEach((x) => count(x, true)); i = N; revealC(); return finish(true); }
      const k = i++; v === 'A' ? revealA(k) : revealB(k); timer = setTimeout(next, wait(rows[k]));
    }
    function finish(quiet) { if (fin) return; fin = true; clearTimeout(timer);
      if (v === 'C' && i < N) { rows.forEach((x) => count(x, true)); i = N; revealC(); }
      for (; i < N; i++) v === 'A' ? revealA(i, true) : revealB(i, true);
      if (v === 'B') { const st = $('.cst', ov); const best = rows.reduce((a, x) => (RI(x.cr) > RI(a.cr) ? x : a), rows[0]); st.outerHTML = `<div class="cst run sum" style="--k:${RAR_COLOR[best.cr]}"><div class="rays"></div><div class="big"><span class="cr">${IC.crystal(RAR_COLOR[best.cr])}</span></div><div class="cap"><b>${de(val)} Dust value</b><small>best: ${RAR_LABEL[best.cr]} Crystal</small></div></div>`; }
      hold.release(); done.disabled = false; skipB.hidden = true; sellB.hidden = false; $('.csv', ov).textContent = de(val); done.focus({ preventScroll: true }); ov.classList.add('fin');
      if (!quiet) Sfx.coin && Sfx.coin(2); Object.keys(r.got || {}).forEach((c) => popTile('i:cr_' + c));
    }
    function close() { if (!fin) { finish(); return; } ov.classList.remove('on'); ov.classList.add('out'); setTimeout(() => ov.remove(), 140); document.removeEventListener('keydown', key, true); lootOpen = null; }
    function key(e) { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); close(); } else if (e.key === ' ') { e.preventDefault(); e.stopPropagation(); finish(); } }
    document.addEventListener('keydown', key, true);
    ov.addEventListener('click', (e) => { const b = e.target.closest('[data-l]'); if (b) { if (b.dataset.l === 'skip') finish(); else if (b.dataset.l === 'sell') { close(); runAction('sellCrystals', { k: 'all' }); } else close(); } else if (e.target === ov && fin) close(); });
    lootOpen = { close };
    timer = setTimeout(next, v === 'C' ? 800 : 300);
  }
  // D: kein Fenster. Kristalle fliegen von den Truhen-Zeilen (oder der Leiste) in die Kristall-Liste, danach kleine Zusammenfassung
  function lootFly(r, hold) {
    const rows = r.rows, N = rows.length, got = {}; let val = 0;
    const src = (x) => $(`#main .irow[data-id="i:ch_${x.rarity}"]`) || $('#insp .chestbig') || $('#wallet [data-g=chests]');
    const dst = (x) => $(`#main .irow[data-id="i:cr_${x.cr}"]`) || $('#wallet [data-g=chests]');
    const show = rows.slice().sort((a, b) => RI(b.cr) - RI(a.cr)).slice(0, 24).reverse();
    let k = 0; lootOpen = { close: () => {} };
    const tick = () => {
      if (k >= show.length) return end();
      const x = show[k++], a = src(x), b = dst(x); if (a && b) {
        const A = a.getBoundingClientRect(), B = b.getBoundingClientRect(); const f = document.createElement('div'); f.className = 'chfly'; f.style.setProperty('--k', RAR_COLOR[x.cr]); f.innerHTML = IC.crystal(RAR_COLOR[x.cr]);
        const x0 = A.left + 22, y0 = A.top + A.height / 2, x1 = B.left + 22, y1 = B.top + B.height / 2; f.style.left = x0 + 'px'; f.style.top = y0 + 'px'; document.body.append(f);
        const an = f.animate([{ transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 }, { transform: `translate(calc(-50% + ${(x1 - x0) / 2}px), calc(-50% + ${(y1 - y0) / 2 - 60}px)) scale(1.25)`, opacity: 1, offset: .5 }, { transform: `translate(calc(-50% + ${x1 - x0}px), calc(-50% + ${y1 - y0}px)) scale(.8)`, opacity: .9 }], { duration: 520, easing: 'cubic-bezier(.3,.1,.3,1)' });
        an.onfinish = () => { f.remove(); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); };
      }
      if (RI(x.cr) >= 3) Sfx.coin(RI(x.cr) === 4 ? 3 : 1); else if (k % 2) Sfx.tick && Sfx.tick();
      setTimeout(tick, Math.max(40, Math.min(140, 1600 / show.length)));
    };
    function end() { rows.forEach((x) => { got[x.cr] = (got[x.cr] || 0) + 1; val += x.staub; });
      setTimeout(() => { hold.release(); lootOpen = null; Object.keys(got).forEach((c) => popTile('i:cr_' + c)); Sfx.coin(2);
        toast((N > 1 ? N + ' Chests opened: ' : 'Chest opened: ') + RAR.filter((c) => got[c]).map((c) => '+' + got[c] + ' ' + RAR_LABEL[c]).join(' · '), 'gold', IC.chest('currentColor'), null, { label: 'Sell all · ' + de(val) + ' Dust', run: () => runAction('sellCrystals', { k: 'all' }) }); }, 560); }
    tick();
  }
  function lootList(r, hold) {
    const rows = r.rows, N = rows.length, total = { staub: 0 };
    const ov = document.createElement('div'); ov.className = 'lootov';
    const ttl = N > 1 ? 'Open ' + N + ' Chests' : 'Open Chest';
    const cnt = {}; rows.forEach((x) => { cnt[x.rarity] = (cnt[x.rarity] || 0) + 1; }); const sub = RAR.filter((x) => cnt[x]).map((x) => cnt[x] + '× ' + RAR_LABEL[x]).join(' · ');
    ov.innerHTML = `<div class="lootbox" role="dialog" aria-label="Loot"><div class="lh"><div><b>${ttl}</b><span>${sub}</span></div><span class="lp" id="lootProg">0 / ${N}</span></div>
      <div class="lsum one"><div class="ls s"><span class="ic">${IC.crystal('currentColor')}</span><b id="lsS">0</b><small>Dust value · sell at the trader</small></div></div>
      <div class="llist" id="lootList">${rows.map((x, i) => `<div class="lr ch" data-i="${i}" style="--rc:${RAR_COLOR[x.rarity]}"><span class="lt"><span class="cic">${IC.chest(RAR_COLOR[x.rarity])}</span>${RAR_LABEL[x.rarity]} Chest</span><span class="lv" style="--cc:${RAR_COLOR[x.cr]}"><span class="cic">${IC.crystal(RAR_COLOR[x.cr])}</span>${x.cr === 'mythic' ? '<span class="kdrop">Mythic Crystal</span>' : RAR_LABEL[x.cr] + ' Crystal'}<small class="muted"> · ${de(x.staub)}</small></span><span class="lx"></span><span class="cover"></span></div>`).join('')}</div>
      <div class="lf"><button class="btn ghost" data-l="skip">Reveal all<kbd>Space</kbd></button><span class="sp"></span><button class="btn primary" data-l="done" disabled>Done<kbd>Enter</kbd></button></div></div>`;
    document.body.append(ov); requestAnimationFrame(() => ov.classList.add('on'));
    const list = $('#lootList', ov), prog = $('#lootProg', ov), done = $('[data-l=done]', ov), skipB = $('[data-l=skip]', ov);
    const bump = (id, v) => { const e = $('#' + id, ov); e.textContent = de(v); const p = e.parentElement; p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); };
    let i = 0, n = 0, timer = 0, fin = false;
    const step = Math.max(45, Math.min(220, 2400 / Math.max(1, N)));
    function reveal(r, el, fast) {
      el.classList.add('open'); n++; prog.textContent = n + ' / ' + N;
      total.staub += r.staub; bump('lsS', total.staub);
      const ci = RAR.indexOf(r.cr), hi = ci > RAR.indexOf(r.rarity) || ci >= 2; if (hi) el.classList.add('hitf');
      if (r.cr === 'mythic' && !fast) { const lb = $('.lootbox', ov); lb.classList.remove('kflash'); void lb.offsetWidth; lb.classList.add('kflash'); Sfx.coin(3); }
      if (!fast) { if (hi) Sfx.coin(1); else if (n % 2) Sfx.tick && Sfx.tick(); }
      if (!fast) { const lt = el.offsetTop - list.clientHeight + el.offsetHeight + 8; if (lt > list.scrollTop) list.scrollTop = lt; }
    }
    function next() {
      if (i >= rows.length) return finish();
      const r = rows[i], el = $(`[data-i="${i}"]`, list); i++; reveal(r, el);
      const ci = RAR.indexOf(r.cr); timer = setTimeout(next, ci >= 3 ? 900 : ci === 2 ? 420 : ci > RAR.indexOf(r.rarity) ? 300 : step);
    }
    function finish() { if (fin) return; fin = true; clearTimeout(timer);
      for (; i < rows.length; i++) reveal(rows[i], $(`[data-i="${i}"]`, list), true);
      hold.release(); done.disabled = false; skipB.disabled = true; done.focus({ preventScroll: true }); ov.classList.add('fin');
      Sfx.coin && Sfx.coin(2); Object.keys(r.got || {}).forEach((c) => popTile('i:cr_' + c));
    }
    function close() { if (!fin) { finish(); return; } ov.classList.remove('on'); ov.classList.add('out'); setTimeout(() => ov.remove(), 140); document.removeEventListener('keydown', key, true); lootOpen = null; }
    function key(e) { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); close(); } else if (e.key === ' ') { e.preventDefault(); e.stopPropagation(); finish(); } }
    document.addEventListener('keydown', key, true);
    ov.addEventListener('click', (e) => { const b = e.target.closest('[data-l]'); if (b) { b.dataset.l === 'skip' ? finish() : close(); } else if (e.target === ov && fin) close(); });
    lootOpen = { close };
    timer = setTimeout(next, 320);
  }

  // Live-Markt: neue Zeilen an der richtigen Stelle einsetzen statt alles neu zu zeichnen (kein Springen)

  function mktLive(ev) {
    const tb = $('#mktT tbody'); if (!tb) return;
    for (const id of ev.gone) { const r = tb.querySelector(`tr[data-id="${CSS.escape(id)}"]`); if (!r) continue; r.classList.add('gone'); const b = $('button', r); if (b) { b.disabled = true; b.textContent = 'Sold'; } if (MF.live) setTimeout(() => { r.classList.add('out'); setTimeout(() => r.remove(), 130); }, 900); }
    if (!ev.add || !mktMatch(ev.add)) return;
    if (!MF.live) { mktPend++; const p = $('#mktPend'); if (p) { p.hidden = false; p.innerHTML = `${IC.arrowR.replace('<svg', '<svg style="transform:rotate(-90deg)"')}${mktPend} new listing${mktPend === 1 ? '' : 's'}`; p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); } return; }
    const L = mktList(), i = L.indexOf(ev.add); if (i < 0) return;
    const nxt = L.slice(i + 1).map((x) => tb.querySelector(`tr[data-id="${CSS.escape(x.id)}"]`)).find(Boolean);
    const tmp = document.createElement('tbody'); tmp.innerHTML = mktRow(ev.add, true); const row = tmp.firstElementChild;
    const dim = tb.querySelector('tr.dim'); if (dim) dim.remove();
    const body = $('#main .body'), keepTop = body && body.scrollTop > 4 && row && (!nxt || nxt.offsetTop < body.scrollTop + 40);
    const before = body ? body.scrollHeight : 0;
    tb.insertBefore(row, nxt || null); bind(row);
    if (keepTop) body.scrollTop += body.scrollHeight - before; // Blick bleibt, wo er war
    const n = $('#mktN'); if (n) n.textContent = L.length;
    setTimeout(() => { const b = $('.new', row); if (b) { b.style.transition = 'opacity .3s'; b.style.opacity = '0'; setTimeout(() => b.remove(), 300); } row.classList.remove('livein'); }, 6000);
  }
  // Struktur ändert sich mit der Zeit (Suche fertig, Mieter): einmal pro Sekunde prüfen
  let lastSig = '';
  setInterval(() => { const s = S(); if (!s) return; if (Math.random() < 0.2) serverMs = 30 + Math.round(Math.random() * 18);
    const sig = s.slots.map((x) => (x.pid || '-')).join('') + (cur === 'smarket' && s.steam ? s.steam.refreshAt : '');
    if (sig !== lastSig) { const first = !lastSig; lastSig = sig; if (!first && ['home', 'slots', 'smarket', 'planets', 'history'].includes(cur)) soon(); } }, 1000);

  function init() {
    try { Sfx.setProfile && Sfx.setProfile(lsGet('wz-snd', 'sanft')); } catch (e) {}
    applyFonts(); initFonts(); renderTop(); renderSide(); renderStatus(); renderPalBtn();
    $('#testBody').innerHTML = `
      <div><div class="tl">Game time</div><div class="row"><span class="clock" data-b="clock"></span><span class="sp"></span><span class="muted small">vorgespult <b data-b="skipped"></b></span></div></div>
      <div><div class="tl">Skip ahead</div><div class="tg">${[[10, '+10 min'], [60, '+1 h'], [180, '+3 h'], [600, '+10 h'], [1440, '+1 day'], [10080, '+7 days'], [43200, '+30 days']].map(([m, l]) => `<button class="btn sm" data-act="skip" data-ms="${m * 60e3}">${l}</button>`).join('')}</div></div>
      <div><div class="tl">Time speed</div><div class="seg" id="speedSeg">${[1, 60, 600, 3600].map((v) => `<button class="${(S().speed || 1) === v ? 'on' : ''}" data-act="speed" data-v="${v}">${v}×</button>`).join('')}</div></div>
      <div><div class="tl">Signal Card opening effect</div><div class="tg" id="fxSeg">${OPENFX.map(([k, l]) => `<button class="btn sm ${openFxCur() === k ? 'on' : ''}" data-act="openFx" data-v="${k}" title="${l[1]}">${l[0]}</button>`).join('')}</div><button class="btn sm primary wide" style="margin-top:6px" data-act="fxTry">Give a card and open it</button></div>
      <div><div class="tl">Force next Signal</div><select class="input" id="forceSel" style="width:100%"><option value="">Random (real odds)</option>${RAR.map((r) => `<option value="${r}">${RAR_LABEL[r]}</option>`).join('')}<option value="+sun">Random + bonus drop Sun</option><option value="+blackhole">Random + bonus drop Black Hole</option></select></div>
      <div><div class="tl">Grant</div><div class="tg">${[['post', '+1 Signal (Drop)'], ['sig', '+1 Signal Card'], ['sigT', '+1 Trader Card'], ['staub', '+2,000 Dust'], ['key', '+1 Key'], ['chests', '+35 Chests'], ['potUp', 'Keys in circulation +30 %'], ['potDown', 'Keys in circulation −30 %'], ['planets', '+5 planets'], ['age', 'Age slots by 10 days'], ['wallet', '+50 € Steam']].map(([v, l]) => `<button class="btn sm" data-act="cheat" data-v="${v}">${l}</button>`).join('')}</div></div>
      <div><button class="btn danger sm wide" data-act="resetGame">Reset save</button></div>`;
    bind();
    let last = 'home'; try { last = localStorage.getItem('planet-alpha-screen') || 'home'; } catch (e) {} if (last === 'post' || last === 'workshop') last = 'home';
    go(SCREENS[last] && last !== 'galaxy' ? last : 'home'); renderTut();
  }
  // Controller (Steam Deck): Steuerkreuz = Zeilen/Drehen, A = Enter, B = Esc, X = markieren, Y = alles abholen, LB/RB = Bereich wechseln, Start = Befehle, Select = Tastenkürzel
  const PADMAP = { 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight', 0: 'Enter', 1: 'Escape', 2: 'x', 3: 'a', 8: '?' };
  const padPrev = {};
  function padKey(key, mod) { const fr = Flow.frame && Flow.frame(); if (fr && !fr.classList.contains('off')) { const d = fr.contentDocument; const ae = d.activeElement; if (key === 'Enter' && ae && ae.matches('button')) { ae.click(); return; } if (key === 'Enter') { const b = d.querySelector('#resActs .btn.pri, .corner [data-a=open], #noteBox [data-a=open]'); if (b && b.offsetParent) { b.click(); return; } } (ae || d).dispatchEvent(new KeyboardEvent('keydown', { key, code: key === ' ' ? 'Space' : key, bubbles: true })); return; }
    const t = document.activeElement && document.activeElement !== document.body ? document.activeElement : document; const ev = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ctrlKey: !!mod }); if (key === 'Enter' && t.matches && t.matches('button')) { t.click(); return; } (t.dispatchEvent ? t : document).dispatchEvent(ev); }
  function padStep(d) { const i = NAVKEYS.indexOf(cur), n = NAVKEYS[(Math.max(0, i) + d + NAVKEYS.length) % NAVKEYS.length]; go(n); Sfx.tab(); }
  (function padLoop() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) { if (!p) continue; const prev = padPrev[p.index] || (padPrev[p.index] = {});
      if (cur === 'galaxy' && typeof GMap !== 'undefined' && GMap.active) GMap.padInput(p); // Live-Karte: Sticks bewegen/zoomen, Tasten wie überall
      if (cur === 'galaxy' && typeof Space !== 'undefined' && Space.mode === 'fly' && !$('#modal')) { p.buttons.forEach((b, i) => { const on = b.pressed, was = prev[i]; prev[i] = on; if (i === 1 && on && !was) padKey('Escape'); }); continue; } // Galaxie-Flug: Controller gehört pvp.js (B = zurück)
      p.buttons.forEach((b, i) => { const on = b.pressed, was = prev[i]; prev[i] = on; if (!on || was) return;
        if (PADMAP[i]) padKey(PADMAP[i]); else if (i === 4) padStep(-1); else if (i === 5) padStep(1); else if (i === 9) padKey('k', true); });
      const ay = p.axes[1] || 0, dir = ay > 0.6 ? 1 : ay < -0.6 ? -1 : 0; if (dir && prev.ax !== dir) padKey(dir > 0 ? 'ArrowDown' : 'ArrowUp'); prev.ax = dir; }
    requestAnimationFrame(padLoop);
  })();
  addEventListener('gamepadconnected', () => toast('Controller connected · A confirm, B back, LB/RB switch sections', 'ok'));
  // Eigenes Aufklapp-Menü statt Browser-Liste (Nicolas 06.12.: native Liste sah nicht nach Spiel aus). Das echte <select> bleibt versteckt und bekommt change-Events.
  const DD = { open: null };
  function ddLabel(sel) { const o = sel.options[sel.selectedIndex]; return o ? o.textContent : ''; }
  function ddEnhance(sel) {
    if (sel.dataset.dd) return; sel.dataset.dd = '1';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'ddb' + (sel.closest('.mfi') ? ' inl' : '') + (sel.closest('#ui2sw') ? ' sw' : ''); b._sel = sel; b.setAttribute('aria-haspopup', 'listbox');
    if (sel.style.width) b.style.width = sel.style.width;
    b.innerHTML = `<span class="ddv"></span><i class="ddc"></i>`; b.querySelector('.ddv').textContent = ddLabel(sel);
    sel.hidden = true; sel.after(b); sel.addEventListener('change', () => { b.querySelector('.ddv').textContent = ddLabel(sel); });
    b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); if (DD.open && DD.open.b === b) ddClose(); else ddOpen(sel, b); });
    b.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); if (!DD.open) ddOpen(sel, b); } });
  }
  function ddOpen(sel, b) {
    ddClose(true); Sfx.tab && Sfx.tab();
    const m = document.createElement('div'); m.className = 'ddm'; m.setAttribute('role', 'listbox');
    const opts = [...sel.options]; [...sel.children].forEach((c) => { if (c.tagName === 'OPTGROUP') { const g = document.createElement('div'); g.className = 'ddg'; g.textContent = c.label; m.append(g); [...c.children].forEach(add); } else add(c); });
    function add(o) { const i = opts.indexOf(o); const it = document.createElement('button'); it.type = 'button'; it.className = 'ddi' + (i === sel.selectedIndex ? ' on' : ''); it.setAttribute('role', 'option'); it.dataset.i = i; it.innerHTML = `<span></span>${IC.check}`; it.firstChild.textContent = o.textContent; m.append(it); }
    document.body.append(m);
    const r = b.getBoundingClientRect(), w = Math.max(r.width, m.offsetWidth), h = m.offsetHeight; let top = r.bottom + 4; if (top + h > innerHeight - 8 && r.top - h - 4 > 8) { top = r.top - h - 4; m.classList.add('up'); }
    m.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + 'px'; m.style.top = top + 'px'; m.style.minWidth = w + 'px';
    b.classList.add('open'); DD.open = { m, b, sel, f: sel.selectedIndex };
    requestAnimationFrame(() => m.classList.add('in')); ddFocus(sel.selectedIndex);
    m.addEventListener('click', (e) => { const it = e.target.closest('.ddi'); if (it) { e.stopPropagation(); ddPick(+it.dataset.i); } });
    m.addEventListener('pointermove', (e) => { const it = e.target.closest('.ddi'); if (it && +it.dataset.i !== DD.open.f) ddFocus(+it.dataset.i, true); });
  }
  function ddFocus(i, noScroll) { const o = DD.open; if (!o) return; const its = o.m.querySelectorAll('.ddi'); i = Math.max(0, Math.min(its.length - 1, i)); o.f = i; its.forEach((x, k) => x.classList.toggle('f', k === i)); its[i].focus({ preventScroll: !!noScroll }); }
  function ddPick(i) { const o = DD.open; if (!o) return; const ch = o.sel.selectedIndex !== i; o.sel.selectedIndex = i; const b = o.b; ddClose(); b.focus(); if (ch) o.sel.dispatchEvent(new Event('change', { bubbles: true })); Sfx.ok && Sfx.ok(); }
  function ddClose(now) { const o = DD.open; if (!o) return; DD.open = null; o.b.classList.remove('open'); const m = o.m; if (now) { m.remove(); return; } m.classList.remove('in'); m.classList.add('out'); setTimeout(() => m.remove(), 130); }
  addEventListener('keydown', (e) => { const o = DD.open; if (!o) return; const k = e.key;
    if (k === 'ArrowDown' || k === 'ArrowUp') ddFocus(o.f + (k === 'ArrowDown' ? 1 : -1)); else if (k === 'Home') ddFocus(0); else if (k === 'End') ddFocus(1e9);
    else if (k === 'Enter' || k === ' ') ddPick(o.f); else if (k === 'Escape') { const b = o.b; ddClose(); b.focus(); } else if (k === 'Tab') ddClose(); else return;
    e.preventDefault(); e.stopPropagation(); }, true);
  addEventListener('pointerdown', (e) => { if (DD.open && !e.target.closest('.ddm, .ddb')) ddClose(); }, true);
  addEventListener('resize', () => ddClose(true)); addEventListener('scroll', (e) => { if (DD.open && !(e.target.closest && e.target.closest('.ddm'))) ddClose(true); }, true);
  setInterval(() => { document.querySelectorAll('.ddb').forEach((b) => { const v = b._sel && ddLabel(b._sel); if (v != null && b.firstChild.textContent !== v) b.firstChild.textContent = v; }); }, 400);
  new MutationObserver(() => { document.querySelectorAll('select.input:not([data-dd]), #ui2sw select:not([data-dd])').forEach(ddEnhance); if (DD.open && !DD.open.b.isConnected) ddClose(true); }).observe(document.body, { childList: true, subtree: true });
  const OPENFX = [['whole', ['Whole', 'Card flies open, everything is ready at once']], ['flash', ['Flash', 'Flash of light, everything is ready underneath']], ['flip', ['Flip', 'Card flips over once']], ['unfold', ['Unfold', 'Stats unfold in one motion']], ['zoom', ['Zoom', 'Window is ready, planet rises from the depth']], ['steps', ['Step by step', 'Previous version: one thing after another']], ['i1', ['Spring · Sheet', 'Slides up from below, game blurs']], ['i2', ['Spring · App launch', 'Grows out of the card, corners round off']], ['i3', ['Spring · Bouncy', 'Pops open with a noticeable bounce']], ['i4', ['Spring · Alert', 'Shrinks in softly like a system alert']], ['i5', ['Spring · Rubber band', 'Drops from above and settles']], ['i6', ['Spring · Soft lens', 'Comes into focus from a blur']], ['i7', ['Spring · Island', 'Opens out of a pill at the top']], ['i8', ['Spring · Card tilt', 'Tips forward like a card in a slot']], ['i9', ['Spring · Depth', 'Game recedes, window lays over it']], ['i10', ['Spring · Pulse', 'Springs open and pulses once on a find']]];
  const openFxCur = () => { try { return localStorage.getItem('planet-alpha-openfx') || 'i3'; } catch (e) { return 'i3'; } };
  function forceOpt() { const v = $('#forceSel') ? $('#forceSel').value : ''; if (!v) return null; if (v[0] === '+') return { bonus: v.slice(1) }; return { rarity: v }; }

  return { init, go, render, bind, toast, modal, closeModal, confirmBox, flyGain, gIcon, IC, rb, rr, esc, de, dur, ser, rname, forceOpt, rnameH, WZ, setWz, PALS, setPal, palNow, get cur() { return cur; }, res, SCREENS, ACT, B, renderInsp, kb, plCell, sel, runAction, nope, rankBadge };
})();
