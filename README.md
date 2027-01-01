# Tapverse

Zehn Spiele. Ein Universum. Eine kleine Spieleseite für den Browser.

Live: https://markuskuchnia.github.io/tapverse/

- **Nose Up**: Hüpf mit Niesel und seiner langen Nase von Plattform zu Plattform immer höher, nies Monster mit Seifenblasen weg und weich Strudeln aus. Sechs Höhenzonen vom Wiesenhimmel bis zur Nebula; mit lila Münzen kaufst du 18 Figuren.
- **Sky Stack**: Staple Blöcke mit perfektem Timing durch zehn Höhenzonen bis ins Tiefe All. Mit blauen Münzen kaufst du neue Blöcke wie Glas, Wackelpudding oder Lava.
- **Pixel Pilot**: Flieg als Viereck durch enge Lücken, sammle Goldmünzen, kaufe 16 Figuren und schalte zehn Landschaften frei.
- **Beat Rush**: Spring, flieg, zickzacke und trommle im Takt der Musik durch 16 Level.
- **Spin Drop**: Dreh den Turm, damit der Ball durch die Lücken fällt und nicht auf roten Feldern landet.
- **Hop Town**: Hüpf über Straßen, Gleise und Flüsse, bevor dich der Pixelsturm einholt.
- **Rico Shot**: Ziel mit dem Laser, lass Kugeln abprallen und erledige alle Ninjas mit möglichst wenig Schüssen.
- **Street Dash**: Renn über drei Spuren, spring, rutsch, hüpf über fahrende Züge und entkomm der Wach-Drohne. Wird immer schneller; mit Jetpack, Sprungstab und Hoverboard.
- **Kick Flick**: Lenk den Ball mit dem Finger an roten Gegnern vorbei, lass sie umfallen und schieß ein Tor. 60 Level in 6 Welten mit Bossen.
- **Slam Hop**: Tipp, damit der Basketball hüpft, und dunke ihn von oben in Körbe links und rechts, bevor die Zeit abläuft. Swishes ohne Ring setzen den Ball in Flammen; mit Bronze-Münzen kaufst du 18 Bälle.

Jedes Spiel hat eigene Musik. Sie wird live im Browser erzeugt.

## Starten

Voraussetzung: Node 22.

```bash
npm install
npm run dev
```

Dann im Browser `http://localhost:5173` öffnen.

**Auf Tablet oder Handy:** Mac und Tablet müssen im selben WLAN sein. Vite zeigt beim Start eine „Network"-Adresse an; diese auf dem Tablet öffnen.

## Steuerung

- Computer: **Leertaste** (oder Klick), in mehreren Spielen auch **Pfeiltasten** bzw. Maus ziehen, **Escape** = zurück (Nose Up: Pfeiltasten oder A/D lenken, Leertaste oder Klick niest)
- Tablet/Handy: **Tippen** (auch in Slam Hop), in Spin Drop, Rico Shot und Kick Flick **Ziehen**, in Hop Town und Street Dash **Wischen** (Street Dash: doppelt tippen für das Hoverboard, am Computer Taste H). Nose Up: Handy neigen oder links/rechts halten, tippen niest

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
