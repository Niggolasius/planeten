# Baut galaxie-sim.html aus der Vorlage. Aufruf: python3 build.py
import pathlib
d = pathlib.Path(__file__).parent; P = pathlib.Path('/mnt/project-files')
t = (d/'galaxie.template.html').read_text()
t = t.replace('/*@@THREE@@*/', (P/'ufo-baukasten/vergleich/three.min.js').read_text())
t = t.replace('/*@@KIT@@*/', (P/'planet-baukasten-2-stand-2026-12-02/src/planetkit.js').read_text())
t = t.replace('/*@@EXPLODE@@*/', (P/'planet-baukasten/src/explode.js').read_text())
(d/'galaxie-sim.html').write_text(t); print('ok', len(t))
