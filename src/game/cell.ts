import {
  CELL_COUNT,
  FULL_MASK,
  isDigit,
  type Board,
  type Digit,
} from '../domain/board'

export type CellValue = 0 | Digit
const VALUE_MASK = 0xf
const NOTES_SHIFT = 4
const PACKED_MASK = VALUE_MASK | (FULL_MASK << NOTES_SHIFT)

export interface DecodedCell {
  value: CellValue
  notes: number
}

/** Low 4 bits: value; following 9 bits: manual notes; high 3 bits: zero. */
export function packCell(value: CellValue, notes = 0): number {
  if (value !== 0 && !isDigit(value)) throw new RangeError('Invalid cell value')
  if (!Number.isInteger(notes) || notes < 0 || notes > FULL_MASK) {
    throw new RangeError('Invalid manual note mask')
  }
  if (value !== 0 && notes !== 0)
    throw new RangeError('Filled cell cannot contain notes')
  return value | (notes << NOTES_SHIFT)
}

export function unpackCell(packed: number): DecodedCell {
  if (!Number.isInteger(packed) || packed < 0 || packed > PACKED_MASK) {
    throw new RangeError('Invalid packed cell')
  }
  const value = packed & VALUE_MASK
  const notes = (packed >> NOTES_SHIFT) & FULL_MASK
  if (value !== 0 && !isDigit(value))
    throw new RangeError('Invalid packed value')
  if (value !== 0 && notes !== 0)
    throw new RangeError('Filled cell cannot contain notes')
  return { value: value as CellValue, notes }
}

/** Extract separate numeric and manual-note boards without mutating the input. */
export function unpackBoard(cells: ArrayLike<number>): {
  values: Board
  notes: Uint16Array
} {
  if (cells.length !== CELL_COUNT)
    throw new RangeError('Invalid packed board length')
  const values = new Uint8Array(CELL_COUNT)
  const notes = new Uint16Array(CELL_COUNT)
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    const decoded = unpackCell(cells[cell])
    values[cell] = decoded.value
    notes[cell] = decoded.notes
  }
  return { values, notes }
}
