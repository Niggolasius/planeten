# Planeten-Baukasten 3.0

Testversion, aufgebaut auf Baukasten 2. Baukasten 2 ist unverändert unter
/mnt/project-files/planet-baukasten-2/ gespeichert, zusätzlich als fester Stand in
/mnt/project-files/planet-baukasten-2-stand-2026-12-02/ (Artifact von Baukasten 2 bleibt eigener Link).

Neu in 3.0 (Stand 02.12.2026):
- Farbregel für Zufallsplaneten (RANDOM_RULES.palette): Helligkeiten gespreizt, Mindest-Sättigung.
  Auswahl "Farben: völlig wild (ohne Regel)" gibt das alte Verhalten.
- shape.ao / shape.aoSize: eingebackene weiche Verschattung am Fuß der Stufenwände.
- shape.bevel: abgerundete Stufen-Oberkanten (geteilte Normalen).
- shape.rim: Lichtsaum auf den Oberkanten.

Bauen: python3 build.py -> dist/planet-baukasten-3.html
