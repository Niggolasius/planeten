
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
  const FONTS_FIXED = true; // Nicolas 09.12.: Spieler wählt keine Schrift; fest Exo 2 (Überschriften) + Inter (Text). Alte Test-Einstellungen werden ignoriert.
  function applyRoles() {
    if (FONTS_FIXED) { const H = document.documentElement.style; ['--font-ui', '--font-head', '--font-mono', '--font-display', '--num-font', '--lab-font'].forEach((v) => H.removeProperty(v)); return; }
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
      const lgy = document.documentElement.dataset.skin === 'legacy', defName = (k) => lgy ? (k === 'head' ? 'Exo 2' : 'Inter') : 'IBM Plex ' + (k === 'mono' ? 'Mono' : 'Sans');
      const opts = (k) => `<option value="">${defName(k)} (default)</option>` + userFonts.map((f) => `<option value="${esc(f.name)}" ${roleOf(k) === f.name ? 'selected' : ''}>${esc(f.name)}</option>`).join('');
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
          <div class="row" style="margin-top:8px"><button class="btn sm primary" data-act="fontApply">Apply</button><button class="btn sm ghost" data-act="fontReset">Reset all to default</button><span class="muted small">A dropped-in file takes priority over the Google name.</span></div></div>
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
  const isFileDrag = (e) => !FONTS_FIXED && e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files');
  document.addEventListener('dragenter', (e) => { if (!isFileDrag(e)) return; e.preventDefault(); dragN++; document.documentElement.classList.add('dragging'); });
  document.addEventListener('dragover', (e) => { if (!isFileDrag(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; });
  document.addEventListener('dragleave', (e) => { if (!isFileDrag(e)) return; dragN = Math.max(0, dragN - 1); if (!dragN) document.documentElement.classList.remove('dragging'); });
  document.addEventListener('drop', (e) => { if (!isFileDrag(e)) return; e.preventDefault(); dragN = 0; document.documentElement.classList.remove('dragging'); if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });
