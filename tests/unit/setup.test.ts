import { describe, expect, it } from 'vitest'
import { analyzeSolutions } from '../../src/domain/validation'
import { createPlayPuzzle } from '../../src/game/play-puzzle'
import config from '../../vite.config'

describe('project setup', () => {
  it('uses the Sudoku GitHub Pages mount', () => {
    expect(config).toMatchObject({ base: '/sudoku/' })
  })

  it('ships a fixed puzzle with exactly one solution', () => {
    expect(analyzeSolutions(createPlayPuzzle()).status).toBe('unique')
  })
})
