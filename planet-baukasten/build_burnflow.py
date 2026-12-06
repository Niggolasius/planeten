# Baut dist/burn-flow.html (klickbarer Verbrenn-Ablauf) aus src/. Aufruf: python3 build_burnflow.py
import pathlib
d = pathlib.Path(__file__).parent
t = (d/'src/burn-flow.template.html').read_text()
t = t.replace('/*@@KIT@@*/', (d/'src/planetkit.js').read_text())
t = t.replace('/*@@EXPLODE@@*/', (d/'src/explode.js').read_text())
t = t.replace('/*@@XSND@@*/', (d/'src/explodesound.js').read_text())
(d/'dist/burn-flow.html').write_text(t)
print('ok', len(t))
