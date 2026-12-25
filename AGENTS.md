# Project guidance

- Build a client-side Sudoku learning game in TypeScript with Vite. Keep the app usable offline and suitable for GitHub Pages under /sudoku/.
- Keep Sudoku rules, logical solver, and answer/uniqueness validation independent of the UI and each other. Hints must be justified by the current board, never by reading the answer. Manual notes are not solver evidence.
- Keep UI, game state, and domain/solver code separate under src/ as those modules are introduced. Use small, typed modules; add unit tests for rules and each technique.
- Prefer small, focused changes and conventional commits. Run the available typecheck, lint, format check, tests and build before completing changes.
- Preserve user progress on updates; never force a reload during play. Avoid external runtime services.
- Keep user-facing text ready for English, Korean and Japanese localization. Add only relevant design details to docs/ when implementing the corresponding feature.
- Do not implement unrelated features or change scope without agreement.
