/* Einbettung des Signal-Popups (Nicolas' Standard: Funk-Ecke, Nebel, Orbit-Ringe, Bernstein, Regenbogen-Aura) in die Alpha.
   Läuft IM iframe. Spricht mit dem Spiel über parent.SigHost. */
const H = () => parent.SigHost;
document.documentElement.style.setProperty('--tb', '0px');
setTb = () => {}; toggleFs = () => {}; measureTb = () => {}; measureTbSafe = () => {};
$('fire').onclick = null;
$('rew').checked = false;           // Serie/Sammlung aus (noch nicht im Spiel)
// Fund kommt vom Spiel (echter Drop mit gewürfelten Werten), nicht aus dem Prototyp
makeFind = function () {
  const it = H().take(); if (!it) return null;
  const star = it.rarity === 'sun' || it.rarity === 'blackhole';
  return { rar: it.rarity, seed: it.seed, tier: star ? 4 : RAR.indexOf(it.rarity), serial: it.serial, item: it };
};
// Planet VOR der Öffnungs-Animation bauen und Shader vorkompilieren. Vorher lief das mitten in der Animation (Ruckler).
kit.randomPlanet = wrapB3(kit.randomPlanet.bind(kit));
const _makeFind = makeFind, _rp = kit.randomPlanet.bind(kit), _bp = kit.buildPlanet.bind(kit);
let pre = null, preJ = null, preG = null;
kit.randomPlanet = function (...a) { if (preJ) { const j = preJ; preJ = null; return j; } return _rp(...a); };
kit.buildPlanet = function (j, ...a) { if (preG && preG.j === j) { const g = preG.g; preG = null; return g; } return _bp(j, ...a); };
makeFind = function () { if (pre) { const f = pre; pre = null; return f; } return _makeFind(); };
function prep() {
  const f = _makeFind(); if (!f) return false;
  try { const j = _rp(f.seed, f.rar, { colors: 'random' }), g = _bp(j); preJ = j; preG = { j, g };
    pivot.add(g); Rr.compile(scene, cam); pivot.remove(g); } catch (e) { preJ = preG = null; }
  pre = f; return true;
}
const _openReveal = openReveal;
openReveal = async function () {
  if (state !== 'notice') return;
  H().full(); pending = H().left();
  await new Promise((r) => setTimeout(r, 40));
  if (!prep()) { closeDlg('No Signal left.'); return; }
  return _openReveal();
};
const _closeDlg = closeDlg;
closeDlg = async function (msg) { const it = cur && cur.item;
  // Sicherheitsnetz: falls eine Animation hängt (Tab im Hintergrund o. Ä.), nach 700 ms hart schließen
  await Promise.race([(IOS[curFx] && state !== 'notice') ? iosClose() : _closeDlg(null), new Promise((r) => setTimeout(r, 700))]);
  if (state === 'closing') { try { scrim.classList.remove('on'); dlg.classList.remove('on', 'won', 'rv'); dlg.getAnimations().forEach((a) => a.cancel()); running = false; clearStage(); } catch (e) {} state = 'idle'; } if (state === 'idle') dlg.style.opacity = ''; if (state === 'idle') H().idle(msg, it); };
