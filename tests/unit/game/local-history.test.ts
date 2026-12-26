import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  CELL_COUNT,
  cellId,
  digitMask,
  maskToDigits,
} from '../../../src/domain/board'
import type { Elimination } from '../../../src/domain/solver-types'
import { unpackCell } from '../../../src/game/cell'
import { exampleGivens, prepareExample } from '../../../src/game/examples'
import {
  parseHistoryRecord,
  type HistoryRecord,
} from '../../../src/game/history-record'
import { createSaveFile, parseSaveFile } from '../../../src/game/save-file'
import {
  GameState,
  HISTORY_LIMIT,
  HistoryRestoreError,
} from '../../../src/game/state'
import { useLocalWorker } from './local-worker'

beforeEach(useLocalWorker)
afterEach(() => vi.unstubAllGlobals())

const normal = { difficulty: 'normal', index: 0 } as const
const c = cellId

/** Normal Example 1's first step: 5 in block 4 is confined to column 2. */
function pointing(): Elimination {
  return {
    technique: 'pointing',
    evidence: {
      kind: 'locked-candidate',
      source: 21,
      target: 10,
      cells: [28, 37],
      digit: 5,
    },
    targets: [0, 1, 2].map((row) => ({ cell: { row, col: 1 }, digit: 5 })),
  }
}

function notes(game: GameState, cell: number): number[] {
  return maskToDigits(unpackCell(game.snapshot().cells[cell]).notes)
}

function candidate(game: GameState, cell: number, digit: 1 | 5): boolean {
  return (game.boardView().candidates[cell] & digitMask(digit)) !== 0
}

/** Memo 5 at R1C2, apply Pointing, then a duplicate 8 at unrelated R7C1. */
function contradictoryGame(): GameState {
  const game = prepareExample(normal)
  game.toggleNote(c(0, 1), 5)
  expect(game.applyElimination(pointing())).toBe(true)
  game.setNumber(c(6, 0), 8)
  expect(game.hintReadiness().kind).toBe('conflict')
  return game
}

async function restore(history: HistoryRecord) {
  return GameState.restoreLocalHistory(
    parseHistoryRecord(history),
    new AbortController().signal,
  )
}

describe('device-local history', () => {
  it('stores givens once, packed snapshots, a proof table and no answer', () => {
    const game = contradictoryGame()
    game.setNumber(c(0, 6), 9)
    game.undo()
    const history = game.localHistory()
    expect(Object.keys(history).sort()).toEqual([
      'cells',
      'future',
      'givens',
      'leaves',
      'past',
      'proofs',
    ])
    expect(history.past).toBe(3)
    expect(history.future).toBe(1)
    expect(history.cells).toBeInstanceOf(Uint16Array)
    expect(history.cells).toHaveLength(5 * CELL_COUNT)
    expect([...history.leaves]).toEqual([-1, -1, 0, 0, 0])
    expect(history.proofs).toHaveLength(1)
    expect(history.proofs[0].record).toEqual(pointing())
    expect(history.proofs[0].parent).toBe(-1)
    // Witness: the numbers when Apply accepted the proof (no duplicate yet).
    expect(history.proofs[0].witness).toEqual(exampleGivens(normal))
    expect(Object.isFrozen(history.proofs[0].record)).toBe(false)
  })

  it('restores a contradictory board with its proof, notes and exact history', async () => {
    const game = contradictoryGame()
    game.setNumber(c(0, 6), 9)
    game.undo()
    const { game: restored, difficulty } = await restore(game.localHistory())
    expect(difficulty).toBe('normal')
    expect(restored.snapshot()).toEqual(game.snapshot())
    expect(restored.historyCounts()).toEqual({ past: 3, future: 1 })
    expect(restored.hintReadiness().kind).toBe('conflict')
    expect(Object.isFrozen(restored.snapshot().eliminations[0].evidence)).toBe(
      true,
    )

    expect(restored.redo()).toBe(true)
    expect(restored.boardView().values[c(0, 6)]).toBe(9)
    restored.undo()
    // Undo the duplicate: the proven removal remains.
    restored.undo()
    expect(restored.boardView().values[c(6, 0)]).toBe(0)
    expect(restored.snapshot().eliminations).toEqual([pointing()])
    expect(candidate(restored, c(1, 1), 5)).toBe(false)
    // Undo the hint: manual 5 and logical candidate 5 return.
    restored.undo()
    expect(notes(restored, c(0, 1))).toEqual([5])
    expect(candidate(restored, c(1, 1), 5)).toBe(true)
    restored.redo()
    expect(notes(restored, c(0, 1))).toEqual([])
    expect(candidate(restored, c(1, 1), 5)).toBe(false)
    // Snapshots sharing a proof share one frozen list after restore.
    const list = restored.snapshot().eliminations
    restored.redo()
    expect(restored.snapshot().eliminations).toBe(list)
    // A restored game saves the same history again.
    expect(restored.localHistory()).toEqual(game.localHistory())
  })

  it('keeps a proof chain and a new branch after undo', async () => {
    const game = prepareExample(normal)
    expect(game.applyElimination(pointing())).toBe(true)
    game.undo()
    game.toggleNote(c(0, 0), 1)
    expect(game.applyElimination(pointing())).toBe(true)
    const history = game.localHistory()
    expect(history.proofs).toHaveLength(1)
    const { game: restored } = await restore(history)
    expect(restored.snapshot()).toEqual(game.snapshot())
    restored.undo()
    restored.undo()
    expect(restored.snapshot().eliminations).toEqual([])
  })

  it('preserves verified records from a portable import with empty history', async () => {
    const game = prepareExample(normal)
    game.setNumber(c(0, 6), 9)
    game.applyElimination(pointing())
    game.toggleNote(c(0, 1), 5)
    const parsed = parseSaveFile(
      JSON.stringify(createSaveFile(game.snapshot())),
    )
    if (parsed.kind !== 'valid') throw new Error('Expected valid save')
    const imported = await GameState.prepareSavedGame(
      parsed.progress,
      new AbortController().signal,
    )
    expect(imported.eliminations).toBe('verified')
    const { game: restored } = await restore(imported.game.localHistory())
    expect(restored.snapshot()).toEqual(game.snapshot())
    expect(restored.historyCounts()).toEqual({ past: 0, future: 0 })
    expect(notes(restored, c(0, 1))).toEqual([5])
  })

  it('round-trips the past + future cap', async () => {
    const game = prepareExample(normal)
    for (let action = 0; action < HISTORY_LIMIT + 20; action++)
      game.toggleNote(c(0, 0), 1)
    for (let action = 0; action < 200; action++) game.undo()
    expect(game.historyCounts()).toEqual({ past: 300, future: 200 })
    const { game: restored } = await restore(game.localHistory())
    expect(restored.historyCounts()).toEqual({ past: 300, future: 200 })
    expect(restored.snapshot()).toEqual(game.snapshot())
  })
})

