# Tapverse – Anforderungen

Stand: 2027-01-01, Version 6

Tapverse ist eine Spieleseite für den Browser mit zehn Spielen. Man spielt allein. (Version 5: Slam Hop ersetzt das Daumen-Duell, das man zu zweit und online spielen konnte. Version 6: Nose Up kommt als zehntes Spiel dazu.)

## Allgemein

- **Gerätewahl bei jedem Start:** „Computer" oder „Tablet / Handy". Die letzte Wahl ist markiert. Wer die Leertaste drückt, wählt „Computer".
- **Startseite:** Design „Midnight Aurora" (dunkler Nachthimmel, Polarlicht in Türkis, Blau und Limette, Glas-Karten, kein Lila). Alle zehn Spiele als Kacheln mit animierter Vorschau, Rekord und Münzen: das neueste Spiel (Nose Up) als breite Kachel oben, die übrigen neun darunter in einem 3×3-Raster. Die Kachel von Nose Up hat wie seine Münzen einen lila Rand; der Hintergrund bleibt ohne Lila. Das zuletzt gespielte Spiel leuchtet, die Leertaste startet es. Neue Spiele tragen ein „NEU"-Schild.
- **Steuerung:** Sky Stack und Pixel Pilot haben genau eine Aktion: am Computer die Leertaste, auf dem Tablet ein Tipp. Slam Hop ebenfalls (Tipp = hüpfen). Die neueren Spiele nutzen zusätzlich Halten (Beat Rush), Ziehen (Spin Drop, Rico Shot) und Wischen oder Pfeiltasten (Hop Town, Street Dash). Nose Up lenkt man mit Pfeiltasten/A-D, auf dem Handy durch Neigen oder Halten. Menüs bedient man per Klick oder Touch. Escape führt zurück.
- **Hochformat** mit fester Spielfläche (450 × 800). Sie wird auf jeden Bildschirm skaliert und nutzt die volle Pixeldichte (scharf auf Retina-Bildschirmen).
- **Speichern:** Rekorde, Münzen, Käufe und Auswahl liegen im Browser (localStorage). Sie gelten **pro Gerät**.
- **Getrennte Münzen:** Jedes Spiel hat seine eigene Münzsorte und seinen eigenen Shop: Sky Stack blau, Pixel Pilot gold, Beat Rush pink, Spin Drop orange, Hop Town grün, Rico Shot rot, Street Dash silber, Slam Hop bronze (übernommen vom Daumen-Duell, jetzt mit Basketball-Zeichen), Kick Flick türkis, Nose Up lila (mit Doppelpfeil nach oben). Münzen aus Version 1 wurden zu Goldmünzen.
- **Eigene Ideen:** Die neuen Spiele sind von bekannten Spielarten inspiriert, aber Namen, Figuren, Level, Grafik und Musik sind eigene Erfindungen.
- **Musik und Sound (neu in v2):** Jede Landschaft und jede Höhenzone hat eigene Musik, dazu Soundeffekte. Musik und Sound lassen sich getrennt aus- und einschalten (🎵 und 🔊). Die Einstellung wird gespeichert.
- Alle Texte auf Deutsch.

## Cheat-Menü (geheim)

- Unsichtbarer Knopf auf dem letzten „E“ des TAPVERSE-Logos auf der Startseite (60 × 70, kein Ton, nichts zu sehen) öffnet das Cheat-Menü.
- Derselbe Knopf schon auf dem allerersten Bildschirm („Wie spielst du?“, Computer oder Tablet/Handy): auf dem „T“ des großen Logos (70 × 82). Zurück führt wieder zu diesem Bildschirm.
- Ablauf: Spiel wählen → Münzbetrag eintippen (bis 9 Stellen) und wählen, was er tut: **+ dazu** (Standard), **− weg** (nie unter 0) oder **= setzen** → Cheatcode eintippen (`CHEAT_CODE` in `src/scenes/cheat.ts`). Mit dem richtigen Code ändert sich der Münzstand dieses Spiels, die Seite zeigt die Änderung und den neuen Stand. Bei falschem Code „Zugriff verweigert“ und nichts ändert sich.
- Tastatur für die Wahl: Plus (Ziffernblock oder „+“-Taste), Minus, „=“ fürs Setzen.
- Tippen über ein Ziffernfeld auf dem Bildschirm oder mit der Tastatur (Ziffern, Rücktaste, Enter; Escape geht einen Schritt zurück).
- Alle Cheat-Bildschirme im Hacker-Look: schwarzer Hintergrund mit fallenden grünen Zeichen, Scanlines, grüne Terminal-Schrift.

## Musik

- Die Musik ist modern (Lo-Fi, House, Synthwave, Chiptune, Drum & Bass, Ambient, Trap, Weltmusik, Future Bass, Phonk, UK Garage, Hardstyle), nicht klassisch.
- Sie entsteht **live im Browser** (Web Audio) und nicht aus Musikdateien. Darum gibt es keine Lizenzfragen und das Spiel lädt schnell.
- 66 Stücke: eines für die Menüs, je zehn für Sky Stack und Pixel Pilot, sieben für Kick Flick (eins je Welt plus Boss), sechzehn für Beat Rush (eins je Level), vier für Spin Drop, je drei für Hop Town, Rico Shot und Street Dash, zwei für Slam Hop (lockerer Lo-Fi-Beat im Menü, Party-House auf dem Platz), sieben für Nose Up (Chiptune im Menü und eins je Höhenzone: House, Future Bass, UK Garage, Synthwave, Electro, Drum & Bass). Beim Wechsel wird übergeblendet.
- Browser erlauben Ton erst nach der ersten Eingabe. Die Musik startet deshalb mit dem ersten Klick, Tipp oder Tastendruck.

## Spiel 1: Sky Stack (Turmbau), Schwierigkeit „normal"

Zielgruppe: ca. 13 Jahre. Entscheidend ist nur das Timing.

- Ein Block fährt über dem Turm hin und her. Mit Leertaste oder Tipp wird er gesetzt.
- Was übersteht, bricht ab. Der nächste Block hat nur noch die Restbreite.
- **Perfekt:** Weicht ein Block höchstens 6 px ab, rastet er exakt ein. Das bringt **1 blaue Münze**.
- Nach **5 perfekten Blöcken in Folge** wird der Block wieder breiter, höchstens bis zur Startbreite.
- **1 Punkt pro Block.** Wer den Turm ganz verfehlt, hat verloren.
- Das Tempo steigt pro Block nur leicht und ist gedeckelt.
- **Startseite:** Rekord, höchste erreichte Zone, Vorschau des gewählten Blocks, Block-Shop und Start.

### Höhenzonen

Der Himmel ändert sich mit der Höhe. Jede neue Zone bringt eigene Musik, einen Hinweis und **3 blaue Münzen** als Bonus.

