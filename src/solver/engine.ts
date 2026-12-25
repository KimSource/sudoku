import {
  assertBoardValues,
  CELL_COUNT,
  cellId,
  columnOf,
  computeBaseCandidates,
  digitMask,
  FULL_MASK,
  isDigit,
  rowOf,
  UNIT_CELLS,
} from '../domain/board'
import type {
  Effect,
  Elimination,
  Evidence,
  SolverView,
  Step,
  TechniqueId,
} from '../domain/solver-types'
import { findFullHouses } from './techniques/full-house'
import { findHiddenSingles } from './techniques/hidden-single'
import { findNakedSingles } from './techniques/naked-single'
import { findPointing, findClaiming } from './techniques/locked-candidate'
import { findNakedPairs } from './techniques/naked-pair'

interface Strategy {
  readonly technique: TechniqueId
  readonly find: (view: SolverView) => Step[]
}

// Paper-solving priority, independent of assist options. Start over after each step.
const STRATEGIES: readonly Strategy[] = [
  { technique: 'full-house', find: findFullHouses },
  {
    technique: 'hidden-single',
    find: (view) => findHiddenSingles(view, 'blocks'),
  },
  {
    technique: 'hidden-single',
    find: (view) => findHiddenSingles(view, 'lines'),
  },
  { technique: 'naked-single', find: findNakedSingles },
  { technique: 'pointing', find: findPointing },
  { technique: 'claiming', find: findClaiming },
  { technique: 'naked-pair', find: findNakedPairs },
]

/** Local consistency only. No answer or backtracking in the logical engine. */
export function isConsistentSolverView(view: SolverView): boolean {
  try {
    assertBoardValues(view.values)
    if (view.candidates.length !== CELL_COUNT) return false
    const base = computeBaseCandidates(view.values)
    for (let cell = 0; cell < CELL_COUNT; cell++) {
      const mask = view.candidates[cell]
      if (!Number.isInteger(mask) || mask < 0 || mask > FULL_MASK) return false
      if ((mask & ~base[cell]) !== 0 || (view.values[cell] === 0 && mask === 0))
        return false
    }
    for (const unit of UNIT_CELLS) {
      let placed = 0
      let possible = 0
      for (const cell of unit) {
        const digit = view.values[cell]
        if (isDigit(digit)) {
          const bit = digitMask(digit)
          if ((placed & bit) !== 0) return false
          placed |= bit
        } else possible |= view.candidates[cell]
      }
      if ((placed | possible) !== FULL_MASK) return false
    }
    return true
  } catch {
    return false
  }
}

function effectsKey(effects: readonly Effect[]): string {
  return effects
    .map(({ kind, cell, digit }) => `${kind}:${cell}:${digit}`)
    .sort()
    .join('|')
}

function evidenceKey(evidence: Evidence): string {
  switch (evidence.kind) {
    case 'full-house':
    case 'hidden-single':
      return JSON.stringify([
        evidence.kind,
        evidence.unit,
        evidence.cell,
        evidence.digit,
      ])
    case 'naked-single':
      return JSON.stringify([evidence.kind, evidence.cell, evidence.digit])
    case 'locked-candidate':
      return JSON.stringify([
        evidence.kind,
        evidence.source,
        evidence.target,
        [...evidence.cells].sort((a, b) => a - b),
        evidence.digit,
      ])
    case 'naked-pair':
      return JSON.stringify([
        evidence.kind,
        evidence.unit,
        [...evidence.cells].sort((a, b) => a - b),
        [...evidence.digits].sort((a, b) => a - b),
      ])
  }
}

function stepKey(step: Step): string {
  return JSON.stringify([
    step.technique,
    evidenceKey(step.evidence),
    effectsKey(step.effects),
  ])
}

export function findNextStep(view: SolverView): Step | undefined {
  if (!isConsistentSolverView(view)) return undefined
  for (const strategy of STRATEGIES) {
    const step = strategy.find(view)[0]
    if (step) return step
  }
  return undefined
}

/** Distinct effect sets in priority order, useful for future practice mode. */
export function findTechniqueSteps(
  view: SolverView,
  technique: TechniqueId,
): Step[] {
  if (!isConsistentSolverView(view)) return []
  const seen = new Set<string>()
  const steps: Step[] = []
  for (const strategy of STRATEGIES) {
    if (strategy.technique !== technique) continue
    for (const step of strategy.find(view)) {
      const key = effectsKey(step.effects)
      if (seen.has(key)) continue
      seen.add(key)
      steps.push(step)
    }
  }
  return steps
}

/** Reconstruct the exact proof and effects from the current view. No trusted saved evidence. */
export function verifyStep(view: SolverView, proposed: Step): boolean {
  if (!isConsistentSolverView(view)) return false
  try {
    if (proposed.effects.length === 0) return false
    if (
      proposed.effects.some(
        (effect) =>
          (effect.kind !== 'place' && effect.kind !== 'eliminate') ||
          !Number.isInteger(effect.cell) ||
          effect.cell < 0 ||
          effect.cell >= CELL_COUNT ||
          !isDigit(effect.digit),
      )
    )
      return false
    const key = stepKey(proposed)
    return STRATEGIES.some(
      (strategy) =>
        strategy.technique === proposed.technique &&
        strategy.find(view).some((step) => stepKey(step) === key),
    )
  } catch {
    return false
  }
}

export function stepToElimination(step: Step): Elimination | undefined {
  if (
    !step.effects.length ||
    !step.effects.every((effect) => effect.kind === 'eliminate')
  )
    return undefined
  const targets = step.effects.map(({ cell, digit }) => ({
    cell: { row: rowOf(cell), col: columnOf(cell) },
    digit,
  }))
  if (
    (step.technique === 'pointing' || step.technique === 'claiming') &&
    step.evidence.kind === 'locked-candidate'
  ) {
    return { technique: step.technique, evidence: step.evidence, targets }
  }
  if (step.technique === 'naked-pair' && step.evidence.kind === 'naked-pair') {
    return { technique: step.technique, evidence: step.evidence, targets }
  }
  return undefined
}

export function verifyElimination(
  view: SolverView,
  record: Elimination,
): boolean {
  try {
    return verifyStep(view, {
      technique: record.technique,
      evidence: record.evidence,
      effects: record.targets.map(({ cell, digit }) => ({
        kind: 'eliminate',
        cell: cellId(cell.row, cell.col),
        digit,
      })),
    })
  } catch {
    return false
  }
}
