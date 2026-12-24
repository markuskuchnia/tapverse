# Tapverse – Architektur

## Grundsätze

- **So schlank wie möglich:** Vite, TypeScript und HTML-Canvas, ohne Spiele-Engine, ohne Framework und ohne Server. Zur Laufzeit gibt es keine Abhängigkeiten; das fertige Spiel ist samt Musik etwa 28 KB groß (gzip).
- **Alles wird gezeichnet:** Auch die Menüs sind Canvas. Damit gibt es nur ein System für Bild und Eingabe.
- **Logik und Zeichnen sind getrennt:** Die Spielregeln liegen in `logic.ts` als reine Funktionen und haben Tests.
- **Fester Takt:** Die Simulation läuft mit 120 Schritten pro Sekunde, unabhängig von der Bildwiederholrate. Damit ist das Spiel auf 60-Hz- und 120-Hz-Bildschirmen gleich schnell und gleich schwer.
- **Spielwerte an einer Stelle:** Alle Werte für Schwierigkeit, Tempo und Physik stehen in je einer `config.ts`.
- **Musik aus Code:** Musik und Sounds entstehen mit der Web Audio API. Es gibt keine Audiodateien.
- **Aussehen ändert nie die Regeln:** Blöcke, Figuren und Landschaften sind reine Optik. Rekorde bleiben vergleichbar.

## Aufbau

```
src/
  main.ts                 Einstieg
  core/
    app.ts                Canvas, Skalierung, Spielschleife, Eingabe, Überblendung zwischen Bildschirmen
    scene.ts              Schnittstellen Scene und AppContext
    storage.ts            Speichern im localStorage, robust gegen kaputte Daten, Umzug von v1
    ui.ts                 Text, Buttons (mit Drück-Animation), Glas-Panels, Leuchten, Münzen, Logo
    particles.ts          Partikel (Funken, Splitter, Spritzer, Glitzer)
    color.ts, math.ts     Hilfsfunktionen
  audio/
    types.ts              Schnittstelle AudioApi, Liste der Sounds, stumme Variante für Tests
    engine.ts             Audio-Graph (Kompressor, Hall, Echo), Musik-Takt, Überblenden, An/Aus
    music.ts              Musikstile, Tonleitern, 21 Stücke; stepEvents() berechnet die Noten pro Schritt
    instruments.ts        Synthesizer-Klänge: Kick, Snare, Clap, Hi-Hat, Stimme, Sweep
    sfx.ts                Soundeffekte
  scenes/
    deviceSelect.ts       Gerätewahl
    gameSelect.ts         Spielauswahl mit Rekord und Münzen je Spiel
    shop.ts               Allgemeiner Shop (Karten, Seiten, Kaufen, Wählen), genutzt von beiden Spielen
    common.ts             Schalter für Musik und Sound
  games/stack/            Sky Stack
    config.ts             Spielwerte
    logic.ts              Setzen, Abschneiden, Perfekt, Wachsen, Tempo
    theme.ts              Höhenzonen, Himmelsfarben, Musik je Zone
    backdrop.ts           Himmel: Sterne, Wolken, Polarlicht, Erde, Mond, Nebel, Schwarzes Loch, Galaxien
    materials.ts          Blöcke: Daten und Zeichnen
    hub.ts                Startseite: Rekord, Blockvorschau, Shop, Start
    shop.ts               Block-Shop (blaue Münzen)
    scene.ts              Ablauf, Effekte und Zeichnen
  games/pilot/            Pixel Pilot
    config.ts             Spielwerte
    logic.ts              Schwierigkeit, Kollision, Münzen, nächste Lücke
    worlds.ts             Landschaften: Daten und Zeichnen
    skins.ts              Figuren: Daten und Zeichnen
    hub.ts                Startseite: Landschaft wählen (mit Musikvorschau), Shop, Start
    shop.ts               Figuren-Shop (Goldmünzen)
    scene.ts              Ablauf, Effekte und Zeichnen
```
## Ablauf

- `App` hält genau eine aktive `Scene` und ruft pro Takt `update(dt)` auf, pro Bild `render(ctx)`.
- Eingaben gehen an die Scene. Die Leertaste löst `onAction()` aus. Ein Pointer-Ereignis kommt als `onPointerDown(x, y)` in Spielkoordinaten an; trifft es keinen Button, gilt es als Aktion. Escape löst `onBack()` aus.
- Scenes kennen die App nur über `AppContext` (Spielstand, Speichern, Audio, Scene wechseln). Darum laufen sie auch in Tests ohne Browser; dort gibt es statt Audio die stumme Variante `silentAudio`.

## Audio

- Der `AudioContext` entsteht erst bei der ersten Eingabe, weil Browser vorher keinen Ton erlauben.
- Die Musik läuft in 16tel-Schritten. Ein Takt-Planer (alle 25 ms) plant die Noten 0,15 s im Voraus. So bleibt der Rhythmus stabil, auch wenn ein Bild ruckelt.
- `stepEvents(track, step)` ist eine reine Funktion: Sie sagt, welche Noten bei einem Schritt erklingen. Darum ist die Musik testbar und bei jedem Durchlauf gleich.
- Ein Stück besteht aus Stil (Schlagzeug, Bass, Flächen, Arpeggio, Melodie), Tonleiter, Grundton, Tempo und Akkordfolge.
- Ist der Tab im Hintergrund, pausiert die Musik.

## Tests

- `logic.test.ts` (je Spiel): Regeln wie Abschneiden, Perfekt, Wachsen, Kollision, Lückenwahl
- `playability.test.ts`: rechnet nach, ob die schwierigsten Stellen in Pixel Pilot mit Sicherheitsabstand schaffbar sind
- `storage.test.ts`: Robustheit des Spielstands und Umzug von Version 1
- `music.test.ts`: Tonhöhen, Muster und dass jedes Stück spielbare Noten liefert
- `theme.test.ts`: Höhenzonen von Sky Stack
- `smoke.test.ts`: lässt alle Bildschirme, Blöcke, Figuren und Landschaften mit einem Fake-Canvas laufen. Prüft auch, dass jeder Shop nur die eigene Münzsorte ausgibt.

## Auf Tablet oder Handy spielen

`npm run dev` startet Vite mit `--host`. Vite zeigt dann eine „Network"-Adresse (z. B. `http://192.168.x.x:5173`). Diese öffnet man auf dem Tablet im selben WLAN.