| Zone | Ab Block | Besonderheit |
|---|---|---|
| Wiese | 0 | |
| Abendrot | 12 | |
| Wolkenmeer | 24 | Wolken ziehen am Turm vorbei |
| Polarlicht | 36 | Polarlicht |
| Stratosphäre | 48 | erste Sterne |
| Orbit | 60 | die Erde von oben |
| Mondbasis | 75 | Mond |
| Nebula | 90 | bunter Nebel |
| Schwarzes Loch | 110 | Schwarzes Loch mit Leuchtring |
| Tiefes All | 135 | Galaxien |

### Block-Shop

Blöcke kauft man mit blauen Münzen. Sie ändern nur das Aussehen, den Klang und den Effekt beim Abbrechen. Die Spielregeln bleiben gleich, damit Rekorde fair bleiben.

| Block | Preis | Effekt |
|---|---|---|
| Klassik | 0 | Regenbogenfarben |
| Holz | 15 | Maserung |
| Eis | 30 | zersplittert, glitzert |
| Glas | 50 | durchsichtig, zersplittert |
| Wackelpudding | 75 | wackelt, spritzt beim Abbrechen |
| Neon | 100 | leuchtet |
| Gold | 150 | Metallklang, glitzert |
| Lava | 200 | glüht, sprüht Funken |
| Regenbogen | 260 | Farbverlauf, wackelt leicht |
| Galaxie | 350 | Sternenmuster, zersplittert |

## Spiel 2: Pixel Pilot (Flugspiel), Schwierigkeit „schwer"

Zielgruppe: ca. 14 Jahre, darf fordernd sein.

- Die Figur ist ein **Viereck**. Jeder Tipp schießt sie ein Stück nach oben, ohne Tipp sinkt sie.
- Säulen mit einer Lücke kommen von rechts. Wer eine Säule oder den Boden berührt, hat verloren. Oben gibt es eine Decke, aber keinen Absturz.
- **1 Punkt pro Säule.** Mit jedem Punkt werden die Lücken enger (205 → 145 px) und das Tempo höher. Beides ist gedeckelt.
- **Goldmünzen** liegen in etwa 40 % der Lücken, nicht immer mittig.
- **Fairness:** Die nächste Lücke liegt höchstens 180 px höher oder tiefer. Ein Test stellt sicher, dass auch die schwierigste Stelle mit Sicherheitsabstand schaffbar ist.

### Figuren (Shop)

16 Vierecke mit eigenem Aussehen. Man kauft sie mit Goldmünzen; „Sunny" ist gratis.

| Figur | Preis | Figur | Preis |
|---|---|---|---|
| Sunny | 0 | Alien | 110 |
| Kirsche | 10 | Donut | 125 |
| Matrose | 25 | König | 140 |
| Ninja | 40 | Zombie | 160 |
| Panda | 50 | Feuer | 180 |
| Robo | 60 | Galaxy | 200 |
| Pizza | 75 | Diamant | 250 |
| Frosch | 90 | Astronaut | 300 |

### Landschaften

Landschaften schaltet man über den **Rekord** dauerhaft frei. Vor dem Flug wählt man aus, wo man fliegt. Auch gesperrte Landschaften kann man durchblättern und ihre Musik anhören.

| Landschaft | Ab Rekord | Besonderheit |
|---|---|---|
| Sonnenwiese | 0 | |
| Glutwüste | 8 | |
| Dschungel | 15 | Bambus, Glühwürmchen |
| Korallenriff | 22 | Lichtstrahlen |
| Zuckerland | 30 | Zuckerstangen, Streusel |
| Neon-City | 38 | Stadt bei Nacht |
| Gewittersturm | 46 | Regen, Blitze |
| Vulkaninsel | 55 | |
| Polarlicht | 65 | Kristall-Säulen |
| Weltraum | 80 | Planet, Mond |

## Spiel 3: Beat Rush (Rhythmus-Lauf), Schwierigkeit „mittel"

- **v4:** auf Wunsch leichter, vor allem die Flugteile: breitere Flugstrecken, sanfterer Jet, kleinere Trefferflächen, Kanten streifen ist kein Crash mehr. Ein Test-Bot mit 0,16 s Reaktionszeit muss alle Flugteile schaffen. Im Übungsmodus zeigt eine Linie den Weg.

- **v5 (16 Level):** zehn neue Level (7–16) mit vier neuen Spielarten, Tempo-Portalen und der Trommelwand. Die Level 1–6 sind unverändert.

- Die Figur läuft automatisch nach rechts. Leertaste oder Tipp = springen, gedrückt halten = bei jeder Landung wieder springen.
- **Flugteile:** Über Portale wird die Figur zum Jet: halten = steigen, loslassen = sinken. In Level 5 und 6 gibt es Schwerkraft-Portale.
- **Neue Spielarten (ab Level 7),** jede mit eigener Portalfarbe, eigenem Zeichen und einem Hinweis bei den ersten Versuchen:
  - **Pfeil** (pinkes Portal, Zickzack-Zeichen): halten = schräg hoch (45°), loslassen = schräg runter. Zieht eine leuchtende Zickzack-Spur durch enge, schräge Gänge. Boden und Decke darf man entlangrutschen, Blöcke und Stacheln sind ein Crash.
  - **Kugel** (rotes Portal, Kreis-Zeichen): Tippen dreht die Schwerkraft um, aber nur auf Boden oder Decke. Stacheln liegen oben und unten.
  - **Flügel** (lila Portal, Flügel-Zeichen): jeder Tipp ist ein Flügelschlag nach oben, dazwischen fällt man. Halten hilft nicht.
  - **Tempo-Portale** (Pfeil-Tor): langsam (0,8×, blau), normal (grün), schnell (1,25×, gelb), Turbo (1,5×, rot). Die Musik läuft weiter im Takt.
- **Trommelwand:** Eine geschnitzte Wand mit drei Trommeln hält die Figur an. Die Welt steht still, die Musik läuft weiter. Ein großer Zähler und ein Zeitbalken zeigen, wie viele Tipps (oder Leertaste-Schläge) in wie vielen Sekunden nötig sind. Geschafft: Die Wand zerspringt, und es geht auf dem nächsten Schlag weiter. Zu langsam: Crash („Zu langsam! Schneller trommeln!“), im Übungsmodus zurück zum Speicherpunkt. Direkt nach der Wand springt die Figur erst, wenn man einmal loslässt.
- Hindernisse: Stacheln, Blöcke und Treppen (oben landen ist okay, seitlich ist ein Crash), Plattformen über Stachelgruben, Sägeblätter ab Level 4. Hilfen: Sprungfedern und Sprungringe.
- **Im Takt:** Alle Hindernisse liegen auf Schlägen der Musik. Jeder Versuch startet die Musik neu. Nach einem Crash geht es nach 0,8 s mit dem nächsten Versuch weiter.
- Fortschrittsbalken in Prozent; der beste Wert pro Level wird gespeichert. Level N+1 öffnet sich, wenn Level N geschafft ist.
- **Levelauswahl:** Blättern mit Pfeilen oder direkt über eine Reihe mit 16 Nummern (grün = geschafft, weiß = offen, dunkel = gesperrt). Schwierigkeit als 10 Balken, neue Level zeigen, was sie Neues bringen.
- **Üben:** Im Übungsmodus gibt es Speicherpunkte (nicht an einer Trommelwand), aber keine Münzen und keinen Fortschritt.
- **Münzen (pink):** 3 versteckte Münzen pro Level (je einmal, je 5), Belohnung beim ersten Schaffen eines Levels (10 bis 80 Münzen, steigend) und beim ersten Erreichen von 25, 50 und 75 % (je 2). Einmalig gibt es so zusammen 951 Münzen. Ein Level nochmal schaffen bringt 3 Münzen (Level 1 bis 3) bis 16 Münzen (Level 16), etwa ein Fünftel der Erstbelohnung (vorher 3 für jedes Level).
- **Fairness:** Jedes Level hat eine gespeicherte Lösung. Ein Test spielt sie nach und muss 100 % erreichen, auch den Münzweg. Weitere Tests: Jeder Sprung und jeder Kugel-Tipp hat ein Zeitfenster von mindestens 110 ms (ab Level 4), jeder Pfeil-Knick mindestens 100 ms (ab Level 12: 80 ms). Jet- und Flügelteile fliegt ein Test-Pilot mit 0,12 s Reaktionszeit. Trommelwände verlangen 3,9 bis 6 Tipps pro Sekunde.

