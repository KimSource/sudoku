import { DIGITS, digitMask, UNIT_CELLS } from '../../domain/board'
import type { SolverView, Step } from '../../domain/solver-types'

/** Hidden singles in blocks precede hidden singles in rows and columns. */
export function findHiddenSingles(
  view: SolverView,
  scope: 'blocks' | 'lines',
): Step[] {
  const steps: Step[] = []
  const start = scope === 'blocks' ? 18 : 0
  const end = scope === 'blocks' ? 27 : 18
  for (let unit = start; unit < end; unit++) {
    for (const digit of DIGITS) {
      if (UNIT_CELLS[unit].some((cell) => view.values[cell] === digit)) continue
      const cells = UNIT_CELLS[unit].filter(
        (cell) =>
          view.values[cell] === 0 &&
          (view.candidates[cell] & digitMask(digit)) !== 0,
      )
      if (cells.length !== 1) continue
      steps.push({
        technique: 'hidden-single',
        evidence: { kind: 'hidden-single', unit, cell: cells[0], digit },
        effects: [{ kind: 'place', cell: cells[0], digit }],
      })
    }
  }
  return steps
}
