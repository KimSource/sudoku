import { describe, expect, it } from 'vitest'
import {
  createBoard,
  computeBaseCandidates,
  digitMask,
  FULL_MASK,
  UNIT_CELLS,
} from '../../../src/domain/board'
import type { SolverView, Step } from '../../../src/domain/solver-types'
import {
  findNextStep,
  findTechniqueSteps,
  isConsistentSolverView,
  stepToElimination,
  verifyElimination,
  verifyStep,
} from '../../../src/solver/engine'

function viewOf(text?: string): SolverView {
  const values = text ? createBoard([...text].map(Number)) : createBoard()
  return { values, candidates: computeBaseCandidates(values) }
}

const solution =
  '534678912672195348198342567859761423426853791713924856961537284287419635345286179'
const bit = digitMask(1)

function restrict(
  view: SolverView,
  unit: number,
  keep: number[],
  mask = bit,
): void {
  for (const cell of UNIT_CELLS[unit])
    if (!keep.includes(cell)) view.candidates[cell] &= ~mask
}

describe('single strategies and priority', () => {
  it('Full House precedes other singles and returns one actual placement', () => {
    const view = viewOf('0' + solution.slice(1))
    expect(findNextStep(view)).toEqual({
      technique: 'full-house',
      evidence: { kind: 'full-house', unit: 0, cell: 0, digit: 5 },
      effects: [{ kind: 'place', cell: 0, digit: 5 }],
    })
    expect(findTechniqueSteps(view, 'full-house')).toHaveLength(1)
  })

  it('block hidden singles precede line hidden singles with stable order', () => {
    const view = viewOf()
    restrict(view, 18, [0], bit)
    restrict(view, 2, [22], digitMask(2))
    expect(findNextStep(view)).toEqual({
      technique: 'hidden-single',
      evidence: { kind: 'hidden-single', unit: 18, cell: 0, digit: 1 },
      effects: [{ kind: 'place', cell: 0, digit: 1 }],
    })
    const line = viewOf()
    restrict(line, 2, [22], digitMask(2))
    expect(findNextStep(line)?.evidence).toEqual({
      kind: 'hidden-single',
      unit: 2,
      cell: 22,
      digit: 2,
    })
    const column = viewOf()
    restrict(column, 9, [27], digitMask(3))
    expect(findNextStep(column)?.evidence).toEqual({
      kind: 'hidden-single',
      unit: 9,
      cell: 27,
      digit: 3,
    })
  })

  it('finds naked single without a hidden single and never treats a filled cell as a candidate', () => {
    const view = viewOf()
    view.candidates[40] = digitMask(3)
    expect(findNextStep(view)).toEqual({
      technique: 'naked-single',
      evidence: { kind: 'naked-single', cell: 40, digit: 3 },
      effects: [{ kind: 'place', cell: 40, digit: 3 }],
    })
    expect(findNextStep(viewOf(solution))).toBeUndefined()
    expect(findNextStep(viewOf())).toBeUndefined()
  })
})

describe('locked candidates', () => {
  it.each([
    [0, 1],
    [0, 1, 2],
  ])('finds pointing pair/triple along a row: %j', (...keep) => {
    const view = viewOf()
    restrict(view, 18, keep)
    expect(findNextStep(view)).toEqual({
      technique: 'pointing',
      evidence: {
        kind: 'locked-candidate',
        source: 18,
        target: 0,
        cells: keep,
        digit: 1,
      },
      effects: [3, 4, 5, 6, 7, 8].map((cell) => ({
        kind: 'eliminate',
        cell,
        digit: 1,
      })),
    })
  })

  it('finds pointing along a column but not a nonaligned group or no-op', () => {
    const view = viewOf()
    restrict(view, 18, [0, 9])
    const pointing = findTechniqueSteps(view, 'pointing')[0]
    expect(pointing.evidence).toEqual({
      kind: 'locked-candidate',
      source: 18,
      target: 9,
      cells: [0, 9],
      digit: 1,
    })
    expect(pointing.effects.map((effect) => effect.cell)).toEqual([
      27, 36, 45, 54, 63, 72,
    ])
    restrict(view, 9, [0, 9])
    expect(findTechniqueSteps(view, 'pointing')).toEqual([])
    const diagonal = viewOf()
    restrict(diagonal, 18, [0, 10])
    expect(findTechniqueSteps(diagonal, 'pointing')).toEqual([])
  })

  it('finds claiming pair from a row and triple from a column', () => {
    const row = viewOf()
    restrict(row, 0, [0, 1])
    expect(findNextStep(row)).toEqual({
      technique: 'claiming',
      evidence: {
        kind: 'locked-candidate',
        source: 0,
        target: 18,
        cells: [0, 1],
        digit: 1,
      },
      effects: [9, 10, 11, 18, 19, 20].map((cell) => ({
        kind: 'eliminate',
        cell,
        digit: 1,
      })),
    })
    const col = viewOf()
    restrict(col, 9, [0, 9, 18])
    expect(
      findTechniqueSteps(col, 'claiming')[0].effects.map(
        (effect) => effect.cell,
      ),
    ).toEqual([1, 2, 10, 11, 19, 20])
    restrict(col, 18, [0, 9, 18])
    expect(findTechniqueSteps(col, 'claiming')).toEqual([])
  })

  it('skips a real no-op Pointing pattern and selects the first actionable proof', () => {
    const view = viewOf(
      '004608012000190048108342067809001423400800791713924856001000284287419635345286179',
    )
    const step = findNextStep(view)
    expect(step).toEqual({
      technique: 'pointing',
      evidence: {
        kind: 'locked-candidate',
        source: 21,
        target: 10,
        cells: [28, 37],
        digit: 5,
      },
      effects: [1, 10, 19].map((cell) => ({
        kind: 'eliminate',
        cell,
        digit: 5,
      })),
    })
    expect(findNextStep(view)).toEqual(step)
    expect(
      findTechniqueSteps(view, 'pointing').some(
        ({ evidence }) =>
          evidence.kind === 'locked-candidate' &&
          evidence.source === 18 &&
          evidence.digit === 2,
      ),
    ).toBe(false)
    for (const cell of [1, 10, 19]) view.candidates[cell] &= ~digitMask(5)
    expect(findNextStep(view)).toMatchObject({
      technique: 'hidden-single',
      evidence: { kind: 'hidden-single', unit: 2, cell: 24, digit: 5 },
    })
  })
})

