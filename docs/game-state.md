# Game state

The game state is separate from the original puzzle, validation engine, logical solver, UI and settings.

## Packed cells

- Given digits: immutable 81-element `Uint8Array`, stored once per game.
- Player cells: 81-element `Uint16Array`, including givens. Bits 0–3 hold a number (0 empty, 1–9 filled); bits 4–12 hold the nine-bit manual note mask. Bits 13–15 are zero. A filled cell cannot have manual notes.
- Pack/unpack functions validate values rather than silently coerce or truncate them. UI and serialization boundaries must use decoded values, not depend on bit layout.
- Automatic candidates are derived from placed digits and validated logical elimination records, never from manual notes or the answer. They are not stored in packed cells.

## Actions and history

- Start a game only with a valid uniquely solvable original. Cache its answer privately in memory. It never appears in a snapshot or solver view.
- Given cells cannot be changed. Entering a digit clears the selected cell's notes. Toggling a note on a filled cell or editing a given is a no-op. Clearing a filled cell does not restore old notes.
- Optional peer cleanup removes only the newly placed digit from empty peers' manual notes, and only when the new digit has no direct duplicate among its peers. Even a locally legal wrong answer triggers cleanup. Deleting a number does not restore peer notes. The caller supplies the current cleanup option for each number action; option changes do not edit the board.
- Each effective action saves one previous 162-byte packed board and immutable proof-list reference. Undo and redo move snapshots, not replay actions with current settings. A new change clears redo; a no-op does not. Keep at most 500 past + future entries, drop the oldest past entry, retain present. A new game starts fresh history.
- Public snapshots and derived views copy mutable arrays. Internally owned snapshot arrays are never modified; frozen proof objects can be shared. Device persistence saves the original once and restores the whole history without the answer or calculated candidates ([Device persistence](persistence.md)).
- A distinct direct-conflicting-note mask is calculated from base candidates, not logical eliminations, so manual note errors do not depend on the answer.

## Logical integration boundary

- Accepted elimination records contain technique, evidence and explicit targets in application order. The logical solver receives only a `SolverView` of values and candidates. Evidence is structured; coordinate conversion/JSON validation will be finalized at the save boundary.
- Digit additions retain previous accepted proofs even if the new entry is contradictory; hint readiness rejects the inconsistent state. Digit deletion/replacement clears all proofs, even if the replacement is legal. Manual note edits leave proofs alone. Undo/redo restores proofs and notes together.
- Explicit Apply uses the real logical engine to regenerate the exact proof against the current solver view. Reject stale/no-op/duplicate targets and unverified records. Append a deeply frozen copy, remove those manual notes and record one action. Preview never mutates state. Callers cannot supply an alternative verifier.
- Before asking for a logical step: check direct duplicates, empty candidates, missing possible placements in a unit, then whether placed digits agree with the unique original solution. Return only a generic no-solution result on that last check. A complete board needs no hint; a ready board yields the solver view with no answer or manual notes.
- The settings model is owned by the app and is independent of game state.
- Each accepted record keeps private provenance: the numbers when it was accepted (its witness). A trusted local restore re-proves every record against its witness and parent records, not the current board, so later contradictory entries keep their exact proofs and history.
- Portable import ([Save file](save-file.md)) validates the original in the worker, then privately restores exact cells and re-proved records with empty history. It does not use Apply, so it never edits imported notes or creates history.
