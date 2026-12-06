# Baut dist/planet-baukasten-2.html aus src/. Aufruf: python3 build.py
import pathlib
d = pathlib.Path(__file__).parent
t = (d/'src/index.template.html').read_text()
t = t.replace('/*@@CSS@@*/', (d/'src/app.css').read_text())
t = t.replace('/*@@KIT@@*/', (d/'src/planetkit.js').read_text())
t = t.replace('/*@@SND@@*/', (d/'src/planetsound.js').read_text())
t = t.replace('/*@@APP@@*/', (d/'src/app.js').read_text())
(d/'dist/planet-baukasten-2.html').write_text(t)
print('ok', len(t))
