import { describe, expect, it } from 'vitest'
import config from '../../vite.config'

describe('project setup', () => {
  it('uses the Sudoku GitHub Pages mount', () => {
    expect(config).toMatchObject({ base: '/sudoku/' })
  })
})
