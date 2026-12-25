import { describe, expect, it } from 'vitest'
import { createBoard } from '../../../src/domain/board'
import { isComplete } from '../../../src/domain/validation'
import { GameState } from '../../../src/game/state'
import { requestHint } from '../../../src/game/hint'
import {
  findNextStep,
  stepToElimination,
  verifyStep,
} from '../../../src/solver/engine'
import { evaluatePuzzle } from '../../../src/solver/evaluation'

const solution =
  '534678912672195348198342567859761423426853791713924856961537284287419635345286179'

/** Fixed, deterministically generated unique puzzles, all sharing the known solution. */
const cases = [
  {
    difficulty: 'easy',
    puzzle:
      '004008010072005308000342500050061400420850001010924000001037200007409600340200170',
    hardest: 'hidden-single',
  },
  {
    difficulty: 'normal',
    puzzle:
      '504608010000190000008000000000001000400050700710920006960007204200000000000080009',
    hardest: 'pointing',
  },
  {
    difficulty: 'hard',
    puzzle:
      '000670900072090000000340507050000020400000001713000000900007004080009035040206000',
    hardest: 'naked-pair',
  },
  {
    difficulty: 'unclassified',
    puzzle:
      '000000010002005308000342500000060000420800001010920000001007200007400600340200170',
    hardest: 'pointing',
  },
] as const

describe('difficulty evaluation', () => {
  it.each(cases)(
    'evaluates $difficulty and independently checks every effect against the known solution',
    ({ difficulty, puzzle, hardest }) => {
      const givens = createBoard([...puzzle].map(Number))
      const answer = createBoard([...solution].map(Number))
      const before = givens.slice()
      const result = evaluatePuzzle(givens)
      expect(result.difficulty).toBe(difficulty)
      expect(result.steps.some((step) => step.technique === hardest)).toBe(true)
      expect(evaluatePuzzle(givens)).toEqual(result)
      expect(givens).toEqual(before)

      if (result.status !== 'solved' && result.status !== 'stalled')
        throw new Error('Expected unique puzzle')

      // Independently replay the evaluator trace through the player-state boundary.
      // The known solution is a test assertion only, not passed to the logical solver.
      const game = new GameState(givens)
      for (const step of result.steps) {
        const readiness = game.hintReadiness()
        if (readiness.kind !== 'ready')
          throw new Error(`Unexpected readiness: ${readiness.kind}`)
        expect(findNextStep(readiness.view)).toEqual(step)
        expect(verifyStep(readiness.view, step)).toBe(true)
        expect(step.effects.length).toBeGreaterThan(0)
        for (const effect of step.effects) {
          if (effect.kind === 'place') {
            expect(effect.digit).toBe(answer[effect.cell])
          } else expect(effect.digit).not.toBe(answer[effect.cell])
        }
        const record = stepToElimination(step)
        if (record) expect(game.applyElimination(record)).toBe(true)
        else {
          const [effect] = step.effects
          expect(effect.kind).toBe('place')
          expect(game.setNumber(effect.cell, effect.digit)).toBe(true)
        }
      }
      expect(game.boardView().values).toEqual(result.finalValues)
      if (difficulty === 'unclassified') {
        expect(result.status).toBe('stalled')
        expect(isComplete(result.finalValues)).toBe(false)
        expect(requestHint(game)).toEqual({ kind: 'unsupported' })
        expect(game.wrongCells()).toEqual([])
      } else {
        expect(result.status).toBe('solved')
        expect(result.finalValues).toEqual(answer)
        expect(requestHint(game)).toEqual({ kind: 'complete' })
      }

      if (difficulty === 'easy') {
        expect(
          result.steps.every((step) =>
            ['full-house', 'hidden-single', 'naked-single'].includes(
              step.technique,
            ),
          ),
        ).toBe(true)
      }
      if (difficulty === 'normal') {
        expect(
          result.steps.every((step) => step.technique !== 'naked-pair'),
        ).toBe(true)
      }
    },
  )

  it('distinguishes invalid, unsatisfiable and ambiguous originals from unclassified puzzles', () => {
    const original =
      '530070000600195000098000060800060003400803001700020006060000280000419005000080079'
    const givens = createBoard([...original].map(Number))
    givens[2] = 5
    expect(evaluatePuzzle(givens)).toEqual({
      status: 'invalid',
      difficulty: null,
      steps: [],
    })
    givens[2] = 2
    expect(evaluatePuzzle(givens)).toEqual({
      status: 'no-solution',
      difficulty: null,
      steps: [],
    })
    expect(evaluatePuzzle(createBoard())).toEqual({
      status: 'multiple',
      difficulty: null,
      steps: [],
    })
    expect(
      evaluatePuzzle(createBoard([...solution].map(Number))),
    ).toMatchObject({ status: 'solved', difficulty: 'easy', steps: [] })
  })
})
