# Planeten-Baukasten

- `src/planetkit.js` – `createPlanetKit(THREE)` liefert `buildPlanet(json)`, `normalizePlanet`, `disposePlanet`, `attachStyleLights(camera)`. Reine Funktion, für Werkzeug und Spiel. three.js r147 (UMD).
- `src/app.js`, `src/app.css`, `src/index.template.html` – das Werkzeug.
- `build.py` – baut `dist/planet-baukasten.html` (eine Datei). Aufruf: `python3 build.py`.
- Artifact: https://claude.ai/artifact/F3Yyze3X2vX6tPfZc4wJGz

Licht hängt an der Kamera (oben links im Bild). Im Spiel `attachStyleLights(camera)` genauso verwenden.
Ebenen ab M2 (craters, rings, glow, clouds, atmosphere, moons, deco) stehen im JSON, werden aber noch nicht gebaut.

## Burn-Explosion (Demo, noch nicht im Werkzeug)
- `src/explode.js` – `createExploder(THREE, kit)` liefert `explodePlanet(json, group, opts)` und `explodePlan(json, opts)` (nur Daten: Zeiten, Salven, Farben, Ereignisse für Server/Klang). Reine Funktion von Planet + Zeit.
- `src/explode-demo.template.html` + `build_explode.py` bauen `dist/explode-demo.html`.
- Artifact: https://claude.ai/artifact/QjKRQEYHvu3SZv1bP9vPfz
- Vergleichsbild: `vergleich/explosion-seltenheiten.png`, Arten: `vergleich/explosion-arten.png`
- 6 Arten (opts.style): feuerwerk, supernova, kristall, schwarzloch, asche, kette (`STYLES` in explode.js).
- Klang: `src/explodesound.js` – `createExplodeSound()`, `createPlayer().play(plan, fromT, speed)`, `renderWav(plan)`. Liest nur `plan.events`. Hörproben: `klang/explosion/`.

## Verbrenn-Ablauf + Friedhof (Demo)
- `src/burn-flow.template.html` + `build_burnflow.py` bauen `dist/burn-flow.html`: Inventar, Explosionsart, Halten-Bestätigung, Server/Steam simuliert, Countdown, Live-Explosion, Ergebnis, Friedhof mit Werten und Replay (aus gespeicherten Daten, kein Video).
- Knister-Varianten (Asche): `CRACKLES` in `src/explodesound.js`, Option `crackle`. Hörproben: `klang/explosion/asche-knistern/`.

## Inventar und Mining-Plätze (Demo)
`python3 build_inventar.py` baut `dist/inventar-demo.html` aus `src/inventar-demo.template.html` + `src/planetkit.js`.
Liste zeigt nur sichtbare Kacheln (läuft mit 10.000 Planeten / 1.000 Plätzen). Vorschaubilder werden nur für sichtbare Planeten gerendert (Detail 20) und zwischengespeichert; im echten Spiel besser einmal pro Planet vorrendern und speichern.

## Planeten-Verteidigung (Wellen-Shooter, Prototyp)
`python3 build_shooter.py` baut `dist/shooter-demo.html` aus `src/shooter-demo.template.html` + planetkit.js + planetsound.js.
Hangar mit Angriffsmeldung -> Planet -> Verteidigen. Boden = Planeten-JSON mit Radius 150, Pflanzen/Steine in Planetenfarben, Monster in Gegenfarbe.
Stil: Knete (weiche Formen, Farbverlauf, weiche Schatten), feiner Umriss in Eigenfarbe; alles per Stil-Regler im Pausemenü.
Artifact: https://claude.ai/artifact/HthuZn7kjRViNQpwUNGghs
