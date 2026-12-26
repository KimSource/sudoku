import { cellId, digitMask } from '../domain/board'
import type { Elimination } from '../domain/solver-types'

/** Copy and freeze all nested data before sharing records between snapshots. */
export function immutableElimination(record: Elimination): Elimination {
  const targets = Object.freeze(
    record.targets.map((target) =>
      Object.freeze({
        cell: Object.freeze({ row: target.cell.row, col: target.cell.col }),
        digit: target.digit,
      }),
    ),
  )
  if (record.technique === 'naked-pair') {
    const evidence = record.evidence
    return Object.freeze({
      technique: record.technique,
      evidence: Object.freeze({
        kind: evidence.kind,
        unit: evidence.unit,
        cells: Object.freeze([evidence.cells[0], evidence.cells[1]] as const),
        digits: Object.freeze([
          evidence.digits[0],
          evidence.digits[1],
        ] as const),
      }),
      targets,
    })
  }

  return Object.freeze({
    technique: record.technique,
    evidence: Object.freeze({
      kind: record.evidence.kind,
      source: record.evidence.source,
      target: record.evidence.target,
      digit: record.evidence.digit,
      cells: Object.freeze([...record.evidence.cells]),
    }),
    targets,
  })
}

/** Apply previously accepted eliminations to a fresh candidate-mask array. */
export function removeAcceptedCandidates(
  base: Uint16Array,
  records: readonly Elimination[],
): Uint16Array {
  const result = base.slice()
  for (const record of records) {
    for (const { cell, digit } of record.targets) {
      const id = cellId(cell.row, cell.col)
      result[id] &= ~digitMask(digit)
    }
  }
  return result
}

/** A mutable plain copy for serialization, with a fixed key order. */
export function plainElimination(record: Elimination): Elimination {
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
