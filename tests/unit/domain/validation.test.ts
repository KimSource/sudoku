import { describe, expect, it } from 'vitest'
import { cellId, createBoard, type Board } from '../../../src/domain/board'
import {
  analyzeSolutions,
  findConflicts,
  isComplete,
} from '../../../src/domain/validation'

const puzzle = [
  '530070000',
  '600195000',
  '098000060',
  '800060003',
  '400803001',
  '700020006',
  '060000280',
  '000419005',
  '000080079',
].join('')

const solution = [
  '534678912',
  '672195348',
  '198342567',
  '859761423',
  '426853791',
  '713924856',
  '961537284',
  '287419635',
  '345286179',
].join('')

function fromString(text: string): Board {
  return createBoard([...text].map(Number))
}

describe('direct conflict detection', () => {
  it('finds row, column and block conflicts without conflating them', () => {
    const board = createBoard()
    board[cellId(0, 0)] = board[cellId(0, 5)] = 1
    board[cellId(3, 8)] = board[cellId(7, 8)] = 2
    board[cellId(4, 3)] = board[cellId(5, 4)] = 9
    expect(findConflicts(board)).toEqual([
      { unit: 0, digit: 1, cells: [0, 5] },
      { unit: 17, digit: 2, cells: [35, 71] },
      { unit: 22, digit: 9, cells: [39, 49] },
    ])
  })

  it('reports all cells in a triplicate, with legitimate overlapping units', () => {
    const board = createBoard()
    board[0] = board[1] = board[2] = 5
    expect(findConflicts(board)).toEqual([
      { unit: 0, digit: 5, cells: [0, 1, 2] },
      { unit: 18, digit: 5, cells: [0, 1, 2] },
    ])
    expect(analyzeSolutions(board)).toEqual({
      status: 'invalid',
      conflicts: findConflicts(board),
    })
  })

  it('ignores empty cells and valid repeats outside shared units', () => {
    const board = createBoard()
    board[0] = board[40] = 5
    expect(findConflicts(board)).toEqual([])
    expect(findConflicts(fromString(puzzle))).toEqual([])
  })
})

describe('completion', () => {
  it('only accepts a full conflict-free board', () => {
    expect(isComplete(fromString(solution))).toBe(true)
    expect(isComplete(fromString(puzzle))).toBe(false)
    const invalid = fromString(solution)
    invalid[0] = invalid[1]
    expect(isComplete(invalid)).toBe(false)
    expect(isComplete(createBoard())).toBe(false)
  })
})

describe('solution and uniqueness validation', () => {
  it('finds the known unique answer, preserving givens and input', () => {
    const original = fromString(puzzle)
    const result = analyzeSolutions(original)
    expect(result).toEqual({ status: 'unique', solution: fromString(solution) })
    expect(original).toEqual(fromString(puzzle))
    if (result.status !== 'unique')
      throw new Error('Expected a unique solution')
    expect(isComplete(result.solution)).toBe(true)
    for (let cell = 0; cell < 81; cell++) {
      if (original[cell] !== 0)
        expect(result.solution[cell]).toBe(original[cell])
    }
    result.solution[0] = 0
    expect(original[0]).toBe(5)
    expect(analyzeSolutions(original)).toEqual({
      status: 'unique',
      solution: fromString(solution),
    })
  })

  it('backtracks through a generated 24-clue puzzle with the same unique answer', () => {
    // Independently verified with a set-based reference search (28 failed leaves).
    const branched = fromString(
      '000678002000000048090002000050001020000000790010000000901530000087400600340000000',
    )
    const before = branched.slice()
    expect(analyzeSolutions(branched)).toEqual({
      status: 'unique',
      solution: fromString(solution),
    })
    expect(branched).toEqual(before)
  })

  it('returns a separate solution array when the board is already solved', () => {
    const board = fromString(solution)
    const result = analyzeSolutions(board)
    expect(result).toEqual({ status: 'unique', solution: board })
    if (result.status !== 'unique')
      throw new Error('Expected a unique solution')
    expect(result.solution).not.toBe(board)
  })

  it.each([1, 2])(
    'detects an unsolvable board with no direct duplicates (R1C3=%s)',
    (digit) => {
      const board = fromString(puzzle)
      board[cellId(0, 2)] = digit
      const before = board.slice()
      expect(findConflicts(board)).toEqual([])
      expect(analyzeSolutions(board)).toEqual({ status: 'no-solution' })
      expect(board).toEqual(before)
    },
  )

  it('stops at multiple solutions without exposing an arbitrary answer', () => {
    const empty = createBoard()
    expect(analyzeSolutions(empty)).toEqual({ status: 'multiple' })
    expect(empty).toEqual(createBoard())

    // Removing a 2x2 rectangle in the solved board permits swapping its two digits.
    const ambiguous = fromString(solution)
    for (const cell of [3, 4, 30, 31]) ambiguous[cell] = 0
    const before = ambiguous.slice()
    expect(analyzeSolutions(ambiguous)).toEqual({ status: 'multiple' })
    expect(ambiguous).toEqual(before)
  })

  it('rejects malformed board input instead of coercing it', () => {
    expect(() => analyzeSolutions([0, 1])).toThrow(RangeError)
    const invalid = Array(81).fill(0)
    invalid[80] = 256
    expect(() => analyzeSolutions(invalid)).toThrow(RangeError)
    expect(() => findConflicts(invalid)).toThrow(RangeError)
    expect(() => isComplete(invalid)).toThrow(RangeError)
  })
})
