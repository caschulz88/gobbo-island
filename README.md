# Gobbo Island

Ein 3D-Jump'n'Run im Stil von *Croc: Legend of the Gobbos*, das direkt im Browser läuft.
Gebaut mit [Three.js](https://threejs.org/), Vite und TypeScript.

## Starten

```bash
npm install
npm run dev
```

Dann im Browser die angezeigte URL öffnen (standardmäßig http://localhost:5173).

## Welten und Level

- **5 Welten:** Wiese/Berge, Eis/Schnee, Wüste, Burg und Lava
- **20 Level pro Welt**, jeweils mit **5 Stufen und einem optionalen Bonuslevel**
- **6 Gobbos pro Level:** ein versteckter Gobbo in jeder der fünf Stufen und der sechste im Bonuslevel
- Ein Farbkristall pro Stufe: **Rot, Pink, Gelb, Grün und Blau**. Alle fünf zusammen mit den fünf Stufen-Gobbos öffnen das Bonusportal.
- Die Levelvarianten werden deterministisch prozedural erzeugt und unterscheiden sich in Parcours, Höhe, Plattformen, Gegnern, Kristallen und Weltgestaltung.

## Steuerung

| Eingabe | Aktion |
|---------|--------|
| WASD / Pfeiltasten | Bewegen |
| Leertaste | Springen |
| Leertaste erneut in der Luft | Stampfer |
| STRG | Schwanzangriff |
| M | Sound an/aus |
| Esc oder P | Pause-Menü |
| Maus (Klick aufs Fenster) | Kamera drehen |

## Spielregeln

- Der Gobbo einer Stufe schaltet deren Ausgang frei. Erst danach geht es zur nächsten Stufe.
- Weiße Kristalle schützen vor Lebenverlust. Bei Gegnerberührung werden alle gehaltenen Kristalle – auch die aus früheren Stufen – verstreut und blinken fünf Sekunden, bevor sie verfallen.
- Ein Treffer ohne Kristalle oder ein Sturz aus der Welt kostet ein Leben und startet die aktuelle Stufe am letzten Checkpoint neu.
- Croc beginnt mit zwei Leben. Alle 100 weißen Kristalle gibt es ein Extraleben.
- Schwanzangriff und Stampfer besiegen Gegner und lösen Partikeleffekte aus.
- Der Fortschritt wird automatisch in `localStorage` gespeichert. „Weiter“ setzt am Checkpoint der aktuellen Stufe an.

## Entwicklung

- [x] **Phase 1:** Szene, Croc, Bewegung, Springen, Kamera
- [x] **Phase 2:** Plattformen, Kollisionen, Gobbos, Gegner, Angriffe
- [x] **Phase 3:** HUD, Kristalle, Leben, Sound, Checkpoints und Portale
- [x] **Phase 4:** Hauptmenü, Welt-/Levelauswahl, Speicherstand, Partikel und fünf Welten

## Build

```bash
npm run build    # TypeScript-Prüfung und Produktiv-Build nach dist/
npm run preview  # Produktiv-Build lokal testen
```