describe('naked pairs', () => {
  const pair = bit | digitMask(2)
  it('eliminates both digits only from other cells in the unit', () => {
    const view = viewOf()
    view.candidates[0] = view.candidates[4] = pair
    const step = findNextStep(view)
    expect(step?.evidence).toEqual({
      kind: 'naked-pair',
      unit: 0,
      cells: [0, 4],
      digits: [1, 2],
    })
    expect(step?.effects).toHaveLength(14)
    expect(
      step?.effects.every(
        ({ cell, digit }) =>
          [1, 2].includes(digit) && cell < 9 && cell !== 0 && cell !== 4,
      ),
    ).toBe(true)
    restrict(view, 0, [0, 4], pair)
    expect(findTechniqueSteps(view, 'naked-pair')).toEqual([])
  })

  it('rejects three cells with the same pair and nonidentical pairs', () => {
    const view = viewOf()
    view.candidates[0] = view.candidates[4] = view.candidates[8] = pair
    expect(findTechniqueSteps(view, 'naked-pair')).toEqual([])
    view.candidates[8] = FULL_MASK
    view.candidates[4] = bit | digitMask(3)
    expect(findTechniqueSteps(view, 'naked-pair')).toEqual([])
  })
})

describe('verification and consistency', () => {
  it('regenerates exact proof and effects without mutating input; rejects stale and forged records', () => {
    const view = viewOf()
    restrict(view, 18, [0, 1])
    const original = view.candidates.slice()
    const step = findNextStep(view)!
    const record = stepToElimination(step)!
    expect(verifyStep(view, step)).toBe(true)
    expect(verifyElimination(view, record)).toBe(true)
    expect(verifyStep(view, { ...step, effects: step.effects.slice(1) })).toBe(
      false,
    )
    expect(
      verifyStep(view, {
        ...step,
        effects: [...step.effects, step.effects[0]],
      }),
    ).toBe(false)
    expect(
      verifyStep(view, {
        ...step,
        evidence: { kind: 'naked-single', cell: 0, digit: 1 },
      }),
    ).toBe(false)
    expect(
      verifyStep(view, {
        ...step,
        effects: [{ kind: 'eliminate', cell: 80, digit: 1 }],
      }),
    ).toBe(false)
    expect(view.candidates).toEqual(original)
    expect(view.values).toEqual(createBoard())
    view.candidates[3] &= ~bit
    expect(verifyElimination(view, record)).toBe(false)
    expect(
      stepToElimination({
        technique: 'naked-single',
        evidence: { kind: 'naked-single', cell: 0, digit: 1 },
        effects: [{ kind: 'place', cell: 0, digit: 1 }],
      }),
    ).toBeUndefined()
  })

  it('rejects contradictory, invalid and impossible candidate views', () => {
    const empty = viewOf()
    empty.candidates[0] = 0
    expect(isConsistentSolverView(empty)).toBe(false)
    expect(findNextStep(empty)).toBeUndefined()
    const missing = viewOf()
    restrict(missing, 0, [])
    expect(isConsistentSolverView(missing)).toBe(false)
    const duplicate = viewOf()
    duplicate.values[0] = duplicate.values[1] = 5
    expect(isConsistentSolverView(duplicate)).toBe(false)
    const bad = viewOf()
    bad.candidates[0] = 512
    expect(isConsistentSolverView(bad)).toBe(false)
    expect(
      verifyStep(bad, {
        technique: 'naked-single',
        evidence: { kind: 'naked-single', cell: 0, digit: 1 },
        effects: [{ kind: 'place', cell: 0, digit: 1 }],
      } satisfies Step),
    ).toBe(false)
  })
})