| Level | Name | Schwierigkeit | Neu |
|---|---|---|---|
| 1 | Neon-Start | Leicht | |
| 2 | Pixel-Party | Normal | |
| 3 | Tiefsee-Groove | Normal | |
| 4 | Dschungel-Turbo | Schwer | |
| 5 | Retro-Horizont | Sehr schwer | |
| 6 | Vulkan-Fieber | Extrem | |
| 7 | Kristall-Zickzack | Extrem | Pfeil |
| 8 | Trommel-Tempel | Extrem | Trommelwand (20 Tipps in 5 s, 24 in 5,5 s) |
| 9 | Murmel-Mond | Extrem | Kugel |
| 10 | Turbo-Tunnel | Wahnsinn | Tempo-Portale |
| 11 | Wolken-Flattern | Wahnsinn | Flügel (Wand: 22 in 5 s) |
| 12 | Neon-Gewitter | Wahnsinn | Pfeil + Tempo |
| 13 | Bonbon-Beben | Irre | Kugel + Flügel + Trommelwand (28 in 6 s) |
| 14 | Polarlicht-Puls | Irre | alles gemischt (Wand: 30 in 6 s) |
| 15 | Sternen-Sturm | Legendär | alles, schneller (Wand: 34 in 6,5 s) |
| 16 | Supernova-Finale | Legendär | großes Finale (Wand: 40 in 7 s) |

Shop: 41 Figuren mit passendem Jet, Pfeil, Kugel und Flügeln, von Beaty (gratis) bis Taktkaiser (700 Münzen), auf 7 Seiten (blättern mit Pfeilen, Pfeiltasten oder Tipp auf die Punkte).

- Die ersten 16 (0 bis 40 Münzen) sind unverändert.
- **Großes Figuren-Update:** 25 neue Figuren von 50 bis 700 Münzen, die Preise steigen immer steiler: Stachli 50, Krapfi 60, Schatti 70, Bambu 80, Blubb 90, Punki 100, Summsi 115, Orbi 130, Funki 150, Prisma 170, Glitchi 190, Lavali 210, Käpt'n Kralle 240, Disko 270, Donni 300, Mecha-Max 330, Graf Flatter 360, Magnus 400, Holo 440, Glimmi 480, Phönix 520, Frostkrone 560, Sternwirbel 600, Sonnenherz 650, Taktkaiser 700.
- Jede neue Figur hat ein eigenes Muster, Gesicht und Zubehör (Blinzeln, Funkeln, Flammen, kreisende Dinge). Ihr Muster färbt auch Jet, Pfeil und Kugel. Ab 270 Münzen heißen sie „Episch“ (lila Rahmen), ab 500 „Legendär“ (goldener, pulsierender Rahmen) mit Aura und Teilchen in jeder Spielart. Das Aussehen ändert die Spielregeln nicht.
- Im Shop ist abgedunkelt, was man sich noch nicht leisten kann; ein Balken zeigt, wie viele Münzen schon da sind.

## Spiel 4: Spin Drop (Turm-Fall)

- **v4:** etwas schwerer (wandernde Felder ab Level 3, drehende Ringe ab Level 5, Ringe mit zwei kleinen Lücken), 10 animierte Welten.

- Ein Ball hüpft auf Ringen um eine Säule. Man dreht den Turm durch Ziehen (Finger oder Maus) oder mit den Pfeiltasten. Über einer Lücke fällt der Ball einen Ring tiefer.
- Landet der Ball auf einem glühend roten Feld, ist das Spiel vorbei.
- **Feuerball:** Wer durch 3 Ringe fällt, ohne aufzukommen, brennt und zerschlägt beim nächsten Aufprall den Ring, auch ein rotes Feld. Danach ist die nächste Landung sicher.
- **Level:** Unten wartet die Zielplattform. Jedes Level hat mehr Ringe (10 + 2 pro Level, höchstens 36), engere Lücken und mehr rote Felder; ab Level 4 wandern rote Felder, ab Level 6 drehen sich Ringe. 8 Farbwelten wechseln sich ab.
- Die Punkte zählen über mehrere Level weiter. Bei einem Fehler startet das Level neu, die Punkte beginnen wieder bei 0.
- **Münzen (orange):** 1 Münze pro 5 Ringe, Bonus pro Level, schwebende Münzen.
- **Fairness:** Die Level sind fest vorgegeben (immer gleich). Tests prüfen für 80 Level: Unter jeder Lücke liegt kein rotes Feld, jeder Ring hat eine Lücke.

Shop: 16 Kugeln mit eigener Leuchtspur, von Flummi (gratis) bis Goldkugel.

## Spiel 5: Hop Town (Straßen-Hüpfer)

- **v4:** etwas schwerer (schnellerer Pixelsturm, mehr Spuren, Doppelgleise, abtauchende Nilpferde im Fluss ab Reihe 57), detailliertere Grafik und eine 4. Zone „Schneegipfel" ab Reihe 200.

- Tippen, Leertaste oder ↑ = ein Feld vor. Wischen oder ← → = zur Seite. **Zurück geht nicht.**
- Die Welt entsteht endlos neu: Wiesen mit Bäumen und Steinen, Straßen mit Autos, Lastwagen und Bussen, Gleise mit Zügen (Warnlicht und Signal 1,5 s vorher) und Flüsse mit Baumstämmen, Flößen und Seerosen.
- **Pixelsturm:** Die Kamera rückt langsam vor und wird schneller. Wer zu lange wartet, wird vom Pixelsturm unten eingeholt.
- Punkte = am weitesten erreichte Reihe. Ab 50 und ab 120 ändern sich Musik und Landschaft (Blumenwiese, Herbstwald, Mondnacht).
- **Münzen (grün)** liegen auf den Wiesen.
- **Fairness:** Tests erzeugen viele Welten und prüfen, dass jede Reihe erreichbar ist, Züge rechtzeitig warnen und Flüsse überquerbar sind.