const de = (n, d) => Number(n).toLocaleString('en-US', { maximumFractionDigits: d || 0, minimumFractionDigits: d || 0 });
const eO = (k) => 1 - Math.pow(1 - k, 3);
showResult = function (f) {
  const res = $('res'), acts = $('resActs'), tr = traits(f.json), it = f.item, st = H().stats(it), act = H().acts(it);
  const stats = st ? `<div class="stats st"><div><div class="l">Dust</div><div class="v">${de(st.dust)}<small> /h</small></div></div><div><div class="l">Chest</div><div class="v" style="font-family:inherit">${RAR_LABEL[f.rar]}<small> · 1 per hour</small></div></div>${H().am ? `<div class="amc"><div class="l">Antimatter</div><div class="v"><span class="ami">${H().amIcon ? H().amIcon() : ''}</span>+${H().am}</div></div>` : ''}</div>`
    : `<div class="stats st"><div style="grid-column:1/-1"><div class="l">Bonus drop</div><div class="v" style="font-family:inherit">Collectible · cannot be burned</div></div></div>`;
  res.innerHTML = `<div class="st"><span class="tag r-${f.rar}"><i></i>${RAR_LABEL[f.rar]}</span></div>
    <div class="st"><h2>Planet <span class="mono">#<span id="ser">00000</span></span></h2><div class="sub">${it.lock === 'start' ? 'Your first planet · bound to your account' : 'Added as a Steam item'}</div></div>
    ${stats}<div class="chips st">${tr.length ? tr.map((t) => `<span class="chip${t[0] === '✦' ? ' hot' : ''}">${t}</span>`).join('') : '<span class="chip">plain</span>'}</div>`;
  acts.innerHTML = `<button class="btn ghost" data-a="view">View</button><span style="flex:1"></span>${act.mine ? `${act.back ? `<button class="btn ghost" data-a="close">Close<kbd>Esc</kbd></button>` : ''}<button class="btn pri" data-a="mine">Place on a slot<kbd>Enter</kbd></button>` : `<button class="btn pri" data-a="close">Done<kbd>Enter</kbd></button>`}`;
  if (H().bp) res.insertAdjacentHTML('beforeend', `<div class="st bpgot"><span class="bi">${H().bpIcon ? H().bpIcon() : ''}</span><span>Blueprint added</span><span class="bn">+${H().bp}</span></div>`); // jede Signal-Karte = 1 Blaupause (Nicolas 06.12.)
  const bt = H().bonusTxt(); if (bt) res.insertAdjacentHTML('beforeend', `<div class="st bonus">${bt}</div>`);
  // Schlüssel-Fund: ruhige Zeile im Stil des Fensters, goldenes Schlüssel-Symbol, kleiner Feder-Moment (Nicolas 06.12.)
  if (H().key) { const n = H().key, tot = H().keys ? H().keys() : 0; res.insertAdjacentHTML('beforeend', `<div class="st kgot"><span class="ki">${H().keyIcon ? H().keyIcon() : ''}</span><span class="kt"><b>Key found</b><small>${H().keyB ? 'Account-bound · unlocks Slot 2 next' : 'Unlocks a mining slot'}</small></span><span class="kn">+${n}</span></div>`); }
  if (H().key) setTimeout(() => SX.key(), T(520));
  res.style.display = 'block'; acts.style.display = 'flex'; // Größe steht von Anfang an fest (kein Größenwechsel)
  const FX = H().openFx ? H().openFx() : 'steps';
  if (FX !== 'steps') { $('ser').textContent = String(f.serial).padStart(5, '0'); }
  else { const t0 = performance.now(), ser = $('ser'); (function up() { const k = Math.min(1, (performance.now() - t0) / T(700)); ser.textContent = String(Math.round(f.serial * eO(k))).padStart(5, '0'); if (k < 1) requestAnimationFrame(up); })();
  }
  state = 'result'; const main = acts.querySelector('.btn.pri') || acts.querySelector('[data-a=close]'); if (main) main.focus({ preventScroll: true });
};
// Aktionen der Ergebnis-Knöpfe ans Spiel
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a]'); if (!b || !dlg.contains(b)) return; const a = b.dataset.a;
  if (a === 'mine' || a === 'done') { e.stopImmediatePropagation(); if (state !== 'result') return;
    if (a === 'mine') closeDlg(H().mine(cur.item)); else closeDlg(); }
}, true);
const EMB = {
  // Funk-Ecke: neues Signal ist angekommen
  async notice() { if (state !== 'idle') return; $('snd').checked = !H().muted(); pending = H().left(); H().corner({ width: 360, height: 200 }); await showNotice(); if (state === 'notice') H().corner($('corner').getBoundingClientRect()); },
  // direkt aufdecken (aus der Post heraus)
  // Signal-Karte einlösen: die Karte klappt sich zum Fenster auf, dann springt der Planet heraus.
  // Kein Spannungs-Aufdecken. Planet wird VOR der Animation gebaut, das Fenster hat seine Endgröße.
  async open(src) {
    if (state !== 'idle') return; $('snd').checked = !H().muted(); pending = H().left();
    const FX = H().openFx ? H().openFx() : 'steps';
    const f = _makeFind(); if (!f) return; cur = f;
    f.json = _rp(f.seed, f.rar, { colors: 'random' }); group = _bp(f.json);
    const sph = new THREE.Box3().setFromObject(group).getBoundingSphere(new THREE.Sphere()); f.sph = sph.radius; f.fr = Math.min(sph.radius, f.json.shape.radius * 2.1);
    pivot.rotation.set(0, 0, 0); pivot.add(group); spinV = (f.json.motion && f.json.motion.spin || 0.1) * 1.5;
    halo.position.set(0, 0, -f.json.shape.radius * 1.2); halo.scale.setScalar(f.json.shape.radius * 5); halo.material.color.set('#3a4766'); halo.material.opacity = 0;
    try { Rr.compile(scene, cam); } catch (e) {}
    H().full(); state = 'reveal';
    const c = RAR_COLOR[f.rar];
    document.documentElement.style.setProperty('--rc', c);
    dlg.classList.remove('won', 'big'); rimReset(); dlg.classList.add('rv');
    $('noteBox').style.display = 'none'; $('vp').style.display = 'block'; $('hud').innerHTML = ''; $('skip').style.display = 'none';
    $('hdL').textContent = 'Signal Card · ' + timeStr(); $('hdR').innerHTML = ''; dlg.style.width = '600px';
    showResult(f); state = 'reveal'; const res = $('res'), acts = $('resActs');
    scrim.classList.add('on'); dlg.classList.add('on'); dlg.style.opacity = '1';
    resize(); dist = frameDist(f.fr); camD = dist; running = true;
    const wait = (ms) => new Promise((r) => setTimeout(r, T(ms)));
    const safe = (anims, ms) => setTimeout(() => anims.forEach((x) => { try { x && x.finish(); } catch (e) {} }), T(ms));
    // Endzustand: Planet sichtbar, Werte fertig, Rahmen in Seltenheitsfarbe
    const finalState = (pop) => {
      group.visible = true; group.scale.setScalar(1);
      dlg.classList.add('won'); rimWon(f); applyFundNebel(f); try { rarFx(RNEB[f.rar] ? f.rar : RAR[Math.min(4, f.tier | 0)]); } catch (er) {}
      $('hdR').innerHTML = `<span style="color:${c}">${RAR_LABEL[f.rar]}</span>`;
      halo.material.opacity = 0.15 + 0.25 * (1 + f.tier * 0.15);
      res.style.visibility = acts.style.visibility = ''; res.querySelectorAll('.st').forEach((e) => { e.style.opacity = 1; });
      if (pop) { S.reveal(f.tier); burst(f.tier, c); shake = 0.2 + f.tier * 0.15; }
    };
    const flash = (ms, a) => { const fl = document.createElement('div'); fl.style.cssText = `position:absolute;inset:0;z-index:40;pointer-events:none;background:radial-gradient(circle at 50% 35%,${c}${a || 'cc'},transparent 70%)`; dlg.appendChild(fl);
      fl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: T(ms), easing: OUT, fill: 'forwards' }); setTimeout(() => fl.remove(), T(ms + 30)); };
    const focusMain = () => { const pb = acts.querySelector('.btn.pri'); if (pb) pb.focus({ preventScroll: true }); };
    A(scrim, [{ opacity: 0 }, { opacity: 1 }], 200, OUT);
    const r1 = dlg.getBoundingClientRect();
    const r0 = src || { left: innerWidth / 2 - 75, top: innerHeight / 2 - 100, width: 150, height: 200 };
    const dx = (r0.left + r0.width / 2) - (r1.left + r1.width / 2), dy = (r0.top + r0.height / 2) - (r1.top + r1.height / 2);
    const fromCard = `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(${r0.width / r1.width},${r0.height / r1.height})`;
    S.open && S.open();

    dlg.dataset.fc = fromCard; curFx = FX; document.documentElement.dataset.ios = IOS[FX] ? FX : '';
    if (IOS[FX]) { await iosOpen(IOS[FX], f, { finalState, fromCard, dx, dy, r0, r1, c }); if (state !== 'reveal' && state !== 'result') return; }
    else if (FX === 'whole') {
      // 1) Ganz: Karte fliegt auf und ist sofort fertig. Ein Schlag, keine Staffelung.
      finalState(false);
      const mv = dlg.animate([{ transform: fromCard, opacity: .6 }, { transform: 'translate(-50%,-50%) scale(1.01)', opacity: 1, offset: .8 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], { duration: T(340), easing: 'cubic-bezier(.2,.8,.2,1)' });
      safe([mv], 500); await wait(300); if (state !== 'reveal') return;
      flash(420); S.reveal(f.tier); burst(f.tier, c); shake = 0.2 + f.tier * 0.12;
    } else if (FX === 'flash') {
      // 2) Blitz: kein Flug. Ein Lichtblitz in Seltenheitsfarbe, darunter steht alles fertig.
      finalState(false);
      const wf = document.createElement('div'); wf.style.cssText = `position:fixed;inset:0;z-index:50;pointer-events:none;background:radial-gradient(circle at 50% 45%,#fff,${c} 35%,transparent 75%)`; document.body.append(wf);
      const a1 = wf.animate([{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 0 }], { duration: T(520), easing: 'linear', fill: 'forwards' }); setTimeout(() => wf.remove(), T(560));
      const a2 = dlg.animate([{ opacity: 0 }, { opacity: 0, offset: .2 }, { opacity: 1 }], { duration: T(260), easing: OUT });
      safe([a1, a2], 700); await wait(120); S.reveal(f.tier); burst(f.tier, c); shake = 0.25 + f.tier * 0.15;
    } else if (FX === 'flip') {
      // 3) Drehen: Fenster erscheint als Kartenrückseite und dreht sich einmal um, Vorderseite ist fertig.
      const back = document.createElement('div'); back.className = 'cardback'; back.innerHTML = '<span class="sc-in"></span><span class="sc-t">SIGNAL CARD</span>'; dlg.appendChild(back);
      const m1 = dlg.animate([{ transform: 'translate(-50%,-50%) perspective(1400px) rotateY(0deg) scale(.92)' }, { transform: 'translate(-50%,-50%) perspective(1400px) rotateY(90deg) scale(.98)' }], { duration: T(220), easing: 'cubic-bezier(.5,0,.9,.5)', fill: 'forwards' });
      await wait(220); back.remove(); finalState(false); m1.cancel();
      const m2 = dlg.animate([{ transform: 'translate(-50%,-50%) perspective(1400px) rotateY(-90deg) scale(.98)' }, { transform: 'translate(-50%,-50%) perspective(1400px) rotateY(0deg) scale(1)' }], { duration: T(300), easing: 'cubic-bezier(.15,.7,.3,1.15)' });
      safe([m2], 500); flash(380, '99'); S.reveal(f.tier); burst(f.tier, c); shake = 0.2 + f.tier * 0.12;
    } else if (FX === 'unfold') {
      // 4) Aufklappen: Karte fliegt auf, dann klappen die Werte in EINER Bewegung auf (alles auf einmal, Balken schon voll).
      group.visible = true; group.scale.setScalar(1); res.style.visibility = acts.style.visibility = ''; res.querySelectorAll('.st').forEach((e) => { e.style.opacity = 1; });
      const mv = dlg.animate([{ transform: fromCard }, { transform: 'translate(-50%,-50%)' }], { duration: T(320), easing: 'cubic-bezier(.2,.8,.2,1)' });
      const cl = res.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 100% 0)', offset: .45 }, { clipPath: 'inset(0 0 0% 0)' }], { duration: T(560), easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' });
      safe([mv, cl], 800); await wait(300); if (state !== 'reveal' && state !== 'result') return;
      finalState(true); flash(380, '88');
    } else if (FX === 'zoom') {
      // 5) Heranzoomen: Fenster ist sofort fertig da, nur der Planet kommt aus der Tiefe nach vorn.
      finalState(false);
      const a2 = dlg.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(.97)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)' }], { duration: T(200), easing: OUT });
      group.scale.setScalar(0.05); tween(520, (k) => group.scale.setScalar(Math.max(0.05, 0.05 + 0.95 * (1 - Math.pow(1 - k, 4)))), (k) => k);
      safe([a2], 400); await wait(380); S.reveal(f.tier); burst(f.tier, c); flash(360, '77'); shake = 0.15 + f.tier * 0.12;
    } else {
      // 6) Schritt für Schritt (bisher): Karte hebt sich, klappt auf, Planet springt, Werte gestaffelt, Zahlen zählen hoch
      res.style.visibility = acts.style.visibility = 'hidden'; group.visible = false; group.scale.setScalar(0.001);
      const gc = document.createElement('div'); gc.className = 'ghostcard'; gc.innerHTML = '<span class="sc-in"></span><span class="sc-t">SIGNAL CARD</span>';
      Object.assign(gc.style, { left: r0.left + 'px', top: r0.top + 'px', width: r0.width + 'px', height: r0.height + 'px' }); document.body.append(gc);
      dlg.style.visibility = 'hidden';
      gc.animate([{ transform: 'none' }, { transform: 'translateY(-8px) scale(1.06)' }], { duration: T(150), easing: OUT, fill: 'forwards' }); await wait(150);
      dlg.style.visibility = '';
      gc.animate([{ opacity: 1 }, { opacity: 0 }], { duration: T(140), easing: IN, fill: 'forwards' }); setTimeout(() => gc.remove(), T(160));
      dlg.animate([{ transform: fromCard }, { transform: 'translate(-50%,-50%) scale(1.012)', offset: 0.8 }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: T(360), easing: 'cubic-bezier(.2,.8,.2,1)' });
      await wait(330); if (state === 'closing' || state === 'idle') { gc.remove(); return; }
      group.visible = true; const bk = (k) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); };
      tween(460, (k) => group.scale.setScalar(Math.max(0.001, 0.25 + 0.75 * bk(k))), (k) => k);
      S.reveal(f.tier); burst(f.tier, c); shake = 0.25 + f.tier * 0.15; flash(700, 'aa');
      dlg.classList.add('won'); rimWon(f); applyFundNebel(f); try { rarFx(RNEB[f.rar] ? f.rar : RAR[Math.min(4, f.tier | 0)]); } catch (er) {}
      $('hdR').innerHTML = `<span style="color:${c}">${RAR_LABEL[f.rar]}</span>`;
      const h0 = halo.material.opacity; tween(500, (k) => halo.material.opacity = h0 + (0.15 + 0.25 * (1 + f.tier * 0.15) - h0) * k, eOut);
      res.style.visibility = acts.style.visibility = '';
      const unf = res.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)' }], { duration: T(520), easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' });
      const barA = [...res.querySelectorAll('.stats.q b')].map((b, i) => b.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: T(620), delay: T(380 + i * 90), easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' }));
      const rowA = [...res.querySelectorAll('.st'), acts].map((el, i) => el.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: T(260), delay: T(120 + i * 40), easing: OUT, fill: 'both' }));
      safe([unf, ...barA, ...rowA], 1400);
    }
    if (state === 'reveal') state = 'result';
    focusMain();
  },
  hide() { if (state === 'notice') closeDlg(); },
  get state() { return state; }
};
window.EMB = EMB;

