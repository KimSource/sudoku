/** Standard 9 × 9 Sudoku coordinates and digit sets. */
export const SIZE = 9
export const CELL_COUNT = SIZE * SIZE
export const UNIT_COUNT = SIZE * 3
export const FULL_MASK = 0x1ff

export const DIGITS = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 9] as const)
export type Digit = (typeof DIGITS)[number]
export type CellId = number
export type UnitId = number

/** A row-major array of 81 values: 0 for empty, 1–9 for placed digits. */
export type Board = Uint8Array

function assertIndex(value: number, length: number, label: string): void {
  if (!Number.isInteger(value) || value < 0 || value >= length) {
    throw new RangeError(`Invalid ${label}: ${value}`)
  }
}

export function isDigit(value: number): value is Digit {
  return Number.isInteger(value) && value >= 1 && value <= SIZE
}

export function assertBoardValues(values: ArrayLike<number>): void {
  if (values.length !== CELL_COUNT) {
    throw new RangeError(`A board must contain ${CELL_COUNT} values`)
  }
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    const value = values[cell]
    if (value !== 0 && !isDigit(value)) {
      throw new RangeError(`Invalid board value at cell ${cell}: ${value}`)
    }
  }
}

/** Validate before conversion, so out-of-range values cannot silently wrap. */
export function createBoard(values?: ArrayLike<number>): Board {
  if (values === undefined) return new Uint8Array(CELL_COUNT)
  assertBoardValues(values)
  return new Uint8Array(values)
}

export function cellId(row: number, column: number): CellId {
  assertIndex(row, SIZE, 'row')
  assertIndex(column, SIZE, 'column')
  return row * SIZE + column
}

export function rowOf(cell: CellId): number {
  assertIndex(cell, CELL_COUNT, 'cell')
  return Math.floor(cell / SIZE)
}

export function columnOf(cell: CellId): number {
  assertIndex(cell, CELL_COUNT, 'cell')
  return cell % SIZE
}

export function blockOf(cell: CellId): number {
  return Math.floor(rowOf(cell) / 3) * 3 + Math.floor(columnOf(cell) / 3)
}

export function digitMask(digit: Digit): number {
  if (!isDigit(digit)) throw new RangeError(`Invalid digit: ${digit}`)
  return 1 << (digit - 1)
}

function assertMask(mask: number): void {
  if (!Number.isInteger(mask) || mask < 0 || mask > FULL_MASK) {
    throw new RangeError(`Invalid digit mask: ${mask}`)
  }
}

export function maskToDigits(mask: number): Digit[] {
  assertMask(mask)
  return DIGITS.filter((digit) => (mask & digitMask(digit)) !== 0)
}

export function countDigits(mask: number): number {
  assertMask(mask)
  let count = 0
  while (mask !== 0) {
    mask &= mask - 1
    count++
  }
  return count
}

function frozenRange(
  length: number,
  map: (index: number) => number,
): readonly number[] {
  return Object.freeze(Array.from({ length }, (_, index) => map(index)))
}

/** Unit IDs 0–8: rows; 9–17: columns; 18–26: blocks. Cells are row-major. */
export const UNIT_CELLS: readonly (readonly CellId[])[] = Object.freeze(
  Array.from({ length: UNIT_COUNT }, (_, unit) => {
    if (unit < SIZE) return frozenRange(SIZE, (column) => cellId(unit, column))
    if (unit < SIZE * 2)
      return frozenRange(SIZE, (row) => cellId(row, unit - SIZE))
    const block = unit - SIZE * 2
    const row = Math.floor(block / 3) * 3
    const column = (block % 3) * 3
    return frozenRange(SIZE, (offset) =>
      cellId(row + Math.floor(offset / 3), column + (offset % 3)),
    )
  }),
)

/** Each cell belongs to exactly one row, one column and one block. */
export const CELL_UNITS: readonly (readonly UnitId[])[] = Object.freeze(
  Array.from({ length: CELL_COUNT }, (_, cell) =>
    Object.freeze([
      rowOf(cell),
      SIZE + columnOf(cell),
      SIZE * 2 + blockOf(cell),
    ]),
  ),
)

/** Twenty distinct peers, excluding the cell itself, in ascending cell order. */
export const PEERS: readonly (readonly CellId[])[] = Object.freeze(
  CELL_UNITS.map((units, cell) => {
    const peers = new Set(units.flatMap((unit) => UNIT_CELLS[unit]))
    peers.delete(cell)
    return Object.freeze([...peers].sort((a, b) => a - b))
  }),
)

/**
 * Rule-based candidates only. No solution, manual notes or logical eliminations.
 * Filled cells have mask 0. Invalid boards can still be inspected; callers must
 * reject contradictions before using these candidates as logical evidence.
 */
export function computeBaseCandidates(values: ArrayLike<number>): Uint16Array {
  assertBoardValues(values)
  const unitMasks = new Uint16Array(UNIT_COUNT)
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    const value = values[cell]
    if (!isDigit(value)) continue
    for (const unit of CELL_UNITS[cell]) unitMasks[unit] |= digitMask(value)
  }

  const candidates = new Uint16Array(CELL_COUNT)
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    if (values[cell] !== 0) continue
    const [row, column, block] = CELL_UNITS[cell]
    candidates[cell] =
      FULL_MASK & ~(unitMasks[row] | unitMasks[column] | unitMasks[block])
  }
  return candidates
}
