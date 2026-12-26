import type { DeviceStorage } from './idb'
import { nextRevision, type StoredRevision } from './records'

/**
 * - saving: a write is in progress
 * - saved: everything known has been committed
 * - failed: the last write failed; changes stay in memory and are retried
 * - conflict: another tab saved a newer game; this tab stops saving its game
 */
export type SaveState = 'saving' | 'saved' | 'failed' | 'conflict'

export interface AutoSaveOptions {
  readonly storage: Pick<DeviceStorage, 'writeGame' | 'writeSettings'>
  /** The latest game record for `revision`, or undefined when there is none. */
  readonly encodeGame: (revision: number) => object | undefined
  readonly encodeSettings: () => object
  readonly onState: (state: SaveState) => void
}

/**
 * Serializes and coalesces device writes: at most one write runs at a time,
 * and each write encodes the latest state. Nothing is written before `begin`.
 */
export class AutoSave {
  readonly #options: AutoSaveOptions
  #ready = false
  /** Stored revision this tab last read or wrote; checked on every write. */
  #expected: StoredRevision
  /** An unreadable stored game is kept until an explicit replacement. */
  #locked = true
  #conflict = false
  #gameDirty = false
  #settingsDirty = false
  #running: Promise<void> | undefined

  constructor(options: AutoSaveOptions) {
    this.#options = options
  }

  /** Start writing after loading: `locked` protects an unreadable stored game. */
  begin(expected: StoredRevision, locked: boolean): void {
    this.#ready = true
    this.#expected = expected
    this.#locked = locked
    if (locked) this.#gameDirty = false
    if (this.#pending()) void this.#kick()
  }

  /** An effective edit, undo, redo or Apply on the active game. */
  gameChanged(): void {
    if (this.#locked) return
    this.#gameDirty = true
    void this.#kick()
  }

  /** A confirmed new game or import may replace an unreadable stored game. */
  gameReplaced(): void {
    this.#locked = false
    this.#gameDirty = true
    void this.#kick()
  }

  settingsChanged(): void {
    this.#settingsDirty = true
    void this.#kick()
  }

  get conflict(): boolean {
    return this.#conflict
  }

  /** Write anything pending (retrying a failure); true when all is committed. */
  async flush(): Promise<boolean> {
    await this.#settle()
    if (this.#writable()) {
      void this.#kick()
      await this.#settle()
    }
    return this.#ready && !this.#pending()
  }

  #pending(): boolean {
    return this.#settingsDirty || this.#gameDirty
  }

  /** Pending work that a write could commit (a conflicted game cannot). */
  #writable(): boolean {
    return this.#settingsDirty || (this.#gameDirty && !this.#conflict)
  }

  async #settle(): Promise<void> {
    while (this.#running) await this.#running
  }

  #kick(): Promise<void> {
    if (!this.#ready) return Promise.resolve()
    this.#running ??= this.#run().then((completed) => {
      this.#running = undefined
      // A change may arrive after the last check but before this point.
      // After a failure, wait for the next change or an explicit flush.
      if (completed && this.#writable()) void this.#kick()
    })
    return this.#running
  }

  /** Returns false when it stopped on a failure. */
  async #run(): Promise<boolean> {
    const { storage, encodeGame, encodeSettings, onState } = this.#options
    onState('saving')
    try {
      for (;;) {
        if (this.#settingsDirty) {
          this.#settingsDirty = false
          try {
            await storage.writeSettings(encodeSettings())
          } catch (error) {
            this.#settingsDirty = true
            throw error
          }
        } else if (this.#gameDirty && !this.#conflict) {
          this.#gameDirty = false
          const expected = this.#expected
          const revision = nextRevision(expected)
          let result: 'saved' | 'conflict' | undefined
          try {
            const record = encodeGame(revision)
            if (record) result = await storage.writeGame(record, expected)
          } catch (error) {
            this.#gameDirty = true
            throw error
          }
          if (result === 'conflict') {
            this.#gameDirty = true
            this.#conflict = true
          } else if (result === 'saved') this.#expected = revision
        } else break
      }
    } catch {
      onState('failed')
      return false
    }
    onState(this.#conflict ? 'conflict' : 'saved')
    return true
  }
}
