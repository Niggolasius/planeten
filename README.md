# Planeten (Arbeitstitel)

Steam-PC-Spiel: Planeten droppen, auf Mining-Plätze setzen, Truhen öffnen, verbrennen, handeln. Free2Play, Items über den Steam-Markt.

## Ordner

| Ordner | Inhalt |
|---|---|
| `alpha/` | Spielbare Offline-Alpha (eine Three.js-HTML). Quellen in `alpha/src/`, Bauen mit `python3 build.py` → `dist/planeten-alpha.html` |
| `planet-baukasten-2/` | Planeten-Baukasten (Stil G2), `src/planetkit.js` wird von der Alpha benutzt |
| `planet-baukasten/` | Erster Baukasten, Explosionen (`src/explode.js`), Klang |
| `planet-baukasten-3/`, `ufo-baukasten/`, `monster-baukasten/`, `galaxie-karte/` | Weitere Baukästen und Prototypen |
| `planet-baukasten-2-stand-2026-12-02/` | Eingefrorener Stand von Baukasten 2 |
| `economy/` | Wirtschafts-Simulationen |

## Arbeitsweise

- `dist/` wird nicht eingecheckt, es entsteht beim Bauen.
- Keine `.bak`-Kopien mehr: der Git-Verlauf ist die Sicherung.
- Jede veröffentlichte Alpha-Version = ein Commit, Nachricht beginnt mit `Alpha vNN:`.
