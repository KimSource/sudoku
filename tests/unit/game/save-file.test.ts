import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  cellId,
  digitMask,
  maskToDigits,
  type Board,
} from '../../../src/domain/board'
import type { Elimination, Evidence } from '../../../src/domain/solver-types'
import { analyzeSolutions } from '../../../src/domain/validation'
import { unpackCell } from '../../../src/game/cell'
import { exampleGivens, prepareExample } from '../../../src/game/examples'
import { NewGameController } from '../../../src/game/new-game'
import {
  createSaveFile,
  MAX_SAVE_BYTES,
  parseSaveFile,
  serializeSaveFile,
  type SaveFileV1,
  type SavedProgress,
} from '../../../src/game/save-file'
import { GameState, PuzzleValidationError } from '../../../src/game/state'
import { evaluateUniquePuzzle } from '../../../src/solver/evaluation'

/** Runs the same checks as the app worker, asynchronously, without a browser. */
class LocalWorker {
  static instances: LocalWorker[] = []
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null
  terminate = vi.fn()

  constructor() {
    LocalWorker.instances.push(this)
  }

  postMessage(givens: Board): void {
    const analysis = analyzeSolutions(givens)
    const data =
      analysis.status === 'unique'
        ? {
            status: 'unique',
            solution: analysis.solution,
            difficulty: evaluateUniquePuzzle(givens).difficulty,
          }
        : { status: analysis.status }
    queueMicrotask(() =>
      this.onmessage?.(new MessageEvent('message', { data })),
    )
  }
}

beforeEach(() => {
  LocalWorker.instances = []
  vi.stubGlobal('Worker', LocalWorker)
})
afterEach(() => vi.unstubAllGlobals())

const normal = { difficulty: 'normal', index: 0 } as const
const c = cellId

/** Normal Example 1's first step: 5 in block 4 is confined to column 2. */
function pointing(): Elimination & {
  technique: 'pointing' | 'claiming'
  evidence: Extract<Evidence, { kind: 'locked-candidate' }>
} {
  return {
    technique: 'pointing',
    evidence: {
      kind: 'locked-candidate',
      source: 21,
      target: 10,
      cells: [28, 37],
      digit: 5,
    },
    targets: [
      { cell: { row: 0, col: 1 }, digit: 5 },
      { cell: { row: 1, col: 1 }, digit: 5 },
      { cell: { row: 2, col: 1 }, digit: 5 },
    ],
  }
}

function saveOf(game: GameState): SaveFileV1 {
  return createSaveFile(game.snapshot())
}

function text(save: unknown): string {
  return JSON.stringify(save)
}

function progress(save: unknown): SavedProgress {
  const parsed = parseSaveFile(text(save))
  if (parsed.kind !== 'valid') throw new Error(`Expected valid save`)
  return parsed.progress
}

async function load(save: unknown) {
  return GameState.prepareSavedGame(
    progress(save),
    new AbortController().signal,
  )
}

function notes(game: GameState, cell: number): number[] {
  return maskToDigits(unpackCell(game.snapshot().cells[cell]).notes)
}

