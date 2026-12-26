import { describe, expect, it } from 'vitest'
import { cellId } from '../../../src/domain/board'
import type {
  Effect,
  Evidence,
  TechniqueId,
} from '../../../src/domain/solver-types'
import { createPlayPuzzle } from '../../../src/game/play-puzzle'
import { requestHint } from '../../../src/game/hint'
import { GameState } from '../../../src/game/state'
import { hintDetails, hintMessage } from '../../../src/ui/hint-text'

describe('hint text', () => {
  it('formats each Pointing disclosure without revealing later details', () => {
    const result = requestHint(new GameState(createPlayPuzzle()))
    if (result.kind !== 'hint')
      throw new Error(`Expected a hint, found ${result.kind}`)
    const session = result.session
    expect(hintDetails(session.current()!)).toEqual([])
    expect(hintDetails(session.advance()!)).toEqual([
      'Look in block 4 and column 2.',
    ])
    expect(hintDetails(session.advance()!)).toEqual([
      'Look in block 4 and column 2.',
      'Look for 5 in R4C2 and R5C2.',
    ])
    expect(hintDetails(session.advance()!)).toEqual([
      'Look in block 4 and column 2.',
      'Look for 5 in R4C2 and R5C2.',
      expect.stringContaining(
        'Every position for 5 in block 4 is in column 2.',
      ),
      'Remove 5 from R1C2, R2C2, and R3C2.',
    ])
  })

  const first = cellId(0, 0)
  const second = cellId(0, 1)
  const placement: readonly Effect[] = [
    { kind: 'place', cell: first, digit: 6 },
  ]
  const cases: readonly {
    technique: TechniqueId
    reason: Evidence
    effects: readonly Effect[]
    text: string
  }[] = [
    {
      technique: 'full-house',
      reason: { kind: 'full-house', unit: 0, cell: first, digit: 6 },
      effects: placement,
      text: 'the only empty cell in row 1',
    },
    {
      technique: 'hidden-single',
      reason: { kind: 'hidden-single', unit: 9, cell: first, digit: 6 },
      effects: placement,
      text: 'the only cell in column 1 that can contain 6',
    },
    {
      technique: 'naked-single',
      reason: { kind: 'naked-single', cell: first, digit: 6 },
      effects: placement,
      text: '6 is the only candidate left in R1C1',
    },
    {
      technique: 'claiming',
      reason: {
        kind: 'locked-candidate',
        source: 0,
        target: 18,
        cells: [first, second],
        digit: 6,
      },
      effects: [{ kind: 'eliminate', cell: cellId(1, 1), digit: 6 }],
      text: 'Every position for 6 in row 1 is in block 1',
    },
    {
      technique: 'naked-pair',
      reason: {
        kind: 'naked-pair',
        unit: 18,
        cells: [first, second],
        digits: [4, 6],
      },
      effects: [
        { kind: 'eliminate', cell: cellId(1, 1), digit: 4 },
        { kind: 'eliminate', cell: cellId(1, 1), digit: 6 },
      ],
      text: 'R1C1 and R1C2 in block 1 can only contain 4 and 6',
    },
  ]

  it.each(cases)(
    'explains $technique from its structured proof',
    ({ technique, reason, effects, text }) => {
      const details = hintDetails({
        stage: 4,
        canApply: false,
        technique,
        units: [],
        cells: [],
        digits: [],
        reason,
        effects,
      })
      expect(details[2]).toContain(text)
      expect(details.slice(3)).toHaveLength(effects.length)
    },
  )

  it('describes readiness results without synthesizing a hint', () => {
    expect(
      hintMessage({
        kind: 'conflict',
        conflicts: [{ unit: 0, digit: 6, cells: [first, second] }],
      }),
    ).toContain('6 appears more than once in row 1, at R1C1 and R1C2.')
    expect(
      hintMessage({ kind: 'empty-candidate', cell: cellId(3, 1) }),
    ).toContain('R4C2 has no possible digit.')
    expect(
      hintMessage({ kind: 'missing-digit', unit: 21, digit: 5 }),
    ).toContain('no possible position for 5 in block 4')
    expect(hintMessage({ kind: 'no-solution' })).toBe(
      'The current entries leave no solution. Review your entries.',
    )
    expect(hintMessage({ kind: 'complete' })).toBe('The board is complete.')
    expect(hintMessage({ kind: 'unsupported' })).toBe(
      'The available techniques found no logical hint for this board.',
    )
  })
})
