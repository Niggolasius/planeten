const { chromium } = require('playwright');const fs=require('fs');const {prep}=require('./setup.js');
const bg='data:image/jpeg;base64,'+fs.readFileSync('bg.jpg').toString('base64');
const css={common:fs.readFileSync('css/common.css','utf8'),b:fs.readFileSync('css/b.css','utf8'),c:fs.readFileSync('css/c.css','utf8')};
(async()=>{const b=await chromium.launch();
for(const [w,h] of [[1280,800],[1920,1080]]) for(const v of ['a','b','c']){
 const p=await b.newPage({viewport:{width:w,height:h}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.route('**/planeten-alpha.html',async r=>{r.fulfill({body:fs.readFileSync('/mnt/project-files/alpha/dist/planeten-alpha.html'),headers:{'content-type':'text/html; charset=utf-8'}})});
 await prep(p);
 await p.evaluate(({v,css,bg})=>{document.querySelectorAll('.toasts,#ui2swtab,#tut').forEach(e=>e.style.display='none');
  if(v!=='a'){const s=document.createElement('style');s.textContent=css.common+'\n'+css[v];document.head.append(s);document.documentElement.dataset.skin=v;document.documentElement.style.setProperty('--bgimg',`url(${bg})`);}
  // Slot 2 (Epic) auswählen wie im Referenzbild nicht nötig; Slot 1 bleibt
 },{v,css,bg});
 await p.waitForTimeout(2500);
 await p.screenshot({path:`${v.toUpperCase()}-${w}.png`});
 if(errs.length)console.log(v,w,errs);await p.close();}
await b.close();})();
