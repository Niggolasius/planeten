# Monster-Baukasten (Skizze, Runde 1 – 05.12.2026)
Nur Vorschaubilder, kein Bau, bis Nicolas „bauen“ sagt.
- src/monsterkit.js: randomMonster(seed, rarity, {plan, element, eyes, ears}) -> JSON, buildMonster(json) -> THREE.Group.
  Alles aus verformten Knete-Bällen; Farbzonen als Felder, Dreiecke an Farbgrenze geteilt + Stufenwände (G2-Prinzip). Licht = Baukasten-2-Werte.
- Baupläne: knubbel, zweibeiner, vierbeiner, schwebling, raupe. Elemente (nur Optik): glut, flut, moos, fels, funke, kosmos.
- Augen: rund, punkt, schlaf, keck. Ohren/Hörner: spitz, lang, rund, horn, antenne, blatt, flosse, kristall, flamme.
- Seltenheit: Common Bauch, Rare Flecken, Epic erhabene Flecken + Rückenstreifen, Legendary Leuchtpunkte/Rückenzacken, Mythic + 2 Monde.
- Bilder: vergleich/monster-zufall.png, monster-seltenheit.png, monster-teile.png. Rendern: cd vergleich; NODE_PATH=$(npm root -g) node render.js jobs.json
