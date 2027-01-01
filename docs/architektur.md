# Tapverse – Architektur

## Grundsätze

- **So schlank wie möglich:** Vite, TypeScript und HTML-Canvas, ohne Spiele-Engine, ohne Framework, ohne eigenen Server und ohne Laufzeit-Abhängigkeiten (PeerJS ist mit dem Online-Daumen-Duell entfernt worden). Das fertige Spiel ist mit allen zehn Spielen und der Musik etwa 370 KB groß (gzip).
- **Design „Midnight Aurora":** Menüs haben einen dunklen Nachthimmel mit Polarlicht-Bändern, Glas-Karten und ein leuchtendes Logo. Farben stehen in `THEME` in `core/ui.ts`.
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
    scene.ts              Schnittstellen Scene und AppContext (Szenen mit multiTouch bekommen jeden Finger einzeln, mit Pointer-Id)
    storage.ts            Speichern im localStorage, robust gegen kaputte Daten, Umzug von v1, einmaliger Münz-Umzug Daumen-Duell → Slam Hop; Spielstände ohne `nose` bekommen einen frischen Nose-Up-Stand
    update.ts             Neue Version erkennen (version.json) und auf einem Menü-Bildschirm neu laden
    ui.ts                 Text, Buttons (mit Drück-Animation), Glas-Panels, Leuchten, Münzen (zehn Sorten, Nose Up lila), Logo
    particles.ts          Partikel (Funken, Splitter, Spritzer, Glitzer)
    color.ts, math.ts     Hilfsfunktionen
  audio/
    types.ts              Schnittstelle AudioApi, Liste der Sounds, stumme Variante für Tests
    engine.ts             Audio-Graph (Kompressor, Hall, Echo), Musik-Takt, Überblenden, An/Aus
    music.ts              Musikstile, Tonleitern, 66 Stücke; stepEvents() berechnet die Noten pro Schritt
    instruments.ts        Synthesizer-Klänge: Kick, Snare, Clap, Hi-Hat, Stimme, Sweep
    sfx.ts                Soundeffekte
  scenes/
    deviceSelect.ts       Gerätewahl
    gameSelect.ts         Startseite: das erste Spiel der Liste (Nose Up) als breite Kachel oben (`tileBox(0)`), die übrigen neun im 3×3-Raster darunter (`tileBox(1…9)`), unsichtbarer Cheat-Knopf auf dem letzten „E“ des Logos
    cheat.ts              Geheimes Cheat-Menü (Spiel, Betrag, Code) im Hacker-Look; zweiter unsichtbarer Knopf auf dem „T“ des Logos im ersten Bildschirm (deviceSelect.ts)
    shop.ts               Allgemeiner Shop (Karten, Seiten, Kaufen, Wählen), genutzt von fast allen Spielen. Blättern mit ◀ ▶, Pfeiltasten oder Tipp auf die Seitenpunkte; Karten mit `rarity` bekommen einen farbigen Rahmen (EPISCH, LEGENDÄR); was man sich noch nicht leisten kann, ist abgedunkelt und zeigt einen Balken, wie nah man dran ist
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
  games/beat/             Beat Rush
    config.ts, logic.ts   Spielwerte, Physik (Würfel, Jet, Pfeil, Kugel, Flügel, Tempo, Trommelwand) und Kollision
    builder.ts, levels.ts Level als Bewegungen auf Schlägen; der Builder baut daraus die Hindernisse
    worlds.ts             Farbwelten der Level 7–16
    backdrop.ts, fx.ts    detaillierte Hintergründe je Level, zwischengespeicherte Lichteffekte
    draw.ts, skins.ts     Hindernisse, Figuren und Jets (skins.ts: die ersten 16 Figuren und alle Spielarten)
    skinsPlus.ts          die 25 Figuren ab 50 Münzen: eigene Körperfarbe (auch für Jet, Pfeil und Kugel), Gesicht, Aura und Teilchen in jeder Spielart
    skinParts.ts          gemeinsame Zeichenhilfen für Figuren (Augen, Mund, Sterne, Funkeln)
    hub.ts, shop.ts, scene.ts, card.ts
  games/spin/             Spin Drop
    config.ts, logic.ts   Spielwerte, Winkel, Ball-Regeln, Level-Erzeugung
    tower.ts, palettes.ts Turm in Pseudo-3D, Farbwelten
    backdrop.ts, fx.ts, tint.ts  animierte Welten, Effekte, Farbhilfen
    balls.ts              Kugeln
    hub.ts, shop.ts, scene.ts, card.ts
  games/hop/              Hop Town
    config.ts, logic.ts   Spielwerte, Bewegung, Kollision, Mitfahren auf dem Fluss
    world.ts              Erzeugung der Reihen (mit festem Zufallsstartwert)
    draw.ts, palette.ts   Zeichnen der Reihen und Zonen
    voxel.ts, props.ts, vehicles.ts, ambient.ts, cache.ts  Klötzchen-Grafik, Deko, Fahrzeuge, Wetter, Bild-Zwischenspeicher
    characters.ts, preview.ts
    hub.ts, shop.ts, scene.ts, card.ts
  games/rico/             Rico Shot
    config.ts, logic.ts   Spielwerte, Strahl- und Abprall-Mathe, Sterne
    world.ts              eigene 2D-Physik: Kugel, Kisten, Seile, TNT, Glas, Ninjas
    levels.ts             30 Level mit gespeicherter Lösung
    draw.ts, rico.ts      Hintergründe, Materialien, Ninjas, Outfits
    levelSelect.ts, hub.ts, shop.ts, scene.ts, card.ts
  games/dash/             Street Dash
    config.ts, logic.ts, sim.ts  Spielwerte, Regeln, Ablauf eines Laufs
    track.ts, zones.ts    Streckenerzeugung (Muster row, gauntlet, vehicles, hop, climb, combo, zigzag, breather), 10 Welten und Endlos-Welt
    extras.ts, boards.ts  Hoverboards als Vorrat (kaufen, verbrauchen, einmaliger Ausgleich für das alte Hoverboard), Hoverboard-Designs (Preise, Zeichnen über einen Projektor für Strecke und Menüs; der Board-Trick dreht den Projektor)
    abilities.ts          Superkräfte der Helden (Regeln und Texte; Werte in config.ts `abilities`)
    paint.ts              Zeichenreihenfolge nach 3D-Regeln (Verdeckung)
    quests.ts             Aufgaben, Freischaltungen
    draw.ts, scenery.ts, preview.ts  Perspektive, Häuser und Deko
    runners.ts, drones.ts, pets.ts  Läufer, Drohnen, Haustiere
    heroes.ts             Aussehen der 12 Helden (Stufe 1–4, Papafrita ist Stufe 4): Haken (Aura, Rückenteil, Rumpf, Rüstung, Kopf, Effekte, Rollen), die runners.ts an fester Stelle aufruft; nur Aussehen, keine Regeln
    hub.ts, shop.ts, scene.ts, card.ts  (shop.ts mit eigenen Reitern, nicht die gemeinsame ShopScene)
  games/kick/             Kick Flick
    config.ts, types.ts, logic.ts  Spielwerte, Typen, Regeln (Dribbeln, Wisch-Erkennung, Punkte, Sterne)
    sim.ts                deterministische Simulation eines Levels (Ball, Gegner, Torwart, Hindernisse)
    worlds.ts, build.ts, levels.ts  6 Welten, Level-Baukasten, 60 Level
    solution.ts, solutions.ts, solver.ts  gespeicherte Lösungen je Level, Suchhelfer (nur mit KICK_SOLVE=1)
    balls.ts              18 Bälle
    draw/                 Perspektive (view.ts), Böden, Deko, Figuren, Tor, Hintergrund, Farben, Bild-Zwischenspeicher
    hub.ts, levelSelect.ts, shop.ts, scene.ts, preview.ts, card.ts
  games/slam/             Slam Hop (Basketball, ersetzt seit 2027-01-01 das Daumen-Duell)
    config.ts, logic.ts   Spielwerte; Ball-Physik (Schwerkraft, Tipp, Ring, Brett, Bumper), Korb nur von oben, Swish, Serie, Feuer, Zeit, Körbe-Erzeugung; ein Lauf ist reine Daten (stepRun)
    bot.ts                Test-Spieler mit Vorausschau (nur für Tests)
    balls.ts              18 Bälle: Aussehen, Spur, Swish-Effekt
    court.ts              4 Plätze (Hintergründe, zwischengespeichert), Korb mit Netz, Bumper, schwebende Münzen
    preview.ts            Demo-Schleife (echte Physik mit 2 Tipps) für Kachel und Startseite
    hub.ts, shop.ts, scene.ts, card.ts
  games/nose/             Nose Up (Hochhüpfen, seit Version 6)
    config.ts             Spielwerte (Physik, Plattformen, Hilfen, Monster, Erzeugung); JUMP_HEIGHT und MAX_GAP
    logic.ts              ein Lauf ist reine Daten (stepRun): Landen nur von oben, Seitenwechsel am Rand, Plattformarten, Hilfen, Monster (drauf, seitlich, Strudel-Sog, Ufo-Strahl), Seifenblasen, Kamera nur nach oben, Absturz
    world.ts              Erzeugung mit festem Zufallsstartwert: garantierter Weg (canReach, schlimmster Fall bei bewegten Plattformen), Extra-Plattformen, Hilfen, Monster (Flieger nur in freien Streifen, Strudel und Ufos vor dem Weg gesetzt, der Weg weicht aus), Münzen
    bot.ts                Test-Spieler (Tests und Bildschirmfotos)
    zones.ts, backdrop.ts 6 Höhenzonen mit Musik; Himmel mit Parallaxe, zwischengespeichert
    hero.ts               Niesel und 18 Figuren: Zeichnen mit biegsamer Nase, Pose (Stauchen, Zielen, Niesen)
    draw.ts               Plattformen, Hilfen, Monster, Seifenblasen
    tilt.ts               Neigen: Erlaubnis (iOS), Sensor, Winkel → Lenkung
    preview.ts            Demo für Kachel und Startseite
    hub.ts, shop.ts, scene.ts, card.ts
  games/types.ts          GameCard: wie ein Spiel auf der Startseite erscheint
  games/registry.ts       Liste aller Spiele
