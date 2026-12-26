import { describe, expect, it, vi } from 'vitest'
import { AutoSave, type SaveState } from '../../../src/persistence/autosave'
import { MALFORMED_REVISION } from '../../../src/persistence/records'

function deferred() {
  let resolve!: () => void
  let reject!: (error: Error) => void
  const promise = new Promise<void>((success, failure) => {
    resolve = success
    reject = failure
  })
  return { promise, resolve, reject }
}

/** A fake store that holds each write until the test settles it. */
function harness() {
  const writes: {
    kind: 'game' | 'settings'
    record: object
    expected?: unknown
    done: ReturnType<typeof deferred>
    conflict?: boolean
  }[] = []
  const states: SaveState[] = []
  let game = 0
  let hasGame = true
  const storage = {
    writeGame: vi.fn(async (record: object, expected: unknown) => {
      const entry: (typeof writes)[number] = {
        kind: 'game',
        record,
        expected,
        done: deferred(),
      }
      writes.push(entry)
      await entry.done.promise
      return entry.conflict ? ('conflict' as const) : ('saved' as const)
    }),
    writeSettings: vi.fn(async (record: object) => {
      const entry = { kind: 'settings' as const, record, done: deferred() }
      writes.push(entry)
      await entry.done.promise
    }),
  }
  const autosave = new AutoSave({
    storage,
    encodeGame: (revision) => (hasGame ? { revision, game } : undefined),
    encodeSettings: () => ({ settings: true }),
    onState: (state) => states.push(state),
  })
  return {
    autosave,
    writes,
    states,
    storage,
    edit() {
      game++
      autosave.gameChanged()
    },
    clearGame() {
      hasGame = false
    },
  }
}

const tick = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('autosave sequencing', () => {
  it('writes nothing before loading finishes', async () => {
    const { autosave, writes } = harness()
    autosave.gameChanged()
    autosave.settingsChanged()
    await tick()
    expect(writes).toHaveLength(0)
    expect(await autosave.flush()).toBe(false)
  })

  it('serializes writes and coalesces changes into one write of the latest state', async () => {
    const { autosave, writes, edit, states } = harness()
    autosave.begin(undefined, false)
    edit()
    edit()
    expect(writes).toHaveLength(1)
    expect(writes[0]).toMatchObject({
      record: { revision: 1, game: 1 },
      expected: undefined,
    })
    edit()
    edit()
    const flushed = autosave.flush()
    writes[0].done.resolve()
    await tick()
    expect(writes).toHaveLength(2)
    expect(writes[1]).toMatchObject({
      record: { revision: 2, game: 4 },
      expected: 1,
    })
    writes[1].done.resolve()
    expect(await flushed).toBe(true)
    expect(writes).toHaveLength(2)
    expect(states).toEqual(['saving', 'saved'])
  })

  it('continues from the stored revision and writes settings independently', async () => {
    const { autosave, writes, edit } = harness()
    autosave.begin(41, false)
    autosave.settingsChanged()
    edit()
    expect(writes.map(({ kind }) => kind)).toEqual(['settings'])
    writes[0].done.resolve()
    await tick()
    expect(writes[1]).toMatchObject({ record: { revision: 42 }, expected: 41 })
    writes[1].done.resolve()
    expect(await autosave.flush()).toBe(true)
  })

  it('keeps an unreadable stored game until an explicit replacement', async () => {
    const { autosave, writes, edit } = harness()
    autosave.begin(MALFORMED_REVISION, true)
    edit()
    await tick()
    expect(writes).toHaveLength(0)
    expect(await autosave.flush()).toBe(true)
    autosave.gameReplaced()
    expect(writes[0]).toMatchObject({
      record: { revision: 1 },
      expected: MALFORMED_REVISION,
    })
    writes[0].done.resolve()
    expect(await autosave.flush()).toBe(true)
  })

  it('reports a failure, keeps the change pending, and retries on flush', async () => {
    const { autosave, writes, edit, states } = harness()
    autosave.begin(1, false)
    edit()
    expect(writes).toHaveLength(1)
    writes[0].done.reject(new Error('quota'))
    await tick()
    expect(states.at(-1)).toBe('failed')
    // No automatic retry loop after a failure.
    expect(writes).toHaveLength(1)
    // Flush retries once; it reports failure without claiming a save.
    const failed = autosave.flush()
    await tick()
    expect(writes[1]).toMatchObject({ record: { revision: 2 }, expected: 1 })
    writes[1].done.reject(new Error('quota'))
    expect(await failed).toBe(false)
    expect(states.at(-1)).toBe('failed')
    const retry = autosave.flush()
    await tick()
    expect(writes[2]).toMatchObject({ record: { revision: 2 }, expected: 1 })
    writes[2].done.resolve()
    expect(await retry).toBe(true)
    expect(states.at(-1)).toBe('saved')
  })

  it('picks up a change made just as a write finishes', async () => {
    const { autosave, writes, edit } = harness()
    autosave.begin(undefined, false)
    edit()
    writes[0].done.resolve()
    // Let the loop see nothing pending, then change before it settles.
    await Promise.resolve()
    await Promise.resolve()
    edit()
    await tick()
    expect(writes).toHaveLength(2)
    expect(writes[1]).toMatchObject({ record: { revision: 2, game: 2 } })
    writes[1].done.resolve()
    expect(await autosave.flush()).toBe(true)
  })

  it('stops saving the game after a revision conflict', async () => {
    const { autosave, writes, edit, states, storage } = harness()
    autosave.begin(3, false)
    edit()
    writes[0].conflict = true
    writes[0].done.resolve()
    expect(await autosave.flush()).toBe(false)
    expect(autosave.conflict).toBe(true)
    expect(states.at(-1)).toBe('conflict')
    edit()
    autosave.settingsChanged()
    await tick()
    expect(storage.writeGame).toHaveBeenCalledTimes(1)
    expect(writes.at(-1)?.kind).toBe('settings')
    writes.at(-1)?.done.resolve()
    expect(await autosave.flush()).toBe(false)
    expect(states.at(-1)).toBe('conflict')
  })

  it('restarts at 1 after the largest safe revision', async () => {
    const { autosave, writes, edit } = harness()
    autosave.begin(Number.MAX_SAFE_INTEGER, false)
    edit()
    expect(writes[0]).toMatchObject({
      record: { revision: 1 },
      expected: Number.MAX_SAFE_INTEGER,
    })
    writes[0].done.resolve()
    expect(await autosave.flush()).toBe(true)
    edit()
    expect(writes[1]).toMatchObject({ record: { revision: 2 }, expected: 1 })
    writes[1].done.resolve()
    expect(await autosave.flush()).toBe(true)
  })

  it('skips the game write when there is no active game', async () => {
    const { autosave, writes, clearGame } = harness()
    clearGame()
    autosave.begin(undefined, false)
    autosave.gameChanged()
    expect(await autosave.flush()).toBe(true)
    expect(writes).toHaveLength(0)
  })
})
