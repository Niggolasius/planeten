# Planeten-Baukasten 2 (G2-Stil)

Kopie von Baukasten 1 mit sauberen Kanten als Standard (Entscheidung Nicolas, 02.12.2026).
- `src/planetkit.js` – wie Baukasten 1, plus `shape.crisp`: `true` = Dreiecke an Farbgrenzen exakt teilen + echte Stufenwände an 3D-Rillen, `'color'` = nur Farbkanten, `false` = wie Baukasten 1. Kostet etwa 2-5x Dreiecke.
- `src/planetkit-knete.js` – Versuchsstand mit verworfener `clay`-Ebene (Körnung, Dellen, Wachs), nur für Vergleichsbilder.
- `src/chunkykit.js` – verworfener Chunky-Clay-Entwurf (Runde 1).
- `python3 build.py` baut `dist/planet-baukasten-2.html`. Artifact: https://claude.ai/artifact/6w2EPAySCfKTZwvCNdiGYX
- Vergleichsbilder in `vergleich/` (sheet2.html + render2.js + jobs*.json; three.js lokal per Route).
