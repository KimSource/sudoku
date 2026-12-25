import type { CellId, Digit, UnitId, Board } from './board'

/** The only board data made available to logical strategies. */
export interface SolverView {
  readonly values: Board
  readonly candidates: Uint16Array
}

export type TechniqueId =
  | 'full-house'
  | 'hidden-single'
  | 'naked-single'
  | 'pointing'
  | 'claiming'
  | 'naked-pair'

export type Evidence =
  | {
      readonly kind: 'full-house'
      readonly unit: UnitId
      readonly cell: CellId
      readonly digit: Digit
    }
  | {
      readonly kind: 'hidden-single'
      readonly unit: UnitId
      readonly cell: CellId
      readonly digit: Digit
    }
  | {
      readonly kind: 'naked-single'
      readonly cell: CellId
      readonly digit: Digit
    }
  | {
      readonly kind: 'locked-candidate'
      readonly source: UnitId
      readonly target: UnitId
      readonly cells: readonly CellId[]
      readonly digit: Digit
    }
  | {
      readonly kind: 'naked-pair'
      readonly unit: UnitId
      readonly cells: readonly [CellId, CellId]
      readonly digits: readonly [Digit, Digit]
    }

export type Effect =
  | { readonly kind: 'place'; readonly cell: CellId; readonly digit: Digit }
  | { readonly kind: 'eliminate'; readonly cell: CellId; readonly digit: Digit }

export interface Step {
  readonly technique: TechniqueId
  readonly evidence: Evidence
  readonly effects: readonly Effect[]
}

export interface CellPosition {
  readonly row: number
  readonly col: number
}

export interface EliminationTarget {
  readonly cell: CellPosition
  readonly digit: Digit
}

export type Elimination = {
  readonly targets: readonly EliminationTarget[]
} & (
  | {
      readonly technique: 'pointing' | 'claiming'
      readonly evidence: Extract<Evidence, { kind: 'locked-candidate' }>
    }
  | {
      readonly technique: 'naked-pair'
      readonly evidence: Extract<Evidence, { kind: 'naked-pair' }>
    }
)

/** Implemented by the logical solver in the next stage, not by the UI or save data. */
export type EliminationVerifier = (
  view: SolverView,
  elimination: Elimination,
) => boolean
