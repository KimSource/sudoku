import { describe, expect, it } from 'vitest'
import { cellId } from '../../../src/domain/board'
import { axisLabel, cellCoordinate } from '../../../src/ui/coordinates'

describe('coordinate formatting', () => {
  const natural = (row: number, column: number) => `${row} by ${column}`

  it('uses a caller-supplied natural formatter and preserves numeric indexing', () => {
    expect(cellCoordinate(cellId(3, 1), 'natural', natural)).toBe('4 by 2')
    expect(axisLabel('row', 3, 'natural')).toBe('4')
    expect(axisLabel('column', 1, 'natural')).toBe('2')
  })

  it('formats R1C1 and Excel coordinates and axes', () => {
    expect(cellCoordinate(cellId(3, 1), 'r1c1', natural)).toBe('R4C2')
    expect(axisLabel('row', 3, 'r1c1')).toBe('R4')
    expect(axisLabel('column', 1, 'r1c1')).toBe('C2')
    expect(cellCoordinate(cellId(3, 1), 'excel', natural)).toBe('B4')
    expect(cellCoordinate(cellId(8, 8), 'excel', natural)).toBe('I9')
    expect(axisLabel('row', 3, 'excel')).toBe('4')
    expect(axisLabel('column', 1, 'excel')).toBe('B')
  })
})
