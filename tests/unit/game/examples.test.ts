import { describe, expect, it } from 'vitest'
import { analyzeSolutions } from '../../../src/domain/validation'
import {
  EXAMPLE_DIFFICULTIES,
  exampleCount,
  exampleGivens,
  prepareExample,
} from '../../../src/game/examples'
import { evaluatePuzzle } from '../../../src/solver/evaluation'

describe('curated examples', () => {
  it.each(EXAMPLE_DIFFICULTIES)(
    'ships distinct, unique examples classified as %s',
    (difficulty) => {
      const solutions = new Set<string>()
      for (let index = 0; index < exampleCount(difficulty); index++) {
        const selection = { difficulty, index }
        const givens = exampleGivens(selection)
        const result = analyzeSolutions(givens)
        if (result.status !== 'unique')
          throw new Error(`Expected unique ${difficulty} example`)
        solutions.add(result.solution.join(''))
        expect(evaluatePuzzle(givens)).toMatchObject({
          status: 'solved',
          difficulty,
        })
        const game = prepareExample(selection)
        expect(game.snapshot().givens).toEqual(givens)
        expect(game.historyCounts()).toEqual({ past: 0, future: 0 })
      }
      expect(solutions.size).toBe(exampleCount(difficulty))
      expect(solutions.size).toBeGreaterThan(1)
    },
  )

  it('keeps the Pointing puzzle first in Normal', () => {
    const result = evaluatePuzzle(
      exampleGivens({ difficulty: 'normal', index: 0 }),
    )
    expect(result.steps.slice(0, 2)).toMatchObject([
      {
        technique: 'pointing',
        evidence: { source: 21, target: 10, cells: [28, 37], digit: 5 },
      },
      {
        technique: 'hidden-single',
        effects: [{ kind: 'place', cell: 24, digit: 5 }],
      },
    ])
  })

  it('rejects an unavailable example without selecting a fallback', () => {
    expect(() => prepareExample({ difficulty: 'hard', index: 12 })).toThrow(
      RangeError,
    )
  })
})
