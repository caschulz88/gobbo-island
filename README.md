# Gobbo Island

Ein 3D-Jump'n'Run im Stil von *Croc: Legend of the Gobbos*, das direkt im Browser läuft.
Gebaut mit [Three.js](https://threejs.org/), Vite und TypeScript.

## Starten

```bash
npm install
npm run dev
```

Dann im Browser die angezeigte URL öffnen (standardmäßig http://localhost:5173).

## Steuerung

| Eingabe | Aktion |
|---------|--------|
| WASD / Pfeiltasten | Bewegen |
| Leertaste | Springen |
| Leertaste erneut in der Luft | Stampfer |
| STRG | Schwanzangriff |
| Maus (Klick aufs Fenster) | Kamera drehen |

## Spielziel und Regeln

- Croc ist der Spielercharakter; die braunen Gobbos werden gerettet.
- Weiße Kristalle sind Crocs Schutz. Bei Gegnerberührung werden alle gehaltenen Kristalle verstreut und blinken fünf Sekunden lang, bevor sie verfallen.
- Ein Treffer ohne gehaltene Kristalle kostet ein Leben und startet das aktive Level neu. Croc beginnt mit zwei Leben; bei null Leben folgt Game over.
- Alle 100 weißen Kristalle pro Levelversuch gibt es ein Extraleben. HUD und Zähler werden beim Sammeln, Verlieren und Neustarten aktualisiert.
- Die fünf Farbkristalle **Rot, Pink, Gelb, Grün und Blau** öffnen gemeinsam das Portal zum spielbaren Bonuslevel.
- Schwanzangriff und Stampfer können rote Gegner besiegen.

## Entwicklungsphasen

- [x] **Phase 1 – Grundlagen:** Szene, Beleuchtung, Croc, Bewegung, Springen, Follow-Kamera, Insel-Welt
- [x] **Phase 2 – Gameplay:** Plattform-Parcours, Kollisionen, sammelbare Gobbos, Gegner, Schwanzpeitsche
- [ ] **Phase 3 – Croc-Features:** HUD, Kristalle, Leben und Bonusportal umgesetzt; Sound und Checkpoints folgen
- [ ] **Phase 4 – Polish:** Hauptmenü, Level-Auswahl, Speicherstand, Partikeleffekte

## Build

```bash
npm run build    # Produktiv-Build nach dist/
npm run preview  # Build lokal testen
```
