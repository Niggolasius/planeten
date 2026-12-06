# Baut dist/shooter-demo.html (Planeten-Verteidigung, Rohbau) aus src/. Aufruf: python3 build_shooter.py
import pathlib
d = pathlib.Path(__file__).parent
t = (d/'src/shooter-demo.template.html').read_text()
t = t.replace('/*@@KIT@@*/', (d/'src/planetkit.js').read_text())
t = t.replace('/*@@SND@@*/', (d/'src/planetsound.js').read_text())
(d/'dist/shooter-demo.html').write_text(t)
print('ok', len(t))
