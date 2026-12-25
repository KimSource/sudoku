# Sudoku

A client-side Sudoku learning game with step-by-step logical hints. Designed for desktop and mobile, with offline play.

This repository is starting with the development and deployment foundation. Gameplay is not implemented yet.

## License

MIT

## Development

Use Node.js 24 and npm.

- `npm ci` — install locked dependencies.
- `npm run dev` — start the development server.
- `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` — verify changes.
- `npm run build` and `npm run preview` — build and preview at `/sudoku/`.
- `npx playwright install chromium` and `npm run e2e` — test production offline and opt-in update behavior with isolated A/B builds.

GitHub Actions checks changes and deploys main to GitHub Pages. The app is available at https://kimsource.github.io/sudoku/.

The production app caches its shell after a successful online visit. When a new build is ready, its update can be postponed or applied explicitly. The development server does not register a service worker. Saving game progress before update activation will be connected when game state is implemented.