Shop: 16 Klötzchen-Figuren, von Hoppel dem Hasen (gratis) bis Goldhase.

## Spiel 6: Rico Shot (Abpraller-Rätsel)

- Agent Rico muss Ninjas erledigen. Ziehen (oder Pfeiltasten) zum Zielen; ein roter Laser zeigt den Weg mit Abprallern. Loslassen, „Feuer" oder Leertaste schießt.
- Kugeln prallen von Stein und Metall ab, Holz stoppt sie, Glas zerspringt. Seile durchschießen lässt Dinge fallen, TNT explodiert. Gepanzerte Ninjas fallen nur durch Treffer von oben oder Explosionen. Geiseln dürfen nicht getroffen werden.
- 5 Schüsse pro Level. **Sterne:** so wenige Schüsse wie möglich = 3 Sterne, einer mehr = 2, sonst 1.
- 30 Level in 3 Kapiteln: Dojo im Abendrot, Neon-Dächer, Hafen bei Nacht. Kein Blut: Getroffene Ninjas purzeln und verschwinden in Rauch.
- **Münzen (rot):** 10 pro neuem Stern, 2 pro übrigem Schuss. Shop: 16 Outfits.
- **Fairness:** Jedes Level hat eine gespeicherte Lösung, die ein Test nachspielt.

## Spiel 7: Street Dash (Endlos-Läufer)