/* ===== Nicolas 05.12. 21:32: sanfte Drop-Klänge, Erkennungs-Klang je Seltenheit, Schlüssel-Klang,
   Rahmen + Nebel färben sich beim Aufdecken in die Seltenheit ===== */
const SX = (() => {
  const out = () => { const a = AC(); if (!a) return null; if (!a._sx) { const c = a.createDynamicsCompressor(); c.threshold.value = -18; c.ratio.value = 3; const g = a.createGain(); g.gain.value = 0.9; g.connect(c); c.connect(a.destination); a._sx = g; } return a; };
  // weicher Anschlag (Marimba/Glas)
  const MET = { metall: { p: [[1, 1, 1], [2.76, 0.32, 0.55], [5.4, 0.14, 0.3], [8.93, 0.05, 0.18]], att: 0.002, dm: 1.5, lv: 0.85 },
    metallruhig: { p: [[1, 1, 1], [2.0, 0.18, 0.8], [2.76, 0.22, 0.7], [4.07, 0.08, 0.5]], att: 0.02, dm: 3.5, lv: 0.6, det: 2.2 } };
  function met(m, f, lvl, dly, dec) { const a = out(); if (!a) return; const t = a.currentTime + (dly || 0), D = Math.min(4, (dec || 0.5) * m.dm), lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = m.det ? 2800 : 7500; lp.connect(a._sx);
    m.p.forEach(([k, q, dd]) => [0, m.det || 0].forEach((dt, j) => { if (j && !m.det) return; const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = f * k + dt;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(lvl * m.lv * q * (m.det ? 0.6 : 1), t + m.att); g.gain.exponentialRampToValueAtTime(0.0001, t + D * dd); o.connect(g); g.connect(lp); o.start(t); o.stop(t + D + 0.05); })); }
  function mal(f, lvl, dly, dec, bright) { const a = out(); if (!a) return; const fl = H().snd ? H().snd() : 'sanft'; try { const dk = H().opt('wz-dropsnd', 'metallruhig'); if (dk !== 'wie' && parent.Sfx.voiceAs && parent.Sfx.voiceAs(dk, f, lvl, dly, dec)) return; if (parent.Sfx && parent.Sfx.voice && parent.Sfx.voice(f, lvl, dly, dec)) return; } catch (er) {} if (MET[fl]) return met(MET[fl], f, lvl, dly, dec); const t = a.currentTime + (dly || 0), D = dec || 0.5, lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = bright || 3600; const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(lvl, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + D);
    [[1, 1], [2, 0.1], [3.98, 0.08]].forEach(([m, k]) => { const o = a.createOscillator(), og = a.createGain(); o.type = 'sine'; o.frequency.value = f * m; og.gain.value = k; o.connect(og); og.connect(lp); o.start(t); o.stop(t + D + 0.05); });
    lp.connect(g); g.connect(a._sx);
    if (H().bass && H().bass() && f < 1400 && lvl > 0.05) { const o = a.createOscillator(), bg = a.createGain(), bl = a.createBiquadFilter(); bl.type = 'lowpass'; bl.frequency.value = 200; let bf = f; while (bf > 110) bf /= 2;
      o.type = 'sine'; o.frequency.setValueAtTime(bf * 1.5, t); o.frequency.exponentialRampToValueAtTime(bf, t + 0.07); bg.gain.setValueAtTime(0.0001, t); bg.gain.linearRampToValueAtTime(Math.min(0.4, lvl * 2.6), t + 0.01); bg.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(0.6, D));
      o.connect(bl); bl.connect(bg); bg.connect(a._sx); o.start(t); o.stop(t + D + 0.05); } }
  // Glocke mit langem Ausklang
  function bell(f, lvl, dly, dec) { const a = out(); if (!a) return; const t = a.currentTime + (dly || 0), D = dec || 1.6;
    [[1, 1, 1], [2.76, 0.25, 0.5], [5.4, 0.1, 0.3]].forEach(([m, k, dd]) => { const o = a.createOscillator(), g = a.createGain(); o.type = 'sine'; o.frequency.value = f * m; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(lvl * k, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + D * dd); o.connect(g); g.connect(a._sx); o.start(t); o.stop(t + D + 0.05); }); }
  // weiche Fläche (Pad) für große Momente
  function pad(fs, lvl, dly, dur) { const a = out(); if (!a) return; const t = a.currentTime + (dly || 0), lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(1800, t + dur * 0.5); const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(lvl, t + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); lp.connect(g); g.connect(a._sx);
    fs.forEach((f) => [0, 4].forEach((det) => { const o = a.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = det; o.connect(lp); o.start(t); o.stop(t + dur + 0.05); })); }
  // weiches Luft-Rauschen (gefiltert, leise)
  function air(d, f1, f2, lvl, dly) { const a = out(); if (!a) return; const t = a.currentTime + (dly || 0), n = Math.floor(a.sampleRate * d), b = a.createBuffer(1, n, a.sampleRate), c = b.getChannelData(0); let br = 0; for (let i = 0; i < n; i++) { br = br * 0.92 + (Math.random() * 2 - 1) * 0.08; c[i] = br * 3 * Math.sin(Math.PI * i / n); }
    const s = a.createBufferSource(); s.buffer = b; const fl = a.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(f1, t); fl.frequency.exponentialRampToValueAtTime(f2, t + d); const g = a.createGain(); g.gain.value = lvl; s.connect(fl); fl.connect(g); g.connect(a._sx); s.start(t); }
  const N = (st) => 523.25 * Math.pow(2, st / 12); // C5 + Halbtöne
  // Erkennungs-Motive: Common 1 Ton, Rare Quinte, Epic Moll-Arpeggio, Legendary Dur-Arpeggio + Glocke, Mythic Fanfare + Funkeln + Fläche
  const SIG = {
    common() { mal(N(7), 0.16, 0, 0.45); },
    rare() { mal(N(4), 0.15, 0, 0.5); mal(N(11), 0.14, 0.11, 0.7); },
    epic() { [0, 3, 7, 12].forEach((s, i) => mal(N(s - 3), 0.13, i * 0.085, 0.8, 4200)); air(0.8, 900, 3200, 0.05, 0.1); },
    legendary() { [0, 4, 7, 12, 16].forEach((s, i) => mal(N(s), 0.12, i * 0.08, 0.9, 4600)); bell(N(24), 0.07, 0.42, 2.2); pad([N(-12), N(-5)], 0.05, 0.1, 2.2); },
    mythic() { [0, 4, 7, 11, 14, 19].forEach((s, i) => mal(N(s), 0.12, i * 0.07, 1, 5200)); [24, 28, 31, 36].forEach((s, i) => bell(N(s), 0.045, 0.5 + i * 0.09, 2.4)); pad([N(-12), N(-8), N(-5)], 0.06, 0, 3); air(1.6, 300, 4000, 0.06, 0); }
  };
  return { mal, bell, pad, air, N, SIG,
    key() { [N(19), N(24), N(28)].forEach((f, i) => bell(f, 0.08, i * 0.06, 1.4)); mal(N(31), 0.07, 0.2, 0.9, 6000); [0, 1, 2, 3, 4, 5].forEach((i) => mal(N(31 + (i % 3) * 5), 0.025, 0.35 + i * 0.05, 0.25, 8000)); } };
})();
// alle Popup-Klänge weich: keine Rechteck-/Sägezahn-Töne, Rauschen gedämpft
tone = function (f, d, g = 0.08, type = 'sine', delay = 0, f2) { const a = AC(); if (!a) return; SX.mal(f2 ? Math.sqrt(f * f2) : f, Math.min(0.12, g * (type === 'sine' ? 1 : 0.7)), delay, Math.max(0.12, Math.min(1.2, d * 1.2)), 2400); };
noise = function (d, f, g = 0.3, q = 1, delay = 0, f2) { SX.air(Math.min(1.4, d * 1.2), Math.min(2400, f), Math.min(2400, f2 || f), Math.min(0.08, g * 0.18), delay); };
S.signal = () => { SX.mal(SX.N(7), 0.1, 0, 0.5); SX.mal(SX.N(12), 0.09, 0.12, 0.7); };
S.open = () => { SX.air(0.45, 300, 1400, 0.07); SX.mal(SX.N(0), 0.06, 0.05, 0.35); };
S.close = () => { SX.air(0.2, 1200, 400, 0.04); };
S.step = (i) => SX.mal(SX.N([0, 2, 4, 7, 9, 12][Math.min(5, i | 0)]), 0.08, 0, 0.25);
S.crack = () => { SX.mal(196, 0.14, 0, 0.18, 900); SX.air(0.12, 1600, 500, 0.06); };
S.scan = () => { SX.air(1.2, 200, 700, 0.04); };
S.whoosh = () => SX.air(1, 250, 2200, 0.08);
S.tick = () => SX.mal(2093, 0.03, 0, 0.06, 5000);
const RNEB = { common: ['#2b313c', '#1f2631', '#363d4a', '#0b0d12'], rare: ['#123e78', '#0b4a63', '#1c2f74', '#070d1a'], epic: ['#4f1b86', '#2a1166', '#71209a', '#0d0819'],
  legendary: ['#83500c', '#5a2a08', '#94701c', '#140c04'], mythic: ['#84102e', '#4c0a44', '#a31d3c', '#15050b'], sun: ['#8a6a10', '#6a3a08', '#a08018', '#150e03'], blackhole: ['#3a1a6a', '#120830', '#5a2a8a', '#05030c'] };
