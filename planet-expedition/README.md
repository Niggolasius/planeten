# Planet Expedition (Prototyp)

RTS-Mining-Expedition auf einem Planeten aus dem Planeten-Baukasten. C# + Raylib-cs 8.1 + Arch 3.2 (ECS), .NET 8.

Du landest mit einem Lander, schickst Miner zu den Kristallen und schützt sie mit Soldaten und Geschützen.
Die Monster des Planeten leben in Kratern (Nestern), greifen in Wellen an und lauern an den reichen Feldern.
Ziel: Kristall-Quote zum Lander bringen und abheben. Nach 10 Minuten wacht der Planet auf, dann hören die Wellen nicht mehr auf.

## Starten

```bash
dotnet run -c Release                      # zufälliger Planet, Epic
dotnet run -c Release -- --seed 42 --rarity 4
```

Windows-Build ohne installiertes .NET:

```bash
dotnet publish -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -o publish/win-x64
```

## Steuerung (F1 im Spiel)

| Eingabe | Funktion |
|---|---|
| Linksklick / Ziehen | auswählen (Doppelklick = alle dieses Typs auf dem Bildschirm) |
| Rechtsklick | bewegen, angreifen, abbauen, Truhe aufheben; Lander ausgewählt = Sammelpunkt |
| A + Klick | Angriffsbewegung |
| S / H | Stopp / Position halten |
| Q / W / T | Miner / Soldat / Geschütz |
| L | Abheben (mit Ja/Nein-Abfrage) |
| Strg+1-8 / 1-8 | Gruppe setzen / wählen |
| Strg+A / . | alle Soldaten / untätige Miner |
| Pfeile, Bildrand, mittlere Maus | Kamera, Mausrad = Zoom, Leertaste = Lander |
| P | Pause |
| F5 / F6 | neuer Planet / nächste Seltenheit |
| F7 | Bodenfarben gedämpft / exakte Planetenfarben |
| F8 / F9 | Kamerawackeln / Bildrand-Scrollen |
| F3 | FPS + Sim-Zeit |

Testoptionen: `--autoplay` (einfacher Bot), `--fast N`, `--frames N`, `--log`, `--screenshot datei.png --shotframe N`, `--cam x,y,zoom`.

## Wie der Planeten-Look in 2D entsteht

- `src/Terrain.cs`: Fragment-Shader. Dieselbe Noise-Logik wie `Planet.LevelAt` (Integer-Hash, identisch in C# und GLSL) teilt den Boden in Höhenstufen = Farbzonen der Planeten-Palette. Stufen werden 2,5D gezeichnet (Plateau oben, Wand nach Süden), Licht von oben links (helle Kante oben links, dunklere Ostkante), weiche Knete-Marmorierung. Scharf bei jedem Zoom, nichts gebacken.
- `src/Planet.cs`: Seed + Seltenheit ergeben alles: Palette wie `randomPalette()` aus planetkit.js (Sättigung nach Seltenheit), Krater (max. 3) = Nester, Merkmale nach Seltenheit (Lava-Risse, reiche Adern, Meteoritenschauer, Mondbestien, Schwärme). Kristalle und Monster bekommen automatisch die Farbtöne, die am weitesten von den Bodenfarben weg sind.
- `src/Render.cs`: alle Figuren aus matten Knete-Kugeln (eine Textur, eingefärbt), Kristalle als Splitter mit Licht- und Schattenseite.

## Aufbau

- ECS (Arch): Körper (`Pos`, `Vel`, `Body`) + `Ctrl` (Spieler-Einheiten) / `Ai` (Monster) / `NestC`, dazu `Crystal`, `Shot`, `Pickup`, `Meteor` (`src/Components.cs`).
- Pro Frame: Snapshot beider Teams in SoA-Arrays + Spatial Grid (Zielsuche, Abstoßung), dann Systeme (`src/Systems.cs`), Strukturänderungen gesammelt am Frame-Ende.
- Werte (`Stats` in `src/Game.cs`) und Truhen-Chancen sind Prototyp-Schätzungen, nicht die Spiel-Economy.

Fonts: Exo 2 und Inter (SIL OFL, `assets/fonts/`).
