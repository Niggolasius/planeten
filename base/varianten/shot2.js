const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
  await p.goto('file://' + __dirname + '/' + (process.argv[2]||'vergleich') + '.html'); await p.waitForTimeout(500); await p.screenshot({ path: __dirname + '/' + (process.argv[3]||'vergleich-base') + '.png', fullPage: true }); await b.close(); })();
