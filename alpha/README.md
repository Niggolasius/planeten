# Planeten – spielbare Offline-Alpha (0.3, Economy v2)

`python3 build.py` baut `dist/planeten-alpha.html` (eine Datei, alles eingebettet). Artifact: https://claude.ai/artifact/R2gY6GDk4CjcDGVpGLB6cC

- `src/data.js` – alle Regeln und Zahlen der Economy v2 (Drop-Chancen unverändert). Werte ohne Okay von Nicolas sind mit OFFEN markiert.
- `src/game.js` – Spielstand (localStorage `planet-alpha-v2`), simulierter Server, Plätze/Produktion/Lager/Laufzeit, Aufladen, Burn, Tokens, Keys, Tempo, Steam-Markt-Sim, Tutorial, Zeit-Vorspulen.
- `src/gfx.js` – Planeten (Baukasten 2 / G2), Vorschaubilder, 3D-Ansicht, Bühne für Aufdecken und Verbrennen.
- `src/ui/*.js` (→ `src/ui.js`), `src/flow.js`, `src/*.css`, `src/sfx.js` – Oberfläche (Werkzeug), Abläufe, Klänge. Controller-Tasten in `ui/04-tail.js`.
- `src/space.js` + `src/galaxie.js` – Galaxie-Flug mit Platzhalter-UFO.
- `src/pvp.js` + `src/pvp.css` – Galaxie-PvP (06.12.): fremde Planeten looten (5 min Cooldown), Laderaum 5–100, Nitro, Rammen (6 Stoß-Varianten, Taste P), Kisten, Einlagern 5 s mit Rarity-Bonus, Wurmloch mit Antimatter, NPC-Rivalen, Spielfeld-Grenzen, Blaupausen-Inventar (B). Werte in `RULES.PVP` (data.js).
- Entfernt (Stand 05.12.): Schatzsuche, NPCs, Rohstoffe, Ingame-Markt, Vermietung, Werft. Alter Stand in `backup-v4-vor-economy2/`.
