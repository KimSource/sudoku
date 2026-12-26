# Sudoku

A client-side Sudoku learning game with step-by-step logical hints. It runs entirely in the browser, works offline after the first visit, and is published at https://kimsource.github.io/sudoku/.

## Features

- **Puzzles:** two bundled, verified examples for each of Easy, Normal and Hard. Enter a puzzle on a grid or paste 81 cells; custom puzzles are checked for a unique solution in a local worker. Valid puzzles that the hint techniques cannot finish are Unclassified.
- **Play:** numbers and manual memos, undo/redo (up to 500 steps), touch, mouse and keyboard (arrows/WASD, 1–9, M, Backspace, U/Y, H, `?`). Shortcuts also work while a Hangul or kana input source is active.
- **Hints:** a progressive hint shows the technique, the area, the evidence, then the reason and exact changes. Nothing changes until you press Apply, which is one undoable step. Hints never read the answer.
- **Techniques:** Full House, Hidden Single (block, then row/column), Naked Single, Pointing, Claiming and Naked Pair. Difficulty comes from the logical solve: singles only → Easy, Pointing/Claiming → Normal, Naked Pair → Hard.
- **Assists:** None/Weak/Medium/Strong presets or individual options: peer, number and candidate highlights, automatic candidates, memo cleanup, duplicate and conflicting-memo marks, and answer mismatch marks. Light, dark or system theme.
- **Coordinates:** natural (row 4 column 2), R1C1 (R4C2) or Excel (B4), with optional board edge labels.
- **Languages:** English, Korean and Japanese. The first visit follows the browser; the choice is saved. See [docs/i18n.md](docs/i18n.md).

## Your data

- **On this device:** the current game, its undo/redo history and the settings are saved automatically in IndexedDB. Nothing is sent to a server. Another tab cannot silently overwrite newer progress. See [docs/persistence.md](docs/persistence.md).
- **Portable file:** More → Export JSON downloads the current puzzle, numbers, memos and verified eliminations (no history, settings or answer). New Game → Import save file loads it as a new game with fresh history. See [docs/save-file.md](docs/save-file.md).

## Offline and updates

The production build is a PWA scoped to `/sudoku/`. After one online visit, the app, the validation worker and all three languages are cached. Updates are opt-in: **Update now** saves your game first and is refused if saving fails. Other tabs are offered the update but never reloaded automatically. The development server does not register a service worker.

## Development

Use Node.js 24 and npm.

- `npm ci`: install locked dependencies.
- `npm run dev`: start the development server.
- `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`: static checks and unit tests (Vitest).
- `npm run build` and `npm run preview`: build and preview at `/sudoku/`.
- `npx playwright install chromium` and `npm run e2e`: browser tests against two production builds (A/B) served locally, covering offline use, updates, storage, languages and mobile layouts.

GitHub Actions runs all checks and deploys `main` to GitHub Pages.

Design notes live in [docs/](docs/): board model, validation, solver, game state, play board, save file, persistence and languages.

## QA notes

- Automated browser tests run in Chromium only. Mobile coverage uses Chromium device emulation (touch, 320 px and 390 px viewports), not real phones or Safari/WebKit.
- IME behaviour is tested with synthetic key events (composition is ignored; Hangul, kana and full-width keys map to their physical key), not with real OS input methods.
- Colour contrast is checked automatically for visible text in the light and dark themes, against WCAG AA (4.5:1, or 3:1 for large text).

## Limitations

- Puzzles are a small bundled set; automatic puzzle generation is planned for later. Harder techniques (e.g. X-Wing) are not supported, so some valid puzzles are Unclassified and hints stop there.
- Progress is stored only on this device and browser profile; use Export JSON to move a game. One saved game is kept at a time.
- Installation as an app and behaviour on real iOS/Android devices have not been verified.
- Korean and Japanese text has not yet had a native-speaker review.

## License

MIT