- Drei Spuren, Blick von hinten. Wischen oder Pfeiltasten: links/rechts = Spur, hoch = springen, runter = rollen.
- Hindernisse: stehende Fahrzeuge mit Rampen aufs Dach (kurz, höchstens etwa 23 Einheiten), entgegenkommende Fahrzeuge, Schranken (nur springen), hohe Balken (nur rollen) und die erhöhte Hürde (springen oder darunter durchrollen). Frontal in irgendein Hindernis (auch die Hürde) = Crash, außer mit Schutzblase, Hoverboard oder Extra-Leben; seitlich = Stolpern, zweimal stolpern in 6 s = erwischt.
- **Sprung:** etwa 2,1 Einheiten hoch und 0,75 s in der Luft (Schwerkraft 30, Absprung 11,2), damit die breiteren Lücken zwischen den Mini-Zügen erreichbar sind. Balken, Blöcke und Zugdächer bleiben trotzdem zu hoch (rollen bzw. Rampe). Sprungfedern: etwa 4 hoch, 1 s in der Luft.
- **Doppelsprung (Version 8):** Ist man in der Luft über einem Hindernis (Schranke, Block, Hürde, Zug, Rampe …) oder kurz auf ihm gelandet, kann man einmal nochmal hochwischen und springt von dort erneut (etwa 1,5 höher). Man sieht eine Drehung und einen Luftring unter den Füßen. Nur ein frisches Wischen zählt: ein zu früh gewischter Sprung für die Landung wird nie zum Doppelsprung. Der Doppelsprung ist ein Extra: Der Test-Bot benutzt ihn nie und findet trotzdem immer einen Weg.
- **Auf Dächern nur Münzen:** Auf Zügen stehen nie Hindernisse, nur Münzen (und manchmal ein Power-up). Ein Test prüft das über viele Strecken.
- **Zwangs-Aufstieg (ab 400 m, etwa alle 9 Abschnitte):** Erst ein dichter Abschnitt mit Hindernissen am Boden, dann versperren zwei Züge (stehend oder entgegenkommend, ohne Rampe) zwei Spuren, nur die dritte hat eine Rampe. Oben kommen 3 bis 7 kurze Züge (1–2 Wagen) entgegen, auf die man springt oder seitlich wechselt; Münzen auf den Dächern. Wer runterfällt, läuft unten zwischen kleinen Hindernissen weiter. Ein Test-Bot prüft: Ohne Aufstieg geht es nicht, über die Dächer immer.
- **Dach-Hüpfen:** Eine Rampe führt auf einen kurzen Zug, danach kommen viele kurze fahrende Züge (1–2 Wagen) entgegen, mit Münzen auf den Dächern. Die Lücken zwischen den Zügen sind deutlich breiter (Version 8): 0,38 bis 0,46 s Laufzeit, in der Welt 1,5-mal so lang, weil beide Züge entgegenkommen (etwa 8 bis 10 Einheiten bei Tempo 14, vorher 4 bis 6). Lücke + Dachlänge ≈ 1,03 × Sprungzeit, also kommt man mit einem Sprung aufs nächste Dach; drei Münzen im Bogen über jeder Lücke zeigen den Sprung. Manchmal wechselt die Kette die Spur. Wer runterfällt, läuft unten weiter, dort stehen kleine Hindernisse.
- **Immer schneller, nie gedeckelt:** Tempo 14 + 0,004 × Meter bis 3000 m (26 Einheiten/s), danach weiter mit 26 + 12 × ln(1 + (m − 3000) / 3000): etwa 18 bei 1000 m, 29 bei 4000 m, 38 bei 8000 m, 43 bei 12000 m, 49 bei 20000 m. Der Spurwechsel wird ab Tempo 29 etwas schneller (mindestens 0,1 s). Gegen Durchtunneln rechnet der Läufer in Teilschritten von höchstens 0,2 Einheiten.
- **Mehr Hindernisse:** Die Dichte steigt bis 3500 m und danach weiter bis 12000 m (mehr Reihen, engere Abstände, „Spießrutenlauf“-Abschnitte, mehr kleine Hindernisse am Boden, auch in freien Spuren neben Zügen). Münzen pro Lauf bleiben wie vorher (gleiche Münzdichte je Strecke).
- Rollen dauert 0,65 s, danach steht der Läufer von selbst auf. Springen auf einer Rampe ist immer sicher.
- **Läufer etwas kleiner gezeichnet (Version 8):** Läufer, Haustier und Hoverboard sind zu 85 % gezeichnet, damit man mehr von der Strecke und die Lücken besser sieht. Die Spielregeln rechnen weiter mit der echten Größe.
- **Schutzblase durchsichtig (Version 8):** innen fast klar, nur ein dünner Rand mit zwei wandernden Lichtbögen, damit der Läufer gut zu sehen bleibt.
- **Verdeckung wie in echt:** Alles wird nach 3D-Regeln gezeichnet (`paint.ts`). Ein Fahrzeug neben dem Läufer verdeckt das in der Spur dahinter. Nichts taucht plötzlich auf: Die Strecke entsteht hinter der Sichtweite und blendet im Nebel ein.
- **Verfolger:** eine Wach-Drohne. Sie fliegt hinter dem Läufer, etwas höher und seitlich versetzt, und fällt zurück. Nach einem Stolpern kommt sie mit rotem Suchlicht näher. 16 Drohnen-Designs.
- **Haustiere:** 15 (Standard: keins). Sie laufen knapp hinter dem Läufer und machen Sprünge und Rollen kurz danach nach. Laufende Haustiere bleiben beim Jetpack- und Sprungstab-Flug am Boden zurück, fliegende fliegen mit.
- Power-ups: Münz-Sauger, Sprungfedern, Schutzblase, Doppelpunkte, Jetpack (7,5 s hoch über allem entlang einer Münzspur, nach vorn gelehnt wie ein Superheld, zwei große Flammen mit Funken und Rauch, danach Gleitflug in eine sichere Spur), Sprungstab (ab 700 m: 7 s hohe Sprünge ohne Jetpack, Füße zwischen 4,7 und 5,9 Einheiten hoch, Münzspur in der Luft, Spurwechsel erlaubt, sichere Landung, danach erscheint vor dem Läufer in seiner Spur ein zufälliges Geschenk: Münz-Sauger, Sprungfedern, Schutzblase oder Doppelpunkte). Aktive Power-ups sieht man am Läufer und als große Ringe mit Sekunden unten links.
- **Hoverboards zum Verbrauchen (Version 8, wie in bekannten Läufer-Spielen):** Ein Hoverboard kostet 800 Münzen und wird beim Benutzen verbraucht. Man kann beliebig viele kaufen ("+1 kaufen" im Reiter Extras) und hat einen Vorrat, den Shop, Startseite, Startbildschirm ("Hoverboard · du hast 3") und im Lauf ein Feld unten rechts (×3) zeigen. Im Lauf doppelt tippen (zwei kurze Tipps innerhalb 0,32 s, Wischen zählt nicht) oder am Computer Taste H nimmt eins aus dem Vorrat: 30 s fahren. Mehrere pro Lauf: wenn eins abgelaufen oder zerbrochen ist, kann man das nächste starten (nach einem Zerbrechen erst nach 1 s). Während eins fährt oder hoch in der Luft (Jetpack, Sprungstab) wird keins verbraucht. Ein Zusammenstoß zerbricht das Board statt den Lauf zu beenden, danach 1,2 s unverwundbar. Vorrat in `save.dash.progress.hoverboards`. Wer das alte Hoverboard (einmal kaufen, einmal pro Lauf, `extra:hoverboard` in `owned`) hatte, bekommt einmalig 3 Hoverboards (Marke `hoverboards-comp`).
- **Board-Trick:** Springt man auf dem Hoverboard, macht nur das Board unter den Füßen einen Kickflip (eine ganze Drehung um die Längsachse, 0,55 s, etwas unter den Füßen), danach liegt es wieder unter den Füßen. Gilt für alle Designs (die Wolke rollt sich einmal).
- **Hoverboard-Designs (nur Aussehen):** Im Reiter Extras gibt es 9 weitere Designs, auch ohne Hoverboard im Vorrat kaufbar; das gewählte gilt für jedes Hoverboard: Neon-Flitzer 2.000, Wolke 5.000, Fliegender Teppich 10.000, Lava-Surfer 20.000, Raketen-Brett 40.000, Regenbogen 75.000, UFO-Scheibe 125.000, Drachen-Ritt 200.000, Galaxie-Wirbel 400.000 (Standard gratis). Jedes hat eigene Spur-Funken und eigene Splitter beim Zerbrechen. Gespeichert als `board:<id>` in `owned`, die Wahl in `picks.board`.
- **10 Welten**, jede mit eigenem Himmel, Häusern, Fahrzeugen, Wetter und Musik: Sonnenhafen, Neon-City, Wüstenbahn, Schneegipfel, Dschungel-Express, Blütenstadt, Lavawerk, Tiefsee-Station, Wolkenbahn, Sternenstation. Ein Tor mit dem Namen markiert jede neue Welt. Danach folgt eine Endlos-Welt in 4 Farbvarianten; Welt 1 kommt nicht wieder.
- **Aufgaben:** 19 Aufgaben (z. B. 5000 m in einem Lauf, Welt 6 erreichen, 20 Jetpacks). Sie bringen Münzen und schalten bestimmte Läufer, Drohnen und Haustiere frei, die man nicht kaufen kann. Fortschritt in `save.dash.progress`.
- **Münzen (silber)**, Shop mit Reitern Läufer, Drohnen, Haustiere, Extras, Aufgaben. 42 Läufer (7 nur über Aufgaben), gekaufte kosten 500 bis 1.000.000 Münzen. Die Helden: Stella 18.000, Blitz-Bea 20.000, Korallen-Kai 30.000, Sandsturm-Sami 45.000, Frostbyte 65.000, Magma-Mo 90.000, Nebula 125.000, Phönix-Pia 175.000, Jade-Drache 250.000, Prisma 400.000, Kosmo-Kaiser 600.000, Papafrita 1.000.000 (das Teuerste im Spiel). Preise und Münzstand mit Tausenderpunkten.
- **Helden (die 12 teuren Läufer):** eigene Figuren statt Farbvarianten, je teurer desto spektakulärer. Günstige Helden (Stella, Blitz-Bea, Korallen-Kai, Sandsturm-Sami) haben ein Kostüm und einen kleinen Effekt, mittlere bewegte Teile, Spur und eigenen Roll-Effekt, die teuersten (Prisma, Kosmo-Kaiser, Papafrita) Flügel, pulsierende Aura, Strahlen, Partikel, Funkenring beim Rollen und einen Effekt beim Springen. Jeder Held hat eine Superkraft, die von selbst auslöst (großes Banner, Anzeige unten links und als Ring); sie bringt nie mehr Münzen, nur Schutz, Sprungfedern, Punkte oder Extra-Leben:
  - Blitz-Bea: Blitzstart (Lauf beginnt mit Schutzblase); Korallen-Kai: Wellensprung (2× 10 s Sprungfedern); Sandsturm-Sami: Sandsturm (2× 12 s ×2 Punkte); Frostbyte: Eispanzer (3× Schutzblase); Magma-Mo: Lavaherz (1 Extra-Leben); Nebula: Sternenstaub (3× 10 s ×3 Punkte); Phönix-Pia: Phönix (Startschild + 1 Extra-Leben); Jade-Drache: Drachenschuppen (alle 45 s Schutzblase); Prisma: Prisma-Strahl (3× 10 s ×4 Punkte + Schutzblase); Kosmo-Kaiser: Kosmo-Krone (3× 10 s ×5 Punkte + 1 Extra-Leben); Stella: Sternschnuppe (1× 8 s ×2 Punkte); Papafrita: Pommes-Power (4× 12 s ×6 Punkte, 2 Extra-Leben, Startschild, 2× 10 s Sprungfedern).
  - **Stella (Version 8):** kostet nur noch 18.000 und ist der günstigste Held, deshalb schlichter: nachtblauer Anzug mit rosa Stern, rosa Dutt mit Sternspange, kleiner Schimmer, zwei Funkel, einfacher Roll-Ring. Keine Flügel, keine große Aura.
  - **Papafrita (1.000.000, vom Spieler erfunden):** eine Kartoffel als Mensch (Version 8 als Orange, auf Wunsch des Spielers zur Kartoffel umgebaut): Kopf ist eine große, leicht knubbelige Kartoffel mit Kartoffelaugen und Glanz, goldene Pommes stehen wie Haare nach oben, coole Sonnenbrille mit Goldrand, breites Grinsen mit Goldzahn. Nackter, muskulöser Oberkörper in Kartoffelfarbe (V-Form, Brustmuskeln, riesiges Sixpack, dicke Oberarme, runde Schultern), ketchuprote Shorts mit Goldgürtel und „PF“-Schnalle, goldene Sneaker, goldene Kette mit Pommes-Tüte als Anhänger. Zwei Paar Flügel aus Pommes, goldene Funken am Rücken, ein Heiligenschein mit kreisenden Pommes, orange Aura mit Strahlen und Wellen, Ketchup-Spritzer und goldene Krümel, zwei kreisende Pommes-Tüten. Beim Rollen ein drehendes Rad aus Pommes mit Ketchup und Funken, beim Springen zwei Lichtringe (Stufe 4).
  - Ein Extra-Leben zerschlägt das Hindernis bei einem Zusammenstoß (oder lässt die Drohne los), danach 2,2 s unverwundbar.
  - Im Shop stehen die Helden auf eigenen Seiten ("★ NEU: Helden mit Superkraft") mit bewegter Vorschau, Superkraft-Text und NEU-Abzeichen; die Startseite zeigt den gewählten Helden mit Effekten und seiner Superkraft.
