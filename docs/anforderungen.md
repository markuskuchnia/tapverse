# Tapverse – Anforderungen

Stand: 2026-12-24, Version 2

Tapverse ist eine Spielesammlung für den Browser mit zwei Ein-Tasten-Spielen. Man spielt allein.

## Allgemein

- **Gerätewahl bei jedem Start:** „Computer" oder „Tablet / Handy". Die letzte Wahl ist markiert. Wer die Leertaste drückt, wählt „Computer".
- **Steuerung:** Im Spiel gibt es genau eine Aktion: am Computer die Leertaste, auf dem Tablet ein Tipp. Auch ein Klick oder Tipp auf den Bildschirm zählt. Menüs bedient man per Klick oder Touch. Escape führt zurück.
- **Hochformat** mit fester Spielfläche (450 × 800). Sie wird auf jeden Bildschirm skaliert und nutzt die volle Pixeldichte (scharf auf Retina-Bildschirmen).
- **Speichern:** Rekorde, Münzen, Käufe und Auswahl liegen im Browser (localStorage). Sie gelten **pro Gerät**.
- **Getrennte Münzen (neu in v2):** Sky Stack hat **blaue Münzen**, Pixel Pilot hat **Goldmünzen**. Jede Sorte kann man nur im eigenen Spiel ausgeben. Münzen aus Version 1 wurden zu Goldmünzen; Sky Stack startet bei 0.
- **Musik und Sound (neu in v2):** Jede Landschaft und jede Höhenzone hat eigene Musik, dazu Soundeffekte. Musik und Sound lassen sich getrennt aus- und einschalten (🎵 und 🔊). Die Einstellung wird gespeichert.
- Alle Texte auf Deutsch.

## Musik

- Die Musik ist modern (Lo-Fi, House, Synthwave, Chiptune, Drum & Bass, Ambient, Trap, Weltmusik), nicht klassisch.
- Sie entsteht **live im Browser** (Web Audio) und nicht aus Musikdateien. Darum gibt es keine Lizenzfragen und das Spiel lädt schnell.
- 21 Stücke: eines für die Menüs, je zehn für die Zonen von Sky Stack und die Landschaften von Pixel Pilot. Beim Wechsel wird übergeblendet.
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

## Bewusst noch nicht umgesetzt

- **Accounts** mit Benutzername, damit Münzen und Rekorde auf jedem Gerät da sind. Das braucht einen Server und kommt später.
- Online-Bestenliste, Mehrspieler

## Ideen für später

- Accounts (siehe oben)
- Pause-Taste
- Eigene Figuren aus Zeichnungen oder Fotos
