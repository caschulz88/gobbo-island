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
| F | Schwanzpeitsche |
| Maus (Klick aufs Fenster) | Kamera drehen |

Aktuelles Ziel: Croc springt über den Plattform-Parcours und rettet alle zehn Gobbos. Rote Gegner können mit der Schwanzpeitsche besiegt werden; bei Berührung wird Croc zurückgestoßen.

## Entwicklungsphasen

- [x] **Phase 1 – Grundlagen:** Szene, Beleuchtung, Croc-inspirierter Krokodil-Charakter, Bewegung, Springen, Follow-Kamera, Insel-Welt
- [x] **Phase 2 – Gameplay:** Plattform-Parcours, Kollisionen, sammelbare Gobbos, Gegner, Schwanzpeitsche
- [ ] **Phase 3 – Croc-Features:** HUD, Sound, Checkpoints, Ziel-Portal
- [ ] **Phase 4 – Polish:** Hauptmenü, Level-Auswahl, Speicherstand, Partikeleffekte

## Build

```bash
npm run build    # Produktiv-Build nach dist/
npm run preview  # Build lokal testen
```
