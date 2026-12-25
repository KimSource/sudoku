import {
  DIGITS,
  digitMask,
  FULL_MASK,
  isDigit,
  UNIT_CELLS,
} from '../../domain/board'
import type { SolverView, Step } from '../../domain/solver-types'

export function findFullHouses(view: SolverView): Step[] {
  const steps: Step[] = []
  for (let unit = 0; unit < UNIT_CELLS.length; unit++) {
    const blanks = UNIT_CELLS[unit].filter((cell) => view.values[cell] === 0)
    if (blanks.length !== 1) continue
    const cell = blanks[0]
    let placed = 0
    for (const id of UNIT_CELLS[unit]) {
      const value = view.values[id]
      if (isDigit(value)) placed |= digitMask(value)
    }
    const missing = FULL_MASK & ~placed
    const digit = DIGITS.find((d) => missing === digitMask(d))
    if (digit === undefined || (view.candidates[cell] & digitMask(digit)) === 0)
      continue
    steps.push({
      technique: 'full-house',
      evidence: { kind: 'full-house', unit, cell, digit },
      effects: [{ kind: 'place', cell, digit }],
    })
  }
  return steps
}
