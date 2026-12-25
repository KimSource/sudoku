# Game state

The game state is separate from the original puzzle, validation engine, logical solver, UI and settings.

## Packed cells

- Given digits: immutable 81-element `Uint8Array`, stored once per game.
- Player cells: 81-element `Uint16Array`, including givens. Bits 0–3 hold a number (0 empty, 1–9 filled); bits 4–12 hold the nine-bit manual note mask. Bits 13–15 are zero. A filled cell cannot have manual notes.
- Pack/unpack functions validate values rather than silently coerce or truncate them. UI and serialization boundaries must use decoded values, not depend on bit layout.
- Automatic candidates are derived from placed digits and validated logical elimination records, never from manual notes or the answer. They are not stored in packed cells.
