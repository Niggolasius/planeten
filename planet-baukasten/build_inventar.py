# Baut dist/inventar-demo.html (Mining-Plätze + Inventar mit Filtern) aus src/. Aufruf: python3 build_inventar.py
import pathlib
d = pathlib.Path(__file__).parent
t = (d/'src/inventar-demo.template.html').read_text()
t = t.replace('/*@@KIT@@*/', (d/'src/planetkit.js').read_text())
(d/'dist/inventar-demo.html').write_text(t)
print('ok', len(t))
