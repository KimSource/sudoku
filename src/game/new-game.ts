import type { ExampleSelection } from './examples'
import type { GameState } from './state'

export interface ActiveGame {
  readonly game: GameState
  readonly example: ExampleSelection
}

type PrepareGame = (
  example: ExampleSelection,
  signal: AbortSignal,
) => Promise<GameState>
type PreparationResult =
  'started' | 'confirm' | 'failed' | 'cancelled' | 'ignored'

/** Owns the current game and stages a validated replacement until confirmation. */
export class NewGameController {
  #current: ActiveGame | undefined
  #request: AbortController | undefined
  #replacement: ActiveGame | undefined
  readonly #prepare: PrepareGame

  constructor(prepare: PrepareGame) {
    this.#prepare = prepare
  }

  get current(): ActiveGame | undefined {
    return this.#current
  }

  async request(selection: ExampleSelection): Promise<PreparationResult> {
    if (this.#request || this.#replacement) return 'ignored'
    const request = new AbortController()
    const example = { ...selection }
    this.#request = request
    try {
      const game = await this.#prepare(example, request.signal)
      if (this.#request !== request) return 'cancelled'
      const next = { game, example }
      if (this.#current) {
        this.#replacement = next
        return 'confirm'
      }
      this.#current = next
      return 'started'
    } catch {
      return this.#request === request ? 'failed' : 'cancelled'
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
