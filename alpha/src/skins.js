/*
 * Alpha – 20 Designs. Jedes Design = Variablen (skins.css) + UX-Schalter am <html> + Schriften + Klang-Profil.
 * Wechseln: Knopf oben rechts, Tasten [ und ], Hell/Dunkel getrennt pro Design gespeichert, eigene Schriften frei wählbar.
 */
const Skins = (() => {
  const GF = 'https://fonts.googleapis.com/css2?display=swap&family=';
  // id, Name, Idee, Schriften (Google Fonts), nav, inv, modal, toast, Icons in Navigation, Standard-Modus, Farbmuster, Klang
  const L = [
    ['werkbank', 'Werkbank', 'Schweizer Raster, Schwarz/Weiß/Rot, Text statt Icons', 'Archivo:wght@400;500;600;700;800;900&family=IBM+Plex+Mono:wght@400;600', 'top', 'grid', 'center', 'bottom', 0, 'light', ['#f2f1ec', '#ffffff', '#e2231a', '#111111'], 'quiet'],
    ['terminal', 'Terminal', 'Bernstein auf Schwarz, alles Monospace, Tasten in [Klammern]', 'JetBrains+Mono:wght@400;500;700;800', 'left', 'list', 'center', 'corner', 0, 'dark', ['#0c0a06', '#14110a', '#ffb000', '#ffcf66'], 'beep'],
    ['bordbuch', 'Bordbuch', 'Raumfahrt-Handbuch: Papier, Signal-Orange, Codes an allem', 'IBM+Plex+Sans+Condensed:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;600', 'top', 'grid', 'drawer', 'corner', 1, 'light', ['#ebe8df', '#f7f5ef', '#fc3d21', '#1b1d22'], 'quiet'],
    ['brutal', 'Klotz', 'Dicke Linien, harte Schatten, Tasten sinken in den Schatten', 'Space+Grotesk:wght@400;500;700&family=Space+Mono:wght@400;700', 'left', 'grid', 'center', 'bottom', 1, 'light', ['#fff4d6', '#ffffff', '#ff5c39', '#000000'], 'mech'],
    ['zeitung', 'Abendblatt', 'Zeitungssatz: Serifen, Spalten, Linien, Liste statt Kacheln', 'DM+Serif+Display&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600;8..60,700&family=Libre+Franklin:wght@500;700;800', 'top', 'list', 'sheet', 'top', 0, 'light', ['#f4efe4', '#fbf8f1', '#9b1c1c', '#1a1815'], 'paper'],
    ['cockpit', 'Cockpit', 'Avionik: Instrumentengrün, Klammer-Ecken, Navigation unten', 'Barlow+Condensed:wght@500;600;700&family=Share+Tech+Mono', 'bottom', 'dense', 'center', 'top', 1, 'dark', ['#0a0d0a', '#111611', '#7cff4f', '#d7ffd0'], 'beep'],
    ['arcade', 'Spielhalle 84', 'Pixel-Schrift, Stufen-Animation, Tasten springen', 'Press+Start+2P&family=Pixelify+Sans:wght@400;500;600;700', 'left', 'grid', 'center', 'bottom', 1, 'dark', ['#0b0820', '#17123a', '#ff3e7f', '#fff35c'], 'chip'],
    ['kartei', 'Kartei', 'Archiv-Karteikarten, Reiter rechts, Stempel bei Erfolg', 'Courier+Prime:wght@400;700&family=Libre+Franklin:wght@400;500;700', 'right', 'list', 'drawer', 'corner', 0, 'light', ['#e9dfc7', '#f6efdc', '#b3362b', '#2b2418'], 'paper'],
    ['bauhaus', 'Bauhaus', 'Rot/Blau/Gelb in Flächen, Geometrie, Navigation unten', 'League+Spartan:wght@400;600;700;800;900&family=Work+Sans:wght@400;500;600', 'bottom', 'grid', 'sheet', 'top', 1, 'light', ['#efe9dc', '#ffffff', '#d22b2b', '#1f3fae'], 'bounce'],
    ['leitstand', 'Leitstand', 'Kontrollraum: graue Pulte, echte Druckknöpfe mit Kante', 'Barlow:wght@400;500;600;700;800&family=Barlow+Semi+Condensed:wght@500;600;700', 'left', 'dense', 'center', 'corner', 1, 'light', ['#c9c8bf', '#dcdbd2', '#e05a00', '#22231f'], 'mech'],
    ['nachtflug', 'Nachtflug', 'Ruhig und groß: Haarlinien, kursive Serif-Titel, Navigation rechts', 'Instrument+Serif:ital@0;1&family=Instrument+Sans:wght@400;500;600;700', 'right', 'grid', 'drawer', 'bottom', 0, 'dark', ['#0d0e10', '#141518', '#e8d5b0', '#f2efe8'], 'deep'],
    ['fahrplan', 'Fahrplan', 'Abfahrtstafel: Dunkelblau, Gelb, Zahlen klappen um', 'Overpass:wght@400;600;700;800;900&family=Overpass+Mono:wght@400;600;700', 'top', 'list', 'sheet', 'top', 1, 'dark', ['#0a1a3a', '#0f2350', '#ffd200', '#ffffff'], 'beep'],
    ['blaupause', 'Blaupause', 'Konstruktionsplan: Raster, Maßlinien, gestrichelte Kanten', 'Martian+Mono:wght@300;400;600;700&family=Archivo+Narrow:wght@400;500;600;700', 'left', 'grid', 'center', 'corner', 1, 'dark', ['#0b3a75', '#0e4486', '#ffffff', '#cfe3ff'], 'quiet'],
    ['rennsport', 'Boxengasse', 'Rennlackierung: schräge Tasten, Streifen, schnell', 'Big+Shoulders+Display:wght@600;700;800;900&family=Chivo:wght@400;500;700', 'bottom', 'grid', 'drawer', 'top', 1, 'dark', ['#121212', '#1c1c1c', '#00d26a', '#f5f5f0'], 'mech'],
    ['riso', 'Risodruck', 'Zwei Druckfarben mit Versatz, Körnung, Papier', 'Familjen+Grotesk:wght@400;500;600;700&family=DM+Mono:wght@400;500', 'top', 'grid', 'center', 'bottom', 1, 'light', ['#f3eee4', '#fbf8f2', '#ff48b0', '#0078bf'], 'paper'],
    ['klassik', 'Klassik OS', 'Fenster mit Titelleisten, 3D-Kanten, alles drückt sich ein', 'IBM+Plex+Sans:wght@400;500;600;700', 'left', 'dense', 'center', 'corner', 1, 'light', ['#008080', '#c0c0c0', '#000080', '#000000'], 'mech'],
    ['stille', 'Stille', 'Katalog-Minimalismus: viel Luft, ein roter Stempel, langsam', 'Zen+Kaku+Gothic+New:wght@400;500;700&family=Zen+Old+Mincho:wght@400;600;700', 'top', 'grid', 'drawer', 'bottom', 0, 'light', ['#f5f3ee', '#fbfaf7', '#c1272d', '#2a2826'], 'quiet'],
    ['klartext', 'Klartext', 'Höchster Kontrast, große Ziele, gelber Fokus', 'Atkinson+Hyperlegible:wght@400;700', 'top', 'list', 'center', 'top', 1, 'light', ['#ffffff', '#ffffff', '#0047ff', '#000000'], 'beep'],
    ['observatorium', 'Sternwarte', 'Almanach: Nachtblau, Messing-Linien, Kapitälchen', 'Cormorant+Garamond:wght@500;600;700&family=Alegreya+Sans:wght@400;500;700&family=Alegreya+Sans+SC:wght@500;700', 'left', 'grid', 'center', 'bottom', 0, 'dark', ['#0b1022', '#111833', '#c8a25a', '#e9e2cf'], 'deep'],
    ['spielzeug', 'Spielzeugkiste', 'Kräftige Farben, Tasten quetschen und federn', 'Lilita+One&family=Rubik:wght@400;500;600;700;800', 'bottom', 'grid', 'sheet', 'top', 1, 'light', ['#ffe9a8', '#ffffff', '#2f6bff', '#1d1a33'], 'bounce']
  ];
  const SKINS = L.map(([id, name, idea, fonts, nav, inv, modal, toast, icons, mode, sw, sound], i) => ({ id, n: i + 1, name, idea, fonts, nav, inv, modal, toast, icons, mode, sw, sound }));
  // Hangar-Aufbau je Design: split (Standard), wide (Signal oben breit, Kacheln in einer Reihe), side (Kacheln links)
  const HANG = { zeitung: 'wide', nachtflug: 'wide', stille: 'wide', bauhaus: 'wide', kartei: 'wide', observatorium: 'wide', fahrplan: 'side', cockpit: 'side', klassik: 'side', spielzeug: 'side', terminal: 'side', rennsport: 'side' };
  const byId = (id) => SKINS.find((s) => s.id === id) || SKINS[0];
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
  const set = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
  const nn = (n) => String(n).padStart(2, '0');
  const H = document.documentElement;
  let cur = byId(get('planet-alpha-skin', 'werkbank'));

  function link(id, href) {
    let l = document.getElementById(id);
    if (!href) { if (l) l.remove(); return; }
    if (!l) { l = document.createElement('link'); l.id = id; l.rel = 'stylesheet'; document.head.append(l); }
    if (l.getAttribute('href') !== href) l.href = href;
  }
  const mode = () => get('planet-alpha-mode-' + cur.id, cur.mode);
  function apply(id, quiet) {
    cur = byId(id); set('planet-alpha-skin', cur.id);
    H.dataset.skin = cur.id; H.dataset.nav = cur.nav; H.dataset.inv = cur.inv; H.dataset.modal = cur.modal; H.dataset.toast = cur.toast; H.dataset.hangar = HANG[cur.id] || 'split';
    if (cur.icons) delete H.dataset.navicons; else H.dataset.navicons = 'off';
    H.dataset.mode = mode();
    link('skinFonts', GF + cur.fonts);
    fonts();
    if (window.Sfx) Sfx.setProfile(cur.sound);
    label();
    if (!quiet && window.UI) { UI.toast('Design ' + nn(cur.n) + ' · ' + cur.name + ' – ' + cur.idea, 'ok'); }
    const p = document.getElementById('skinp'); if (p && !p.hidden) p.querySelectorAll('.sk').forEach((b) => b.classList.toggle('on', b.dataset.id === cur.id));
    // 3D-Ansichten/Canvas brauchen nach Layout-Wechsel die neue Größe
    requestAnimationFrame(() => dispatchEvent(new Event('resize')));
  }
  function setMode(m) { set('planet-alpha-mode-' + cur.id, m); H.dataset.mode = m; label(); }
  // Eigene Schriften: Namen aus Google Fonts, überschreiben Titel- und Text-Schrift für alle Designs
  function fonts() {
    const d = get('planet-alpha-font-d', ''), u = get('planet-alpha-font-u', '');
    // Zwei Links: einer ohne Gewichte (klappt immer), einer mit 400/700 (scheitert still, wenn die Schrift das nicht hat)
    const fam = [d, u].filter(Boolean).map((f) => f.trim().replace(/\s+/g, '+'));
    link('userFonts', fam.length ? GF + fam.join('&family=') : null);
    link('userFonts2', fam.length ? GF + fam.map((f) => f + ':wght@400;700').join('&family=') : null);
    const q = (f) => `"${f.replace(/["\\]/g, '')}", system-ui, sans-serif`;
    if (d) { H.style.setProperty('--font-display', q(d)); H.style.setProperty('--h1-font', q(d)); H.style.setProperty('--h2-font', q(d)); } else ['--font-display', '--h1-font', '--h2-font'].forEach((k) => H.style.removeProperty(k));
    if (u) { ['--font-ui', '--btn-font', '--nav-font', '--lab-font', '--num-font'].forEach((k) => H.style.setProperty(k, q(u))); } else ['--font-ui', '--btn-font', '--nav-font', '--lab-font', '--num-font'].forEach((k) => H.style.removeProperty(k));
  }
  function label() {
    const b = document.getElementById('skinBtn'); if (b) b.innerHTML = `<span class="skn">${nn(cur.n)}</span><span class="skt">${cur.name}</span>`;
    const m = document.getElementById('modeBtn'); if (m) { const dark = H.dataset.mode === 'dark'; m.innerHTML = dark ? MOON : SUN; m.title = dark ? 'Dunkel – klicken für Hell' : 'Hell – klicken für Dunkel'; m.setAttribute('aria-label', m.title); }
  }
  const SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"><rect x="8" y="8" width="8" height="8"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>';
  const MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="miter"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function panel() {
    let p = document.getElementById('skinp');
    if (!p) {
      p = document.createElement('div'); p.id = 'skinp'; p.className = 'skinp'; p.hidden = true; document.body.append(p);
      p.addEventListener('click', (e) => {
        const b = e.target.closest('.sk'); if (b) { apply(b.dataset.id); Sfx.tab(); return; }
        const a = e.target.closest('[data-sk]'); if (!a) return;
        const k = a.dataset.sk;
        if (k === 'close') toggle(false);
        if (k === 'fonts') { set('planet-alpha-font-d', p.querySelector('#fD').value.trim() || null); set('planet-alpha-font-u', p.querySelector('#fU').value.trim() || null); fonts(); Sfx.ok(); UI.toast('Schriften übernommen. Lädt kurz von Google Fonts.', 'ok'); }
        if (k === 'fontsReset') { set('planet-alpha-font-d', null); set('planet-alpha-font-u', null); p.querySelector('#fD').value = ''; p.querySelector('#fU').value = ''; fonts(); Sfx.close(); UI.toast('Schriften des Designs wieder aktiv', 'ok'); }
      });
      p.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('#fD,#fU')) p.querySelector('[data-sk=fonts]').click(); });
    }
    p.innerHTML = `<div class="th"><span>Design wählen</span><span class="sim">20 Versionen</span><span class="sp"></span><span class="muted small">Tasten <kbd>[</kbd><kbd>]</kbd> blättern</span><button class="btn ghost icon sm" data-sk="close" aria-label="Schließen">${UI.IC.x}</button></div>
      <div class="list">${SKINS.map((s) => `<button class="sk ${s.id === cur.id ? 'on' : ''}" data-id="${s.id}"><span class="no">${nn(s.n)}</span><span class="sw">${s.sw.map((c) => `<i style="background:${c}"></i>`).join('')}</span><span><b>${s.name}</b><span class="d">${s.idea}</span></span></button>`).join('')}</div>
      <div class="ft"><span style="flex-basis:100%">Eigene Schrift testen (Name aus Google Fonts, z. B. <i>Sora</i> oder <i>Bebas Neue</i>). Gilt für alle Designs.</span>
        <input class="input" id="fD" placeholder="Titel-Schrift" value="${esc(get('planet-alpha-font-d', ''))}" style="flex:1;min-width:140px;height:34px">
        <input class="input" id="fU" placeholder="Text-Schrift" value="${esc(get('planet-alpha-font-u', ''))}" style="flex:1;min-width:140px;height:34px">
        <button class="btn primary sm" data-sk="fonts">Übernehmen</button><button class="btn ghost sm" data-sk="fontsReset">Zurücksetzen</button></div>`;
    return p;
  }
  function toggle(show) {
    const p = panel(); const v = show === undefined ? p.hidden : show;
    p.hidden = !v; if (v) { Sfx.open(); const on = p.querySelector('.sk.on'); if (on) on.scrollIntoView({ block: 'nearest' }); } else Sfx.close();
  }
  function step(d) { const i = (SKINS.indexOf(cur) + d + SKINS.length) % SKINS.length; apply(SKINS[i].id); Sfx.tab(); }

  addEventListener('keydown', (e) => {
    if (e.target.matches && e.target.matches('input,select,textarea')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (document.getElementById('stage') && !document.getElementById('stage').hidden) return; // nicht während Aufdecken/Burn/Galaxie
    if (e.key === 'Escape') { const p = document.getElementById('skinp'); if (p && !p.hidden) { toggle(false); return; } }
    if (e.key === ']') step(1); else if (e.key === '[') step(-1);
  });
  document.addEventListener('click', (e) => {
    if (e.target.closest('#skinBtn')) { toggle(); return; }
    if (e.target.closest('#modeBtn')) { const m = H.dataset.mode === 'dark' ? 'light' : 'dark'; setMode(m); Sfx.toggle(m === 'light'); UI.toast(m === 'dark' ? 'Dunkel' : 'Hell', 'ok'); return; }
    const p = document.getElementById('skinp'); if (p && !p.hidden && !p.contains(e.target)) toggle(false);
  });

  apply(cur.id, true);
  return { SKINS, apply, step, setMode, toggle, get cur() { return cur; }, label };
})();
