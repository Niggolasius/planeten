# Baut dist/explode-demo.html (Burn-Explosion-Demo) aus src/. Aufruf: python3 build_explode.py
import pathlib
d = pathlib.Path(__file__).parent
t = (d/'src/explode-demo.template.html').read_text()
t = t.replace('/*@@KIT@@*/', (d/'src/planetkit.js').read_text())
t = t.replace('/*@@EXPLODE@@*/', (d/'src/explode.js').read_text())
t = t.replace('/*@@XSND@@*/', (d/'src/explodesound.js').read_text())
(d/'dist/explode-demo.html').write_text(t)
print('ok', len(t))
