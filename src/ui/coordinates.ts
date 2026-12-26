import { columnOf, rowOf, type CellId } from '../domain/board'
import type { CoordinateNotation } from '../settings/state'

export function axisLabel(
  axis: 'row' | 'column',
  index: number,
  notation: CoordinateNotation,
): string {
  if (notation === 'r1c1') return `${axis === 'row' ? 'R' : 'C'}${index + 1}`
  if (notation === 'excel' && axis === 'column') return 'ABCDEFGHI'[index]
  return String(index + 1)
}

export function cellCoordinate(
  cell: CellId,
  notation: CoordinateNotation,
  natural: (row: number, column: number) => string,
): string {
  const row = rowOf(cell)
  const column = columnOf(cell)
  if (notation === 'natural') return natural(row + 1, column + 1)
  const rowLabel = axisLabel('row', row, notation)
  const columnLabel = axisLabel('column', column, notation)
  return notation === 'r1c1'
    ? `${rowLabel}${columnLabel}`
    : `${columnLabel}${rowLabel}`
}
