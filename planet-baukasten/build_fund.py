# Baut dist/fund-demo.html (Planeten-Fund: Post, Rakete, Aufdeckung, Fundkarte) aus src/. Aufruf: python3 build_fund.py
import pathlib
d = pathlib.Path(__file__).parent
t = (d/'src/fund-demo.template.html').read_text()
t = t.replace('/*@@KIT@@*/', (d/'src/planetkit.js').read_text())
t = t.replace('/*@@SND@@*/', (d/'src/planetsound.js').read_text())
(d/'dist/fund-demo.html').write_text(t)
print('ok', len(t))
