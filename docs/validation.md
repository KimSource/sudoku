# Rule and solution validation

The validation engine accepts only the numeric board described in [Board and coordinates](board.md). It does not inspect manual notes, logical elimination records, UI settings or history.

- `findConflicts(values)` reports each duplicate digit in a row, column or block with its unit ID and all conflicting cells in deterministic order. The same cells can conflict in two units. Zero is ignored.
- `isComplete(values)` requires all 81 cells to be filled and all units to obey the rules.
- `analyzeSolutions(values)` validates and copies its input. Malformed lengths/values throw a range error; a well-formed board has one of four results: `invalid` (direct rule conflicts), `no-solution` (no completion despite no direct conflict), `unique` (one solution), or `multiple` (at least two solutions).
- Backtracking tracks used digits in each unit with bitmasks, selects the empty cell with the fewest possible digits (ties by ascending cell ID), and tries digits in ascending order. Stop at the second complete solution. Never mutate the caller's board or expose the arbitrary first solution of an ambiguous puzzle.

The future game state will validate the original puzzle once and keep its unique answer in memory. The logical hint engine must never accept that answer or use the backtracking solver to choose a logical move. Keep direct conflict highlighting distinct from answer comparison. A locally legal entry can still make a puzzle unsolvable.
