# Logical solver

Pure technique modules consume the numeric board and 9-bit candidate masks from a `SolverView`. They do not receive the unique answer, manual notes, UI options or game history. The engine rejects malformed/directly contradictory views before searching.

Search order (restart at the beginning after each step):

1. Full House
2. Hidden Single (block)
3. Hidden Single (row/column)
4. Naked Single
5. Pointing (2–3 positions)
6. Claiming (2–3 positions)
7. Naked Pair

Use stable unit, cell and digit order. A single establishes one digit; a removal step contains all candidates actually removed by the same proof. Skip patterns with no effects. The same current view produces the same first result; distinct effect sets can be enumerated for later learning modes.

A step contains structured evidence and effects, never localized prose. A proposed application is verified by regenerating the technique against the current view and matching the evidence and complete effect set. Stale, partial, forged or duplicate effects do not pass. Backtracking is not used to generate or verify a logical hint.
