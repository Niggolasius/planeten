# Baut dist/planeten-alpha.html (eine Datei, alles eingebettet). Aufruf: python3 build.py
import pathlib
d = pathlib.Path(__file__).parent; P = pathlib.Path('/mnt/project-files')
V = d/'vendor'
t = (d/'src/index.template.html').read_text()
bloom = '\n;\n'.join((V/f).read_text() for f in ['CopyShader.js', 'LuminosityHighPassShader.js', 'GammaCorrectionShader.js', 'Pass.js', 'EffectComposer.js', 'RenderPass.js', 'ShaderPass.js', 'UnrealBloomPass.js'])
ui = '\n'.join((d/'src/ui'/f).read_text() for f in ['01-head.js', '02-core.js', '03-screens.js', '035-fonts.js', '04-tail.js'])
(d/'src/ui.js').write_text('/* AUTOMATISCH aus src/ui/*.js zusammengesetzt (build.py). Dort bearbeiten. */\n' + ui)
app = '\n;\n'.join((d/'src'/f).read_text() for f in ['data.js', 'game.js', 'sfx.js', 'gfx.js', 'ui.js', 'flow.js', 'space.js', 'pvp.js', 'galaxie.js', 'decokit.js', 'base.js', 'testbar.js', 'tip.js'])
# Signal-Popup (Nicolas' Standard) als iframe-Vorlage: Quelle konzepte/popup/signal-popup.src.html + src/signal/embed.*
import base64
sp = (d/'konzepte/popup/signal-popup.src.html').read_text()
sp = sp.replace('setTimeout(showNotice,600);', '')
sp = sp.replace('/*@@DATA@@*/', (d/'src/data.js').read_text().replace('</script', '<\\/script'))
sp = sp.replace('</style>', (d/'src/signal/embed.css').read_text() + '\n</style>', 1)
sp = sp + '\n<script>' + (d/'src/signal/embed.js').read_text() + '</script>\n'
SIG = base64.b64encode(sp.encode('utf-8')).decode()
import re
WZ = (d/'src/wz.css').read_text()
WZ = re.sub(r'(?m)(^|, |\} )V(\d+) ', lambda m: m.group(1) + ':root[data-wz="' + m.group(2) + '"] ', WZ)
WZ = re.sub(r'(?m)(^|, |\} )W ', lambda m: m.group(1) + ':root:not([data-wz="0"]) ', WZ)
# Legacy-Skin (Variante C, 08.12.): eigene Datei, zuletzt geladen; Hintergrundbild eingebettet
LEGACY = (d/'src/legacy.css').read_text().replace('/*@@LGBG@@*/', 'data:image/jpeg;base64,' + base64.b64encode((d/'src/legacy-bg.jpg').read_bytes()).decode())
parts = {
  'SIGTPL': SIG,
  'CSS': '\n'.join((d/'src'/f).read_text() for f in ['palettes.css', 'tool.css', 'overlays.css', 'testbar.css', 'pvp.css', 'base.css']) + '\n' + WZ + '\n' + LEGACY,
  'THREE': (V/'three.min.js').read_text(),
  'BLOOM': bloom,
  'KIT': (P/'planet-baukasten-2/src/planetkit.js').read_text(),      # Baukasten 2 (G2), unverändert
  'SND': (P/'planet-baukasten-2/src/planetsound.js').read_text(),
  'EXPLODE': (P/'planet-baukasten/src/explode.js').read_text(),
  'XSND': (P/'planet-baukasten/src/explodesound.js').read_text(),
  'UFO': (P/'ufo-baukasten/src/ufokit.js').read_text(),
  'APP': app,
}
for k, v in parts.items():
  v = v.replace('</script', '<\\/script')
  t = t.replace('/*@@' + k + '@@*/', v)
(d/'dist').mkdir(exist_ok=True)
(d/'dist/planeten-alpha.html').write_text(t)
print('ok', len(t))
