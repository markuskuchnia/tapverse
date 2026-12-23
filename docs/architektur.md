# Tapverse – Architektur

## Grundsätze

- **So schlank wie möglich:** Vite, TypeScript und HTML-Canvas, ohne Spiele-Engine, ohne Framework und ohne Server. Zur Laufzeit gibt es keine Abhängigkeiten; das fertige Spiel ist etwa 13 KB groß (gzip).
- **Alles wird gezeichnet:** Auch die Menüs sind Canvas. Damit gibt es nur ein System für Bild und Eingabe.
- **Logik und Zeichnen sind getrennt:** Die Spielregeln liegen in `logic.ts` als reine Funktionen und haben Tests.
- **Fester Takt:** Die Simulation läuft mit 120 Schritten pro Sekunde, unabhängig von der Bildwiederholrate. Damit ist das Spiel auf 60-Hz- und 120-Hz-Bildschirmen gleich schnell und gleich schwer.
- **Spielwerte an einer Stelle:** Alle Werte für Schwierigkeit, Tempo und Physik stehen in je einer `config.ts`.

## Aufbau

```
src/
  main.ts                 Einstieg
  core/
    app.ts                Canvas, Skalierung, Spielschleife, Eingabe (Leertaste, Escape, Pointer)
    scene.ts              Schnittstellen Scene und AppContext
    storage.ts            Speichern im localStorage, robust gegen kaputte Daten
    ui.ts                 Text, Buttons, Panels, Münzen, Logo, Menü-Hintergrund
    color.ts, math.ts     Hilfsfunktionen
  scenes/
    deviceSelect.ts       Gerätewahl
    gameSelect.ts         Spielauswahl
  games/stack/            Sky Stack
    config.ts             Spielwerte
    logic.ts              Setzen, Abschneiden, Perfekt, Wachsen, Tempo
    theme.ts              Höhenzonen und Farben
    scene.ts              Ablauf und Zeichnen
  games/pilot/            Pixel Pilot
    config.ts             Spielwerte
    logic.ts              Schwierigkeit, Kollision, Münzen, nächste Lücke
    worlds.ts             Landschaften: Daten und Zeichnen
    skins.ts              Figuren: Daten und Zeichnen
    hub.ts                Startseite: Landschaft wählen, Shop, Start
    shop.ts               Figuren kaufen und wählen
    scene.ts              Ablauf und Zeichnen
```

## Ablauf

- `App` hält genau eine aktive `Scene` und ruft pro Takt `update(dt)` auf, pro Bild `render(ctx)`.
- Eingaben gehen an die Scene. Die Leertaste löst `onAction()` aus. Ein Pointer-Ereignis kommt als `onPointerDown(x, y)` in Spielkoordinaten an; trifft es keinen Button, gilt es als Aktion. Escape löst `onBack()` aus.
- Scenes kennen die App nur über `AppContext` (Spielstand, Speichern, Scene wechseln). Darum laufen sie auch in Tests ohne Browser.

## Tests

- `logic.test.ts` (je Spiel): Regeln wie Abschneiden, Perfekt, Wachsen, Kollision, Lückenwahl
- `playability.test.ts`: rechnet nach, ob die schwierigsten Stellen in Pixel Pilot mit Sicherheitsabstand schaffbar sind
- `storage.test.ts`: Robustheit des Spielstands
- `smoke.test.ts`: lässt alle Bildschirme mit einem Fake-Canvas laufen und fängt Abstürze ab

## Auf Tablet oder Handy spielen

`npm run dev` startet Vite mit `--host`. Vite zeigt dann eine „Network"-Adresse (z. B. `http://192.168.x.x:5173`). Diese öffnet man auf dem Tablet im selben WLAN.
