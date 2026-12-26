import type { Board } from '../domain/board'
import type { Difficulty } from '../solver/evaluation'
import type { ExampleSelection } from './examples'
import {
  MAX_SAVE_BYTES,
  parseSaveFile,
  type SaveFileProblem,
} from './save-file'
import { GameState, PuzzleValidationError } from './state'

export interface ActiveGame {
  readonly game: GameState
  readonly difficulty: Difficulty
  readonly example?: ExampleSelection
}

type PrepareGame = (
  example: ExampleSelection,
  signal: AbortSignal,
) => Promise<GameState>
export type PreparationResult =
  | 'started'
  | 'confirm'
  | 'failed'
  | 'cancelled'
  | 'ignored'
  | PuzzleValidationError['status']
  | SaveFileProblem
  /** The original and entries are valid, but saved proofs need a reset. */
  | 'recover'
type PrepareCustom = typeof GameState.prepareCustomPuzzle
type PrepareSaved = typeof GameState.prepareSavedGame

class SaveFileError extends Error {
  constructor(readonly problem: SaveFileProblem) {
    super(`Invalid save file: ${problem}`)
  }
}

/** Owns the current game and stages a validated replacement until confirmation. */
export class NewGameController {
  #current: ActiveGame | undefined
  #request: AbortController | undefined
  #replacement: ActiveGame | undefined
  #recovery: ActiveGame | undefined
  readonly #prepare: PrepareGame
  readonly #prepareCustom: PrepareCustom
  readonly #prepareSaved: PrepareSaved

  constructor(
    prepare: PrepareGame,
    prepareCustom: PrepareCustom = GameState.prepareCustomPuzzle,
    prepareSaved: PrepareSaved = GameState.prepareSavedGame,
  ) {
    this.#prepare = prepare
    this.#prepareCustom = prepareCustom
    this.#prepareSaved = prepareSaved
  }

  get current(): ActiveGame | undefined {
    return this.#current
  }

  request(selection: ExampleSelection): Promise<PreparationResult> {
    const example = { ...selection }
    return this.#stage(async (signal) => ({
      game: await this.#prepare(example, signal),
      difficulty: example.difficulty,
      example,
    }))
  }

  requestCustom(givens: Board): Promise<PreparationResult> {
    return this.#stage((signal) => this.#prepareCustom(givens.slice(), signal))
  }

  /** Read only the chosen local file; nothing replaces the game until confirmed. */
  requestSaveFile(file: Blob): Promise<PreparationResult> {
    return this.#stage(async (signal) => {
      if (file.size > MAX_SAVE_BYTES) throw new SaveFileError('too-large')
      const text = await file.text()
      signal.throwIfAborted()
      const parsed = parseSaveFile(text)
      if (parsed.kind === 'error') throw new SaveFileError(parsed.problem)
      const { game, difficulty, eliminations } = await this.#prepareSaved(
        parsed.progress,
        signal,
      )
      return { game, difficulty, recover: eliminations === 'reset' }
    })
  }

  async #stage(
    prepare: (
      signal: AbortSignal,
    ) => Promise<ActiveGame & { recover?: boolean }>,
  ): Promise<PreparationResult> {
    if (this.#request || this.#replacement || this.#recovery) return 'ignored'
    const request = new AbortController()
    this.#request = request
    try {
      const { recover, ...next } = await prepare(request.signal)
      if (this.#request !== request) return 'cancelled'
      if (recover) {
        this.#recovery = next
        return 'recover'
      }
      return this.#offer(next)
    } catch (error) {
      if (this.#request !== request) return 'cancelled'
      if (error instanceof SaveFileError) return error.problem
      return error instanceof PuzzleValidationError ? error.status : 'failed'
    } finally {
      if (this.#request === request) this.#request = undefined
    }
  }

  #offer(next: ActiveGame): 'started' | 'confirm' {
    if (this.#current) {
      this.#replacement = next
      return 'confirm'
    }
    this.#current = next
    return 'started'
  }

  /** Restore a validated device-local game at startup, before any other game. */
  adopt(active: ActiveGame): boolean {
    if (this.#current || this.#request || this.#replacement || this.#recovery)
      return false
    this.#current = active
    return true
  }

  /** Accept the import with every saved elimination record reset. */
  acceptRecovery(): 'started' | 'confirm' | undefined {
    const next = this.#recovery
    if (!next) return undefined
    this.#recovery = undefined
    return this.#offer(next)
  }

  confirm(): boolean {
    if (!this.#replacement) return false
    this.#current = this.#replacement
    this.#replacement = undefined
    return true
  }

  cancel(): void {
    this.#request?.abort()
    this.#request = undefined
    this.#replacement = undefined
    this.#recovery = undefined
  }
}
