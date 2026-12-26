import {
  CELL_COUNT,
  SIZE,
  digitMask,
  maskToDigits,
  type Board,
} from '../domain/board'
import type { Elimination } from '../domain/solver-types'
import { packCell, unpackCell } from './cell'
import { plainElimination } from './eliminations'
import {
  digit,
  distinct,
  grid,
  integer,
  isRecord,
  list,
  object,
  fail,
  MAX_CANDIDATES,
  parseElimination,
} from './schema'

export const SAVE_FORMAT = 'sudoku-save'
export const SAVE_VERSION = 1
/** Generous for a 9 × 9 save, small enough to reject unrelated or hostile files. */
export const MAX_SAVE_BYTES = 1024 * 1024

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

// ---------------------------------------------------------------- export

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
    if (error instanceof RangeError)
      return { kind: 'error', problem: 'structure' }
    throw error
  }
}
