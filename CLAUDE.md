# Tapverse – Hinweise für Claude

- Browser-Spielesammlung (Sky Stack, Pixel Pilot). Anforderungen in `docs/anforderungen.md`, Architektur in `docs/architektur.md`. Neue Entscheidungen dort festhalten.
- Der Spieler ist 14 Jahre alt und hat das Spiel konzipiert. Kommunikation und UI-Texte auf Deutsch, verständlich und ohne Fachjargon. Code und Bezeichner auf Englisch.
- Bewusst schlank: Vite + TypeScript + Canvas, keine Spiele-Engine, kein Framework, kein Server. Neue Abhängigkeiten nur nach Rückfrage.
- Spielregeln gehören in `logic.ts` (reine Funktionen, getestet), Spielwerte in `config.ts`.
- Eigene Namen und eigenes Aussehen verwenden; die Spiele sind von Genres inspiriert, aber keine Kopien bestehender Spiele.
- Vor Abschluss prüfen: `npm test`, `npm run typecheck`, `npm run build`. Node 22.
- Musik und Sounds entstehen in Code (`src/audio/`), ohne Audiodateien. Aussehen (Blöcke, Figuren, Landschaften) darf die Spielregeln nie ändern.
- Accounts sind bewusst verschoben, bis der Spieler sie wieder anspricht.
- Wer `PILOT` in `games/pilot/config.ts` ändert, muss `playability.test.ts` grün halten (Fairness).
