# Tapverse – Hinweise für Claude

- Browser-Spieleseite mit fünf Spielen (Sky Stack, Pixel Pilot, Beat Rush, Spin Drop, Hop Town). Anforderungen in `docs/anforderungen.md`, Architektur in `docs/architektur.md`. Neue Entscheidungen dort festhalten.
- Der Spieler ist 14 Jahre alt und hat das Spiel konzipiert. Kommunikation und UI-Texte auf Deutsch, verständlich und ohne Fachjargon. Code und Bezeichner auf Englisch.
- Bewusst schlank: Vite + TypeScript + Canvas, keine Spiele-Engine, kein Framework, kein Server. Neue Abhängigkeiten nur nach Rückfrage.
- Spielregeln gehören in `logic.ts` (reine Funktionen, getestet), Spielwerte in `config.ts`.
- Eigene Namen und eigenes Aussehen verwenden; die Spiele sind von Genres inspiriert, aber keine Kopien bestehender Spiele.
- Vor Abschluss prüfen: `npm test`, `npm run typecheck`, `npm run build`. Node 22.
- Musik und Sounds entstehen in Code (`src/audio/`), ohne Audiodateien. Aussehen (Blöcke, Figuren, Landschaften) darf die Spielregeln nie ändern.
- Accounts sind bewusst verschoben, bis der Spieler sie wieder anspricht.
- Fairness-Tests grün halten: Wer die Physik in `games/beat/config.ts` ändert, muss `beat/levels.test.ts` grün halten; Spin Drop und Hop Town haben eigene Fairness-Tests.
- Ein neues Spiel bekommt einen eigenen Ordner unter `games/`, eine `card.ts` und einen Eintrag in `games/registry.ts`; seinen Spielstand legt es als `GameSave` in `storage.ts` an.
- Wer `PILOT` in `games/pilot/config.ts` ändert, muss `playability.test.ts` grün halten (Fairness).