- **Rekord zurück (Version 7):** Version 6 hat alte Rekorde einmalig um 20.000 gekürzt (Marke `record-cut-v6`). Der Spieler wollte sie zurück: Version 7 gibt jedem gekürzten Rekord die 20.000 einmal wieder (Marke `record-restore-v7` in `save.dash.progress`). Ein auf 0 gekürzter Rekord bleibt 0, weil sein alter Wert unbekannt ist.
- Rekord, weiteste Welt und Aufgaben-Stand stehen auf der Startseite und vor dem Loslaufen.
- **Pause:** Escape oder ✕ pausiert den Lauf ("Weiter" mit 3-2-1 oder "Lauf beenden").
- **Fairness:** Ein Test-Bot findet auf vielen Strecken immer einen Weg.

## Spiel 8: Slam Hop (Basketball, ersetzt seit Version 5 das Daumen-Duell)

- Spielweise inspiriert von bekannten „Tippen und dunken"-Basketballspielen (Wunsch des Spielers); Name, Plätze, Bälle, Grafik und Musik sind eigen. Nur allein spielbar.
- **Steuerung:** Jeder Tipp (Klick oder Leertaste) lässt den Ball hochspringen und seitwärts zum aktuellen Korb fliegen. Die Schwerkraft zieht ihn nach unten. Wer links oder rechts aus dem Bild fliegt, kommt auf der anderen Seite wieder herein. Oben unter der Anzeige ist eine unsichtbare Decke.
- **Physik:** Schwerkraft 1900 px/s², ein Tipp setzt den Ball auf 760 px/s nach oben (etwa 150 px Sprunghöhe) und 250 px/s zur Seite des Korbs; seitlich bremst die Luft leicht. Der Ball prallt vom Ring ab, kann auf ihm rollen, prallt vom Brett ab (das Brett reicht 150 px über den Ring, damit zu weite Würfe zurückkommen) und hüpft auf dem Boden.
- **Körbe:** abwechselnd links und rechts, in wechselnder Höhe. Ein Korb zählt nur, wenn der Ball **von oben** durch den Ring fällt; von unten durch den Ring zählt nie.
- **Swish:** Ein Korb ohne Ring- und Brett-Berührung. Ein normaler Korb gibt 1 Punkt, ein Swish 1 + Serie (2, 3, 4 … bis 9). Nach **3 Swishes in Folge** steht der Ball **in Flammen**: doppelte Punkte, Flammen, Zeitlupe und Wackeln beim Korb, bis ein Korb mit Ring-Berührung das Feuer löscht.
- **Zeit:** Die Leiste läuft ab dem ersten Korb. Jeder Korb füllt sie auf 8 s auf, pro Korb 0,05 s weniger, nie unter 5 s (ab 60 Körben); ein Swish gibt 0,6 s extra. Leer = Spielende („Zeit um!"). Die letzten 3 Sekunden piepen.
- **Schwieriger mit der Zeit, immer fair:** Die Korbhöhen werden bis 40 Körbe extremer (von 430–560 auf 240–640). Ab 12 Körben bewegen sich manche Körbe auf und ab, ab 20 gibt es Bumper in der Mitte (stoßen den Ball weg), ab 25 manche engere Ringe (Öffnung 62 statt 70 px bei 44 px Ball). Tests prüfen, dass Körbe im Bild bleiben, der Ball immer durch passt und Hindernisse nie am Korb stehen; ein Test-Spieler schafft die erste Minute und spätere Stufen.
- **Plätze:** Dachplatz bei Nacht (ab 0 Körben), Neon-Halle (15), Sonnenstrand (35), Sternen-Arena (60).
- **Münzen (bronze):** 1 pro Korb, +1 für einen Swish, +1 für einen Swish in Flammen, dazu schwebende Münzen (je 3) in etwa jedem dritten Korb-Weg. Eine Minute Spielen bringt je nach Können etwa 30–100 Münzen. Die Münzen werden am Ende des Laufs gutgeschrieben (auch bei „Beenden" in der Pause).
- **Umzug:** Die Bronze-Münzen aus dem Daumen-Duell wurden einmalig zu Slam Hop übernommen; gekaufte Hand-Designs gibt es nicht mehr.
- **Startseite:** Rekord, Demo mit dem gewählten Ball, Ball-Shop, Spielen. **Pause** mit Escape oder II ("Weiter"/"Beenden"); die Zeit steht dann still. Spielende zeigt Punkte, Rekord, Körbe, Swishes, beste Serie und Münzen ("Nochmal"/"Menü").
- **Ball-Shop (18 Bälle, nur Aussehen):** je teurer, desto mehr Effekt (Leuchten, Spur, bewegte Muster, eigener Swish-Effekt):

| Ball | Preis | Besonderheit |
|---|---|---|
| Klassik | 0 | orange mit schwarzen Nähten |
| Asphalt | 100 | abgewetzt, Staubspur |
| Kaugummi | 250 | pink, Kaugummiblase, Blasenspur |
| Melone | 400 | Melonenstreifen, Saftspritzer |
| Filzball | 600 | neongelb mit weißer Naht |
| Disko | 850 | Spiegelkacheln, Glitzer |
| Eiskristall | 1.200 | Eiskristalle, Schneeflocken |
| Grinsi | 1.600 | Smiley, der blinzelt, Herzen beim Swish |
| Pixel | 2.000 | 8-Bit-Pixel, Pixelspur |
| Planet | 2.600 | Kontinente und Ring, Leuchtspur |
| Lava | 3.300 | glühende Risse, Glut |
| Neon | 4.200 | Leuchtnähte mit Farbwechsel |
| Goldstück | 5.200 | Gold mit wanderndem Glanz |
| Donnerball | 6.500 | Blitze um den Ball, Zickzack-Spur |
| Galaxie | 8.000 | drehende Sternenspirale |
| Regenbogen | 10.000 | laufende Regenbogenstreifen, Regenbogenspur |
| Drachenauge | 12.500 | Schuppen, goldenes Auge schaut in Flugrichtung, Feuerspur |
| Supernova | 15.000 | glühender Stern mit Strahlenkranz, Sternenschweif, Supernova-Swish |

## Spiel 9: Kick Flick (Dribbeln und Tore)

- Spielweise inspiriert von „Crazy Kick" (Wunsch des Spielers); Name, Figuren, Level und Grafik sind eigen.
- **Kamera** hinter und etwas über dem Ball ("wie eine Bodycam, nur etwas höher"), Blick übers Feld aufs Tor. Gegner werden größer, wenn man näher kommt. Jede Welt hat Himmel, Horizont und Stadion. Das Intro fliegt vom Tor zum Ball.
- Man ist keine Figur, sondern lenkt nur den Ball. Finger oder Maus schieben steuert ihn wie ein schwebender Joystick (kurze Wege reichen, der Finger verdeckt den Ball nie). Ein schneller Wisch schießt; ein **langer, schneller Wisch** (ab 170 px) ist ein **Power-Schuss in Zeitlupe** (stärker, Torwart reagiert später). Am Computer Pfeiltasten/WASD, Leertaste = Schuss, lange halten = Power-Schuss.
- Rote Gegner: stehend, patrouillierend, Wächter mit Sichtkegel, Verfolger, Grätscher (ein gelber Kreis am Boden zeigt, wo sie hinrutschen; er wird stärker, je näher der Ball kommt, und blinkt kurz vor der Grätsche. Wer danebengrätscht, hat einen Knöchelbruch: er bleibt liegen und es gibt Punkte wie für einen Knöchelbrecher), dazu ein Torwart, der mit jeder Welt besser wird. Nur der Körperkern nimmt den Ball, mit kurzer Schonzeit; Streifen am Rand ist erlaubt.
- **Verloren** ist das Level nur, wenn der Ball ins Aus geht (Seitenlinie oder neben dem Tor), ein Gegner ihn gewinnt (auch ein normaler Schuss in einen Gegner), der Torwart ihn fängt ("Gehalten!") oder er ins Wasser bzw. die Klippe hinunter fällt. Pfosten, Abwehr des Torwarts ("Abgewehrt! Nachschuss!"), ein Power-Schuss in einen Gegner ("Abgeblockt!") und ein ausrollender Schuss lassen den Ball im Spiel. Harte Schüsse und Schüsse in die Ecke wehrt der Torwart eher ab, als dass er sie fängt.
- **Knöchelbrecher:** Wer knapp an einem reagierenden Gegner vorbeidribbelt, lässt ihn umfallen (kurze Zeitlupe, "KNAPP!"/"OLÉ!"): 100 Punkte (Boss 300) × Combo bis 5, +50 für sehr knapp, Tor 500 plus Weitschuss-Bonus. Tor = 1 Stern, 2 und 3 Sterne brauchen viele Knöchelbrecher.
- **Sterne-Sperre:** Welt 2 bis 6 brauchen den besiegten Boss und insgesamt 18 / 36 / 52 / 66 / 82 Sterne (etwa 65 % dessen, was der Test-Bot schafft; ein Test prüft das). Karte und Startseite zeigen "Noch N ⭐ für Welt X". Alte Spielstände behalten ihre freigespielten Welten.
- Figuren mit runden, schattierten Körpern, Gesicht, Haaren, Trikotnummer; alles in voller Bildschirmauflösung.
- Hindernisse: Hütchen, Felsen, Schneemänner, Kakteen, Wände mit Lücken, bewegte Wände, Wasser, Klippen und Löcher, Eis, Sand, Schlamm, Wind, Bumper, Laser, schwingende und drehende Stämme.
- **60 Level in 6 Welten:** Sonnenpark, Möwenklippen, Frostgipfel, Kaktus-Canyon, Tempel-Dschungel, Neon-Arena. Jedes 10. Level ist ein **Bosslevel** mit 16–20 Gegnern und einem großen Boss mit Herzen (2–4 Knöchelbrecher nötig): Bulli Brummer, Kapitän Klippe, Frosti Fridolin, Sheriff Staubsturm, Wächter Tonko, Mega-Max 3000. Level werden der Reihe nach frei, die nächste Welt nach dem Boss und genug Sternen.
- **Fairness:** Jedes Level hat eine gespeicherte Lösung, die ein Test durch die echte Simulation abspielt. Nur schießen ohne Dribbeln (bis 8 Schüsse) gewinnt ab Welt 2 höchstens 2 Level.
- **Münzen (türkis)** für Tore, Sterne und Knöchelbrecher. Shop: 18 Bälle (Klassik gratis, bis Regenbogen 15000), nur Aussehen und Spur.
- Pause mit Escape oder ✕ ("Weiter"/"Aufgeben").

## Spiel 10: Nose Up (Hochhüpfen, neu in Version 6)

- Spielweise inspiriert von „Doodle Jump" (Wunsch des Spielers: gleicher Inhalt, gleiche Spielweise); Name, Figur, Plattformen, Monster, Grafik, Sounds und Musik sind eigen. Kein Karopapier-Look, sondern ein bunter Himmel, der mit der Höhe wechselt.
- **Figur „Niesel":** orangefarbenes Bohnen-Wesen mit Glubschaugen, drei Locken, einem Zahn, rot-weißem Ringelschal und lila Turnschuhen. Das Besondere ist die lange, biegsame rosa Nase mit zwei großen Nasenlöchern: Sie biegt sich beim Schießen in Zielrichtung, und Niesel niest Seifenblasen.
- **Spielweise:** Niesel hüpft von selbst, aber nur, wenn er von oben auf eine Plattform fällt (von unten fliegt er durch). Man lenkt nur nach links und rechts; wer seitlich aus dem Bild läuft, kommt auf der anderen Seite wieder herein. Die Kamera geht nur nach oben. Wer unten aus dem Bild fällt, hat verloren („Oh nein!"). Punkte = erreichte Höhe (4 px = 1 Punkt); der Rekord wird gespeichert und als gestrichelte „Rekord"-Linie im Himmel gezeigt.
- **Steuerung am Computer:** Pfeiltasten oder A/D lenken; Leertaste oder Pfeil hoch niest nach oben, ein Klick niest in Richtung des Klicks.
- **Steuerung auf Tablet/Handy:** Auf der Startseite von Nose Up wählt man „📱 Neigen" oder „👆 Tippen" (wird gespeichert). Neigen: Gerät kippen lenkt (ab 2,5°, voll bei 24°), Tippen niest zum Finger. Auf dem iPhone fragt der Browser beim Tipp auf „Spielen" um Erlaubnis; wird sie verweigert oder gibt es keinen Sensor, schaltet das Spiel auf „Tippen" um und sagt das. Kommen im Spiel 1,6 s lang keine Neigedaten, schaltet es ebenfalls um. Tippen: linke oder rechte Bildhälfte halten lenkt, der runde Nies-Knopf unten niest.
- **Physik:** Schwerkraft 1500 px/s², Sprung 800 px/s (etwa 213 px hoch), seitlich höchstens 390 px/s mit kurzer Beschleunigung. Bis 7 Seifenblasen gleichzeitig, kurze Pause zwischen zwei Niesern.
- **Plattformen:**

| Plattform | Aussehen | Verhalten | ab Höhe (px) |
|---|---|---|---|
| Gummi-Kissen | mintgrün | normal | 0 |
| Keks | Keks mit Krümeln | zerbricht beim Landen, kein Sprung | 500 |
| Schiebe-Kissen | blau, Pfeile ↔ | fährt hin und her | 1.400 |
| Puste-Wolke | kleine Wolke | trägt einmal, dann weg | 2.600 |
| Fahrstuhl-Kissen | lavendel, Pfeile ↕ | fährt auf und ab | 5.000 |
| Knallbonbon | Bonbon mit Zündschnur | brennt ab, sobald es im Bild ist, und platzt nach 2,6 s | 9.000 |
| Geister-Kissen | durchsichtig | trägt, ist aber nur aus der Nähe gut zu sehen | 24.000 |

- **Hilfen:** Sprungfeder (höherer Sprung) und Trampolin (noch höher, mit Salto) auf Plattformen; dazu zum Einsammeln: **Blüten-Kappe** (Propeller-Blume, 2,6 s fliegen), **Brause-Rakete** (zwei Sprudelflaschen auf dem Rücken, 3 s schnell fliegen), **Seifenblase** (9 s Schutz: Monster prallen ab, kein Ufo-Strahl) und der **Riesen-Nieser** (Pfeffer: großer Schub nach oben und ein Nieser, der alle Monster im Bild wegpustet). Beim Fliegen besiegt man Monster durch Berühren.
- **Monster:** Von oben draufspringen besiegt es (Niesel hüpft dann ab), Berühren von der Seite oder von unten ist das Ende, Seifenblasen besiegen es.

| Monster | Verhalten | Treffer | ab Höhe (px) |
|---|---|---|---|
| Glibber | wabbelnder Schleim mit Stielaugen, schwebt auf der Stelle | 1 | 1.700 |
| Flatter-Auge | Augapfel mit Fledermausflügeln, fliegt hin und her | 1 | 3.200 |
| Strudel | schwarzes Loch: zieht in der Nähe an, in der Mitte wird man eingesaugt; Seifenblasen verschwinden darin; man muss ausweichen | – | 6.400 |
| Stachi | stachelig, wippt auf und ab, **nicht** draufspringen | 2 | 9.000 |
| Brummi | dicke, pelzige Hummel, fliegt langsam | 3 | 12.000 |
| Saug-Ufo | Strahl zieht Niesel nach oben zum Ufo | 3 | 16.000 |

- **Schwieriger mit der Höhe, immer fair:** Abstände wachsen von etwa 58 auf 158 px, Plattformen werden schmaler (88 → 64 px), es gibt weniger Extra-Plattformen und mehr Monster. Ein garantierter Weg führt immer nach oben: nie mehr als 80 % der Sprunghöhe, immer seitlich erreichbar (auch von der ungünstigsten Stelle bewegter Plattformen), nie über Kekse oder Knallbonbons, nie zwei Puste-Wolken hintereinander, und nach einer Puste-Wolke ist die nächste Plattform auch von der davor erreichbar. Strudel und Ufos werden vor dem Weg gesetzt, und der Weg führt um sie herum. Fliegende Monster kreuzen nie eine Plattform des Wegs. Tests prüfen das über 40 Zufallswelten bis 160.000 px; ein Test-Spieler hüpft minutenlang ohne Absturz.
- **Höhenzonen** mit eigenem Himmel und eigener Musik, Banner beim Wechsel:

| Zone | ab Punkten | Musik |
|---|---|---|
| Wiesenhimmel | 0 | House |
| Wolkenmeer | 1.000 | Future Bass |
| Abendrot | 2.500 | UK Garage |
| Polarlicht | 4.500 | Synthwave |
| Weltall | 7.000 | Electro |
| Nebula | 10.000 | Drum & Bass |

- **Münzen (lila):** schweben in Säulen und Bögen am Weg, 1 pro Münze. Sie werden am Ende des Laufs gutgeschrieben (auch bei „Beenden" in der Pause).
- **Startseite:** Rekord, Demo mit der gewählten Figur, Figur und höchste Zone, Figuren-Shop, auf dem Handy die Lenkwahl, Spielen. **Pause** mit Escape oder II ("Weiter"/"Beenden"). Spielende zeigt, wie es passiert ist (Abgestürzt!, Erwischt!, Autsch, Stacheln!, Eingesaugt!), Punkte, Rekord, besiegte Monster, Zone und Münzen ("Nochmal"/"Menü").
- **Effekte:** Niesel wird beim Landen gestaucht und beim Springen gestreckt, Plattformen federn, Krümel, Sterne, Wackeln bei Treffern, Punkte-Popups, Salto auf dem Trampolin, Sturz mit Sprechblase „Oh nein!".
- **Figuren-Shop (18 Figuren, nur Aussehen):**

| Figur | Preis | Besonderheit |
|---|---|---|
| Niesel | 0 | orange, Ringelschal |
| Minzi | 80 | mintgrün mit Keimling |
| Erdbeer-Niesel | 160 | Erdbeer-Look |
| Pingu-Nase | 250 | Pinguin |
| Käpt'n Nies | 350 | Piratenhut und Augenklappe |
| Koch Schnupf | 450 | Kochmütze |
| Zauber-Niesel | 600 | Zauberhut mit Sternen |
| Nasen-Ninja | 750 | Ninja-Stirnband |
| Robo-Rüssel | 950 | Roboter mit Antenne |
| Astro-Nase | 1.200 | Raumhelm |
| Dino-Niesel | 1.500 | Dino-Zacken |
| Graf Schnief | 1.800 | Vampir-Umhang |
| Einhorn-Nase | 2.200 | Horn, leuchtet |
| Iro-Niesel | 2.700 | Irokese |
| König Hatschi | 3.300 | Krone, leuchtet |
| Geister-Niesel | 4.000 | halb durchsichtig, leuchtet |
| Lava-Nase | 5.000 | glühend |
| Galaxie-Niesel | 6.500 | Sternenhimmel, leuchtet |

## Bewusst noch nicht umgesetzt

- **Accounts** mit Benutzername, damit Münzen und Rekorde auf jedem Gerät da sind. Das braucht einen Server und kommt später.
- Online-Bestenliste, Mehrspieler

## Ideen für später

- Accounts (siehe oben)
- Pause-Taste in den übrigen Spielen (Street Dash hat eine)
- Eigene Figuren aus Zeichnungen oder Fotos
