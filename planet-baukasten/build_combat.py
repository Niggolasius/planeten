# Baut dist/combat-demo.html (Kampf-Prototyp) aus src/. Aufruf: python3 build_combat.py
import pathlib
d = pathlib.Path(__file__).parent
t = (d/'src/combat-demo.template.html').read_text()
t = t.replace('/*@@KIT@@*/', (d/'src/planetkit.js').read_text())
t = t.replace('/*@@SND@@*/', (d/'src/planetsound.js').read_text())
t = t.replace('/*@@COMBAT@@*/', (d/'src/combat.js').read_text())
t = t.replace('/*@@EXPLODE@@*/', (d/'src/explode.js').read_text())
t = t.replace('/*@@XSND@@*/', (d/'src/explodesound.js').read_text())
t = t.replace('/*@@ALIENS2@@*/', (d/'src/aliens2.js').read_text())
(d/'dist/combat-demo.html').write_text(t)
print('ok', len(t))
