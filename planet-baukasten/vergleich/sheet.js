const { chromium } = require('playwright');
const fs=require('fs');
(async () => {
  const b = await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
  const p = await b.newPage({ viewport: { width: 1300, height: 900 } });
  await p.route('**/cdn.jsdelivr.net/**', r => { const u=new URL(r.request().url()); r.fulfill({path: u.pathname.replace('/npm/three@0.147.0','npm/package').replace(/^\//,''), contentType:'application/javascript'}); });
  const errs=[]; p.on('pageerror', e=>errs.push(e.message)); p.on('console', m=>{ if(m.type()==='error') errs.push(m.text()); });
  await p.goto('file://' + process.cwd() + '/sheet.html');
  const jobs = JSON.parse(fs.readFileSync(process.argv[2]));
  for (const j of jobs) {
    await p.evaluate(j2 => renderSheet(j2.specs, j2.cols, j2.title, j2.tile), j);
    await (await p.$('#out')).screenshot({path: j.file});
  }
  console.log('ERRS', errs);
  await b.close();
})();
