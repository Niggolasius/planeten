const { chromium } = require('playwright'); const fs=require('fs');
(async()=>{
  const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const p=await b.newPage({viewport:{width:1700,height:1200}});
  const errs=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')errs.push(m.text())});
  await p.goto('file://'+process.cwd()+'/sheet2.html');
  for(const j of JSON.parse(fs.readFileSync(process.argv[2]))){ const t=Date.now(); await p.evaluate(j2=>renderSheet(j2),j);
    const data=await p.evaluate(()=>document.getElementById('out').toDataURL('image/png'));
    fs.writeFileSync(j.file,Buffer.from(data.split(',')[1],'base64')); console.log(j.file,(Date.now()-t)/1000+'s'); }
  console.log('ERRS',errs.slice(0,10)); await b.close();
})();
