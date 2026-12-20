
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
    insp: (id) => { if (String(id).slice(0, 2) === 'g:') { const g = S().graves[+id.slice(2)]; return g ? `<div id="dvslot"></div><h2>${RAR_LABEL[g.rarity]} ${ser(g.serial)}</h2><div class="sub">burned on ${new Date(g.at).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' })}</div><div class="btns"><button class="btn primary wide" data-act="grvView" data-id="${g.id}">${kb('E')}View planet</button></div>` : ''; } return planetInsp(Game.byId(id)); },
    viewItem: (id) => String(id).slice(0, 2) === 'g:' ? (S().graves[+id.slice(2)] ? Object.assign({ t: 'planet', dead: true }, S().graves[+id.slice(2)]) : null) : Game.byId(id),
    enter: (id) => { const it = Game.byId(id); if (it) go('planets', { cur: id }); }
  };

  // ======================================================================
  // Plätze: Karten. Level gehört zum PLATZ (mehr Truhen pro Stunde für jeden Planeten darauf).
  // ======================================================================
  const lvlPips = (n) => `<span class="tpips" title="Slot level ${n} of ${RULES.SLOT_LVL_MAX}">${Array.from({ length: RULES.SLOT_LVL_MAX - 1 }, (_, i) => `<i class="${i < n - 1 ? 'on' : ''}"></i>`).join('')}</span>`;
  const chestRow = (sid, it) => { const c = wzOn() ? 'currentColor' : RAR_COLOR[it.rarity]; return `<span class="chrow" style="--rc:${RAR_COLOR[it.rarity]}">${Array.from({ length: RULES.CHEST_CAP }, (_, i) => `<i data-cls="on|chestOn:${sid}:${i}" style="--i:${i}">${IC.chest(c)}</i>`).join('')}</span>`; };
  B.chestOn = (a) => { const [sid, i] = a.split(':'); const st = Game.store(slot(sid)); return st.chests * RULES.CHEST_CAP > +i * st.cap; }; // 10 Symbole zeigen den Füllstand des Lagers (v96: Grenze in Stunden)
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
      <p class="note pad">Each planet drops one chest of its rarity per hour, a Sun ${RULES.STAR_CHESTS.sun} and a Black Hole ${RULES.STAR_CHESTS.blackhole} Mythic chests. Each slot stores up to ${RULES.STORE_H} hours of chests (${chestCap(1)} at level 1, ${chestCap(RULES.SLOT_LVL_MAX)} at level ${RULES.SLOT_LVL_MAX}), then it pauses until you collect. The level belongs to the <b>slot</b>: level 1 gives a chest every ${slotMin(1)} min, level ${RULES.SLOT_LVL_MAX} every ${slotMin(RULES.SLOT_LVL_MAX)} min (${Math.round(60 / slotMin(RULES.SLOT_LVL_MAX))} per hour).</p></div>`,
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
  const ago = (t) => { const m = Math.max(0, (Game.now() - t) / 60e3); return m < 1 ? 'just now' : m < 60 ? Math.floor(m) + ' min ago' : m < 1440 ? Math.floor(m / 60) + ' h ago' : Math.floor(m / 1440) + (m < 2880 ? ' day ago' : ' days ago'); };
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
  const LOGK = { drop: 'Find', chest: 'Chest', burn: 'Burn', key: 'Key', slot: 'Upgrade', steam: 'Steam', info: 'Info' };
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
    } else if (st >= TUT_HI.length && S().tutEnd === 0 && cur !== 'galaxy' && !busy && !$('#modal')) { t = document.querySelector('#tut [data-act=tutEnd]');
    }
    if (t === tutHiEl) return;
    if (tutHiEl) tutHiEl.classList.remove('tut-hi');
    tutHiEl = t; if (t) t.classList.add('tut-hi');
  }
  setInterval(tutHi, 250);
  function renderTut() {
    let el = $('#tut'); const st = S().tut ? S().tut.step : 99;
    const fin = st >= TUT.length && S().tutEnd === 0; // v96: Abschluss-Karte, bis der Spieler sie bestätigt
    if ((st >= TUT.length && !fin) || cur === 'galaxy') { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'tut'; el.className = 'tut'; document.body.append(el); }
    if (fin) { const k = 'end' + (S().post > 0 ? 'p' : ''); if (el.dataset.k === k) return; el.dataset.k = k;
      el.innerHTML = `<div class="th"><span class="step">Start complete</span><span class="sp"></span></div><b>You're all set</b><p>A new Signal Card arrives every hour while you're online. Slots hold up to ${RULES.STORE_H} hours of chests.</p><div class="bar">${TUT.map(() => '<i class="done"></i>').join('')}</div><button class="btn primary sm" data-act="tutEnd">${S().post > 0 ? 'Collect bonus card' : 'Got it'} ${IC.arrowR}</button>`;
      el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); return; }
    const s = TUT[st]; if (el.dataset.k === String(st)) return; el.dataset.k = st;
    el.innerHTML = `<div class="th"><span class="step">Start ${st + 1} / ${TUT.length}</span><span class="sp"></span><button class="btn ghost sm" data-act="tutSkip">Skip</button></div><b>${s.t}</b><p>${s.d}</p><div class="bar">${TUT.map((_, i) => `<i class="${i < st ? 'done' : i === st ? 'on' : ''}"></i>`).join('')}</div><button class="btn primary sm" data-act="tutGo">${s.b} ${IC.arrowR}</button>`;
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
  }
