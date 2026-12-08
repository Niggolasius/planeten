const { chromium } = require('playwright');
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  p.on('console', (m) => console.log(m.text())); p.on('pageerror', (e) => console.log('ERR', e.message));
  for (const v of (process.argv[2] || 'A,B,C,D').split(',')) { await p.goto('file://' + __dirname + '/scene.html#' + v); await p.reload(); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 120000 }); await p.screenshot({ path: __dirname + '/v' + v + '.png' }); console.log('ok', v); }
  await b.close(); })();
