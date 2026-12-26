import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createBoard } from '../../../src/domain/board'
import {
  exampleGivens as localGivens,
  prepareExample,
} from '../../../src/game/examples'
import { NewGameController } from '../../../src/game/new-game'
import { GameState } from '../../../src/game/state'

class TestWorker {
  static instances: TestWorker[] = []
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null
  postMessage = vi.fn()
  terminate = vi.fn()

  constructor() {
    TestWorker.instances.push(this)
  }

  respond(data: unknown): void {
    this.onmessage?.(new MessageEvent('message', { data }))
  }
}

const normal = { difficulty: 'normal', index: 0 } as const
const givens = () => localGivens(normal)
const answer = () =>
  createBoard(
    Array.from(
      '534678912672195348198342567859761423426853791713924856961537284287419635345286179',
      Number,
    ),
  )

beforeEach(() => {
  TestWorker.instances = []
  vi.stubGlobal('Worker', TestWorker)
})
afterEach(() => vi.unstubAllGlobals())

describe('custom worker preparation', () => {
  it('ignores an answer supplied outside the trusted worker path', () => {
    const forged = {
      token: Symbol('checked in local worker'),
      solution: answer(),
    }
    expect(() => Reflect.construct(GameState, [createBoard(), forged])).toThrow(
      /multiple/,
    )
    expect(TestWorker.instances).toHaveLength(0)
  })

  it('keeps the worker answer private and copies the givens and validated completion', async () => {
    const original = givens()
    const result = GameState.prepareCustomPuzzle(
      original,
      new AbortController().signal,
    )
    const worker = TestWorker.instances[0]
    expect(worker.postMessage).toHaveBeenCalledExactlyOnceWith(givens())
    original[0] = 9
    const solution = answer()
    worker.respond({ status: 'unique', solution, difficulty: 'normal' })
    const { game, difficulty } = await result
    solution[0] = 9
    expect(difficulty).toBe('normal')
    expect(game.snapshot().givens).toEqual(givens())
    expect(Object.keys(game.snapshot()).sort()).toEqual([
      'cells',
      'eliminations',
      'givens',
    ])
    expect(game.historyCounts()).toEqual({ past: 0, future: 0 })
    const ready = game.hintReadiness()
    if (ready.kind !== 'ready') throw new Error('Expected solver view')
    expect(Object.keys(ready.view).sort()).toEqual(['candidates', 'values'])
    game.setNumber(0, 9)
    expect(game.wrongCells()).toEqual([0])
    expect(worker.terminate).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['shape', () => new Uint8Array(80)],
    ['completion', () => givens()],
    ['agreement', () => answer().map((digit) => (digit % 9) + 1)],
  ])('rejects an answer with invalid %s', async (_name, badAnswer) => {
    const result = GameState.prepareCustomPuzzle(
      givens(),
      new AbortController().signal,
    )
    TestWorker.instances[0].respond({
      status: 'unique',
      solution: badAnswer(),
      difficulty: 'normal',
    })
    await expect(result).rejects.toThrow()
    expect(TestWorker.instances[0].terminate).toHaveBeenCalledTimes(1)
  })

  it.each(['invalid', 'no-solution', 'multiple'] as const)(
    'reports %s without replacing an existing game',
    async (status) => {
      const controller = new NewGameController(async (example) =>
        prepareExample(example),
      )
      await controller.request(normal)
      const previous = controller.current
      const result = controller.requestCustom(givens())
      TestWorker.instances[0].respond({ status })
      expect(await result).toBe(status)
      expect(controller.current).toBe(previous)
      expect(controller.confirm()).toBe(false)
    },
  )

  it('terminates on cancellation and discards a late success while the next request is running', async () => {
    const controller = new NewGameController(async (example) =>
      prepareExample(example),
    )
    const cancelled = controller.requestCustom(givens())
    const stale = TestWorker.instances[0]
    controller.cancel()
    expect(stale.terminate).toHaveBeenCalledTimes(1)
    const current = controller.requestCustom(givens())
    stale.respond({
      status: 'unique',
      solution: answer(),
      difficulty: 'normal',
    })
    expect(await cancelled).toBe('cancelled')
    expect(controller.current).toBeUndefined()
    TestWorker.instances[1].respond({
      status: 'unique',
      solution: answer(),
      difficulty: 'unclassified',
    })
    expect(await current).toBe('started')
    expect(controller.current?.difficulty).toBe('unclassified')
    expect(TestWorker.instances[1].terminate).toHaveBeenCalledTimes(1)
  })
})
