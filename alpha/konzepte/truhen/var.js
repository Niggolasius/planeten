// Truhen-Öffnen Varianten (Mock-Zustände) – wird per Playwright in die gebaute Alpha injiziert
window.CV = (v, st) => {
  document.querySelectorAll('.cv,.lbl').forEach((e) => e.remove());
  const C = { common: '#aeb6c8', rare: '#3fb6ff', epic: '#a970ff', legendary: '#ffbe3d', mythic: '#ff3f7a' };
  const R = ['common', 'rare', 'epic', 'legendary', 'mythic'], L = { common: 'Common', rare: 'Rare', epic: 'Epic', legendary: 'Legendary', mythic: 'Mythic' };
  const ch = (r) => UI.IC.chest(C[r]), cr = (r) => UI.IC.crystal(C[r]);
  // 34 Truhen, Ergebnis-Kristalle (fest, damit alle Varianten dasselbe zeigen)
  const rows = []; const add = (r, n, res) => { for (let i = 0; i < n; i++) rows.push({ r, k: res[i] || r }); };
  add('common', 19, { 4: 'rare', 11: 'rare' }); add('rare', 8, { 2: 'epic' }); add('epic', 4, {}); add('legendary', 2, { 1: 'mythic' }); add('mythic', 1, {});
  const VAL = { common: 1, rare: 3, epic: 10, legendary: 40, mythic: 200 };
  const shown = st === 'run' ? 14 : rows.length; const got = {}; R.forEach((r) => (got[r] = 0)); rows.slice(0, shown).forEach((x) => got[x.k]++);
  const val = rows.slice(0, shown).reduce((a, x) => a + VAL[x.k], 0);
  const tal = () => `<div class="tal">${R.map((r) => `<div style="--c:${C[r]}" class="${got[r] ? '' : 'z'}">${cr(r)}<b>${got[r]}</b><small>${L[r]}</small></div>`).join('')}</div>`;
  const hd = (t, s) => `<div class="hd"><div><b>${t}</b><br><small>${s}</small></div><span class="sp"></span><span class="pr">${shown} / ${rows.length}</span></div>`;
  const sub = '19× Common · 8× Rare · 4× Epic · 2× Legendary · 1× Mythic';
  const ft = st === 'run' ? `<div class="ft"><button class="b">Reveal all <kbd>Space</kbd></button><span class="sp"></span><button class="b" disabled style="opacity:.45">Done <kbd>Enter</kbd></button></div>` : `<div class="ft"><button class="b">Sell crystals · ${val} Dust</button><span class="sp"></span><button class="b p">Done <kbd>Enter</kbd></button></div>`;
  let h = '';
  if (v === 'A') {
    h = `<div class="box">${hd('Open 34 Chests', sub)}<div class="grid">${rows.map((x, i) => i < shown ? `<div class="c o ${x.k !== x.r ? 'up' : ''}" style="--c:${C[x.r]};--k:${C[x.k]}">${cr(x.k)}</div>` : `<div class="c w" style="--c:${C[x.r]}">${ch(x.r)}</div>`).join('')}</div>${tal()}<div class="val"><b>${val}</b><small>Dust value · sell at the trader</small></div>${ft}</div>`;
  } else if (v === 'B') {
    const x = st === 'run' ? rows[11] : rows[31];
    h = `<div class="box" style="--k:${C[x.k]}">${hd('Open 34 Chests', sub)}<div class="stage"><div class="rays"></div><div class="big"><div class="body">${ch(x.r)}</div><div class="lid">${ch(x.r)}</div><div class="cry">${cr(x.k)}</div></div><div class="cap"><b>${L[x.k]} Crystal</b><small>from a ${L[x.r]} Chest${x.k !== x.r ? ' · upgrade!' : ''}</small></div></div>
      <div class="q">${rows.map((y, i) => `<span class="${i < shown - 1 ? 'd' : ''}">${ch(y.r)}</span>`).slice(Math.max(0, shown - 3), shown + 14).join('')}<i>${rows.length - shown} left</i></div>${tal()}${ft}</div>`;
  } else if (v === 'C') {
    const top = rows.slice(0, shown).reduce((a, x) => (R.indexOf(x.k) > R.indexOf(a.k) ? x : a), rows[0]);
    h = st === 'run' ? `<div class="box"><div class="hd"><div><b>Opening 34 Chests …</b><br><small>${sub}</small></div></div><div class="burst">${['common', 'common', 'rare', 'epic', 'legendary', 'mythic', 'rare', 'common'].map((r, i) => `<span style="--r:${(i % 2 ? 1 : -1) * (4 + i)}deg">${ch(r)}</span>`).join('')}</div><div style="padding:6px 18px 18px;color:#8d93b5;font-size:12px;text-align:center">0,6 s gemeinsames Rütteln, dann sofort das Ergebnis</div></div>`
      : `<div class="box">${hd('34 Chests opened', sub)}<div class="rows">${R.slice().reverse().map((r) => `<div class="r ${got[r] ? '' : 'z'}" style="--c:${C[r]}">${cr(r)}<span class="n">${L[r]} Crystal</span><span class="x">×${got[r]}</span><span class="v">${got[r] * VAL[r]} Dust</span></div>`).join('')}</div>
      <div class="best" style="--c:${C[top.k]}">${cr(top.k)}<span>Best find: <b style="color:${C[top.k]}">${L[top.k]} Crystal</b> from a ${L[top.r]} Chest</span></div><div class="val" style="border-top:1px solid #22263f"><b>${val}</b><small>Dust value in total</small></div>${ft}</div>`;
  } else if (v === 'D') {
    const from = [...document.querySelectorAll('.irow[data-id^="i:ch_"]')], to = [...document.querySelectorAll('.irow[data-id^="i:cr_"]')];
    if (st === 'run') {
      const pts = [[0, 0, .35], [0, 1, .6], [1, 1, .5], [1, 2, .3], [2, 2, .7], [3, 4, .45], [0, 0, .8]];
      h = pts.map(([a, b, t]) => { const A = from[a].getBoundingClientRect(), B = to[b].getBoundingClientRect(); const x0 = A.left + 20, y0 = A.top + 20, x1 = B.left + 20, y1 = B.top + 20; const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * 50; const ang = Math.atan2(y - y0, x - x0), len = Math.hypot(x - x0, y - y0) * .6;
        return `<div class="trail" style="--k:${C[R[b]]};left:${x - Math.cos(ang) * len}px;top:${y - Math.sin(ang) * len + 11}px;width:${len}px;transform:rotate(${ang}rad)"></div><div class="fly" style="--k:${C[R[b]]};left:${x - 11}px;top:${y - 11}px">${cr(R[b])}</div>`; }).join('');
      h += `<div class="tst"><b>Opening 34 Chests · ${shown} / 34</b><small>Crystals fly straight into your list, no window. Esc skips.</small></div>`;
    } else h = `<div class="tst"><b>34 Chests opened</b><div class="t">${R.map((r) => got[r] ? `<span style="--c:${C[r]}">${cr(r)}+${got[r]}</span>` : '').join('')}</div><small>${val} Dust value · <u>Sell all</u></small></div>`;
  }
  const d = document.createElement('div'); d.className = 'cv v' + v; d.innerHTML = h; document.body.append(d);
  const l = document.createElement('div'); l.className = 'lbl'; l.textContent = v + ' · ' + ({ A: 'Raster', B: 'Bühne', C: 'Ergebnis-Karte', D: 'Ohne Fenster' })[v] + (st === 'run' ? ' · läuft' : ' · fertig'); document.body.append(l);
};
