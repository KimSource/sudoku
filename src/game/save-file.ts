import {
  CELL_COUNT,
  DIGITS,
  SIZE,
  UNIT_COUNT,
  digitMask,
  maskToDigits,
  type Board,
  type Digit,
} from '../domain/board'
import type { Elimination, EliminationTarget } from '../domain/solver-types'
import { packCell, unpackCell } from './cell'

export const SAVE_FORMAT = 'sudoku-save'
export const SAVE_VERSION = 1
/** Generous for a 9 × 9 save, small enough to reject unrelated or hostile files. */
export const MAX_SAVE_BYTES = 1024 * 1024
/** Each accepted record removes at least one of 729 cell/digit candidates. */
const MAX_CANDIDATES = CELL_COUNT * DIGITS.length

export type SaveCell = number | number[]

/** Portable v1 save. Coordinates are zero-based; evidence uses CellId/UnitId. */
export interface SaveFileV1 {
  format: typeof SAVE_FORMAT
  version: typeof SAVE_VERSION
  givens: number[][]
  cells: SaveCell[][]
  eliminations: Elimination[]
}

/** Structurally valid contents. Records still need logical verification. */
export interface SavedProgress {
  readonly givens: Board
  readonly cells: Uint16Array
  /** 'unsupported' when a record names a technique this version cannot verify. */
  readonly eliminations: readonly Elimination[] | 'unsupported'
}

export type SaveFileProblem =
  | 'too-large'
  | 'syntax'
  | 'format'
  | 'version'
  | 'structure'
  | 'givens-mismatch'

export type ParsedSave =
  | { readonly kind: 'valid'; readonly progress: SavedProgress }
  | { readonly kind: 'error'; readonly problem: SaveFileProblem }

class StructureError extends Error {}

// ---------------------------------------------------------------- export

function plainElimination(record: Elimination): Elimination {
  const targets = record.targets.map(({ cell, digit }) => ({
    cell: { row: cell.row, col: cell.col },
    digit,
  }))
  if (record.technique === 'naked-pair') {
    const { kind, unit, cells, digits } = record.evidence
    return {
      technique: record.technique,
      evidence: {
        kind,
        unit,
        cells: [cells[0], cells[1]],
        digits: [digits[0], digits[1]],
      },
      targets,
    }
  }
  const { kind, source, target, cells, digit } = record.evidence
  return {
    technique: record.technique,
    evidence: { kind, source, target, cells: [...cells], digit },
    targets,
  }
}

/** Original, current entries/notes and accepted proofs only. Notes ascend. */
export function createSaveFile(snapshot: {
  readonly givens: ArrayLike<number>
  readonly cells: ArrayLike<number>
  readonly eliminations: readonly Elimination[]
}): SaveFileV1 {
  if (
    snapshot.givens.length !== CELL_COUNT ||
    snapshot.cells.length !== CELL_COUNT
  )
    throw new RangeError('Invalid board length')
  const rows = <T>(cell: (index: number) => T): T[][] =>
    Array.from({ length: SIZE }, (_, row) =>
      Array.from({ length: SIZE }, (_, col) => cell(row * SIZE + col)),
    )
  return {
    format: SAVE_FORMAT,
    version: SAVE_VERSION,
    givens: rows((cell) => snapshot.givens[cell]),
    cells: rows((cell) => {
      const { value, notes } = unpackCell(snapshot.cells[cell])
      return value !== 0 ? value : maskToDigits(notes)
    }),
    eliminations: snapshot.eliminations.map(plainElimination),
  }
}

/** Indented JSON with one board row, evidence or target per line. */
export function serializeSaveFile(save: SaveFileV1): string {
  // Values come from createSaveFile: numbers and fixed identifiers without commas.
  const inline = (value: unknown) =>
    JSON.stringify(value).replace(/,/g, ', ').replace(/":/g, '": ')
  const lines = (items: readonly string[], indent: string) =>
    items.length
      ? `[\n${items.map((item) => `${indent}  ${item}`).join(',\n')}\n${indent}]`
      : '[]'
  const records = save.eliminations.map(
    ({ technique, evidence, targets }) => `{
      "technique": ${JSON.stringify(technique)},
      "evidence": ${inline(evidence)},
      "targets": ${lines(targets.map(inline), '      ')}
    }`,
  )
  return `{
  "format": ${JSON.stringify(save.format)},
  "version": ${save.version},
  "givens": ${lines(save.givens.map(inline), '  ')},
  "cells": ${lines(save.cells.map(inline), '  ')},
  "eliminations": ${lines(records, '  ')}
}
`
}

// ---------------------------------------------------------------- import

function fail(): never {
  throw new StructureError()
}

function isRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return false
  const prototype = Object.getPrototypeOf(value) as unknown
  return prototype === Object.prototype || prototype === null
}

function object(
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

function integer(value: unknown, min: number, max: number): number {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < min ||
    value > max
  )
    fail()
  return value
}

function digit(value: unknown): Digit {
  return integer(value, 1, 9) as Digit
}

function list(value: unknown, min: number, max: number): unknown[] {
  if (!Array.isArray(value) || value.length < min || value.length > max) fail()
  return value
}

function grid(value: unknown): unknown[] {
  return list(value, SIZE, SIZE).flatMap((row) => list(row, SIZE, SIZE))
}

function distinct(values: readonly number[]): boolean {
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
function parseElimination(value: unknown): Elimination | undefined {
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

/**
 * Validates JSON syntax, identity, exact shape and ranges, and given agreement.
 * Player mistakes (duplicates, wrong numbers, conflicting notes) are accepted.
 * Uniqueness of the original and logical proofs are checked by GameState.
 */
export function parseSaveFile(text: string): ParsedSave {
  if (text.length > MAX_SAVE_BYTES)
    return { kind: 'error', problem: 'too-large' }
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { kind: 'error', problem: 'syntax' }
  }
  if (!isRecord(data) || data.format !== SAVE_FORMAT)
    return { kind: 'error', problem: 'format' }
  if (data.version !== SAVE_VERSION)
    return { kind: 'error', problem: 'version' }
  try {
    const save = object(data, [
      'format',
      'version',
      'givens',
      'cells',
      'eliminations',
    ])
    const givens = new Uint8Array(
      grid(save.givens).map((value) => integer(value, 0, 9)),
    )
    const cells = new Uint16Array(
      grid(save.cells).map((value) => {
        if (!Array.isArray(value)) return packCell(digit(value))
        const notes = list(value, 0, SIZE).map(digit)
        if (!distinct(notes)) fail()
        return packCell(
          0,
          notes.reduce((mask, note) => mask | digitMask(note), 0),
        )
      }),
    )
    const records = list(save.eliminations, 0, MAX_CANDIDATES).map(
      parseElimination,
    )
    for (let cell = 0; cell < CELL_COUNT; cell++) {
      if (givens[cell] !== 0 && unpackCell(cells[cell]).value !== givens[cell])
        return { kind: 'error', problem: 'givens-mismatch' }
    }
    const supported = records.filter(
      (record): record is Elimination => record !== undefined,
    )
    return {
      kind: 'valid',
      progress: {
        givens,
        cells,
        eliminations:
          supported.length === records.length ? supported : 'unsupported',
      },
    }
  } catch (error) {
    if (error instanceof StructureError || error instanceof RangeError)
      return { kind: 'error', problem: 'structure' }
    throw error
  }
}
