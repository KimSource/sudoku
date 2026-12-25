import {
  countDigits,
  digitMask,
  maskToDigits,
  UNIT_CELLS,
} from '../../domain/board'
import type { Effect, SolverView, Step } from '../../domain/solver-types'

export function findNakedPairs(view: SolverView): Step[] {
  const steps: Step[] = []
  for (let unit = 0; unit < UNIT_CELLS.length; unit++) {
    const groups = new Map<number, number[]>()
    for (const cell of UNIT_CELLS[unit]) {
      const mask = view.candidates[cell]
      if (view.values[cell] !== 0 || countDigits(mask) !== 2) continue
      const group = groups.get(mask) ?? []
      group.push(cell)
      groups.set(mask, group)
    }
    // Map iteration follows the first cell's row-major order.
    for (const [mask, group] of groups) {
      if (group.length !== 2) continue
      const [first, second] = maskToDigits(mask)
      const effects: Effect[] = []
      for (const cell of UNIT_CELLS[unit]) {
        if (group.includes(cell) || view.values[cell] !== 0) continue
        for (const digit of [first, second]) {
          if ((view.candidates[cell] & digitMask(digit)) !== 0) {
            effects.push({ kind: 'eliminate', cell, digit })
          }
        }
      }
      if (effects.length === 0) continue
      steps.push({
        technique: 'naked-pair',
        evidence: {
          kind: 'naked-pair',
          unit,
          cells: [group[0], group[1]],
          digits: [first, second],
        },
        effects,
      })
    }
  }
  return steps
}
