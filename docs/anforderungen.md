# Tapverse – Anforderungen

Stand: 2026-12-23, Version 1

Tapverse ist eine Spielesammlung für den Browser mit zwei Ein-Tasten-Spielen. Man spielt allein.

## Allgemein

- **Gerätewahl bei jedem Start:** „Computer" oder „Tablet / Handy". Die letzte Wahl ist markiert. Wer die Leertaste drückt, wählt „Computer".
- **Steuerung:** Im Spiel gibt es genau eine Aktion: am Computer die Leertaste, auf dem Tablet ein Tipp. Auch ein Klick oder Tipp auf den Bildschirm zählt. Menüs bedient man per Klick oder Touch. Escape führt zurück.
- **Hochformat** mit fester Spielfläche (450 × 800). Sie wird auf jeden Bildschirm skaliert.
- **Speichern:** Rekorde, Münzen, gekaufte Figuren und die gewählte Landschaft liegen im Browser (localStorage). Sie gelten **pro Gerät**; eine Übertragung zwischen Geräten gibt es noch nicht.
- **Münzen:** Es gibt einen gemeinsamen Münzstand für beide Spiele.
- Alle Texte auf Deutsch. Kein Sound in Version 1.

## Spiel 1: Sky Stack (Turmbau), Schwierigkeit „normal"

Zielgruppe: ca. 13 Jahre. Entscheidend ist nur das Timing.

- Ein Block fährt über dem Turm hin und her. Mit Leertaste oder Tipp wird er gesetzt.
- Was übersteht, bricht ab und fällt herunter. Der nächste Block hat nur noch die Restbreite.
- **Perfekt:** Weicht ein Block höchstens 6 px ab, rastet er exakt ein. Das bringt **1 Münze**.
- Nach **5 perfekten Blöcken in Folge** wird der Block wieder breiter, höchstens bis zur Startbreite.
- **1 Punkt pro Block.** Wer den Turm ganz verfehlt, hat verloren.
- Das Tempo steigt pro Block nur leicht und ist gedeckelt.
- **Farben:** Jeder Block hat eine neue Farbe. Der Himmel ändert sich mit der Höhe: Wiese → Abendrot (15) → Wolkenmeer (30) → Stratosphäre (45) → Weltraum mit Sternen und Planeten (60) → Tiefes All (100). Beim Wechsel erscheint ein Hinweis.

## Spiel 2: Pixel Pilot (Flugspiel), Schwierigkeit „schwer"

Zielgruppe: ca. 14 Jahre, darf fordernd sein.

- Die Figur ist ein **Viereck**. Jeder Tipp schießt sie ein Stück nach oben, ohne Tipp sinkt sie.
- Säulen mit einer Lücke kommen von rechts. Wer eine Säule oder den Boden berührt, hat verloren. Oben gibt es eine Decke, aber keinen Absturz.
- **1 Punkt pro Säule.** Mit jedem Punkt werden die Lücken enger (205 → 145 px) und das Tempo höher. Beides ist gedeckelt.
- **Münzen** liegen in etwa 40 % der Lücken, nicht immer mittig.
- **Fairness:** Die nächste Lücke liegt höchstens 180 px höher oder tiefer. Ein Test stellt sicher, dass auch die schwierigste Stelle mit Sicherheitsabstand schaffbar ist.

### Figuren (Shop)

Acht Vierecke mit eigenem Aussehen. Man kauft sie mit Münzen; „Sunny" ist gratis.

| Figur | Preis |
|---|---|
| Sunny | 0 |
| Kirsche | 10 |
| Matrose | 25 |
| Ninja | 40 |
| Robo | 60 |
| Frosch | 90 |
| König | 140 |
| Galaxy | 200 |

### Landschaften

Landschaften schaltet man über den **Rekord** dauerhaft frei. Vor dem Flug wählt man aus, wo man fliegt. Säulen und Boden passen farblich zur Landschaft.

| Landschaft | Ab Rekord |
|---|---|
| Sonnenwiese | 0 |
| Glutwüste | 10 |
| Korallenriff | 20 |
| Neon-City | 35 |
| Vulkaninsel | 50 |
| Polarlicht | 75 |

## Bewusst nicht in Version 1

- Sound und Musik
- Fortschritt über mehrere Geräte (bräuchte einen Server)
- Online-Bestenliste, Mehrspieler
- Veröffentlichung im Internet

## Ideen für später

- Soundeffekte (Tipp, Perfekt, Münze, Absturz)
- Pause-Taste
- Eigene Figuren aus Zeichnungen oder Fotos
- Weitere Landschaften und Höhenzonen
- Veröffentlichung als Link, z. B. über GitHub Pages
