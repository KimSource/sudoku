import type { TechniqueId } from '../domain/solver-types'
import type { SaveFileProblem } from '../game/save-file'
import type {
  AssistOption,
  AssistPreset,
  CoordinateNotation,
  Theme,
} from '../settings/state'
import type { Difficulty } from '../solver/evaluation'
import type { Locale } from './locales'

/**
 * The shape every locale catalog implements. Formatters receive structured
 * values (numbers, coordinates and lists already formatted for the locale)
 * and return complete sentences; the solver never produces prose.
 */
export interface Messages {
  readonly title: string
  readonly board: string
  readonly instructions: string
  readonly keypad: string
  readonly mode: string
  readonly number: string
  readonly memo: string
  readonly erase: string
  readonly undo: string
  readonly redo: string
  readonly more: string
  readonly exportJson: string
  readonly close: string
  readonly newGame: {
    readonly title: string
    readonly cancel: string
    readonly noPuzzle: string
    readonly difficulty: string
    readonly difficulties: Readonly<Record<Difficulty, string>>
    readonly example: string
    readonly exampleName: (number: number) => string
    readonly start: string
    readonly preparing: string
    readonly validating: string
    readonly failure: string
    readonly validationFailure: string
    readonly direct: string
    readonly paste: string
    readonly back: string
    readonly validate: string
    readonly editorGrid: string
    readonly editorInstruction: string
    readonly pasteInput: string
    readonly pasteInstruction: string
    readonly invalidCharacter: string
    readonly invalidLength: (count: number) => string
    readonly invalid: string
    readonly noSolution: string
    readonly multiple: string
    readonly importSave: string
    readonly importInstruction: string
    readonly saveFile: string
    readonly importFile: string
    readonly checkingFile: string
    readonly chooseFile: string
    readonly saveProblems: Readonly<Record<SaveFileProblem, string>>
    readonly importInvalid: string
    readonly importNoSolution: string
    readonly importMultiple: string
    readonly importFailure: string
    readonly recover: string
    readonly recoverQuestion: string
    readonly resetRecords: string
    readonly confirm: string
    readonly replace: string
    readonly complete: string
  }
  readonly settings: {
    readonly title: string
    readonly general: string
    readonly assist: string
    readonly language: string
    /** Each language's own name (autonym), identical in every catalog. */
    readonly languages: Readonly<Record<Locale, string>>
    readonly coordinateNotation: string
    readonly notation: Readonly<Record<CoordinateNotation, string>>
    readonly showCoordinates: string
    readonly theme: string
    readonly themes: Readonly<Record<Theme, string>>
    readonly preset: string
    readonly presets: Readonly<Record<AssistPreset | 'custom', string>>
    readonly options: Readonly<Record<AssistOption, string>>
  }
  readonly shortcuts: {
    readonly title: string
    /** [keys, action] pairs in the order shown in help. */
    readonly bindings: readonly (readonly [string, string])[]
  }
  readonly cell: {
    /** Natural cell name used in accessible labels (1-based). */
    readonly coordinate: (row: number, column: number) => string
    readonly at: (coordinate: string, content: string) => string
    readonly given: (digit: number) => string
    readonly number: (digit: number) => string
    readonly notes: (digits: readonly number[]) => string
    readonly empty: string
    readonly automatic: (digits: string) => string
    readonly conflictingNotes: (digits: string) => string
    readonly duplicate: string
    readonly answerMismatch: string
    readonly withDetails: (
      content: string,
      details: readonly string[],
    ) => string
  }
  readonly hint: {
    readonly title: string
    readonly next: string
    readonly apply: string
    readonly directPlay: string
    readonly directPlayDescription: string
    readonly close: string
    readonly technique: Readonly<Record<TechniqueId, string>>
    /** Natural cell name used in hint sentences (1-based). */
    readonly coordinate: (row: number, column: number) => string
    /** `label` is "4" (natural) or "4"/"B" (Excel); R1C1 units are not wrapped. */
    readonly row: (label: string) => string
    readonly column: (label: string) => string
    readonly block: (number: number) => string
    readonly look: (units: string) => string
    readonly evidence: (digits: string, cells: string) => string
    readonly fullHouse: (unit: string, cell: string, digit: number) => string
    readonly hiddenSingle: (unit: string, cell: string, digit: number) => string
    readonly nakedSingle: (cell: string, digit: number) => string
    readonly lockedCandidate: (
      source: string,
      target: string,
      digit: number,
    ) => string
    readonly nakedPair: (unit: string, cells: string, digits: string) => string
    readonly place: (digit: number, cell: string) => string
    readonly remove: (digit: number, cells: string) => string
    readonly evidenceCandidate: (digits: string) => string
    readonly placeCandidate: (digits: string) => string
    readonly removeCandidate: (digits: string) => string
    readonly readyToApply: string
    readonly conflict: (unit: string, digit: number, cells: string) => string
    readonly emptyCandidate: (cell: string) => string
    readonly missingDigit: (unit: string, digit: number) => string
    readonly noSolution: string
    readonly complete: string
    readonly unsupported: string
    readonly stale: string
  }
  readonly storage: {
    readonly loading: string
    readonly unavailable: string
    readonly restoreFailed: string
    readonly settingsFailed: string
    readonly failed: string
    readonly conflict: string
  }
  readonly update: {
    readonly check: string
    readonly prompt: string
    readonly available: string
    readonly apply: string
    readonly later: string
    readonly ready: string
    readonly offlineUnavailable: string
    readonly offlineReady: string
    readonly checking: string
    readonly noUpdate: string
    readonly checkFailed: string
    readonly postponed: string
    readonly applying: string
    readonly saving: string
    readonly saveFailed: string
  }
}

/** Picks a string from the current catalog; re-evaluated on locale change. */
export type Pick = (messages: Messages) => string
