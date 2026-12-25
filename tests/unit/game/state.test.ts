import { describe, expect, it, vi } from 'vitest'
import {
  CELL_COUNT,
  cellId,
  createBoard,
  digitMask,
  maskToDigits,
  UNIT_CELLS,
  type Digit,
} from '../../../src/domain/board'
import type { Elimination, SolverView } from '../../../src/domain/solver-types'
import {
  GameState,
  HISTORY_LIMIT,
  PuzzleValidationError,
} from '../../../src/game/state'
import { unpackCell } from '../../../src/game/cell'

const original =
  '530070000600195000098000060800060003400803001700020006060000280000419005000080079'
const solution =
  '534678912672195348198342567859761423426853791713924856961537284287419635345286179'
const board = () => createBoard([...original].map(Number))
const game = () => new GameState(board())
const c = cellId

function notes(state: GameState, cell: number): Digit[] {
  return maskToDigits(unpackCell(state.snapshot().cells[cell]).notes)
}

describe('starting and inspecting a game', () => {
  it('requires a unique original and owns a copy of it', () => {
    const givens = board()
    const state = new GameState(givens)
    givens[0] = 0
    expect(state.snapshot().givens[0]).toBe(5)
    expect(state.boardView().values[0]).toBe(5)
    expect(() => new GameState(createBoard())).toThrow(PuzzleValidationError)
    const duplicate = board()
    duplicate[2] = 5
    expect(() => new GameState(duplicate)).toThrow(PuzzleValidationError)
    const unsolvable = board()
    unsolvable[2] = 2
    expect(() => new GameState(unsolvable)).toThrow(PuzzleValidationError)
    expect(state.historyCounts()).toEqual({ past: 0, future: 0 })
    expect(Object.keys(state.snapshot()).sort()).toEqual([
      'cells',
      'eliminations',
      'givens',
    ])
  })

  it('cannot mutate state through returned typed arrays', () => {
    const state = game()
    const snapshot = state.snapshot()
    snapshot.givens[0] = 0
    snapshot.cells[0] = 0
    const view = state.boardView()
    view.values[0] = 0
    view.candidates[2] = 0
    view.manualNotes[2] = 511
    view.baseCandidates[2] = 0
    expect(state.snapshot().givens[0]).toBe(5)
    expect(state.boardView().values[0]).toBe(5)
    expect(maskToDigits(state.boardView().candidates[2])).toEqual([1, 2, 4])
    expect(notes(state, 2)).toEqual([])
  })
})

describe('editing player cells', () => {
  it('protects givens and ignores notes on a filled cell and same-value input', () => {
    const state = game()
    expect(state.setNumber(0, 8)).toBe(false)
    expect(state.clearCell(0)).toBe(false)
    expect(state.toggleNote(0, 8)).toBe(false)
    expect(state.clearCell(2)).toBe(false)
    expect(state.historyCounts()).toEqual({ past: 0, future: 0 })
    expect(state.setNumber(2, 4)).toBe(true)
    expect(state.setNumber(2, 4, true)).toBe(false)
    expect(state.toggleNote(2, 1)).toBe(false)
    expect(state.historyCounts()).toEqual({ past: 1, future: 0 })
    expect(() => state.clearCell(81)).toThrow(RangeError)
    expect(() => state.setNumber(2, 0 as Digit)).toThrow(RangeError)
  })

  it('keeps automatic candidates independent of manual notes, even conflicting ones', () => {
    const state = game()
    const before = state.boardView().candidates
    state.toggleNote(2, 2)
    state.toggleNote(2, 5)
    expect(notes(state, 2)).toEqual([2, 5])
    expect(state.boardView().candidates).toEqual(before)
    expect(maskToDigits(state.boardView().conflictingNotes[2])).toEqual([5])
    state.toggleNote(2, 2)
    expect(notes(state, 2)).toEqual([5])
    expect(state.boardView().candidates).toEqual(before)
    state.clearCell(2)
    expect(notes(state, 2)).toEqual([])
    expect(state.boardView().candidates).toEqual(before)
  })

  it('replaces own notes and cleans peer notes atomically; direct deletion does not restore them', () => {
    const state = game()
    for (const cell of [2, c(0, 3), c(3, 2), c(1, 1), c(3, 3)]) {
      state.toggleNote(cell, 4)
      state.toggleNote(cell, 7)
    }
    const before = state.snapshot()
    state.setNumber(2, 4, true)
    expect(state.boardView().values[2]).toBe(4)
    expect(notes(state, 2)).toEqual([])
    for (const peer of [c(0, 3), c(3, 2), c(1, 1)])
      expect(notes(state, peer)).toEqual([7])
    expect(notes(state, c(3, 3))).toEqual([4, 7])
    const after = state.snapshot()
    state.undo()
    expect(state.snapshot()).toEqual(before)
    state.redo()
    expect(state.snapshot()).toEqual(after)
    state.clearCell(2)
    expect(notes(state, 2)).toEqual([])
    expect(notes(state, c(0, 3))).toEqual([7])
    expect(maskToDigits(state.boardView().candidates[2])).toContain(4)
  })

  it('does not clean peers when disabled or when the new number directly conflicts', () => {
    const state = game()
    state.toggleNote(c(0, 3), 4)
    state.toggleNote(c(0, 3), 5)
    state.setNumber(2, 4, false)
    expect(notes(state, c(0, 3))).toEqual([4, 5])
    state.setNumber(2, 5, true)
    expect(notes(state, c(0, 3))).toEqual([4, 5])
    expect(state.hintReadiness().kind).toBe('conflict')
  })

  it('cleans a locally legal wrong number without checking the answer, and replacement uses the new digit', () => {
    const state = game()
    const peer = c(0, 3)
    for (const digit of [1, 2, 4] as const) state.toggleNote(peer, digit)
    state.setNumber(2, 2, true)
    expect(state.wrongCells()).toEqual([2])
    expect(state.boardView().conflicts).toEqual([])
    expect(notes(state, peer)).toEqual([1, 4])
    state.setNumber(2, 4, true)
    expect(state.wrongCells()).toEqual([])
    expect(notes(state, peer)).toEqual([1])
    state.undo()
    expect(state.boardView().values[2]).toBe(2)
    expect(notes(state, peer)).toEqual([1, 4])
    state.redo()
    expect(notes(state, peer)).toEqual([1])
  })
})