describe('exporting a save file', () => {
  it('writes exactly the original, entries, sorted notes and accepted proofs', () => {
    const game = prepareExample(normal)
    game.toggleNote(c(0, 0), 9)
    game.toggleNote(c(0, 0), 2)
    game.toggleNote(c(0, 0), 5)
    game.setNumber(c(0, 6), 9)
    expect(game.applyElimination(pointing())).toBe(true)
    const save = saveOf(game)
    expect(Object.keys(save)).toEqual([
      'format',
      'version',
      'givens',
      'cells',
      'eliminations',
    ])
    expect(save.format).toBe('sudoku-save')
    expect(save.version).toBe(1)
    expect(save.givens[0]).toEqual([0, 0, 4, 6, 0, 8, 0, 1, 2])
    expect(save.cells[0]).toEqual([[2, 5, 9], [], 4, 6, [], 8, 9, 1, 2])
    expect(save.eliminations).toEqual([pointing()])
    expect(Object.isFrozen(save.eliminations[0])).toBe(false)

    const json = serializeSaveFile(save)
    expect(json).toContain('\n    [[2, 5, 9], [], 4, 6, [], 8, 9, 1, 2],\n')
    expect(json).toContain(
      '"evidence": {"kind": "locked-candidate", "source": 21, "target": 10, "cells": [28, 37], "digit": 5}',
    )
    expect(json).toContain('{"cell": {"row": 0, "col": 1}, "digit": 5},')
    expect(JSON.parse(json)).toEqual(save)
    // No answer, automatic candidates, history, settings or device data.
    const keys = new Set<string>()
    JSON.parse(json, function (key) {
      if (key && !/^\d+$/.test(key)) keys.add(key)
      return (this as Record<string, unknown>)[key]
    })
    expect([...keys].sort()).toEqual(
      [
        'cell',
        'cells',
        'col',
        'digit',
        'eliminations',
        'evidence',
        'format',
        'givens',
        'kind',
        'row',
        'source',
        'target',
        'targets',
        'technique',
        'version',
      ].sort(),
    )
  })

  it('round-trips through import with exact notes, verified proofs and empty history', async () => {
    const game = prepareExample(normal)
    game.setNumber(c(1, 0), 7)
    game.setNumber(c(1, 0), 6)
    game.toggleNote(c(4, 1), 2)
    game.toggleNote(c(4, 1), 6)
    game.setNumber(c(0, 6), 9)
    expect(game.applyElimination(pointing())).toBe(true)
    // Imported notes may contradict accepted eliminations; keep them exactly.
    game.toggleNote(c(1, 1), 5)
    game.toggleNote(c(1, 1), 3)
    const json = serializeSaveFile(saveOf(game))
    const parsed = parseSaveFile(json)
    expect(parsed.kind).toBe('valid')
    if (parsed.kind !== 'valid') return
    const result = await GameState.prepareSavedGame(
      parsed.progress,
      new AbortController().signal,
    )
    expect(result.eliminations).toBe('verified')
    expect(result.difficulty).toBe('normal')
    const restored = result.game
    expect(restored.historyCounts()).toEqual({ past: 0, future: 0 })
    expect(restored.snapshot()).toEqual(game.snapshot())
    expect(notes(restored, c(1, 1))).toEqual([3, 5])
    expect(restored.boardView().candidates[c(1, 1)] & digitMask(5)).toBe(0)
    expect(Object.isFrozen(restored.snapshot().eliminations[0].evidence)).toBe(
      true,
    )
    expect(serializeSaveFile(saveOf(restored))).toBe(json)
    expect(restored.undo()).toBe(false)
    expect(restored.wrongCells()).toEqual([])
  })
})

describe('parsing a save file', () => {
  const valid = () => saveOf(prepareExample(normal))

  it.each([
    ['syntax', '{"format": "sudoku-save",', 'syntax'],
    ['array', '[]', 'format'],
    ['format', text({ ...valid(), format: 'other' }), 'format'],
    ['version 2', text({ ...valid(), version: 2 }), 'version'],
    ['string version', text({ ...valid(), version: '1' }), 'version'],
    ['size', ' '.repeat(MAX_SAVE_BYTES + 1), 'too-large'],
  ])('rejects %s', (_name, input, problem) => {
    expect(parseSaveFile(input)).toEqual({ kind: 'error', problem })
  })

  const shapes: [string, (save: SaveFileV1) => unknown][] = [
    ['an extra answer key', (save) => ({ ...save, answer: save.givens })],
    [
      'missing eliminations',
      (save) => {
        const copy: Partial<SaveFileV1> = { ...save }
        delete copy.eliminations
        return copy
      },
    ],
    ['eight given rows', (save) => ({ ...save, givens: save.givens.slice(1) })],
    [
      'a short cell row',
      (save) => ({ ...save, cells: [[], ...save.cells.slice(1)] }),
    ],
    [
      'a given of 10',
      (save) => {
        save.givens[0][0] = 10
        return save
      },
    ],
    [
      'a fractional given',
      (save) => {
        save.givens[0][0] = 1.5
        return save
      },
    ],
    [
      'a string cell',
      (save) => {
        ;(save.cells[0] as unknown[])[0] = '5'
        return save
      },
    ],
    [
      'a cell of 0',
      (save) => {
        save.cells[0][0] = 0
        return save
      },
    ],
    [
      'duplicate notes',
      (save) => {
        save.cells[0][0] = [1, 1]
        return save
      },
    ],
    [
      'a note of 0',
      (save) => {
        save.cells[0][0] = [0]
        return save
      },
    ],
    [
      'a target row of 9',
      (save) => {
        const record = pointing()
        return {
          ...save,
          eliminations: [
            { ...record, targets: [{ cell: { row: 9, col: 0 }, digit: 5 }] },
          ],
        }
      },
    ],
    [
      'an evidence cell of 81',
      (save) => {
        const record = pointing()
        return {
          ...save,
          eliminations: [
            { ...record, evidence: { ...record.evidence, cells: [28, 81] } },
          ],
        }
      },
    ],
    [
      'mismatched evidence kind',
      (save) => {
        const record = pointing()
        return {
          ...save,
          eliminations: [
            { ...record, evidence: { ...record.evidence, kind: 'naked-pair' } },
          ],
        }
      },
    ],
    [
      'empty targets',
      (save) => ({
        ...save,
        eliminations: [{ ...pointing(), targets: [] }],
      }),
    ],
    ['a non-object record', (save) => ({ ...save, eliminations: [null] })],
  ]

  it.each(shapes)('rejects %s as a structural error', (_name, change) => {
    expect(parseSaveFile(text(change(valid())))).toEqual({
      kind: 'error',
      problem: 'structure',
    })
  })

  it.each([
    ['a different number', 9],
    ['notes', [1, 2]],
    ['an empty cell', []],
  ])('rejects a given cell holding %s', (_name, cell) => {
    const save = valid()
    save.cells[0][2] = cell
    expect(parseSaveFile(text(save))).toEqual({
      kind: 'error',
      problem: 'givens-mismatch',
    })
  })

  it('accepts player mistakes: duplicates, wrong entries and conflicting notes', async () => {
    const save = valid()
    save.cells[0][0] = 4 // duplicates the given 4 in row 1
    save.cells[0][1] = 9 // locally legal but wrong
    save.cells[1][0] = [4, 1, 7] // conflicting note, unsorted on input
    save.cells[1][1] = []
    const { game, eliminations, difficulty } = await load(save)
    expect(eliminations).toBe('verified')
    expect(difficulty).toBe('normal')
    expect(game.boardView().conflicts.length).toBeGreaterThan(0)
    expect(game.wrongCells()).toEqual([c(0, 0), c(0, 1)])
    expect(notes(game, c(1, 0))).toEqual([1, 4, 7])
    expect(game.boardView().conflictingNotes[c(1, 0)]).not.toBe(0)
    expect(game.historyCounts()).toEqual({ past: 0, future: 0 })
  })

  it('treats an unknown technique as unverifiable evidence, not a damaged file', () => {
    const save = {
      ...valid(),
      eliminations: [
        {
          technique: 'x-wing',
          evidence: { kind: 'fish' },
          targets: [{ cell: { row: 0, col: 0 }, digit: 1 }],
        },
      ],
    }
    expect(progress(save).eliminations).toBe('unsupported')
  })
})

