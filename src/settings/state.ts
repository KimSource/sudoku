import type { Locale } from '../i18n/locales'

export const ASSIST_OPTIONS = [
  'selectedPeers',
  'sameNumber',
  'sameCandidate',
  'duplicateNumbers',
  'conflictingNotes',
  'automaticCandidates',
  'autoCleanNotes',
  'wrongAnswer',
] as const

export const ASSIST_PRESETS = ['none', 'weak', 'medium', 'strong'] as const
export const COORDINATE_NOTATIONS = ['natural', 'r1c1', 'excel'] as const
export const THEMES = ['light', 'dark', 'system'] as const

export type AssistOption = (typeof ASSIST_OPTIONS)[number]
export type AssistPreset = (typeof ASSIST_PRESETS)[number]
export type CoordinateNotation = (typeof COORDINATE_NOTATIONS)[number]
export type Theme = (typeof THEMES)[number]
export type AssistSettings = Readonly<Record<AssistOption, boolean>>

interface GeneralSettings {
  /** A chosen language, or null to follow the browser language. */
  readonly language: Locale | null
  readonly notation: CoordinateNotation
  readonly showCoordinates: boolean
  readonly theme: Theme
}

export interface Settings extends GeneralSettings {
  readonly assist: AssistSettings
}

const none = Object.freeze({
  selectedPeers: false,
  sameNumber: false,
  sameCandidate: false,
  duplicateNumbers: false,
  conflictingNotes: false,
  automaticCandidates: false,
  autoCleanNotes: false,
  wrongAnswer: false,
})
const weak = Object.freeze({
  ...none,
  selectedPeers: true,
  sameNumber: true,
  sameCandidate: true,
})
const medium = Object.freeze({
  ...weak,
  automaticCandidates: true,
  autoCleanNotes: true,
})
const strong = Object.freeze({
  ...medium,
  duplicateNumbers: true,
  conflictingNotes: true,
  wrongAnswer: true,
})
const presets: Readonly<Record<AssistPreset, AssistSettings>> = {
  none,
  weak,
  medium,
  strong,
}

export function matchingPreset(
  assist: AssistSettings,
): AssistPreset | 'custom' {
  return (
    ASSIST_PRESETS.find((preset) =>
      ASSIST_OPTIONS.every(
        (option) => assist[option] === presets[preset][option],
      ),
    ) ?? 'custom'
  )
}

/** One in-memory instance per app, owned outside the board and GameState. */
export class SettingsState {
  #current: Settings = {
    language: null,
    notation: 'natural',
    showCoordinates: false,
    theme: 'system',
    assist: presets.none,
  }

  get current(): Settings {
    return this.#current
  }

  /** Replace all settings with a validated, complete value (e.g. from storage). */
  replace(settings: Settings): void {
    this.#current = {
      language: settings.language,
      notation: settings.notation,
      showCoordinates: settings.showCoordinates,
      theme: settings.theme,
      assist: Object.freeze(
        Object.fromEntries(
          ASSIST_OPTIONS.map((option) => [option, settings.assist[option]]),
        ) as Record<AssistOption, boolean>,
      ),
    }
  }

  setGeneral(options: Partial<GeneralSettings>): void {
    this.#current = { ...this.#current, ...options }
  }

  setPreset(preset: AssistPreset): void {
    this.#current = { ...this.#current, assist: presets[preset] }
  }

  setAssist(option: AssistOption, enabled: boolean): void {
    this.#current = {
      ...this.#current,
      assist: { ...this.#current.assist, [option]: enabled },
    }
  }
}
