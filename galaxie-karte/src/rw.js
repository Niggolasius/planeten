const { chromium } = require('playwright'); const fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('file://'+process.cwd()+'/wachstum.html');const t=Date.now();const d=await p.evaluate(()=>render());
fs.writeFileSync('wachstum.png',Buffer.from(d.split(',')[1],'base64'));console.log((Date.now()-t)/1000,errs);await b.close();})();
