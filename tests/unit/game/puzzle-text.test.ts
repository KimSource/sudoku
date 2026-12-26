import { describe, expect, it } from 'vitest'
import { parsePuzzleText } from '../../../src/game/puzzle-text'

describe('paste puzzle text', () => {
  it('accepts digits, both blank symbols, and whitespace without changing cell order', () => {
    const first = '1 . 2 0 3 4 5 6 9'
    const result = parsePuzzleText(
      [first, ...Array(8).fill('0.0.0.0.0')].join('\r\n\t'),
    )
    expect(result.kind).toBe('valid')
    if (result.kind !== 'valid') throw new Error('Expected 81 parsed cells')
    expect(result.givens).toHaveLength(81)
    expect(Array.from(result.givens.slice(0, 9))).toEqual([
      1, 0, 2, 0, 3, 4, 5, 6, 9,
    ])
    expect(result.givens.slice(9).every((digit) => digit === 0)).toBe(true)
  })

  it.each(['x', ',', '-', '１', '½', '/'])(
    'rejects the unsupported character %s',
    (character) => {
      expect(parsePuzzleText(character + '0'.repeat(80))).toEqual({
        kind: 'character',
      })
    },
  )

  it.each([0, 80, 82])('rejects %s cells', (count) => {
    expect(parsePuzzleText('0 '.repeat(count))).toEqual({
      kind: 'length',
      count,
    })
  })
})
