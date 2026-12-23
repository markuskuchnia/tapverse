# Tapverse

Ein Tipp. Zwei Spiele. Eine kleine Spielesammlung für den Browser:

- **Sky Stack**: Staple Blöcke mit perfektem Timing bis ins Weltall.
- **Pixel Pilot**: Flieg als Viereck durch enge Lücken, sammle Münzen, schalte Figuren und Landschaften frei.

## Starten

Voraussetzung: Node 22.

```bash
npm install
npm run dev
```

Dann im Browser `http://localhost:5173` öffnen.

**Auf Tablet oder Handy:** Mac und Tablet müssen im selben WLAN sein. Vite zeigt beim Start eine „Network"-Adresse an; diese auf dem Tablet öffnen.

## Steuerung

- Computer: **Leertaste** (oder Klick), **Escape** = zurück
- Tablet/Handy: **Tippen**

## Online stellen (GitHub Pages)

Jeder Push auf `main` testet, baut und veröffentlicht das Spiel automatisch
(`.github/workflows/deploy.yml`). Einmalig im GitHub-Repo einstellen:
**Settings → Pages → Source: GitHub Actions**.

## Prüfen

```bash
npm test
npm run typecheck
npm run build
```

Mehr dazu in [docs/anforderungen.md](docs/anforderungen.md) und [docs/architektur.md](docs/architektur.md).
