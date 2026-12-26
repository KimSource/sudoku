import { CELL_COUNT } from '../domain/board'
import type { Elimination } from '../domain/solver-types'
import { HISTORY_LIMIT } from './history-limit'
import {
  fail,
  integer,
  MAX_CANDIDATES,
  object,
  parseSupportedElimination,
} from './schema'

/**
 * An accepted proof with its provenance: the parent proof that preceded it and
 * the numbers on the board when Apply accepted it. The witness lets a trusted
 * local restore re-prove the record even after later contradictory entries.
 */
export interface ProofRecord {
  readonly record: Elimination
  /** Index of the previous record in the same list, or -1. Always lower. */
  readonly parent: number
  readonly witness: Uint8Array
}

/**
 * Device-local game history. Not part of the portable save file.
 * `cells` packs (past + 1 + future) boards of 81 packed cells: past oldest
 * first, then the present, then the redo stack from bottom to top.
 */
export interface HistoryRecord {
  readonly givens: Uint8Array
  readonly past: number
  readonly future: number
  readonly cells: Uint16Array
  /** Per snapshot: index of the last accepted proof, or -1 for none. */
  readonly leaves: Int16Array
  readonly proofs: readonly ProofRecord[]
}

/** Each snapshot adds at most one new proof to a chain of at most 729. */
export const MAX_PROOFS = MAX_CANDIDATES + HISTORY_LIMIT + 1

function typed<T extends Uint8Array | Uint16Array | Int16Array>(
  value: unknown,
  type: { new (length: number): T; prototype: T },
  length: number,
): T {
  if (!(value instanceof type) || value.length !== length) fail()
  return value.slice() as T
}

/**
 * Shape and range validation only. Givens agreement, packed cell decoding,
 * provenance and logical proof are validated by GameState with the answer.
 */
export function parseHistoryRecord(value: unknown): HistoryRecord {
  const data = object(value, [
    'givens',
    'past',
    'future',
    'cells',
    'leaves',
    'proofs',
  ])
  const past = integer(data.past, 0, HISTORY_LIMIT)
  const future = integer(data.future, 0, HISTORY_LIMIT - past)
  const snapshots = past + 1 + future
  if (!Array.isArray(data.proofs) || data.proofs.length > MAX_PROOFS) fail()
  const proofs = data.proofs.map((entry: unknown, index): ProofRecord => {
    const proof = object(entry, ['record', 'parent', 'witness'])
    const witness = typed(proof.witness, Uint8Array, CELL_COUNT)
    if (witness.some((value) => value > 9)) fail()
    return {
      record: parseSupportedElimination(proof.record),
      parent: integer(proof.parent, -1, index - 1),
      witness,
    }
  })
  const leaves = typed(data.leaves, Int16Array, snapshots)
  if (leaves.some((leaf) => leaf < -1 || leaf >= proofs.length)) fail()
  return {
    givens: typed(data.givens, Uint8Array, CELL_COUNT),
    past,
    future,
    cells: typed(data.cells, Uint16Array, snapshots * CELL_COUNT),
    leaves,
    proofs,
  }
}