let _rarNow = 'common';
{ const mf = makeFind; makeFind = function () { const f = mf.apply(this, arguments); if (f) _rarNow = f.rar; return f; }; }
const rarFx = (r) => { try { document.documentElement.dataset.myth = H().opt('wz-myth', '2'); document.documentElement.dataset.cbg = H().opt('wz-cbg', '2'); } catch (er) {} const n = RNEB[r] || RNEB.common; [dlg, $('corner')].forEach((e) => { if (!e) return; ['--n1', '--n2', '--n3', '--n0'].forEach((k, i) => e.style.setProperty(k, n[i])); e.style.setProperty('--rarc', r === 'common' ? '#aeb6c4' : (RAR_COLOR[r] || '#cfd6e4')); e.dataset.rar = r; }); };
const rarOff = () => [dlg, $('corner')].forEach((e) => { if (!e) return; ['--n1', '--n2', '--n3', '--n0', '--rarc'].forEach((k) => e.style.removeProperty(k)); delete e.dataset.rar; });
S.reveal = (tier) => { const rc = getComputedStyle(document.documentElement).getPropertyValue('--rc').trim().toLowerCase(), byC = Object.keys(RAR_COLOR).find((k) => RAR_COLOR[k].toLowerCase() === rc && RNEB[k]); const r = byC || RAR[Math.min(4, tier | 0)] || 'common'; rarFx(r); (SX.SIG[RAR[Math.min(4, tier)]] || SX.SIG.common)(); };
{ const rr = rimReset; rimReset = function () { rarOff(); return rr.apply(this, arguments); }; }

