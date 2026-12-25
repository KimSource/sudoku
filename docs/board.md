# Board and coordinates

The domain layer is independent of UI, game state, and the logical solver.

- A board contains 81 row-major values in a `Uint8Array`: 0 is blank, 1–9 are placed digits. Check length and range before converting untrusted input to avoid typed-array coercion. Treat inputs as read-only and create copies at mutation boundaries.
- Internal coordinates are zero-based. `CellId = row * 9 + column` (0–80); the block index runs left-to-right, top-to-bottom.
- `UnitId`: rows 0–8, columns 9–17, blocks 18–26. Precompute nine cells per unit, three units per cell and twenty distinct peers per cell. Traverse in stable ascending order.
- Each candidate set uses nine bits (`Uint16Array` for 81 masks). Digit d corresponds to `1 << (d - 1)`; all digits = `0x1ff`. A filled cell has candidate mask 0.
- Base candidates exclude only digits currently placed in the same row, column or block. They do not use answers, manual notes or hypothetical logical steps. Later game state will apply only validated logical elimination records to these base masks.
- Duplicate numbers are permitted in the representation to support a player's mistake; validation is a separate operation.
