/* Alpha – Vollbild-Abläufe: Signal aufdecken (Fund v2, Drehen) und Verbrennen (Explosion, Friedhof-Replay). */
const Flow = (() => {
  const $ = (s, el) => (el || document).querySelector(s);
  const ov = () => $('#overlay');
  let busy = false, queue = [], sound = false, sigKind = 'sig';
  const IC = () => UI.IC;

  function open(html) { const o = ov(); o.innerHTML = html; o.hidden = false; busy = true; }
  function shut() { const o = ov(); o.hidden = true; o.innerHTML = ''; Gfx.close(); busy = false; UI.render(); }
  function flash(op) { const f = $('#flash'); f.style.transition = 'none'; f.style.opacity = op || 0.8; requestAnimationFrame(() => { f.style.transition = 'opacity .9s ease-out'; f.style.opacity = 0; }); }

  // ---------- Signal: neues Popup (Nicolas' Standard) im iframe ----------
  let frame = null, fReady = false, fWait = [], sigQueue = [], sigOpen = false;
  function ensureFrame(cb) {
    if (fReady) { cb(); return; } fWait.push(cb); if (frame) return;
    const raw = document.getElementById('sigtpl').textContent.trim();
    let html = new TextDecoder().decode(Uint8Array.from(atob(raw), (c) => c.charCodeAt(0)));
    html = html.replace('/*@@THREE@@*/', () => document.getElementById('lib-three').textContent).replace('/*@@KIT@@*/', () => document.getElementById('lib-kit').textContent);
    if (document.documentElement.dataset.skin === 'legacy') html = html.replace('</style>', ':root{--bg:#0c0e1f;--surf:#11142a;--surf2:#161a33;--line:#262c4a;--line2:#1d2240;--ink:#eef0f7;--ink2:#b3b8cc;--mute:#8189a3}body,.mono,.app .post b{font-family:Inter,system-ui,sans-serif}h1,h2,h3{font-family:"Exo 2",Inter,sans-serif}</style><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Exo+2:wght@600;700&family=Inter:wght@400;500;600;700&display=swap">'); // Legacy-Skin (08.12.): nur Schrift + Flächenfarben, Aufbau bleibt Nicolas' Standard
    frame = document.createElement('iframe'); frame.id = 'sigFrame'; frame.title = 'Signal'; frame.setAttribute('allowtransparency', 'true');
    frame.className = 'sigframe off'; document.body.append(frame);
    frame.srcdoc = html;
  }
  const W = () => frame && frame.contentWindow && frame.contentWindow.EMB;
  window.SigHost = {
    ready() { fReady = true; const L = fWait; fWait = []; L.forEach((f) => f()); },
    muted: () => Sfx.muted,
    opt: (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } },
    snd: () => { try { return localStorage.getItem('wz-snd') || 'sanft'; } catch (e) { return 'sanft'; } },
    bass: () => { try { return localStorage.getItem('wz-snd') === 'sanftbass'; } catch (e) { return false; } },
    openFx: () => { try { return localStorage.getItem('planet-alpha-openfx') || 'i3'; } catch (e) { return 'i3'; } },
    left: () => Game.S.post + sigQueue.length,
    more: () => sigQueue.length > 0 || Game.S.post > 0,
    // nächsten Fund holen: erst Zusatz-Drop aus der Warteschlange, dann neues Signal
    // eine Signal-Karte einlösen. Zusatz-Drop (Sonne/Loch) geht direkt ins Inventar und wird im Ergebnis genannt.
    bonus: null,
    take() {
      const r = Game.openPost(Object.assign({}, UI.forceOpt(), { kind: sigKind })); if (!r.ok) return null;
      this.bonus = r.bonus || null; this.key = r.key || 0; this.keyB = r.keyB || 0; this.am = r.am || 0; this.bp = 0; // Early Access: Blueprints unsichtbar (werden trotzdem gespeichert)
      return r.item;
    },
    bonusTxt() { const b = this.bonus; return (b ? '✦ Bonus drop: ' + UI.rname(b) + ' is in your inventory!' : ''); },
    keys: () => Game.S.bag.key || 0,
    amTot: () => Game.S.bag.am || 0,
    amIcon: () => UI.IC.am,
    bpIcon: () => UI.IC.bp,
    keyIcon: () => UI.IC.key,
    sigLeft: () => Game.sigAll(),
    stats(it) { return pstats(it); },
    acts(it) {
      const free = Game.S.slots.find((s) => !s.pid), can = free && RAR.includes(it.rarity) && !it.lock || (free && it.lock === 'start');
      if (it.lock === 'start') return { mine: false, mineMain: false, back: true }; // Tutorial: Einsetzen lernt der Spieler selbst im Inventar (Nicolas 06.12.)
      return { mine: !!can, mineMain: !!can, back: true };
    },
    mine(it) { const free = Game.S.slots.find((s) => !s.pid); if (!free) return 'No free slot.'; const r = Game.assign(free.id, it.id); return r.ok ? UI.rname(it) + ' is now mining on Slot ' + (Game.S.slots.indexOf(free) + 1) + '.' : r.msg; },
    // Hintergrund (Spiel) hinter dem Drop-Fenster weich machen: Unschärfe + leicht zurückweichen (06.12.)
    bg(o, ms) { const els = [document.querySelector('.app'), document.getElementById('ui2')].filter(Boolean), cv = 'cubic-bezier(.32,.72,0,1)';
      els.forEach((e) => { if (!o) { const d = ms || 260; e.style.transition = `filter ${d}ms ${cv}, transform ${d}ms ${cv}, border-radius ${d}ms ${cv}`; e.style.filter = ''; e.style.transform = ''; e.style.borderRadius = ''; clearTimeout(e._bgT); e._bgT = setTimeout(() => { e.style.transition = ''; e.style.transformOrigin = ''; e.style.overflow = ''; }, d + 60); return; }
        clearTimeout(e._bgT); e.style.transformOrigin = '50% 50%'; e.style.overflow = 'hidden'; e.style.transition = `filter ${o.ms}ms ${cv}, transform ${o.ms}ms ${cv}, border-radius ${o.ms}ms ${cv}`;
        e.style.filter = `blur(${o.blur || 0}px) saturate(1.12)${o.dim ? ' brightness(.7)' : ''}`; e.style.transform = o.scale && o.scale !== 1 ? `scale(${o.scale})` : ''; e.style.borderRadius = o.scale && o.scale < 0.96 ? '16px' : ''; }); },
    full() { frame.style.width = frame.style.height = ''; frame.classList.remove('off', 'corner'); frame.classList.add('full'); sigOpen = true; busy = true; window.__sigFull = true; try { frame.focus(); frame.contentWindow.focus(); } catch (e) {} },
    corner(r) { if (sigOpen) return; frame.classList.remove('off', 'full'); frame.classList.add('corner'); const h = Math.ceil(r.height + 44), w = Math.ceil(r.width + 44); frame.style.width = w + 'px'; frame.style.height = h + 'px'; },
    idle(msg, it) {
      try { this.bg(null); } catch (e) {}
      frame.classList.remove('full', 'corner'); frame.classList.add('off'); frame.style.width = frame.style.height = ''; window.__sigFull = false;
      const was = sigOpen; sigOpen = false; busy = false; try { frame.blur(); window.focus(); } catch (e) {}
      if (was) { UI.render(); if (msg) UI.toast(msg, 'ok'); else if (it) UI.toast(UI.rname(it) + ' is in your inventory.', 'ok'); }
    }
  };
  setTimeout(() => { try { ensureFrame(() => {}); } catch (e) {} }, 2500);
  function openSignal(rect, kind) { if (Game.sigAll() <= 0 || busy) return; sigKind = kind || 'sig'; busy = true; const r = rect ? { left: rect.left, top: rect.top, width: rect.width, height: rect.height } : null; ensureFrame(() => { busy = false; W().open(r); }); }
  // Funk-Ecke, wenn ein neues Signal ankommt (nicht während eines Ablaufs)
  function notifySignal() { if (busy || UI.cur === 'galaxy') return; ensureFrame(() => { if (!busy) W().notice(); }); }
  addEventListener('keydown', (e) => {
    if (sigOpen && frame && (e.key === 'Escape' || e.key === 'Enter')) { e.preventDefault(); try { const d = frame.contentDocument; d.dispatchEvent(new KeyboardEvent('keydown', { key: e.key, bubbles: true })); } catch (er) {} return; }
    if (!busy) return;
    if (e.key === 'ArrowRight') Gfx.nudge(2.2); if (e.key === 'ArrowLeft') Gfx.nudge(-2.2);
  });

  // ---------- Verbrennen ----------
  let style = 'supernova';
  try { style = localStorage.getItem('planet-alpha-burnstyle') || 'supernova'; } catch (e) {}
  // Verbrennen (Nicolas 06.12.): kurz und knackig. Nur „Bist du sicher?“, dann sofort ein kurzer Knall, kein Timer, kein Ergebnis-Bildschirm.
  function openBurn(it) {
    if (!it) return;
    if (Gfx.isStar(it.rarity)) { UI.toast('Suns and Black Holes cannot be burned', 'err'); return; }
    const why = Game.canBurn(it); if (why) { UI.toast(why, 'err'); return; }
    const g = Game.burnGain(it.rarity, it);
    const m = UI.modal('Are you sure?', `<p style="margin:0">${UI.rname(it)} will be burned forever. You get <b>+${UI.de(g.staub)} Stardust</b>${g.keyP ? ` and a ${UI.de(g.keyP, 1)}% chance at a Key` : ''}. ${it.lock === 'burn' ? ' You also get <b>1 account-bound Key</b>, guaranteed.' : ''}${it.lock === 'start' ? ' This is <b>your first planet</b>. It gives only a little Dust and no Key chance.' : ''} It stays in the Graveyard as a memory.</p>`,
      `<span class="hint">Enter = Burn · Esc = No</span><button class="btn" data-act="closeModal">No</button><button class="btn danger" id="cOk">${UI.IC.fire} Yes, burn it</button>`);
    const ok = m.querySelector('#cOk'); ok.onclick = () => { UI.closeModal(true); quickBurn(it); }; m._enter = () => ok.click(); setTimeout(() => ok.focus(), 30);
  }
  function quickBurn(it) {
    const snap = Object.assign({}, it), r = Game.burn(it.id, style);
    if (!r.ok) { UI.toast(r.msg, 'err'); return; }
    boomThen(snap, r.res, true);
  }
  // kurzer Knall, danach Belohnungskarte mit „Einsammeln“ (Nicolas 06.12.: Gutschrift passiert schon beim Ja, die Karte ist der Dopamin-Moment)
  function boomThen(it, res, live) {
    open(`<div id="bMid" class="qb-mid"></div>`); const o = ov(); o.classList.add('qb');
    let closed = false, card = false; const tier = RAR.indexOf(it.rarity), c = RAR_COLOR[it.rarity];
    const fin = () => { if (closed) return; closed = true; removeEventListener('keydown', key, true); clearTimeout(safety); Sfx.ok();
      const st = $('#stage'); [st, o].forEach((e) => e && !e.hidden && e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }));
      setTimeout(() => { [st, o].forEach((e) => e && e.getAnimations().forEach((a) => a.cancel())); o.classList.remove('qb'); shut(); }, 160); };
    const showCard = () => { if (card || closed) return; card = true; clearTimeout(safety); const mid = $('#bMid'); if (!mid) return; o.style.cursor = '';
      mid.innerHTML = `<div class="bres" role="dialog" aria-label="Reward" style="--rc:${c}">
        <div class="bh"><span>${live ? 'Burned' : 'Replay'}</span><span class="sp"></span><span style="color:${c}">${RAR_LABEL[it.rarity]}</span></div>
        <div class="bb"><div class="bt">${UI.rnameH ? UI.rnameH(it) : UI.rname(it)}</div><div class="bsub">${live ? 'Gone forever. It stays in the Graveyard as a memory.' : 'Reward from back then'}</div>
          <div class="bst"><div><div class="l">Stardust</div><div class="v"><span class="bi">${UI.IC.staub}</span>+<b id="bDust">0</b></div></div></div>
          ${res.key ? `<div class="kgot"><span class="ki">${UI.IC.key}</span><span class="kt"><b>Key found</b><small>${res.keyB ? 'Account-bound · unlocks Slot 3 next' : 'Unlocks a mining slot'}</small></span><span class="kn">+1</span></div>` : ''}
        </div>
        <div class="bf"><button class="btn primary lg" id="bClaim">${live ? 'Collect' : 'Close'}<kbd>Enter</kbd></button></div></div>`;
      const t0 = performance.now(), el = $('#bDust'), n = res.staub || 0;
      (function up() { if (!el.isConnected) return; const k = Math.min(1, (performance.now() - t0) / 520); el.textContent = UI.de(Math.round(n * (1 - Math.pow(1 - k, 3)))); if (k < 1) requestAnimationFrame(up); })();
      Sfx.coin && Sfx.coin(3); if (res.key) setTimeout(() => Sfx.unlock(), 420);
      const b = $('#bClaim'); b.onclick = (e) => { e.stopPropagation(); fin(); }; setTimeout(() => b.focus({ preventScroll: true }), 60); };
    // vor der Karte: Klick/Taste springt direkt zur Karte. Mit Karte: Enter/Leertaste/Esc = Einsammeln
    const key = (e) => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); e.stopPropagation(); card ? fin() : showCard(); } };
    addEventListener('keydown', key, true); o.onclick = () => { if (!card) showCard(); }; const safety = setTimeout(showCard, 3500);
    Gfx.burnShow(it, (ev) => { if (ev.t === 'ready') { Gfx.detonate({ quick: true }); Sfx.burnPop(tier); } if (ev.t === 'done') setTimeout(showCard, 120); });
    Gfx.setBurnStyle(style);
  }
  function replay(g) {
    if (!g) return; const it = { rarity: g.rarity, seed: g.seed, serial: g.serial };
    const s0 = style; style = g.style || style; boomThen(it, { staub: g.staub, key: g.key }, false); style = s0;
  }


  return { openSignal, notifySignal, openBurn, replay, busy: () => busy, frame: () => frame, sigOpen: () => sigOpen };
})();
