import {
  blockOf,
  columnOf,
  DIGITS,
  digitMask,
  rowOf,
  UNIT_CELLS,
} from '../../domain/board'
import type { SolverView, Step } from '../../domain/solver-types'

function findLockedCandidates(
  view: SolverView,
  technique: 'pointing' | 'claiming',
): Step[] {
  const steps: Step[] = []
  const start = technique === 'pointing' ? 18 : 0
  const end = technique === 'pointing' ? 27 : 18
  for (let source = start; source < end; source++) {
    for (const digit of DIGITS) {
      const bit = digitMask(digit)
      if (UNIT_CELLS[source].some((cell) => view.values[cell] === digit))
        continue
      const cells = UNIT_CELLS[source].filter(
        (cell) =>
          view.values[cell] === 0 && (view.candidates[cell] & bit) !== 0,
      )
      if (cells.length < 2 || cells.length > 3) continue

      let target: number | undefined
      if (technique === 'pointing') {
        const row = rowOf(cells[0])
        const column = columnOf(cells[0])
        if (cells.every((cell) => rowOf(cell) === row)) target = row
        else if (cells.every((cell) => columnOf(cell) === column))
          target = 9 + column
      } else {
        const block = blockOf(cells[0])
        if (cells.every((cell) => blockOf(cell) === block)) target = 18 + block
      }
      if (target === undefined) continue

      const targets = UNIT_CELLS[target].filter(
        (cell) =>
          !UNIT_CELLS[source].includes(cell) &&
          view.values[cell] === 0 &&
          (view.candidates[cell] & bit) !== 0,
      )
      if (targets.length === 0) continue
      steps.push({
        technique,
        evidence: { kind: 'locked-candidate', source, target, cells, digit },
        effects: targets.map((cell) => ({ kind: 'eliminate', cell, digit })),
      })
    }
  }
  return steps
}

export const findPointing = (view: SolverView): Step[] =>
  findLockedCandidates(view, 'pointing')
export const findClaiming = (view: SolverView): Step[] =>
  findLockedCandidates(view, 'claiming')