// Nicolas 22:10: Farbe muss stimmen, sobald die Karte sichtbar ist (nicht erst beim Ton). rimWon läuft in finalState/Schritt-Pfad.
{ const rw = rimWon; rimWon = function (f) { const out = rw.apply(this, arguments); try { rarFx(f && RNEB[f.rar] ? f.rar : RAR[Math.min(4, (f && f.tier) | 0)]); } catch (er) {} return out; }; }

/* ===== Nicolas 06.12.: 10 Öffnen-Varianten mit Handy-Gefühl (Feder-Physik, weicher Hintergrund, Ursprung der Karte) ===== */
let curFx = '';
// gedämpfte Feder (Antwortzeit in s, Dämpfung 0..1) → Position 0..1 über die Zeit
const spring = (resp, z) => { const w = 2 * Math.PI / resp, wd = w * Math.sqrt(Math.max(1e-4, 1 - z * z));
  const x = (t) => t <= 0 ? 0 : z < 1 ? 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + z * w / wd * Math.sin(wd * t)) : 1 - Math.exp(-w * t) * (1 + w * t);
  return { x, dur: Math.min(1.4, Math.max(0.25, -Math.log(0.003) / (Math.min(z, 1) * w))) }; };
const sprAnim = (el, sp, frame, delay) => { const N = 48, kf = []; for (let i = 0; i <= N; i++) { const t = i / N * sp.dur; kf.push(Object.assign(frame(sp.x(t), t), { offset: i / N })); }
  return el.animate(kf, { duration: T(sp.dur * 1000), delay: T(delay || 0), easing: 'linear', fill: 'both' }); };
