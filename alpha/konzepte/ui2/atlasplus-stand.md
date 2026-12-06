# Atlas+: Stand und Übergabe (05.12.2026, Runde 26)

Atlas+ ist das Mischdesign aus meiner Empfehlung in Runde 14: der Atlas-Look, die Controller-Bedienung aus I und die Belohnungsmomente aus Knetwerk. In der Alpha wählst du es über den Design-Umschalter (Umschalt+D) als L, M oder N.

## Was es kann
- **Station:** Signal-Tafel, Truhen-Kasten und bis zu 100 Plätze als Kacheln in zwei Spalten. Getestet sind 100 Plätze auf 1280×800. Pfeil-Navigation braucht danach etwa 2 ms pro Schritt.
- **Feedback:**
  - Beim Abholen fliegt eine Truhe in den Kasten.
  - Beim Öffnen gehen die Deckel auf und Konfetti fliegt.
  - Beim Aufschließen klappt die neue Zeile mit „✦ Neu“ auf, beim Ausbau läuft ein Glanz über die Zeile.
  - Volle Plätze pulsieren, die Kopfzeile meldet „X Plätze stehen still“.
- **Auswahlmodus (M):** Mehrere Plätze auf einmal abholen oder ausbauen. Das Ausbauen fragt vorher „Bist du sicher?“.
- **Planet-Detail (Ⓨ/V):** Werte, Burn-Ertrag und Steam-Wert, mit ◀▶ blätterst du durch die Planeten.
- **Inventar:** Filter nach Seltenheit (LT/RT oder 0–5) und Burn-Ertrag direkt an der Zeile.
- **Markt und Friedhof:** Komplett per Steuerkreuz bedienbar.
- **Galaxie (G):** Vollbild ohne die alte Werkzeug-Oberfläche, oben eine schmale Leiste mit Staub, Signal und Ⓑ für zurück.
- **Optionen (O):**
  - Look, Licht, Ton
  - Textgröße 100/115/130 %
  - Bewegung reduzieren
  - Start-Ansicht
  - Tastenbelegung
- **Looks:** Papier, Knete und Funk mit identischer Struktur. Jeder hat eine Hell/Dunkel-Variante und eigenen Klang. Wechsel mit K oder Select.
- **Controller:**
  - Gamepad-API mit Ⓐ Ⓑ Ⓧ Ⓨ, LB/RB, LT/RT, Select und Start
  - Rumpeln über `vibrationActuator`, sofern das Gerät es unterstützt

## Tastenbelegung
| Aktion | Tastatur | Controller |
|---|---|---|
| Bewegen | Pfeile | Steuerkreuz / Stick |
| Hauptaktion | Enter | Ⓐ |
| Zweitaktion | X | Ⓧ |
| Details / Truhen öffnen | Y / V | Ⓨ |
| Zurück | Esc | Ⓑ |
| Station / Inventar | Q / R | LB / RB |
| Seltenheit | [ ] / 0–5 | LT / RT |
| Look | K | Select |
| Tutorial weiter | T | Start |
| Auswahlmodus | M | – |
| Alles abholen | E | – |
| Galaxie / Optionen | G / O | – |

## Offene Punkte
- **Look-Wahl durch Nicolas fehlt noch** (Papier, Knete oder Funk, oder eine Mischung).
- Auswahlmodus und Galaxie haben noch keine Controller-Taste. Vorschlag: Galaxie über das Optionen-Menü oder einen eigenen Nav-Eintrag per Fokus.
- In der Galaxie selbst gilt noch die alte Steuerung. Controller-Steuerung für das UFO fehlt.
- Die Textgröße arbeitet mit CSS `zoom`. Das funktioniert in Chromium und Electron, also auch in einer späteren Steam-Desktop-App. Firefox wäre nur ungefähr richtig.
- Das Signal-Popup (iframe) ist noch der alte Stil und nicht an die Looks angepasst.
- Das Tutorial ist eine Karte unten rechts. Ein Tutorial, das direkt im Atlas+-Layout auf Elemente zeigt, wäre besser.

## Was nötig wäre, damit Atlas+ Standard wird
1. Beim allerersten Start `ui2-design` auf `plus` setzen statt `atlas`. Das ist eine Zeile.
2. Die alte Werkzeug-Oberfläche nur noch als „Expertenansicht“ in den Optionen anbieten.
3. Die restlichen Werkzeug-Seiten anbinden: Logbuch, Verlauf, Schriften. Entweder in Atlas+ nachbauen oder bewusst streichen.
4. Den Umschalter unten links und die anderen Designs (A–K) für den Release ausblenden.

**Risiken:**
- Zwei UI-Schichten parallel bedeuten doppelte Pflege. Jede neue Spielfunktion braucht dann einen Platz in Atlas+.
- `ui2.js` ist durch die 15 Designs groß geworden. Vor einem Release sollte man nur Atlas+ und die gewählten Looks behalten und den Rest in ein Archiv auslagern.
- Gamepad und Rumpeln habe ich mit simulierten Tasten getestet, nicht auf echter Steam-Deck-Hardware. Das ist ein Test-Punkt für dich.