describe('validating the original puzzle', () => {
  it.each([
    ['multiple', () => Array.from({ length: 9 }, () => Array(9).fill(0))],
    [
      'invalid',
      () => {
        const givens = valid().givens
        givens[0][0] = 4
        return givens
      },
    ],
  ])('rejects an original with %s solutions', async (status, givens) => {
    const save = valid()
    save.givens = givens()
    save.cells = save.givens.map((row) => row.map((n) => (n ? n : [])))
    await expect(load(save)).rejects.toEqual(
      new PuzzleValidationError(status as 'multiple' | 'invalid'),
    )
  })

  function valid() {
    return saveOf(prepareExample(normal))
  }

  it('recomputes difficulty, allowing unclassified', async () => {
    const givens = Array.from(
      '000000010002005308000342500000060000420800001010920000001007200007400600340200170',
      Number,
    )
    const save = createSaveFile({
      givens,
      cells: givens,
      eliminations: [],
    })
    expect((await load(save)).difficulty).toBe('unclassified')
  })
})

describe('re-proving elimination records', () => {
  /** A played state where the Pointing proof applies to the current board. */
  function played(): SaveFileV1 {
    const game = new GameState(exampleGivens(normal))
    game.setNumber(c(0, 6), 9)
    expect(game.applyElimination(pointing())).toBe(true)
    game.toggleNote(c(0, 1), 3)
    game.toggleNote(c(0, 1), 5)
    return saveOf(game)
  }

  it('accepts the current Pointing proof without deleting imported notes', async () => {
    const { game, eliminations } = await load(played())
    expect(eliminations).toBe('verified')
    expect(game.snapshot().eliminations).toEqual([pointing()])
    expect(notes(game, c(0, 1))).toEqual([3, 5])
    expect(game.boardView().candidates[c(0, 1)] & digitMask(5)).toBe(0)
    expect(game.historyCounts()).toEqual({ past: 0, future: 0 })
  })

  const failures: [string, (save: SaveFileV1) => void][] = [
    [
      'a target filled by a later addition',
      (save) => {
        save.cells[0][1] = 3
      },
    ],
    [
      'a partial target set',
      (save) => {
        save.eliminations[0] = {
          ...pointing(),
          targets: pointing().targets.slice(1),
        }
      },
    ],
    [
      'forged evidence',
      (save) => {
        save.eliminations[0] = {
          ...pointing(),
          evidence: { ...pointing().evidence, cells: [28, 46] },
        }
      },
    ],
    [
      'a repeated no-op record',
      (save) => {
        save.eliminations.push(pointing())
      },
    ],
    [
      'a wrong current number',
      (save) => {
        save.cells[0][4] = 3 // wrong entry: the board has no solution
      },
    ],
  ]

  it.each(failures)(
    'offers a full reset for %s, preserving numbers and notes',
    async (_name, change) => {
      const save = played()
      change(save)
      const { game, eliminations } = await load(save)
      expect(eliminations).toBe('reset')
      expect(game.snapshot().eliminations).toEqual([])
      const expected = parseSaveFile(text(save))
      if (expected.kind !== 'valid') throw new Error('Expected valid save')
      expect(game.snapshot().cells).toEqual(expected.progress.cells)
      expect(game.historyCounts()).toEqual({ past: 0, future: 0 })
    },
  )

  it('resets every record when a later record fails, instead of keeping a prefix', async () => {
    const save = played()
    save.eliminations.push({
      ...pointing(),
      technique: 'claiming',
    })
    const { game, eliminations } = await load(save)
    expect(eliminations).toBe('reset')
    expect(game.snapshot().eliminations).toEqual([])
    expect(notes(game, c(0, 1))).toEqual([3, 5])
  })
})

