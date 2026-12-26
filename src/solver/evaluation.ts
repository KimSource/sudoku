import {
  CELL_COUNT,
  SIZE,
  createBoard,
  computeBaseCandidates,
  digitMask,
  PEERS,
  type Board,
} from '../domain/board'
import type { SolverView, Step, TechniqueId } from '../domain/solver-types'
import { analyzeSolutions, isComplete } from '../domain/validation'
import { findNextStep } from './engine'

export type Difficulty = 'easy' | 'normal' | 'hard' | 'unclassified'

export type PuzzleEvaluation =
  | {
      readonly status: 'invalid' | 'no-solution' | 'multiple'
      readonly difficulty: null
      readonly steps: readonly []
    }
  | {
      readonly status: 'stalled'
      readonly difficulty: 'unclassified'
      readonly steps: readonly Step[]
      readonly finalValues: Board
    }
  | {
      readonly status: 'solved'
      readonly difficulty: Exclude<Difficulty, 'unclassified'>
      readonly steps: readonly Step[]
      readonly finalValues: Board
    }

const LEVEL: Record<TechniqueId, number> = {
  'full-house': 0,
  'hidden-single': 0,
  'naked-single': 0,
  pointing: 1,
  claiming: 1,
  'naked-pair': 2,
}
const DIFFICULTIES = ['easy', 'normal', 'hard'] as const

/** Each step permanently fills an empty cell or removes at least one candidate. */
const STEP_LIMIT = CELL_COUNT * (SIZE + 1)

function applyFreshStep(view: SolverView, step: Step): void {
  for (const effect of step.effects) {
    const { cell, digit } = effect
    const bit = digitMask(digit)
    if (effect.kind === 'place') {
      view.values[cell] = digit
      view.candidates[cell] = 0
      for (const peer of PEERS[cell]) view.candidates[peer] &= ~bit
    } else view.candidates[cell] &= ~bit
  }
}

/**
 * Verify the original once. Discard the answer; determine difficulty exclusively
 * from the deterministic sequence of logical deductions. No guessing/fallback.
 */
export function evaluatePuzzle(givens: ArrayLike<number>): PuzzleEvaluation {
  const values = createBoard(givens)
  const status = analyzeSolutions(values).status
  if (status !== 'unique') return { status, difficulty: null, steps: [] }
  return evaluateUniquePuzzle(values)
}

/** Run the same logical evaluation when the original has already been verified unique. */
export function evaluateUniquePuzzle(
  givens: ArrayLike<number>,
): Extract<PuzzleEvaluation, { status: 'solved' | 'stalled' }> {
  const values = createBoard(givens)
  const view = { values, candidates: computeBaseCandidates(values) }
  const steps: Step[] = []
  let highest = 0
  for (let i = 0; i < STEP_LIMIT; i++) {
    if (isComplete(values)) break
    const step = findNextStep(view)
    if (!step) break
    steps.push(step)
    highest = Math.max(highest, LEVEL[step.technique])
    applyFreshStep(view, step)
  }
  if (!isComplete(values))
    return {
      status: 'stalled',
      difficulty: 'unclassified',
      steps,
      finalValues: values,
    }
  return {
    status: 'solved',
    difficulty: DIFFICULTIES[highest],
    steps,
    finalValues: values,
  }
}
