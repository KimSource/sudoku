# Portable save file (JSON v1)

More → Export JSON downloads the active game as `sudoku-save.json` through a local Blob URL. It is unavailable when there is no active game. New Game → Import save file reads only the chosen local file. Neither direction uses the network.

```ts
interface SaveFileV1 {
  format: 'sudoku-save'
  version: 1
  givens: number[][] // 9 × 9, 0 blank, 1–9 given
  cells: (number | number[])[][] // 9 × 9, 1–9 placed, or distinct 1–9 manual notes ([] for none)
  eliminations: Elimination[] // accepted logical removals in application order
}
```

- `Elimination` uses the game-state shape: `technique` (`pointing`, `claiming`, `naked-pair`), structured `evidence` with zero-based `CellId` 0–80 and `UnitId` 0–26 as described in [Board and coordinates](board.md), and `targets` of `{ cell: { row, col }, digit }` with zero-based row/col.
- Export writes exactly these keys as indented JSON, one board row, evidence object or target per line, with notes in ascending order. It never includes the answer, automatic candidates, history, settings, or device information.
- Import starts a new history. The difficulty is recomputed from the original and may be Unclassified.

## Import validation

1. Structure: files over 1 MiB, invalid JSON, a different `format`, or an unsupported `version` are rejected with their own messages. Every object must have exactly the listed keys. Board shapes, integer ranges, note uniqueness, and record fields/coordinates/digits are checked. Givens must match current numbers. Any failure is a damaged file and is rejected.
2. Original: the givens are checked for a unique solution in the local custom-puzzle worker. An invalid, unsolvable, or ambiguous original is rejected. A supplied answer is never accepted.
3. Current entries: duplicate numbers, locally legal wrong numbers, and conflicting notes are player state and are accepted as-is.
4. Evidence: each record is re-proved in order with `verifyElimination` against the current numbers and the candidates left by the previously accepted records, after the same readiness checks as Apply. Records are never applied through Apply, so imported notes stay exact even if they contradict a removal.

When the structure and original are valid but any record cannot be verified (a later number made it stale, a duplicate no-op, inconsistent current numbers, forged evidence, or an unknown technique), no partial record list is kept. The dialog explains this and offers **Reset records and import**, which keeps every given, number, and note. Back declines the import.

Parse/validation failures, Back, Cancel, a declined reset, and a late worker result leave the active game, notes, history, settings, and hint unchanged. A valid or reset import replaces an active game only after the usual replacement confirmation. Device persistence is separate ([Device persistence](persistence.md)). Its records contain history, and the import validation here does not apply to them.