describe('import through the new game controller', () => {
  const file = (save: unknown) =>
    new Blob([typeof save === 'string' ? save : text(save)])

  async function withGame() {
    const controller = new NewGameController(async (example) =>
      prepareExample(example),
    )
    expect(await controller.request({ difficulty: 'easy', index: 0 })).toBe(
      'started',
    )
    const game = controller.current!.game
    game.toggleNote(c(0, 0), 4)
    game.setNumber(c(0, 1), 1)
    return { controller, game }
  }

  it('keeps the active game on errors and replaces it only on confirmation', async () => {
    const { controller, game } = await withGame()
    const before = game.snapshot()
    expect(await controller.requestSaveFile(file('nope'))).toBe('syntax')
    expect(
      await controller.requestSaveFile(file({ format: 'sudoku-save' })),
    ).toBe('version')
    expect(
      await controller.requestSaveFile(
        new Blob([new Uint8Array(MAX_SAVE_BYTES + 1)]),
      ),
    ).toBe('too-large')
    const bad = saveOf(prepareExample(normal))
    bad.givens[0][0] = 4
    bad.cells[0][0] = 4
    expect(await controller.requestSaveFile(file(bad))).toBe('invalid')
    expect(controller.current?.game).toBe(game)
    expect(game.snapshot()).toEqual(before)
    expect(game.historyCounts()).toEqual({ past: 2, future: 0 })

    expect(
      await controller.requestSaveFile(file(saveOf(prepareExample(normal)))),
    ).toBe('confirm')
    controller.cancel()
    expect(controller.confirm()).toBe(false)
    expect(controller.current?.game).toBe(game)
    expect(
      await controller.requestSaveFile(file(saveOf(prepareExample(normal)))),
    ).toBe('confirm')
    expect(controller.confirm()).toBe(true)
    expect(controller.current?.difficulty).toBe('normal')
    expect(controller.current?.example).toBeUndefined()
    expect(controller.current?.game.historyCounts()).toEqual({
      past: 0,
      future: 0,
    })
  })

  it('requires explicit recovery, then replacement confirmation, and can be declined', async () => {
    const { controller, game } = await withGame()
    const stale = saveOf(prepareExample(normal))
    stale.eliminations = [pointing()]
    stale.cells[0][6] = 9
    stale.cells[0][1] = 3 // fills a target cell: the proof is stale
    expect(await controller.requestSaveFile(file(stale))).toBe('recover')
    expect(await controller.requestSaveFile(file(stale))).toBe('ignored')
    expect(controller.confirm()).toBe(false)
    controller.cancel()
    expect(controller.acceptRecovery()).toBeUndefined()
    expect(controller.current?.game).toBe(game)

    expect(await controller.requestSaveFile(file(stale))).toBe('recover')
    expect(controller.acceptRecovery()).toBe('confirm')
    expect(controller.current?.game).toBe(game)
    expect(controller.confirm()).toBe(true)
    const imported = controller.current!.game
    expect(imported.snapshot().eliminations).toEqual([])
    expect(imported.boardView().values[c(0, 1)]).toBe(3)
  })

  it('starts directly when there is no active game, and ignores a cancelled late result', async () => {
    const controller = new NewGameController(async (example) =>
      prepareExample(example),
    )
    const cancelled = controller.requestSaveFile(
      file(saveOf(prepareExample(normal))),
    )
    controller.cancel()
    expect(await cancelled).toBe('cancelled')
    expect(controller.current).toBeUndefined()
    expect(
      await controller.requestSaveFile(file(saveOf(prepareExample(normal)))),
    ).toBe('started')
    expect(controller.current?.game.historyCounts()).toEqual({
      past: 0,
      future: 0,
    })
  })
})
