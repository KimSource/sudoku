import {
  assertBoardValues,
  CELL_COUNT,
  CELL_UNITS,
  countDigits,
  createBoard,
  DIGITS,
  digitMask,
  FULL_MASK,
  maskToDigits,
  UNIT_CELLS,
  UNIT_COUNT,
  type Board,
  type CellId,
  type Digit,
  type UnitId,
} from './board'

/** A duplicate digit within one row, column or block. */
export interface Conflict {
  unit: UnitId
  digit: Digit
  cells: readonly CellId[]
}

/**
 * Return each conflicting unit/digit once, with all participating cells.
 * Order is stable by unit ID then digit. Overlapping units may legitimately
 * flag the same cells. This checks direct rule violations, not answers.
 */
export function findConflicts(values: ArrayLike<number>): Conflict[] {
  assertBoardValues(values)
  const conflicts: Conflict[] = []
  for (let unit = 0; unit < UNIT_COUNT; unit++) {
    for (const digit of DIGITS) {
      const cells = UNIT_CELLS[unit].filter((cell) => values[cell] === digit)
      if (cells.length > 1) conflicts.push({ unit, digit, cells })
    }
  }
  return conflicts
}

/** A completed board is full and obeys all Sudoku rules. */
export function isComplete(values: ArrayLike<number>): boolean {
  assertBoardValues(values)
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    if (values[cell] === 0) return false
  }
  return findConflicts(values).length === 0
}

export type SolutionAnalysis =
  | { status: 'invalid'; conflicts: Conflict[] }
  | { status: 'no-solution' }
  | { status: 'unique'; solution: Board }
  | { status: 'multiple' }

/**
 * Determine solvability and uniqueness by backtracking, independently of the
 * logical hint engine. Stop after finding a second solution. Only a unique
 * solution is exposed; the first arbitrary answer of an ambiguous board is not.
 * Malformed inputs throw; legal-but-inconsistent puzzles get a result status.
 */
export function analyzeSolutions(values: ArrayLike<number>): SolutionAnalysis {
  const board = createBoard(values)
  const conflicts = findConflicts(board)
  if (conflicts.length !== 0) return { status: 'invalid', conflicts }

  const unitMasks = new Uint16Array(UNIT_COUNT)
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    const value = board[cell]
    if (value === 0) continue
    const mask = digitMask(value as Digit)
    for (const unit of CELL_UNITS[cell]) unitMasks[unit] |= mask
  }

  const found: { count: number; first?: Board } = { count: 0 }

  function visit(): void {
    if (found.count >= 2) return
    let chosen = -1
    let options = 0
    let fewest = 10

    // Minimum remaining values (MRV), ties resolved by row-major cell order.
    // Check every empty cell for immediate failure.
    for (let cell = 0; cell < CELL_COUNT; cell++) {
      if (board[cell] !== 0) continue
      const [row, column, block] = CELL_UNITS[cell]
      const mask =
        FULL_MASK & ~(unitMasks[row] | unitMasks[column] | unitMasks[block])
      if (mask === 0) return
      const count = countDigits(mask)
      if (count < fewest) {
        chosen = cell
        options = mask
        fewest = count
      }
    }

    if (chosen === -1) {
      found.count++
      if (!found.first) found.first = board.slice()
      return
    }

    for (const digit of maskToDigits(options)) {
      const mask = digitMask(digit)
      board[chosen] = digit
      for (const unit of CELL_UNITS[chosen]) unitMasks[unit] |= mask

      visit()

      // Restore even when the second solution has just been found.
      for (const unit of CELL_UNITS[chosen]) unitMasks[unit] &= ~mask
      board[chosen] = 0
      if (found.count >= 2) return
    }
  }

  visit()
  if (found.count >= 2) return { status: 'multiple' }
  if (found.first) return { status: 'unique', solution: found.first }
  return { status: 'no-solution' }
}
