import { CELL_COUNT, countDigits, maskToDigits } from '../../domain/board'
import type { SolverView, Step } from '../../domain/solver-types'

export function findNakedSingles(view: SolverView): Step[] {
  const steps: Step[] = []
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    if (view.values[cell] !== 0 || countDigits(view.candidates[cell]) !== 1)
      continue
    const digit = maskToDigits(view.candidates[cell])[0]
    steps.push({
      technique: 'naked-single',
      evidence: { kind: 'naked-single', cell, digit },
      effects: [{ kind: 'place', cell, digit }],
    })
  }
  return steps
}