```
## Ablauf

- `App` hält genau eine aktive `Scene` und ruft pro Takt `update(dt)` auf, pro Bild `render(ctx)`.
- Eingaben gehen an die Scene. Die Leertaste löst `onAction()` aus, beim Loslassen `onRelease()`. Ein Pointer-Ereignis kommt als `onPointerDown(x, y)` in Spielkoordinaten an; trifft es keinen Button, gilt es als Aktion. Ziehen und Loslassen kommen als `onPointerMove` und `onPointerUp` (für Halten, Drehen und Wischen). Pfeiltasten und W/A/S/D kommen als `onKey(richtung, gedrückt)`. Andere Tasten (ohne Wiederholung und ohne Strg/Alt/Cmd) kommen als `onKeyCode(code)`, z. B. `'KeyH'` für das Hoverboard in Street Dash. Escape löst `onBack()` aus.
- **Spiele-Verzeichnis:** Jedes Spiel exportiert in `card.ts` eine `GameCard` (Name, Farbe, Münzsorte, Rekordtext, Mini-Vorschau, Startseite). `games/registry.ts` listet alle Spiele; die Startseite baut sich daraus. Ein neues Spiel braucht nur einen eigenen Ordner und einen Eintrag dort.
- **Spielstand der neueren Spiele:** Beat Rush, Spin Drop, Hop Town, Rico Shot, Street Dash, Slam Hop, Kick Flick und Nose Up speichern in je einem `GameSave` (`coins`, `best`, `level`, `owned`, `selected`, `progress`, `picks`). So braucht ein neues Spiel keine Änderung an `storage.ts`. `picks` hält weitere Auswahlen neben `selected`, z. B. `{ drone: 'classic', pet: 'none' }`; Dinge dieser Kategorien stehen mit Präfix in `owned` (`'drone:shark'`, `'pet:kitten'`, `'extra:hoverboard'`). Einmalige Umzüge laufen beim Laden über eine Marke in `progress` (Street Dash: `record-cut-v6` hat den alten Rekord einmal um 20.000 gekürzt, `record-restore-v7` gibt sie einmal zurück). Zähler, die keine Dinge sind, stehen ebenfalls in `progress`: Street Dash speichert dort den Hoverboard-Vorrat (`hoverboards`); wer das alte `extra:hoverboard` besitzt, bekommt beim ersten Öffnen von Startseite, Shop oder Lauf einmal 3 Boards (Marke `hoverboards-comp`, Code in `dash/extras.ts`, nicht in `storage.ts`). Slam Hop (`save.slam`) hat das Daumen-Duell (`save.thumb`) ersetzt: Beim Laden werden die Bronze-Münzen aus `thumb` einmal zu `slam.coins` addiert (Marke `thumb-coins` in `slam.progress`, neue Spielstände haben sie schon), die Hand-Designs entfallen. `thumb` wird nicht mehr geschrieben und verschwindet mit dem nächsten Speichern; ein gespeichertes `lastGame: 'thumb'` wird zu `'slam'`.
- Scenes kennen die App nur über `AppContext` (Spielstand, Speichern, Audio, Scene wechseln). Darum laufen sie auch in Tests ohne Browser; dort gibt es statt Audio die stumme Variante `silentAudio`.

## Audio

- Der `AudioContext` entsteht erst bei der ersten Eingabe, weil Browser vorher keinen Ton erlauben.
- Die Musik läuft in 16tel-Schritten. Ein Takt-Planer (alle 25 ms) plant die Noten 0,15 s im Voraus. So bleibt der Rhythmus stabil, auch wenn ein Bild ruckelt.
- `stepEvents(track, step)` ist eine reine Funktion: Sie sagt, welche Noten bei einem Schritt erklingen. Darum ist die Musik testbar und bei jedem Durchlauf gleich.
- Ein Stück besteht aus Stil (Schlagzeug, Bass, Flächen, Arpeggio, Melodie), Tonleiter, Grundton, Tempo und Akkordfolge.
- Ist der Tab im Hintergrund, pausiert die Musik.
- Grafik-Tempo: Aufwendige, unveränderliche Bildteile werden einmal in versteckte Canvas gemalt und wiederverwendet. Ohne Browser (Tests) wird direkt gezeichnet. Kein `shadowBlur` in Schleifen.
- `restartMusic(id)` startet ein Stück sofort vom ersten Schlag an, `stopMusic()` stoppt es sofort, `musicTime()` sagt, wie weit das Stück ist. Beat Rush nutzt das, damit die Level im Takt bleiben.

## Tests

- `logic.test.ts` (je Spiel): Regeln wie Abschneiden, Perfekt, Wachsen, Kollision, Lückenwahl
- `playability.test.ts`: rechnet nach, ob die schwierigsten Stellen in Pixel Pilot mit Sicherheitsabstand schaffbar sind
- `storage.test.ts`: Robustheit des Spielstands und Umzug von Version 1
- `music.test.ts`: Tonhöhen, Muster und dass jedes Stück spielbare Noten liefert
- `theme.test.ts`: Höhenzonen von Sky Stack
- `beat/levels.test.ts`: spielt jedes Level von Beat Rush mit seiner gespeicherten Lösung durch, fliegt Jet- und Flügelteile mit verzögerter Reaktion und prüft die Zeitfenster für Sprünge, Kugel-Tipps und Pfeil-Knicke sowie das Tempo der Trommelwände
- `spin/logic.test.ts`: Fairness der Spin-Drop-Level (kein rotes Feld unter einer Lücke) und ein Test-Bot über 60 Level
- `hop/world.test.ts`: erzeugte Welten sind immer schaffbar
- `rico/levels.test.ts`: spielt jedes Level mit seiner Lösung und prüft die Sterne-Grenze; `rico/solver.test.ts` ist ein Hilfswerkzeug für Level-Design und läuft nur mit `RICO_SOLVE=1`
- `kick/levels.test.ts`: spielt jedes der 60 Level mit seiner gespeicherten Lösung durch die echte Simulation prüft die Sterne-Sperre gegen die Sterne des Bots und dass reines Schießen ab Welt 2 höchstens 2 Level gewinnt; `kick/solver.test.ts` hilft beim Level-Design und läuft nur mit `KICK_SOLVE=1`
- `dash/track.test.ts`: ein Such-Bot (ohne Doppelsprung) findet auf vielen Strecken einen Weg, auch bei 12000 und 20000 m; die Lücken zwischen den Mini-Zügen sind breit (in der Welt mindestens 7,5 Einheiten bzw. 0,44 s) und Lücke + Dach passen zu einem Sprung; Dach-Hüpfen ist oben und unten schaffbar; die Hindernisdichte steigt mit der Strecke; auf Dächern stehen nie Hindernisse; der Zwangs-Aufstieg kommt regelmäßig, ist nur über die Dächer schaffbar und unten gesperrt
- `dash/logic.test.ts`: Tempo steigt ohne Grenze, kein Durchtunneln bei 60 und 80 Einheiten/s, Sprunghöhe und Flugzeit, jedes Hindernis ist frontal ein Crash, Doppelsprung nur über Hindernissen, Sprungstab, mehrere Hoverboards pro Lauf, seitlicher Sprung vom Dach auf einen entgegenkommenden Zug
- `dash/abilities.test.ts`: Superkräfte lösen zur richtigen Zeit aus, Punkte-Boost ändert nie die Münzen, Extra-Leben rettet vor Crash und Drohne
- `dash/boards.test.ts`: Hoverboard-Designs ohne Hoverboard kaufbar, Preise steigend bis 400.000, Wahl bleibt gespeichert
- `dash/extras.test.ts`: Hoverboards kaufen (800 je Stück), verbrauchen, einmaliger Ausgleich von 3 Boards, Vorrat übersteht Speichern und Laden
- `slam/logic.test.ts`: Sprung und Schwerkraft, Seitenwechsel am Rand, Brett, Ring (auch Rollen), Bumper, Münzen, Korb nur von oben (nicht von unten durch), Swish gegen Ring-Treffer, Serie und Feuer, Zeit und Auffüllen, faire Körbe (Höhe, Öffnung, Hindernisse erst später und nie am Korb)
- `slam/playability.test.ts`: ein Test-Spieler mit Vorausschau schafft die erste Minute ohne Zeitablauf (mindestens 25 Körbe) und spätere Stufen (ab 30, 60, 90 Körben); ein einfacher Spieler ohne Vorausschau trifft auch
- `nose/logic.test.ts`: Landen nur im Fallen, Seitenwechsel, jede Plattformart, Federn, Trampolin, Kappe, Rakete, Seifenblase, Riesen-Nieser, Monster von oben gegen seitlich/unten, Stachi, Schüsse mit Treffern und Abklingzeit, Strudel-Sog und Ufo-Strahl, Kamera und Absturz, Zonen
- `nose/world.test.ts`: Reichweite ist kleiner als die echte Physik, gleicher Startwert = gleiche Welt, jeder Schritt des Wegs ist erreichbar (40 Welten bis 160.000 px, Puste-Wolken-Regel), Schwierigkeit steigt, alle Arten kommen vor, Strudel und Ufos nie im Weg, Test-Spieler hüpft ohne Absturz
- `storage.test.ts`: dazu der einmalige Münz-Umzug vom Daumen-Duell zu Slam Hop und frische Nose-Up-Stände für alte Spielstände
- je Spiel ein `smoke.test.ts` im eigenen Ordner
- `smoke.test.ts`: lässt alle Bildschirme, Blöcke, Figuren und Landschaften mit einem Fake-Canvas laufen. Prüft auch, dass jeder Shop nur die eigene Münzsorte ausgibt.

## Auf Tablet oder Handy spielen

`npm run dev` startet Vite mit `--host`. Vite zeigt dann eine „Network"-Adresse (z. B. `http://192.168.x.x:5173`). Diese öffnet man auf dem Tablet im selben WLAN.

## Neue Versionen (Home-Bildschirm-App)

- Es gibt bewusst **keinen Service Worker**. Jeder Build bekommt eine Id (auf GitHub der Commit, sonst `local-…`) und schreibt sie nach `version.json` (Plugin in `vite.config.ts`). Die Id steht klein unten auf dem ersten Bildschirm.
- Das Spiel fragt `version.json` am Cache vorbei ab: beim Start, beim Zurückholen in den Vordergrund und alle 10 Minuten. Ist dort eine andere Id, lädt es neu, sobald ein Bildschirm mit `isMenu` offen ist (Geräteauswahl, Startseite, Spiel-Startseiten wie die von Nose Up), nie mitten im Spiel. Neu geladen wird `./?v=<id>`, damit keine alte Kopie von `index.html` greift. Pro neuer Id wird nur einmal neu geladen (sessionStorage), so gibt es keine Schleife.
- Grund: iOS friert eine Home-Bildschirm-App im Hintergrund ein und lädt sie beim Öffnen nicht neu; GitHub Pages erlaubt 10 Minuten Cache für `index.html`.
- Safari und die Home-Bildschirm-App haben auf iOS getrennte Speicher, also getrennte Münzen und Rekorde. Das lässt sich ohne Accounts nicht ändern.