describe('bounded snapshot history', () => {
  it('does not discard redo on no-op, but does after a real edit', () => {
    const state = game()
    state.toggleNote(2, 1)
    state.setNumber(2, 4)
    expect(state.undo()).toBe(true)
    expect(state.historyCounts()).toEqual({ past: 1, future: 1 })
    expect(state.setNumber(0, 1)).toBe(false)
    expect(state.historyCounts()).toEqual({ past: 1, future: 1 })
    state.toggleNote(2, 2)
    expect(state.historyCounts()).toEqual({ past: 2, future: 0 })
    expect(state.redo()).toBe(false)
    expect(notes(state, 2)).toEqual([1, 2])
  })

  it('keeps at most 500 past + future snapshots and preserves the current state', () => {
    const state = game()
    for (let action = 0; action < HISTORY_LIMIT + 1; action++)
      state.toggleNote(2, 1)
    expect(notes(state, 2)).toEqual([1])
    expect(state.historyCounts()).toEqual({ past: 500, future: 0 })
    for (let i = 0; i < HISTORY_LIMIT; i++) expect(state.undo()).toBe(true)
    expect(state.undo()).toBe(false)
    expect(notes(state, 2)).toEqual([1])
    expect(state.historyCounts()).toEqual({ past: 0, future: 500 })
    for (let i = 0; i < HISTORY_LIMIT; i++) expect(state.redo()).toBe(true)
    expect(state.redo()).toBe(false)
    expect(notes(state, 2)).toEqual([1])
    expect(state.historyCounts()).toEqual({ past: 500, future: 0 })
    expect(game().historyCounts()).toEqual({ past: 0, future: 0 })
  })
})

describe('hint readiness', () => {
  it('only exposes the numeric and candidate arrays on a ready board', () => {
    const state = game()
    state.toggleNote(2, 5)
    const ready = state.hintReadiness()
    expect(ready.kind).toBe('ready')
    if (ready.kind !== 'ready') throw new Error('Expected ready')
    expect(Object.keys(ready.view).sort()).toEqual(['candidates', 'values'])
    expect(ready.view.candidates).toEqual(state.boardView().candidates)
    ready.view.candidates[2] = 0
    expect(state.boardView().candidates[2]).not.toBe(0)
    const before = state.snapshot()
    state.hintReadiness()
    expect(state.snapshot()).toEqual(before)
  })

  it('prioritizes duplicates, then empty candidates, then missing unit digits, then generic no-solution', () => {
    const state = game()
    state.setNumber(2, 5)
    expect(state.hintReadiness().kind).toBe('conflict')

    const empty = game()
    empty.setNumber(8, 4)
    expect(empty.hintReadiness()).toEqual({ kind: 'empty-candidate', cell: 62 })

    const missing = game()
    missing.setNumber(2, 1)
    expect(missing.hintReadiness()).toEqual({
      kind: 'missing-digit',
      unit: 16,
      digit: 1,
    })

    const wrong = game()
    wrong.setNumber(2, 2)
    expect(wrong.hintReadiness()).toEqual({ kind: 'no-solution' })
  })

  it('recognizes a correctly completed original as needing no hint', () => {
    const state = game()
    for (let cell = 0; cell < CELL_COUNT; cell++) {
      if (original[cell] === '0')
        state.setNumber(cell, Number(solution[cell]) as Digit)
    }
    expect(state.hintReadiness()).toEqual({ kind: 'complete' })
    expect(state.wrongCells()).toEqual([])
  })
})

/**
 * Known Pointing fixture: entering R1C3=4 confines digit 4 in block 2 to
 * R3C5/R3C6, eliminating it from R3C7 and R3C9. Test-only independent check;
 * the production logical verifier belongs to the upcoming solver stage.
 */
