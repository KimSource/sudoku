import {
  EXAMPLE_DIFFICULTIES,
  exampleCount,
  exampleGivens,
  type ExampleSelection,
} from '../game/examples'
import { parseHistoryRecord, type HistoryRecord } from '../game/history-record'
import type { ActiveGame } from '../game/new-game'
import { fail, integer, isRecord, object } from '../game/schema'
import { isLocale } from '../i18n/locales'
import {
  ASSIST_OPTIONS,
  COORDINATE_NOTATIONS,
  THEMES,
  type AssistOption,
  type Settings,
} from '../settings/state'
import type { Difficulty } from '../solver/evaluation'

/**
 * Device-local records. Separate from the portable JSON save file: they keep
 * undo/redo history and proof provenance, but never the answer, calculated
 * candidates, selection, entry mode or hint preview.
 */
export const LOCAL_GAME_KIND = 'sudoku-local-game'
export const LOCAL_SETTINGS_KIND = 'sudoku-settings'
export const LOCAL_RECORD_VERSION = 1
/** v2 adds `language`; v1 records (no language) are still read. */
export const LOCAL_SETTINGS_VERSION = 2

const DIFFICULTIES: readonly Difficulty[] = [
  'easy',
  'normal',
  'hard',
  'unclassified',
]

export interface LocalGameRecord {
  readonly kind: typeof LOCAL_GAME_KIND
  readonly version: typeof LOCAL_RECORD_VERSION
  /** Optimistic concurrency: each successful write increments it. */
  readonly revision: number
  readonly difficulty: Difficulty
  readonly example: ExampleSelection | null
  readonly history: HistoryRecord
}

export interface DecodedGame {
  readonly revision: number
  readonly difficulty: Difficulty
  readonly example: ExampleSelection | undefined
  readonly history: HistoryRecord
}

export function encodeGame(
  active: ActiveGame,
  revision: number,
): LocalGameRecord {
  return {
    kind: LOCAL_GAME_KIND,
    version: LOCAL_RECORD_VERSION,
    revision,
    difficulty: active.difficulty,
    example: active.example
      ? { difficulty: active.example.difficulty, index: active.example.index }
      : null,
    history: active.game.localHistory(),
  }
}

/** A present stored game whose revision is missing or invalid. */
export const MALFORMED_REVISION = 'malformed'

/** What a game write compares against: no record, a valid revision, or malformed. */
export type StoredRevision = undefined | number | typeof MALFORMED_REVISION

function isRevision(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 1
}

/**
 * Normalized for compare-and-swap. Stored objects are structured-cloned on
 * every read, so a malformed revision must map to a stable primitive.
 */
export function storedRevision(raw: unknown): StoredRevision {
  if (raw === undefined) return undefined
  const revision = isRecord(raw) ? raw.revision : undefined
  return isRevision(revision) ? revision : MALFORMED_REVISION
}

/** The revision for the next write; restarts at 1 after malformed or the maximum. */
export function nextRevision(expected: StoredRevision): number {
  return isRevision(expected) && expected < Number.MAX_SAFE_INTEGER
    ? expected + 1
    : 1
}

/** Shape/range validation. Throws RangeError for malformed or unknown data. */
export function decodeGame(raw: unknown): DecodedGame {
  const data = object(raw, [
    'kind',
    'version',
    'revision',
    'difficulty',
    'example',
    'history',
  ])
  if (data.kind !== LOCAL_GAME_KIND || data.version !== LOCAL_RECORD_VERSION)
    fail()
  const revision = integer(data.revision, 1, Number.MAX_SAFE_INTEGER)
  const difficulty = DIFFICULTIES.find((value) => value === data.difficulty)
  if (!difficulty) fail()
  const history = parseHistoryRecord(data.history)
  let example: ExampleSelection | undefined
  if (data.example !== null) {
    const selection = object(data.example, ['difficulty', 'index'])
    const tier = EXAMPLE_DIFFICULTIES.find(
      (value) => value === selection.difficulty,
    )
    if (!tier || tier !== difficulty) fail()
    example = {
      difficulty: tier,
      index: integer(selection.index, 0, exampleCount(tier) - 1),
    }
    const original = exampleGivens(example)
    if (!original.every((digit, cell) => digit === history.givens[cell])) fail()
  }
  return { revision, difficulty, example, history }
}

export interface LocalSettingsRecord extends Settings {
  readonly kind: typeof LOCAL_SETTINGS_KIND
  readonly version: typeof LOCAL_SETTINGS_VERSION
}

export function encodeSettings(settings: Settings): LocalSettingsRecord {
  return {
    kind: LOCAL_SETTINGS_KIND,
    version: LOCAL_SETTINGS_VERSION,
    language: settings.language,
    notation: settings.notation,
    showCoordinates: settings.showCoordinates,
    theme: settings.theme,
    assist: { ...settings.assist },
  }
}

const V1_SETTINGS_KEYS = [
  'kind',
  'version',
  'notation',
  'showCoordinates',
  'theme',
  'assist',
] as const

/** Reads v2, and migrates v1 (before languages) to "follow the browser". */
export function decodeSettings(raw: unknown): Settings {
  const version = isRecord(raw) ? raw.version : undefined
  const data =
    version === 1
      ? object(raw, V1_SETTINGS_KEYS)
      : object(raw, [...V1_SETTINGS_KEYS, 'language'])
  if (
    data.kind !== LOCAL_SETTINGS_KIND ||
    (version !== 1 && version !== LOCAL_SETTINGS_VERSION)
  )
    fail()
  const language = version === 1 ? null : data.language
  if (language !== null && !isLocale(language)) fail()
  const notation = COORDINATE_NOTATIONS.find((value) => value === data.notation)
  const theme = THEMES.find((value) => value === data.theme)
  if (!notation || !theme || typeof data.showCoordinates !== 'boolean') fail()
  const assist = object(data.assist, ASSIST_OPTIONS)
  if (!ASSIST_OPTIONS.every((option) => typeof assist[option] === 'boolean'))
    fail()
  return {
    language,
    notation,
    theme,
    showCoordinates: data.showCoordinates,
    assist: assist as Record<AssistOption, boolean>,
  }
}
