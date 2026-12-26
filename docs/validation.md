# Rule and solution validation

The validation engine accepts only the numeric board described in [Board and coordinates](board.md). It does not inspect manual notes, logical elimination records, UI settings or history.

- `findConflicts(values)` reports each duplicate digit in a row, column or block with its unit ID and all conflicting cells in deterministic order. The same cells can conflict in two units. Zero is ignored.
- `isComplete(values)` requires all 81 cells to be filled and all units to obey the rules.
- `analyzeSolutions(values)` validates and copies its input. Malformed lengths/values throw a range error; a well-formed board has one of four results: `invalid` (direct rule conflicts), `no-solution` (no completion despite no direct conflict), `unique` (one solution), or `multiple` (at least two solutions).
- Backtracking tracks used digits in each unit with bitmasks, selects the empty cell with the fewest possible digits (ties by ascending cell ID), and tries digits in ascending order. Stop at the second complete solution. Never mutate the caller's board or expose the arbitrary first solution of an ambiguous puzzle.

Custom puzzle preparation runs uniqueness checking and logical evaluation in an app-owned worker. Cancellation terminates the worker and discards its result. Game state validates the worker's completed board and its agreement with the givens before keeping the answer privately. The logical evaluator accepts the validated givens and derives candidates independently. Game snapshots and solver views contain no answer. Keep direct conflict highlighting distinct from answer comparison. A locally legal entry can still make a puzzle unsolvable.
