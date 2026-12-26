import { describe, expect, it } from 'vitest'
import { analyzeSolutions } from '../../src/domain/validation'
import { exampleGivens } from '../../src/game/examples'
import config from '../../vite.config'

describe('project setup', () => {
  it('uses the Sudoku GitHub Pages mount', () => {
    expect(config).toMatchObject({ base: '/sudoku/' })
  })

  it('ships a fixed puzzle with exactly one solution', () => {
    expect(
      analyzeSolutions(exampleGivens({ difficulty: 'normal', index: 0 }))
        .status,
    ).toBe('unique')
  })
})
