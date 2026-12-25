import { blockOf, type CellId, type Digit, type UnitId } from '../domain/board'
import type {
  Effect,
  Evidence,
  SolverView,
  Step,
  TechniqueId,
} from '../domain/solver-types'
import { findNextStep, stepToElimination, verifyStep } from '../solver/engine'
import type { GameState, HintReadiness } from './state'

export type HintStage = 1 | 2 | 3 | 4 | 5

interface TechniqueDisclosure {
  readonly technique: TechniqueId
}

interface AreaDisclosure extends TechniqueDisclosure {
  readonly units: readonly UnitId[]
}

interface EvidenceDisclosure extends AreaDisclosure {
  readonly cells: readonly CellId[]
  readonly digits: readonly Digit[]
}

interface ReasonDisclosure extends EvidenceDisclosure {
  readonly reason: Evidence
  readonly effects: readonly Effect[]
}

export type HintDisclosure =
  | (TechniqueDisclosure & { readonly stage: 1 })
  | (AreaDisclosure & { readonly stage: 2 })
  | (EvidenceDisclosure & { readonly stage: 3 })
  | (ReasonDisclosure & { readonly stage: 4; readonly canApply: false })
  | (ReasonDisclosure & { readonly stage: 5; readonly canApply: true })

export type HintRequest =
  | Exclude<HintReadiness, { kind: 'ready' }>
  | { kind: 'unsupported' }
  | { kind: 'hint'; session: HintSession }

export type HintApplyResult = 'applied' | 'not-revealed' | 'stale'

function clueArea(evidence: Evidence): readonly UnitId[] {
  switch (evidence.kind) {
    case 'naked-single':
      return [18 + blockOf(evidence.cell)]
    case 'locked-candidate':
      return [evidence.source, evidence.target]
    default:
      return [evidence.unit]
  }
}

function clueEvidence(evidence: Evidence): {
  cells: readonly CellId[]
  digits: readonly Digit[]
} {
  switch (evidence.kind) {
    case 'locked-candidate':
      return { cells: [...evidence.cells], digits: [evidence.digit] }
    case 'naked-pair':
      return { cells: [...evidence.cells], digits: [...evidence.digits] }
    default:
      return { cells: [evidence.cell], digits: [evidence.digit] }
  }
}

function sameView(left: SolverView, right: SolverView): boolean {
  return (
    left.values.every((value, cell) => value === right.values[cell]) &&
    left.candidates.every((mask, cell) => mask === right.candidates[cell])
  )
}

/** A preview discloses one level at a time; only an explicit Apply changes game state. */
export class HintSession {
  readonly #game: GameState
  readonly #step: Step
  readonly #source: SolverView
  #stage: HintStage = 1
  #closed = false

  private constructor(game: GameState, step: Step, source: SolverView) {
    this.#game = game
    this.#step = structuredClone(step)
    this.#source = {
      values: source.values.slice(),
      candidates: source.candidates.slice(),
    }
  }

  static open(game: GameState): HintRequest {
    const ready = game.hintReadiness()
    if (ready.kind !== 'ready') return ready
    const step = findNextStep(ready.view)
    return step
      ? { kind: 'hint', session: new HintSession(game, step, ready.view) }
      : { kind: 'unsupported' }
  }

  #currentView(): SolverView | undefined {
    if (this.#closed) return undefined
    const ready = this.#game.hintReadiness()
    if (ready.kind !== 'ready' || !sameView(this.#source, ready.view)) {
      this.#closed = true
      return undefined
    }
    return ready.view
  }

  /** Undefined means stale or closed. Returned proof/highlights are detached copies. */
  current(): HintDisclosure | undefined {
    if (!this.#currentView()) return undefined
    const technique = this.#step.technique
    const evidence = this.#step.evidence
    if (this.#stage === 1) return { stage: 1, technique }
    const units = clueArea(evidence)
    if (this.#stage === 2) return { stage: 2, technique, units }
    const clues = { technique, units, ...clueEvidence(evidence) }
    if (this.#stage === 3) return { stage: 3, ...clues }
    const explanation = {
      ...clues,
      reason: structuredClone(evidence),
      effects: structuredClone(this.#step.effects),
    }
    if (this.#stage === 4) return { stage: 4, ...explanation, canApply: false }
    return { stage: 5, ...explanation, canApply: true }
  }

  /** Repeated H/Next stops at the final reveal; it never applies automatically. */
  advance(): HintDisclosure | undefined {
    if (!this.#currentView()) return undefined
    if (this.#stage < 5) this.#stage = (this.#stage + 1) as HintStage
    return this.current()
  }

  close(): void {
    this.#closed = true
  }

  apply(autoCleanConflictingNotes = false): HintApplyResult {
    const view = this.#currentView()
    if (!view) return 'stale'
    if (this.#stage !== 5) return 'not-revealed'
    if (!verifyStep(view, this.#step)) {
      this.close()
      return 'stale'
    }
    const [first] = this.#step.effects
    const record = stepToElimination(this.#step)
    const applied = record
      ? this.#game.applyElimination(record)
      : this.#step.effects.length === 1 &&
        first?.kind === 'place' &&
        this.#game.setNumber(first.cell, first.digit, autoCleanConflictingNotes)
    this.close()
    return applied ? 'applied' : 'stale'
  }
}

export const requestHint = (game: GameState): HintRequest =>
  HintSession.open(game)
