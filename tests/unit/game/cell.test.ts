import { describe, expect, it } from 'vitest'
import { DIGITS, FULL_MASK, digitMask } from '../../../src/domain/board'
import {
  packCell,
  unpackBoard,
  unpackCell,
  type CellValue,
} from '../../../src/game/cell'

describe('packed game cells', () => {
  it('round-trips all 512 note masks and all filled values without overlap', () => {
    for (let mask = 0; mask <= FULL_MASK; mask++) {
      const packed = packCell(0, mask)
      expect(packed).toBe(mask << 4)
      expect(unpackCell(packed)).toEqual({ value: 0, notes: mask })
    }
    for (const digit of DIGITS) {
      expect(packCell(digit)).toBe(digit)
      expect(unpackCell(digit)).toEqual({ value: digit, notes: 0 })
    }
    expect(packCell(0, FULL_MASK)).toBe(0x1ff0)
  })

  it.each([-1, 10, 1.5, NaN, 256])(
    'rejects invalid number %s without truncating',
    (value) => {
      expect(() => packCell(value as CellValue)).toThrow(RangeError)
    },
  )

  it.each([-1, 512, 0.5, NaN, Infinity])(
    'rejects invalid note mask %s',
    (mask) => {
      expect(() => packCell(0, mask)).toThrow(RangeError)
    },
  )

  it.each([-1, 10, 15, 0x2000, 0xffff, 0x11, 1.5, NaN])(
    'rejects malformed packed value %s',
    (packed) => {
      expect(() => unpackCell(packed)).toThrow(RangeError)
    },
  )

  it('does not allow notes and a placed digit in one cell', () => {
    expect(() => packCell(2, digitMask(2))).toThrow(RangeError)
  })

  it('extracts independent numeric and note arrays and rejects invalid length', () => {
    const cells = new Uint16Array(81)
    cells[0] = packCell(7)
    cells[1] = packCell(0, digitMask(3) | digitMask(9))
    const { values, notes } = unpackBoard(cells)
    expect(values[0]).toBe(7)
    expect(values[1]).toBe(0)
    expect(notes[0]).toBe(0)
    expect(notes[1]).toBe(digitMask(3) | digitMask(9))
    values[0] = 1
    notes[1] = 0
    expect(cells[0]).toBe(7)
    expect(cells[1]).toBe(packCell(0, digitMask(3) | digitMask(9)))
    expect(() => unpackBoard([])).toThrow(RangeError)
  })
})
