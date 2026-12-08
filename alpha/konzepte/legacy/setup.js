const { chromium } = require('playwright');
async function prep(p){
  await p.addInitScript(()=>{try{localStorage.setItem('ui2-sw-hidden','1')}catch(e){} let x=123457; Math.random=()=>{x^=x<<13;x>>>=0;x^=x>>>17;x^=x<<5;x>>>=0;return x/4294967296;};});
  await p.goto('file:///mnt/project-files/alpha/dist/planeten-alpha.html');await p.waitForTimeout(2500);
  await p.evaluate(()=>{
    Game.tutSkip();
    for(let i=0;i<20;i++)Game.cheat('key');
    for(let i=0;i<5;i++){const r=Game.unlockSlot();}
    Game.cheat('planets');Game.cheat('planets');Game.cheat('chests');Game.cheat('staub');Game.cheat('am');
    const S=Game.S; const free=()=>S.slots.filter(s=>!s.pid);
    const ord={mythic:0,legendary:1,epic:2,rare:3,common:4};
    const pl=S.items.filter(i=>i.t==='planet'&&!S.slots.some(s=>s.pid===i.id)&&i.lock!=='start'&&i.lock!=='burn').sort((a,b)=>ord[a.rarity]-ord[b.rarity]);
    let k=0; const fs=free(); for(let i=0;i<fs.length-1&&k<pl.length;i++){Game.assign(fs[i].id,pl[k++].id);}
    Game.skip&&Game.skip(3*3600*1000);
  });
  await p.waitForTimeout(500);
  await p.evaluate(()=>UI.go('home'));await p.waitForTimeout(1500);
}
module.exports={prep};
if(require.main===module)(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:800}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));await prep(p);
await p.screenshot({path:'A-1280.png'});
require('fs').writeFileSync('home.html',await p.evaluate(()=>document.querySelector('.app').outerHTML));
console.log(errs.join('\n'), await p.evaluate(()=>JSON.stringify(Game.S.slots.map(s=>[s.n,s.pid&&Game.byId(s.pid).rarity]))));await b.close();})();
