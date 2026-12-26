import {
  CELL_COUNT,
  DIGITS,
  SIZE,
  UNIT_COUNT,
  type Digit,
} from '../domain/board'
import type { Elimination, EliminationTarget } from '../domain/solver-types'

/** Strict runtime schema helpers for untrusted or stored data. */
export class StructureError extends RangeError {
  constructor() {
    super('Invalid stored structure')
  }
}

/** Each accepted record removes at least one of 729 cell/digit candidates. */
export const MAX_CANDIDATES = CELL_COUNT * DIGITS.length

export function fail(): never {
  throw new StructureError()
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return false
  const prototype = Object.getPrototypeOf(value) as unknown
  return prototype === Object.prototype || prototype === null
}

export function object(
  value: unknown,
  keys: readonly string[],
): Record<string, unknown> {
  if (!isRecord(value)) fail()
  const actual = Object.keys(value)
  if (
    actual.length !== keys.length ||
    !keys.every((key) => Object.hasOwn(value, key))
  )
    fail()
  return value
}

export function integer(value: unknown, min: number, max: number): number {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < min ||
    value > max
  )
    fail()
  return value
}

export function digit(value: unknown): Digit {
  return integer(value, 1, 9) as Digit
}

export function list(value: unknown, min: number, max: number): unknown[] {
  if (!Array.isArray(value) || value.length < min || value.length > max) fail()
  return value
}

export function grid(value: unknown): unknown[] {
  return list(value, SIZE, SIZE).flatMap((row) => list(row, SIZE, SIZE))
}

export function distinct(values: readonly number[]): boolean {
  return new Set(values).size === values.length
}

function parseTarget(value: unknown): EliminationTarget {
  const target = object(value, ['cell', 'digit'])
  const cell = object(target.cell, ['row', 'col'])
  return {
    cell: { row: integer(cell.row, 0, 8), col: integer(cell.col, 0, 8) },
    digit: digit(target.digit),
  }
}

/** undefined: a well-formed record whose technique this version cannot verify. */
export function parseElimination(value: unknown): Elimination | undefined {
  const record = object(value, ['technique', 'evidence', 'targets'])
  const technique = record.technique
  if (typeof technique !== 'string' || technique.length > 64) fail()
  const targets = list(record.targets, 1, MAX_CANDIDATES).map(parseTarget)
  if (technique === 'pointing' || technique === 'claiming') {
    const evidence = object(record.evidence, [
      'kind',
      'source',
      'target',
      'cells',
      'digit',
    ])
    if (evidence.kind !== 'locked-candidate') fail()
    const cells = list(evidence.cells, 1, SIZE).map((cell) =>
      integer(cell, 0, CELL_COUNT - 1),
    )
    if (!distinct(cells)) fail()
    return {
      technique,
      evidence: {
        kind: 'locked-candidate',
        source: integer(evidence.source, 0, UNIT_COUNT - 1),
        target: integer(evidence.target, 0, UNIT_COUNT - 1),
        cells,
        digit: digit(evidence.digit),
      },
      targets,
    }
  }
  if (technique === 'naked-pair') {
    const evidence = object(record.evidence, [
      'kind',
      'unit',
      'cells',
      'digits',
    ])
    if (evidence.kind !== 'naked-pair') fail()
    const cells = list(evidence.cells, 2, 2).map((cell) =>
      integer(cell, 0, CELL_COUNT - 1),
    )
    const digits = list(evidence.digits, 2, 2).map(digit)
    if (!distinct(cells) || !distinct(digits)) fail()
    return {
      technique,
      evidence: {
        kind: 'naked-pair',
        unit: integer(evidence.unit, 0, UNIT_COUNT - 1),
        cells: [cells[0], cells[1]],
        digits: [digits[0], digits[1]],
      },
      targets,
    }
  }
  if (!isRecord(record.evidence)) fail()
  return undefined
}

/** A stored record must use a technique this version can verify. */
export function parseSupportedElimination(value: unknown): Elimination {
  return parseElimination(value) ?? fail()
}