function pointing(): Elimination {
  return {
    technique: 'pointing',
    evidence: {
      kind: 'locked-candidate',
      source: 19,
      target: 2,
      cells: [22, 23],
      digit: 4,
    },
    targets: [
      { cell: { row: 2, col: 6 }, digit: 4 },
      { cell: { row: 2, col: 8 }, digit: 4 },
    ],
  }
}

function verifyPointingFixture(
  view: SolverView,
  elimination: Elimination,
): boolean {
  if (elimination.technique !== 'pointing') return false
  const evidence = elimination.evidence
  if (evidence.source !== 19 || evidence.target !== 2 || evidence.digit !== 4)
    return false
  const bit = digitMask(4)
  const locations = UNIT_CELLS[19].filter(
    (cell) => (view.candidates[cell] & bit) !== 0,
  )
  if (locations.join(',') !== '22,23' || evidence.cells.join(',') !== '22,23')
    return false
  const expected = UNIT_CELLS[2].filter(
    (cell) =>
      !UNIT_CELLS[19].includes(cell) && (view.candidates[cell] & bit) !== 0,
  )
  return elimination.targets.every(
    ({ cell, digit }) =>
      digit === 4 && expected.includes(c(cell.row, cell.col)),
  )
}

describe('accepted logical eliminations', () => {
  it('requires current evidence and actual nonduplicate targets; failures are no-ops', () => {
    const state = game()
    const before = state.snapshot()
    expect(state.applyElimination(pointing(), verifyPointingFixture)).toBe(
      false,
    )
    expect(state.snapshot()).toEqual(before)
    state.setNumber(2, 4)
    const previous = state.snapshot()
    const verifier = vi.fn(() => false)
    expect(state.applyElimination(pointing(), verifier)).toBe(false)
    expect(verifier).toHaveBeenCalledOnce()
    expect(state.snapshot()).toEqual(previous)
    const duplicate: Elimination = {
      ...pointing(),
      targets: [pointing().targets[0], pointing().targets[0]],
    }
    expect(state.applyElimination(duplicate, verifyPointingFixture)).toBe(false)
    expect(
      state.applyElimination(
        { ...pointing(), targets: [] },
        verifyPointingFixture,
      ),
    ).toBe(false)
    expect(state.historyCounts()).toEqual({ past: 1, future: 0 })
  })

  it('applies the proof and note removal atomically; manual note edits do not remove proof', () => {
    const state = game()
    state.setNumber(2, 4)
    state.toggleNote(24, 4)
    state.toggleNote(24, 5)
    state.toggleNote(26, 4)
    const before = state.snapshot()
    const record = pointing()
    expect(state.applyElimination(record, verifyPointingFixture)).toBe(true)
    expect(state.snapshot().eliminations).toEqual([record])
    expect(state.snapshot().eliminations[0]).not.toBe(record)
    expect(
      Object.isFrozen(state.snapshot().eliminations[0].targets[0].cell),
    ).toBe(true)
    expect(
      Object.isFrozen(state.snapshot().eliminations[0].evidence.cells),
    ).toBe(true)
    expect(maskToDigits(state.boardView().baseCandidates[24])).toContain(4)
    expect(maskToDigits(state.boardView().candidates[24])).not.toContain(4)
    expect(notes(state, 24)).toEqual([5])
    expect(notes(state, 26)).toEqual([])
    expect(state.applyElimination(record, verifyPointingFixture)).toBe(false)
    const after = state.snapshot()
    state.undo()
    expect(state.snapshot()).toEqual(before)
    expect(maskToDigits(state.boardView().candidates[24])).toContain(4)
    state.redo()
    expect(state.snapshot()).toEqual(after)
    state.toggleNote(24, 4)
    expect(notes(state, 24)).toEqual([4, 5])
    expect(state.boardView().conflictingNotes[24] & digitMask(4)).toBe(0)
    expect(maskToDigits(state.boardView().candidates[24])).not.toContain(4)
    expect(state.snapshot().eliminations).toHaveLength(1)
  })

  it('keeps records on added numbers, resets on deleting or replacing digits, and restores via undo', () => {
    const state = game()
    state.setNumber(2, 4)
    expect(state.applyElimination(pointing(), verifyPointingFixture)).toBe(true)
    const afterProof = state.snapshot()
    state.setNumber(3, 6)
    expect(state.snapshot().eliminations).toHaveLength(1)
    state.undo()
    expect(state.snapshot()).toEqual(afterProof)

    // Wrong directly conflicting addition preserves the records but blocks hints.
    state.setNumber(3, 5)
    expect(state.snapshot().eliminations).toHaveLength(1)
    expect(state.hintReadiness().kind).toBe('conflict')
    state.undo()
    expect(state.snapshot()).toEqual(afterProof)

    state.clearCell(2)
    expect(state.snapshot().eliminations).toEqual([])
    expect(maskToDigits(state.boardView().candidates[24])).toContain(4)
    state.undo()
    expect(state.snapshot()).toEqual(afterProof)
    state.setNumber(2, 2)
    expect(state.snapshot().eliminations).toEqual([])
    state.undo()
    expect(state.snapshot()).toEqual(afterProof)
  })
})