const BASE = 'translate(-50%,-50%)', SHEET = 'cubic-bezier(.32,.72,0,1)';
const IOS = {
  i1: { n: 'Sheet', sp: [0.5, 0.88], bg: { blur: 14, scale: 0.985 }, dim: 0.34, frame: (s) => ({ transform: `${BASE} translateY(${(1 - s) * innerHeight * 0.75}px)`, opacity: Math.min(1, 0.4 + s * 2) }), out: 'down' },
  i2: { n: 'App launch', sp: [0.42, 0.84], bg: { blur: 16, scale: 0.955 }, dim: 0.3, card: true, out: 'card' },
  i3: { n: 'Bouncy', sp: [0.5, 0.62], bg: { blur: 10, scale: 0.98 }, dim: 0.4, frame: (s) => ({ transform: `${BASE} scale(${0.55 + 0.45 * s})`, opacity: Math.min(1, s * 2.5) }), out: 'shrink' },
  i4: { n: 'Alert', sp: [0.34, 1], bg: { blur: 8, scale: 1 }, dim: 0.42, frame: (s) => ({ transform: `${BASE} scale(${1.16 - 0.16 * s})`, opacity: Math.min(1, s * 1.8) }), out: 'fade' },
  i5: { n: 'Rubber band', sp: [0.56, 0.55], bg: { blur: 12, scale: 0.98 }, dim: 0.36, frame: (s) => ({ transform: `${BASE} translateY(${-(1 - s) * 340}px) scaleY(${1 + Math.max(0, s - 1) * 0.6})`, opacity: Math.min(1, 0.3 + s * 2) }), out: 'up' },
  i6: { n: 'Soft lens', sp: [0.46, 0.96], bg: { blur: 18, scale: 0.99 }, dim: 0.3, frame: (s) => ({ transform: `${BASE} scale(${1.07 - 0.07 * s})`, filter: `blur(${Math.max(0, (1 - s) * 16).toFixed(2)}px)`, opacity: Math.min(1, s * 1.4) }), out: 'lens' },
  i7: { n: 'Island', sp: [0.5, 0.8], bg: { blur: 12, scale: 0.98 }, dim: 0.36, island: true, out: 'island' },
  i8: { n: 'Card tilt', sp: [0.55, 0.72], bg: { blur: 10, scale: 0.97 }, dim: 0.38, frame: (s) => ({ transform: `${BASE} perspective(1200px) translateY(${(1 - s) * 160}px) rotateX(${(1 - s) * 34}deg) scale(${0.9 + 0.1 * s})`, opacity: Math.min(1, s * 2) }), out: 'tilt' },
  i9: { n: 'Depth', sp: [0.52, 0.9], bg: { blur: 5, scale: 0.9, dim: true }, dim: 0.5, frame: (s) => ({ transform: `${BASE} translateY(${(1 - s) * innerHeight * 0.7}px) scale(${0.96 + 0.04 * s})`, opacity: 1 }), out: 'down' },
  i10: { n: 'Pulse', sp: [0.4, 0.78], bg: { blur: 12, scale: 0.975 }, dim: 0.36, pulse: true, frame: (s) => ({ transform: `${BASE} scale(${0.88 + 0.12 * s})`, opacity: Math.min(1, s * 2.2) }), out: 'shrink' }
};
async function iosOpen(v, f, o) {
  const sp = spring(v.sp[0], v.sp[1]); scrim.style.background = `rgba(5,6,8,${v.dim})`;
  try { H().bg && H().bg(Object.assign({ ms: Math.round(sp.dur * 700) }, v.bg)); } catch (e) {}
  o.finalState(false); const res = $('res'), acts = $('resActs'); acts.getAnimations().forEach((x) => x.cancel());
  let a;
  if (v.card) { const sx = o.r0.width / o.r1.width, sy = o.r0.height / o.r1.height;
    a = sprAnim(dlg, sp, (s) => ({ transform: `translate(calc(-50% + ${o.dx * (1 - s)}px),calc(-50% + ${o.dy * (1 - s)}px)) scale(${sx + (1 - sx) * s},${sy + (1 - sy) * s})`, borderRadius: `${Math.max(6, 22 - 16 * s)}px`, opacity: Math.min(1, 0.5 + s * 3) }));
  } else if (v.island) { const sp2 = spring(0.55, 0.82);
    a = sprAnim(dlg, sp, (s, t) => { const h = sp2.x(Math.max(0, t - 0.09)); return { transform: BASE, clipPath: `inset(0 ${Math.max(-2, (1 - s) * 38)}% ${Math.max(-2, (1 - h) * 90)}% ${Math.max(-2, (1 - s) * 38)}% round ${Math.round(28 - 22 * h)}px)`, opacity: Math.min(1, s * 3) }; });
  } else a = sprAnim(dlg, sp, v.frame);
  // Inhalt folgt leicht versetzt (weich nach oben)
  const sc = spring(0.45, 0.9); [...res.querySelectorAll('.st'), acts].forEach((e, i) => sprAnim(e, sc, (s) => ({ transform: `translateY(${(1 - s) * 10}px)`, opacity: Math.min(1, s * 1.3) }), 60 + i * 34));
  const gs = spring(0.5, v.pulse ? 0.5 : 0.66); group.scale.setScalar(0.3); tween(gs.dur * 1000, (k) => group.scale.setScalar(Math.max(0.05, 0.3 + 0.7 * gs.x(k * gs.dur))), null);
  await new Promise((r) => setTimeout(r, T(Math.min(320, sp.dur * 520)))); if (state !== 'reveal') return;
  S.reveal(f.tier); burst(f.tier, o.c); shake = 0.06 + f.tier * 0.05;
  if (v.pulse) { await a.finished.catch(() => {}); if (state !== 'reveal' && state !== 'result') return; a.cancel(); const p = spring(0.3, 0.45); sprAnim(dlg, p, (s) => ({ transform: `${BASE} scale(${1 + 0.035 * Math.sin(Math.min(1, s) * Math.PI)})`, opacity: 1 })); }
}
async function iosClose() {
  if (state === 'closing' || state === 'idle') return; state = 'closing'; S.close();
  const v = IOS[curFx] || IOS.i4, ms = v.out === 'down' || v.out === 'card' ? 300 : 220;
  try { H().bg && H().bg(null, ms); } catch (e) {}
  const cs = getComputedStyle(dlg), now = { transform: cs.transform, opacity: 1, filter: 'blur(0px)', clipPath: 'inset(0 0 0 0 round 6px)' };
  const end = { down: { transform: `${BASE} translateY(${innerHeight * 0.8}px)`, opacity: 1 }, up: { transform: `${BASE} translateY(-280px)`, opacity: 0 },
    shrink: { transform: `${BASE} scale(.9)`, opacity: 0 }, fade: { transform: `${BASE} scale(.96)`, opacity: 0 }, lens: { transform: `${BASE} scale(1.04)`, opacity: 0, filter: 'blur(12px)' },
    tilt: { transform: `${BASE} perspective(1200px) translateY(120px) rotateX(24deg) scale(.92)`, opacity: 0 }, island: { transform: BASE, opacity: 0.4, clipPath: 'inset(0 38% 92% 38% round 28px)' },
    card: { transform: dlg.dataset.fc || `${BASE} scale(.6)`, opacity: 0, borderRadius: '22px' } }[v.out];
  const k0 = { transform: now.transform }; Object.keys(end).forEach((k) => { if (k !== 'transform') k0[k] = k === 'opacity' ? 1 : now[k] || cs[k]; });
  dlg.getAnimations().forEach((x) => { try { x.commitStyles(); } catch (e) {} x.cancel(); });
  A(scrim, [{ opacity: 1 }, { opacity: 0 }], ms, SHEET);
  await A(dlg, [k0, end], ms, v.out === 'down' || v.out === 'card' ? SHEET : 'cubic-bezier(.4,0,.9,.6)');
  dlg.getAnimations().forEach((x) => x.cancel()); ['transform', 'filter', 'clipPath', 'borderRadius', 'opacity'].forEach((k) => { dlg.style[k] = ''; });
  scrim.classList.remove('on'); scrim.style.background = ''; dlg.classList.remove('on'); running = false; clearStage(); dlg.classList.remove('won', 'rv'); state = 'idle';
}

// erst jetzt melden: das Spiel öffnet oft sofort, alles oben muss dann schon stehen
H().ready();