describe('rejecting malformed local history', () => {
  const valid = () => contradictoryGame().localHistory()
  type Change = (history: HistoryRecord) => unknown

  const shapes: [string, Change][] = [
    ['an extra key', (h) => ({ ...h, answer: h.givens })],
    ['past over the cap', (h) => ({ ...h, past: HISTORY_LIMIT + 1 })],
    ['past + future over the cap', (h) => ({ ...h, future: HISTORY_LIMIT })],
    ['short cells', (h) => ({ ...h, cells: h.cells.slice(1) })],
    ['plain-array cells', (h) => ({ ...h, cells: [...h.cells] })],
    ['short givens', (h) => ({ ...h, givens: h.givens.slice(1) })],
    [
      'a leaf out of range',
      (h) => ({ ...h, leaves: Int16Array.of(-1, -1, 0, 1) }),
    ],
    ['a missing leaf', (h) => ({ ...h, leaves: h.leaves.slice(1) })],
    [
      'a forward parent',
      (h) => ({ ...h, proofs: [{ ...h.proofs[0], parent: 0 }] }),
    ],
    [
      'a witness digit of 10',
      (h) => {
        const witness = h.proofs[0].witness.slice()
        witness[0] = 10
        return { ...h, proofs: [{ ...h.proofs[0], witness }] }
      },
    ],
    [
      'an unsupported technique',
      (h) => ({
        ...h,
        proofs: [
          { ...h.proofs[0], record: { ...pointing(), technique: 'x-wing' } },
        ],
      }),
    ],
  ]

  it.each(shapes)('rejects %s before restoring', (_name, change) => {
    expect(() => parseHistoryRecord(change(valid()))).toThrow(RangeError)
  })

  const semantics: [string, (h: HistoryRecord) => HistoryRecord][] = [
    [
      'a changed given',
      (h) => {
        const cells = h.cells.slice()
        cells[2] = 9
        return { ...h, cells }
      },
    ],
    [
      'a filled cell with notes',
      (h) => {
        const cells = h.cells.slice()
        cells[CELL_COUNT * 3] = 0xffff
        return { ...h, cells }
      },
    ],
    [
      'a snapshot that no longer holds the proof witness',
      (h) => {
        const witness = h.proofs[0].witness.slice()
        witness[c(0, 6)] = 9
        return { ...h, proofs: [{ ...h.proofs[0], witness }] }
      },
    ],
    [
      'a forged proof',
      (h) => ({
        ...h,
        proofs: [
          {
            ...h.proofs[0],
            record: { ...pointing(), targets: pointing().targets.slice(1) },
          },
        ],
      }),
    ],
    [
      'a proof accepted on a contradictory witness',
      (h) => {
        const witness = h.proofs[0].witness.slice()
        witness[c(6, 0)] = 8
        const cells = h.cells.slice()
        // Make every snapshot using the proof hold the duplicate too.
        for (const index of [2, 3]) cells[index * CELL_COUNT + c(6, 0)] = 8
        return { ...h, cells, proofs: [{ ...h.proofs[0], witness }] }
      },
    ],
    [
      'a proof accepted on a wrong witness',
      (h) => {
        const witness = h.proofs[0].witness.slice()
        witness[c(0, 0)] = 9 // locally legal but not the solution
        const cells = h.cells.slice()
        for (const index of [2, 3]) cells[index * CELL_COUNT + c(0, 0)] = 9
        return { ...h, cells, proofs: [{ ...h.proofs[0], witness }] }
      },
    ],
  ]

  it.each(semantics)('rejects %s', async (_name, change) => {
    await expect(restore(change(valid()))).rejects.toBeInstanceOf(
      HistoryRestoreError,
    )
  })
})
