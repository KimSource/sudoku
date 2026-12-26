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

## Hint session

Request a hint through game readiness checks, then select the deterministic first logical step. When no supported step exists, report unsupported instead of guessing. A session progressively exposes only its technique, area, evidence cells/digits, logical reason and affected candidates, then the explicit Apply action. Repeated Next/H stops at the final reveal and never applies it.

The play board formats the reason and highlights from the current disclosure using the current language catalog and the selected coordinate notation. Reading, advancing or closing a session never changes the board or history. If numeric values or automatic candidates have changed, discard the old highlight and request a fresh hint; manual note-only edits do not invalidate a logical proof. Explicit Apply revalidates the current exact step and records one placement or candidate-removal transaction; a candidate removal also clears the affected manual notes.

## Difficulty evaluation

Verify the original's uniqueness once, then discard the answer and solve a private numeric/candidate view only using the supported logical strategy order. Restart at the first strategy after each change. Never guess or complete from the answer when stuck.

A logically completed puzzle is easy if only singles were used, normal if Pointing or Claiming was required, and hard if Naked Pair was used. The highest technique in the deterministic trace determines difficulty. A valid unique puzzle that the evaluator cannot complete is unclassified. New Game verifies that a selected local example completes at its listed difficulty before offering it for play. The solver loop has a finite monotonic step bound.
