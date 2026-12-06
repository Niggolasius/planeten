#!/bin/bash
# misst Layout-Verschiebungen in einem festen Ablauf
SH=$(cat /tmp/t/shift.js | tr '\n' ' ')
STEPS="const W=(ms)=>new Promise(r=>setTimeout(r,ms));const C=(s)=>{const e=document.querySelector(s);if(e)e.click();else window.__shift.push('MISSING '+s)};
(async()=>{Game.tutSkip&&Game.tutSkip();await W(300);
UI.go('home');await W(700);__phase('home idle');await W(2500);
__phase('home skip');Game.skip(5*3600e3);await W(800);Game.skip(20*3600e3);await W(800);UI.go('slots');await W(800);__phase('slots skip');Game.skip(3*3600e3);await W(800);Game.skip(30*3600e3);await W(800);UI.go('home');await W(800);__phase('home post');Game.cheat('post');await W(1200);
__phase('home claim');C('.top [data-act=claim]');await W(1200);
UI.go('planets');await W(800);__phase('planets select');C('.tile.pt');await W(600);document.querySelectorAll('.tile.pt')[1]&&document.querySelectorAll('.tile.pt')[1].click();await W(600);C('[data-id=\"i:sig\"]');await W(600);C('[data-id=\"i:key\"]');await W(600);C('[data-id=\"i:tok\"]');await W(600);
__phase('planets hover');document.querySelectorAll('.tile.pt').forEach(t=>t.dispatchEvent(new MouseEvent('mouseover',{bubbles:true})));await W(800);
UI.go('smarket');await W(900);__phase('market idle');await W(7000);
__phase('market live');C('[data-act=mfLive]');await W(8000);
__phase('market filter');C('[data-act=mf][data-v=rare]');await W(500);C('[data-act=mf][data-v=A]');await W(500);C('#main tbody tr[data-row]');await W(500);C('[data-act=mfReset]');await W(800);
__phase('market sell');C('[data-act=sTab][data-v=sell]');await W(800);
UI.go('slots');await W(900);__phase('slots');C('#main [data-row]');await W(600);document.querySelectorAll('#main [data-row]')[1]&&document.querySelectorAll('#main [data-row]')[1].click();await W(600);
UI.go('history');await W(900);__phase('history');C('#main [data-row]');await W(800);
const d=document.createElement('pre');d.id='shout';d.textContent='SHIFT\n'+window.__shift.join('\n')+'\nEND';document.body.append(d);})()"
cd /tmp/t && python3 /tmp/t/gen2.py shift "$SH; $STEPS"
timeout 150 google-chrome --headless=new --no-sandbox --use-gl=swiftshader --enable-unsafe-swiftshader --window-size=1280,800 --virtual-time-budget=60000 --dump-dom file:///tmp/t/shift.html 2>/dev/null > /tmp/t/shift.dom; python3 -c "import re,html;d=open(\"/tmp/t/shift.dom\").read();m=re.search(r\"<pre id=.shout.>(.*?)</pre>\",d,re.S);print(html.unescape(m.group(1)) if m else \"NO OUTPUT\")" | head -${1:-80}
