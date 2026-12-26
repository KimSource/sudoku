import { describe, expect, it, vi } from 'vitest'
import {
  prepareExample,
  type ExampleSelection,
} from '../../../src/game/examples'
import { NewGameController } from '../../../src/game/new-game'
import type { GameState } from '../../../src/game/state'

const normal: ExampleSelection = { difficulty: 'normal', index: 0 }
const hard: ExampleSelection = { difficulty: 'hard', index: 0 }

function deferred() {
  let resolve!: (game: GameState) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<GameState>((success, failure) => {
    resolve = success
    reject = failure
  })
  return { promise, resolve, reject }
}

describe('new game controller', () => {
  it('waits for a verified game and ignores a duplicate request while preparing', async () => {
    const next = deferred()
    const prepare = vi.fn(() => next.promise)
    const controller = new NewGameController(prepare)
    expect(controller.current).toBeUndefined()
    const request = controller.request(normal)
    expect(controller.current).toBeUndefined()
    expect(controller.confirm()).toBe(false)
    expect(await controller.request(hard)).toBe('ignored')
    expect(prepare).toHaveBeenCalledTimes(1)
    next.resolve(prepareExample(normal))
    expect(await request).toBe('started')
    expect(controller.current?.example).toEqual(normal)
  })

  it('ignores a late result from a cancelled request even after another request starts', async () => {
    const first = deferred()
    const second = deferred()
    const prepare =
      vi.fn<
        (example: ExampleSelection, signal: AbortSignal) => Promise<GameState>
      >()
    prepare
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)
    const controller = new NewGameController(prepare)
    const cancelled = controller.request(normal)
    controller.cancel()
    expect(prepare.mock.calls[0][1].aborted).toBe(true)
    const active = controller.request(hard)
    first.resolve(prepareExample(normal))
    expect(await cancelled).toBe('cancelled')
    expect(controller.current).toBeUndefined()
    second.resolve(prepareExample(hard))
    expect(await active).toBe('started')
    expect(controller.current?.example).toEqual(hard)
  })

  it('preserves progress on a failure or cancellation and swaps only on confirmation', async () => {
    const failed = deferred()
    const first = prepareExample(normal)
    const prepare = vi
      .fn(async (selection: ExampleSelection) => prepareExample(selection))
      .mockResolvedValueOnce(first)
      .mockReturnValueOnce(failed.promise)
    const controller = new NewGameController(prepare)
    expect(await controller.request(normal)).toBe('started')
    first.toggleNote(1, 5)
    first.setNumber(0, 5)
    first.undo()
    const board = first.snapshot()
    const history = first.historyCounts()

    const failure = controller.request(hard)
    failed.reject(new Error('Example failed validation'))
    expect(await failure).toBe('failed')
    expect(controller.confirm()).toBe(false)
    expect(controller.current?.game).toBe(first)

    expect(await controller.request(hard)).toBe('confirm')
    expect(await controller.request(normal)).toBe('ignored')
    controller.cancel()
    expect(controller.confirm()).toBe(false)
    expect(controller.current?.game).toBe(first)
    expect(first.snapshot()).toEqual(board)
    expect(first.historyCounts()).toEqual(history)

    expect(await controller.request(hard)).toBe('confirm')
    expect(controller.current?.game).toBe(first)
    expect(controller.confirm()).toBe(true)
    expect(controller.current?.example).toEqual(hard)
    expect(controller.current?.game.historyCounts()).toEqual({
      past: 0,
      future: 0,
    })
    expect(controller.confirm()).toBe(false)
  })
})
