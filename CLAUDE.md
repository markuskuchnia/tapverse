# Tapverse – Hinweise für Claude

- Browser-Spieleseite mit zehn Spielen (Nose Up, Sky Stack, Pixel Pilot, Beat Rush, Spin Drop, Hop Town, Rico Shot, Street Dash, Slam Hop, Kick Flick). Slam Hop hat am 2027-01-01 das Daumen-Duell ersetzt, Nose Up ist seit Version 6 dabei (breite Kachel oben auf der Startseite). Anforderungen in `docs/anforderungen.md`, Architektur in `docs/architektur.md`. Neue Entscheidungen dort festhalten.
- Der Spieler ist 14 Jahre alt und hat das Spiel konzipiert. Kommunikation und UI-Texte auf Deutsch, verständlich und ohne Fachjargon. Code und Bezeichner auf Englisch.
- Bewusst schlank: Vite + TypeScript + Canvas, keine Spiele-Engine, kein Framework, kein eigener Server, keine Laufzeit-Abhängigkeiten (`peerjs` ist mit dem Daumen-Duell entfernt). Neue Abhängigkeiten nur nach Rückfrage.
- Der Spieler wünscht sich oft Nachbauten bekannter Spiele. Spielweise ja, aber Namen, Figuren, Level, Grafik und Musik immer selbst erfinden.
- Spielregeln gehören in `logic.ts` (reine Funktionen, getestet), Spielwerte in `config.ts`.
- Eigene Namen und eigenes Aussehen verwenden; die Spiele sind von Genres inspiriert, aber keine Kopien bestehender Spiele.
- Vor Abschluss prüfen: `npm test`, `npm run typecheck`, `npm run build`. Node 22.
- Musik und Sounds entstehen in Code (`src/audio/`), ohne Audiodateien. Aussehen (Blöcke, Figuren, Landschaften) darf die Spielregeln nie ändern.
- Accounts sind bewusst verschoben, bis der Spieler sie wieder anspricht.
- Fairness-Tests grün halten: Wer die Physik in `games/beat/config.ts` ändert, muss `beat/levels.test.ts` grün halten; Spin Drop und Hop Town haben eigene Fairness-Tests.
- Ein neues Spiel bekommt einen eigenen Ordner unter `games/`, eine `card.ts` und einen Eintrag in `games/registry.ts`; seinen Spielstand legt es als `GameSave` in `storage.ts` an.
- Wer die Physik oder Schwierigkeit von Slam Hop (`games/slam/config.ts`, `logic.ts`) ändert, muss `slam/playability.test.ts` und `slam/logic.test.ts` grün halten (Test-Spieler schaffen die erste Minute und spätere Stufen; Körbe zählen nur von oben).
- Wer Physik oder Erzeugung von Nose Up (`games/nose/config.ts`, `logic.ts`, `world.ts`) ändert, muss `nose/world.test.ts` grün halten (jeder Schritt des Wegs erreichbar, Strudel und Ufos nie im Weg, Test-Spieler ohne Absturz).
- Wer `PILOT` in `games/pilot/config.ts` ändert, muss `playability.test.ts` grün halten (Fairness).
- Wer Level oder Physik von Kick Flick (`games/kick/config.ts`, `sim.ts`, `levels.ts`) ändert, muss `kick/levels.test.ts` grün halten; jedes Level hat eine gespeicherte Lösung in `solutions.ts`.
