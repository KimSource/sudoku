import { describe, expect, it } from 'vitest'
import {
  blockOf,
  CELL_COUNT,
  CELL_UNITS,
  cellId,
  columnOf,
  computeBaseCandidates,
  countDigits,
  createBoard,
  DIGITS,
  digitMask,
  FULL_MASK,
  maskToDigits,
  PEERS,
  rowOf,
  UNIT_CELLS,
  UNIT_COUNT,
  type Digit,
} from '../../../src/domain/board'

describe('board representation', () => {
  it('creates a fresh empty board and copies input without aliasing', () => {
    const empty = createBoard()
    expect(empty).toBeInstanceOf(Uint8Array)
    expect(empty).toHaveLength(81)
    expect([...empty]).toEqual(Array<number>(81).fill(0))
    empty[0] = 9
    const copy = createBoard(empty)
    empty[0] = 1
    expect(copy[0]).toBe(9)
    expect(createBoard()[0]).toBe(0)
  })

  it.each([0, 80, 82])('rejects length %s', (length) => {
    expect(() => createBoard(Array(length).fill(0))).toThrow(RangeError)
  })

  it.each([-1, 10, 256, 1.5, NaN, Infinity, undefined])(
    'rejects invalid input before Uint8Array coercion: %s',
    (value) => {
      const cells = Array(81).fill(0)
      cells[17] = value
      expect(() => createBoard(cells)).toThrow(RangeError)
    },
  )

  it('uses row-major coordinates and groups blocks left-to-right', () => {
    for (let row = 0; row < 9; row++) {
      for (let column = 0; column < 9; column++) {
        const cell = cellId(row, column)
        expect(cell).toBe(row * 9 + column)
        expect(rowOf(cell)).toBe(row)
        expect(columnOf(cell)).toBe(column)
        expect(blockOf(cell)).toBe(
          Math.floor(row / 3) * 3 + Math.floor(column / 3),
        )
      }
    }
    expect(() => cellId(9, 0)).toThrow(RangeError)
    expect(() => cellId(0, -1)).toThrow(RangeError)
    expect(() => cellId(0.5, 0)).toThrow(RangeError)
    expect(() => rowOf(81)).toThrow(RangeError)
    expect(() => columnOf(-1)).toThrow(RangeError)
    expect(() => blockOf(NaN)).toThrow(RangeError)
  })
})

describe('unit and peer topology', () => {
  it('has 27 distinct units of nine cells in the agreed order', () => {
    expect(UNIT_CELLS).toHaveLength(UNIT_COUNT)
    expect(new Set(UNIT_CELLS.map((unit) => unit.join(','))).size).toBe(27)
    for (const unit of UNIT_CELLS) expect(new Set(unit).size).toBe(9)
    expect(UNIT_CELLS[0]).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
    expect(UNIT_CELLS[9]).toEqual([0, 9, 18, 27, 36, 45, 54, 63, 72])
    expect(UNIT_CELLS[18]).toEqual([0, 1, 2, 9, 10, 11, 18, 19, 20])
    expect(UNIT_CELLS[26]).toEqual([60, 61, 62, 69, 70, 71, 78, 79, 80])
  })

  it('has exactly 20 symmetric, sorted, unique peers for all 81 cells', () => {
    for (let cell = 0; cell < CELL_COUNT; cell++) {
      expect(CELL_UNITS[cell]).toEqual([
        rowOf(cell),
        9 + columnOf(cell),
        18 + blockOf(cell),
      ])
      for (const unit of CELL_UNITS[cell])
        expect(UNIT_CELLS[unit]).toContain(cell)
      const expected = Array.from({ length: 81 }, (_, id) => id).filter(
        (id) =>
          id !== cell &&
          (rowOf(id) === rowOf(cell) ||
            columnOf(id) === columnOf(cell) ||
            blockOf(id) === blockOf(cell)),
      )
      expect(expected).toHaveLength(20)
      expect(PEERS[cell]).toEqual(expected)
      for (const peer of PEERS[cell]) expect(PEERS[peer]).toContain(cell)
    }
  })
})

describe('9-bit digit masks', () => {
  it('round-trips every mask and counts its digits', () => {
    expect(DIGITS.map(digitMask)).toEqual([1, 2, 4, 8, 16, 32, 64, 128, 256])
    for (let mask = 0; mask <= FULL_MASK; mask++) {
      const digits = maskToDigits(mask)
      expect(digits.reduce((bits, digit) => bits | digitMask(digit), 0)).toBe(
        mask,
      )
      expect(countDigits(mask)).toBe(digits.length)
    }
    expect(() => digitMask(0 as Digit)).toThrow(RangeError)
    expect(() => digitMask(10 as Digit)).toThrow(RangeError)
    expect(() => maskToDigits(512)).toThrow(RangeError)
    expect(() => countDigits(-1)).toThrow(RangeError)
  })
})

describe('base candidates', () => {
  it('returns all digits on an empty board', () => {
    const masks = computeBaseCandidates(createBoard())
    expect(masks).toBeInstanceOf(Uint16Array)
    expect([...masks]).toEqual(Array(81).fill(FULL_MASK))
  })

  it('removes only numbers placed in peers, leaves filled cells at zero and does not change the board', () => {
    const board = createBoard()
    board[cellId(0, 2)] = 1
    board[cellId(3, 0)] = 2
    board[cellId(1, 1)] = 3
    board[cellId(8, 8)] = 9
    const before = board.slice()
    const masks = computeBaseCandidates(board)
    expect(maskToDigits(masks[cellId(0, 0)])).toEqual([4, 5, 6, 7, 8, 9])
    expect(masks[cellId(0, 2)]).toBe(0)
    expect(masks[cellId(8, 8)]).toBe(0)
    for (let cell = 0; cell < CELL_COUNT; cell++) {
      const placed = new Set(PEERS[cell].map((peer) => board[peer]))
      expect(maskToDigits(masks[cell])).toEqual(
        board[cell] === 0 ? DIGITS.filter((digit) => !placed.has(digit)) : [],
      )
    }
    expect(board).toEqual(before)
    board[cellId(0, 2)] = 0
    expect(maskToDigits(computeBaseCandidates(board)[cellId(0, 0)])).toContain(
      1,
    )
  })
})
