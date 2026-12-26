import type { Board } from '../domain/board'
import type { Difficulty } from '../solver/evaluation'
import type { ExampleSelection } from './examples'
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
type PrepareCustom = typeof GameState.prepareCustomPuzzle

/** Owns the current game and stages a validated replacement until confirmation. */
export class NewGameController {
  #current: ActiveGame | undefined
  #request: AbortController | undefined
  #replacement: ActiveGame | undefined
  readonly #prepare: PrepareGame
  readonly #prepareCustom: PrepareCustom

  constructor(
    prepare: PrepareGame,
    prepareCustom: PrepareCustom = GameState.prepareCustomPuzzle,
  ) {
    this.#prepare = prepare
    this.#prepareCustom = prepareCustom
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

  async #stage(
    prepare: (signal: AbortSignal) => Promise<ActiveGame>,
  ): Promise<PreparationResult> {
    if (this.#request || this.#replacement) return 'ignored'
    const request = new AbortController()
    this.#request = request
    try {
      const next = await prepare(request.signal)
      if (this.#request !== request) return 'cancelled'
      if (this.#current) {
        this.#replacement = next
        return 'confirm'
      }
      this.#current = next
      return 'started'
    } catch (error) {
      if (this.#request !== request) return 'cancelled'
      return error instanceof PuzzleValidationError ? error.status : 'failed'
    } finally {
      if (this.#request === request) this.#request = undefined
    }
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
  }
}
