# Device persistence

The active game and the settings are saved automatically in IndexedDB on this device. This is separate from the portable [Save file](save-file.md): the JSON v1 format is unchanged and never includes history, settings or the answer.

## Records

Database `sudoku-learning-game` (version 1), object store `device-state`:

- `active-game`: `{ kind: 'sudoku-local-game', version: 1, revision, difficulty, example, history }`. `example` is `{ difficulty, index }` for a local example, otherwise `null`.
- `settings`: `{ kind: 'sudoku-settings', version: 2, language, notation, showCoordinates, theme, assist }`. Saved independently of the game and its history. `language` is `'en' | 'ko' | 'ja' | null` (null follows the browser). A version 1 record (without `language`) is still read as `null` with its other options, and is written back as version 2 on the next settings change.

`history` stores the givens once. It packs every snapshot (past oldest first, then the present, then the redo stack) into one `Uint16Array` of packed cells, with at most 500 past + future entries. Accepted elimination records are stored once in a proof table. Each proof has a `parent` (the previous record in the same list, always a lower index, or -1) and a `witness`: the numbers on the board when Apply accepted it. Each snapshot stores the index of the last proof in its list in an `Int16Array`, or -1. Witnesses exist only in device records, never in the portable file.

Nothing records the answer, calculated candidates, selection, Number/Memo mode, or hint preview.

## Restore

Settings and the saved game are loaded before New Game is offered. A valid game opens directly in play; otherwise New Game opens.

1. Shape: kinds, versions, exact keys, integer ranges, typed-array types and lengths, the history cap, proof/leaf references, and supported record structure.
2. The original is checked for a unique solution again in the local worker, which also recomputes the private answer.
3. Every snapshot must decode as packed cells and keep the givens.
4. Each proof is re-proved like Apply: against its own witness and the candidates left by its parent records, after the same readiness checks, including agreement with the answer. Its witness must extend its parent's witness, and every snapshot that uses it must still hold the witness numbers. Deleting or replacing a number clears all records, so this holds for real history. A board that later gained a duplicate or wrong number therefore keeps the exact proofs, notes and undo/redo history.

Restored records are deep-copied and frozen, and snapshots that share a proof list share one array. Portable import records their witness as the imported current numbers.

A malformed or unverifiable record (or a storage error) is reported and never overwritten until a confirmed new game or import. Unreadable settings use the defaults and stay until a setting changes.

## Writing

Saves follow effective number, memo, erase, undo, redo and Apply actions, a confirmed new game or import, and settings changes. Selection, previews, Cancel and Back do not save. Writes are serialized: one write runs at a time, and each one encodes the latest state, so rapid changes coalesce. A write counts as saved only after its IndexedDB transaction commits.

Each game write increments `revision` and checks inside the transaction that the stored revision is still the one this tab last read or wrote. Tabs do not sync automatically. If another tab saved newer progress, this tab stops saving its game, explains why, and offers Export JSON; reloading continues the saved game. A failed write keeps progress in memory, reports it with Export JSON, and retries on the next change or update.

## Updates

**Update now** first saves the latest state. Only after a successful save does it activate the waiting service worker. The tab saves again before its own reload, so edits made in the meantime are kept. When another tab has already activated the update, this tab is offered the update and reloads only after saving. If saving fails, nothing is activated or reloaded and **Update now** can be retried. Other tabs are never reloaded automatically.
