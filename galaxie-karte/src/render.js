const { chromium } = require('playwright'); const fs=require('fs');
(async()=>{
  const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const p=await b.newPage({viewport:{width:1400,height:820}});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto('file://'+process.cwd()+'/karte.html');
  for(const w of process.argv.slice(2).map(Number)){ const t=Date.now(); const d=await p.evaluate(w=>render(w),w);
    fs.writeFileSync('z'+w+'.png',Buffer.from(d.split(',')[1],'base64')); console.log(w,(Date.now()-t)/1000+'s'); }
  console.log('ERRS',errs.slice(0,10)); await b.close();
})();
