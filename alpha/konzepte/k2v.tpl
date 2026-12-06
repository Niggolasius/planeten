<!doctype html><html lang="de"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap" rel="stylesheet">
<style>/*@@VARS@@*/
*{box-sizing:border-box}html,body{margin:0}
body{width:1280px;height:800px;overflow:hidden;background:var(--bg);color:var(--ink);font:400 13px/1.4 'IBM Plex Sans',sans-serif;display:grid;grid-template-rows:44px 1fr 26px;grid-template-columns:200px 1fr 320px}
.top{position:relative}.top:after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:2px;background:var(--hair,transparent)}
.mono{font-family:'IBM Plex Mono',monospace}
.top{grid-column:1/-1;display:flex;align-items:center;gap:14px;padding:0 12px;background:var(--chrome-g,var(--chrome));color:var(--chrome-ink);border-bottom:1px solid var(--chrome-line)}
.logo{background:var(--logo-g,none);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:var(--logo-fill,currentColor);font:700 13px 'IBM Plex Mono';letter-spacing:.08em;color:var(--logo,var(--chrome-ink))}
.cmd{flex:0 0 380px;height:28px;display:flex;align-items:center;gap:8px;padding:0 10px;background:var(--chrome-2);border:1px solid var(--chrome-line);border-radius:4px;color:var(--chrome-mute)}
.cmd kbd{margin-left:auto}
kbd{display:inline-grid;place-items:center;min-width:18px;height:18px;padding:0 4px;border:1px solid var(--line);border-bottom-width:2px;border-radius:3px;background:var(--surf);font:500 10.5px 'IBM Plex Mono';color:var(--ink2)}
.bulk kbd{background:rgba(255,255,255,.1)!important;border-color:rgba(255,255,255,.25)!important;color:var(--bulk-ink,var(--chrome-ink))!important}.top kbd,.bulk kbd{background:var(--chrome-2);border-color:var(--chrome-line);color:var(--chrome-ink)}
.res{margin-left:auto;display:flex;gap:16px;font:500 12px 'IBM Plex Mono'}
.res span{color:var(--chrome-mute)}.res b{color:var(--chrome-num,var(--chrome-ink));font-weight:600}
.side{background:var(--side-g,var(--side));border-right:1px solid var(--line);padding:10px 0;color:var(--side-ink,var(--ink2))}
.grp{padding:12px 14px 4px;font:600 10.5px 'IBM Plex Mono';letter-spacing:.1em;color:var(--mute);text-transform:uppercase}
.nav{display:flex;align-items:center;gap:8px;padding:5px 14px}
.nav .c{margin-left:auto;font:500 11.5px 'IBM Plex Mono';color:var(--mute)}
.nav.on{background:var(--nav-on,var(--surf));color:var(--nav-on-ink,var(--ink));font-weight:600;box-shadow:inset 3px 0 0 var(--acc)}
.nav .y{color:var(--warn);font-weight:600}
.main{display:flex;flex-direction:column;min-width:0;background:var(--main-g,var(--surf))}
.bar{display:flex;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--line);background:var(--tbl,var(--surf))}
.bar h1{margin:0 10px 0 0;font:600 16px 'IBM Plex Sans'}
.fl{white-space:nowrap;height:24px;display:inline-flex;align-items:center;gap:6px;padding:0 8px;border:1px solid var(--line);border-radius:4px;background:var(--surf2);font-size:12px;color:var(--ink2)}
.fl.on{border-color:var(--acc);color:var(--acc-text,var(--acc));background:var(--acc-soft)}
.fl i{width:8px;height:8px;border-radius:2px;display:inline-block}
table{width:100%;border-collapse:collapse;background:var(--tbl,var(--surf))}
th{background-attachment:fixed!important;text-align:left;font:600 10.5px 'IBM Plex Mono';letter-spacing:.06em;text-transform:uppercase;color:var(--mute);padding:7px 10px;border-bottom:1px solid var(--line);background:var(--surf2);white-space:nowrap}
th.s:after{content:' ↓';color:var(--acc)}
td{padding:0 10px;height:38px;border-bottom:1px solid var(--line2);white-space:nowrap}
td.n{font:500 12.5px 'IBM Plex Mono';text-align:right}
tr.sel td{background:var(--acc-soft)}tr.cur td{background:var(--cur-g,var(--acc-soft2));background-attachment:fixed;box-shadow:inset 0 1px 0 var(--acc),inset 0 -1px 0 var(--acc)}
tr.cur td:first-child{box-shadow:inset 3px 0 0 var(--acc),inset 0 1px 0 var(--acc),inset 0 -1px 0 var(--acc)}
.cb{width:14px;height:14px;border:1.5px solid var(--cb);border-radius:3px;display:inline-block;vertical-align:middle}
.cb.on{background:var(--acc-g,var(--acc));border-color:var(--acc);position:relative}.cb.on:after{content:'';position:absolute;left:3px;top:0;width:4px;height:8px;border:solid var(--on-acc);border-width:0 2px 2px 0;transform:rotate(45deg)}
.pl{display:flex;align-items:center;gap:10px;font-weight:600}.pl img{width:30px;height:30px;object-fit:contain}
.rr{display:inline-flex;align-items:center;gap:6px;font-size:12px}.rr i{width:8px;height:8px;border-radius:2px}
.ch{display:inline-flex;gap:2px}.ch i{width:5px;height:12px;background:var(--ok);border-radius:1px}.ch i.o{background:var(--off)}
.job{font-size:12px;padding:2px 6px;border-radius:3px;background:var(--tag);color:var(--ink2)}
.job.m{background:var(--m-bg);color:var(--m-ink)}.job.h{background:var(--h-bg);color:var(--h-ink)}
.bulk{margin-top:auto;display:flex;align-items:center;gap:12px;padding:10px 14px;background:var(--bulk-g,var(--chrome-g,var(--chrome)));color:var(--bulk-ink,var(--chrome-ink));border-top:1px solid var(--chrome-line)}
.bulk b{color:var(--bulk-ink,var(--chrome-num,var(--chrome-ink)));white-space:nowrap}.bulk .a{white-space:nowrap;display:flex;align-items:center;gap:6px;color:var(--bulk-ink2,var(--chrome-ink2))}
.bulk .d{color:var(--danger-l)}
.insp{background:var(--surf);border-left:1px solid var(--line);padding:14px;overflow:hidden}
.insp .img{height:200px;display:grid;place-items:center;background:var(--stage-g,var(--stage));border:1px solid var(--line2);border-radius:4px}
.insp .img img{height:180px}
.insp h2{margin:12px 0 0;font:600 18px 'IBM Plex Sans'}
.insp .sub{color:var(--mute);font:400 11.5px 'IBM Plex Mono'}
dl{display:grid;grid-template-columns:auto 1fr;gap:6px 12px;margin:14px 0;font-size:12.5px}
dt{color:var(--mute)}dd{margin:0;text-align:right;font:500 12px 'IBM Plex Mono'}
.btns{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.b{height:30px;display:flex;align-items:center;justify-content:center;gap:8px;border:1px solid var(--line);border-radius:4px;background:var(--surf2);font:500 12.5px 'IBM Plex Sans';box-shadow:0 1px 0 #00000014}
.b.p{background:var(--acc-g,var(--acc));border-color:var(--acc-bd);color:var(--on-acc)}.b.x{color:var(--danger)}
.b kbd{height:16px;min-width:16px;font-size:10px}
.b.p kbd{background:transparent;border-color:color-mix(in srgb,var(--on-acc) 45%,transparent);color:var(--on-acc)}
.status{grid-column:1/-1;display:flex;align-items:center;gap:18px;padding:0 12px;background:var(--side);border-top:1px solid var(--line);font:500 11.5px 'IBM Plex Mono';color:var(--ink2)}
.status .ok:before{content:'● ';color:var(--ok)}.status .w{color:var(--warn)}
.toast{position:absolute;right:336px;bottom:84px;background:var(--surf);border:1px solid var(--line);border-left:3px solid var(--ok);border-radius:4px;padding:8px 12px;box-shadow:0 8px 24px #00000026;font-size:12.5px}
.toast u{color:var(--acc-text,var(--acc));text-decoration:none;margin-left:10px;font-weight:600}
</style></head><body>
<div class="top"><span class="logo">PLANETEN</span><div class="cmd">Befehl oder Seriennummer …<kbd>Strg</kbd><kbd>K</kbd></div>
 <div class="res"><span>Staub <b>2.100</b></span><span>Keys <b>3</b></span><span>Frag <b>5/8</b></span><span>Ti <b>224</b></span><span>Au <b>204</b></span><span>Pt <b>200</b></span><span>Di <b>200</b></span><span>U <b>12</b></span><span>Steam <b>25,00 €</b></span></div></div>
<div class="side">
 <div class="grp">Station</div>
 <div class="nav">Post<span class="c y">2 neu</span></div><div class="nav">Plätze<span class="c">4 / 5</span></div><div class="nav">Werkstatt<span class="c">5/8</span></div><div class="nav">Werft<span class="c">1</span></div>
 <div class="grp">Inventar</div>
 <div class="nav on">Planeten<span class="c">9</span></div><div class="nav">Schatzsucher<span class="c">2</span></div><div class="nav">Rohstoffe<span class="c">8</span></div><div class="nav">UFOs<span class="c">1</span></div>
 <div class="grp">Handel</div>
 <div class="nav">Ingame-Markt</div><div class="nav">Steam-Markt</div><div class="nav">Vermietung<span class="c">3</span></div>
 <div class="grp">Archiv</div>
 <div class="nav">Friedhof<span class="c">4</span></div><div class="nav">Logbuch</div>
</div>
<div class="main">
 <div class="bar"><h1>Planeten</h1><span class="fl on">Alle 9</span><span class="fl"><i style="background:#9aa0ad"></i>Common 3</span><span class="fl"><i style="background:#3d8bff"></i>Rare 2</span><span class="fl"><i style="background:#a35cff"></i>Epic 2</span><span class="fl"><i style="background:#ffa21a"></i>Legendary 1</span><span class="fl"><i style="background:#ff3d6e"></i>Mythic 1</span></div>
 <table><thead><tr><th></th><th>Planet</th><th class="s">Seltenheit</th><th>Ladungen</th><th>Einsatz</th><th style="text-align:right">Ertrag / h</th><th style="text-align:right">Steam</th></tr></thead><tbody>
 <tr class="sel cur"><td><span class="cb on"></span></td><td><div class="pl"><img src="img/hi/c2.png">Mythic #00058</div></td><td><span class="rr"><i style="background:#ff3d6e"></i>Mythic</span></td><td><span class="ch"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i class="o"></i></span></td><td><span class="job">frei</span></td><td class="n">8 U</td><td class="n">412,00 €</td></tr>
 <tr><td><span class="cb"></span></td><td><div class="pl"><img src="img/hi/c6.png">Legendary #00509</div></td><td><span class="rr"><i style="background:#ffa21a"></i>Legendary</span></td><td><span class="ch"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i class="o"></i></span></td><td><span class="job">frei</span></td><td class="n">7 Di</td><td class="n">64,50 €</td></tr>
 <tr><td><span class="cb"></span></td><td><div class="pl"><img src="img/hi/c0.png">Epic #02258</div></td><td><span class="rr"><i style="background:#a35cff"></i>Epic</span></td><td><span class="ch"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i class="o"></i><i class="o"></i></span></td><td><span class="job h">Suche · 34 min</span></td><td class="n">—</td><td class="n">11,20 €</td></tr>
 <tr class="sel"><td><span class="cb on"></span></td><td><div class="pl"><img src="img/hi/c5.png">Epic #02257</div></td><td><span class="rr"><i style="background:#a35cff"></i>Epic</span></td><td><span class="ch"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span></td><td><span class="job">frei</span></td><td class="n">3 Pt</td><td class="n">10,80 €</td></tr>
 <tr><td><span class="cb"></span></td><td><div class="pl"><img src="img/hi/c4.png">Rare #07053</div></td><td><span class="rr"><i style="background:#3d8bff"></i>Rare</span></td><td><span class="ch"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span></td><td><span class="job m">Mining · Lager 6/10 h</span></td><td class="n">4 Au</td><td class="n">1,90 €</td></tr>
 <tr><td><span class="cb"></span></td><td><div class="pl"><img src="img/hi/c8.png">Rare #07052</div></td><td><span class="rr"><i style="background:#3d8bff"></i>Rare</span></td><td><span class="ch"><i></i><i></i><i></i><i></i><i></i><i class="o"></i><i class="o"></i><i class="o"></i><i class="o"></i></span></td><td><span class="job">frei</span></td><td class="n">4 Au</td><td class="n">1,85 €</td></tr>
 <tr><td><span class="cb"></span></td><td><div class="pl"><img src="img/hi/c7.png">Common #18343</div></td><td><span class="rr"><i style="background:#9aa0ad"></i>Common</span></td><td><span class="ch"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span></td><td><span class="job m">Mining · Lager 2/10 h</span></td><td class="n">3 Ti</td><td class="n">0,09 €</td></tr>
 <tr><td><span class="cb"></span></td><td><div class="pl"><img src="img/hi/c1.png">Common #18345</div></td><td><span class="rr"><i style="background:#9aa0ad"></i>Common</span></td><td><span class="ch"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span></td><td><span class="job">frei</span></td><td class="n">3 Ti</td><td class="n">0,09 €</td></tr>
 <tr><td><span class="cb"></span></td><td><div class="pl"><img src="img/hi/c3.png">Common #18344</div></td><td><span class="rr"><i style="background:#9aa0ad"></i>Common</span></td><td><span class="ch"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span></td><td><span class="job">frei</span></td><td class="n">3 Ti</td><td class="n">0,08 €</td></tr>
 </tbody></table>
 <div class="bulk"><b>2 markiert</b><span class="a"><kbd>M</kbd>Mining</span><span class="a"><kbd>S</kbd>Schatzsuche</span><span class="a"><kbd>V</kbd>Verkaufen 422,80 €</span><span class="a d"><kbd>B</kbd>Verbrennen</span><span class="a" style="margin-left:auto"><kbd>Esc</kbd>aufheben</span></div>
</div>
<div class="insp">
 <div class="img"><img src="img/hi/c2.png"></div>
 <h2>Mythic #00058</h2><div class="sub">seed 1052907 · baukasten b2 · id 7f3a…c21</div>
 <dl><dt>Gedroppt</dt><dd>03.12. 09:41</dd><dt>Im Umlauf / verbrannt</dt><dd>31 / 9</dd><dt>Mining</dt><dd>8 Uran / h</dd><dt>Ladungen</dt><dd>11 / 12</dd><dt>Merkmale</dt><dd>Ring, Streifen, Kristalle</dd><dt>Burn-Ertrag</dt><dd>6.000 Staub · 24 Frag.</dd></dl>
 <div class="btns"><div class="b p"><kbd>M</kbd>In Mining</div><div class="b"><kbd>S</kbd>Suche</div><div class="b"><kbd>F</kbd>Hinfliegen</div><div class="b"><kbd>V</kbd>Verkaufen</div><div class="b x" style="grid-column:1/-1"><kbd>B</kbd>Verbrennen …</div></div>
</div>
<div class="toast">Rare #07053: 24 Gold abgeholt<u>Rückgängig</u></div>
<div class="status"><span class="ok">Online · Server 38 ms</span><span>Nächstes Signal 2:41:09</span><span class="w">2 Signale ungeöffnet</span><span>Mining +7 Rohstoffe/h</span><span style="margin-left:auto">? Tastenkürzel</span></div>
</body></html>
