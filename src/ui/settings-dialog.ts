import {
  ASSIST_OPTIONS,
  ASSIST_PRESETS,
  COORDINATE_NOTATIONS,
  THEMES,
  matchingPreset,
  type AssistPreset,
  type SettingsState,
} from '../settings/state'
import {
  bindText,
  currentLocale,
  LOCALES,
  type Messages,
  type Pick,
} from '../i18n'
import { createDialog } from './dialog'

function section(title: Pick): HTMLFieldSetElement {
  const fieldset = document.createElement('fieldset')
  fieldset.append(bindText(document.createElement('legend'), title))
  return fieldset
}

function text(pick: Pick): HTMLSpanElement {
  return bindText(document.createElement('span'), pick)
}

function choice<T extends string>(
  label: Pick,
  keys: readonly T[],
  labels: (m: Messages) => Readonly<Record<T, string>>,
  change: (value: T) => void,
) {
  const field = document.createElement('label')
  field.className = 'setting-choice'
  const input = document.createElement('select')
  for (const key of keys) {
    const option = new Option('', key)
    bindText(option, (m) => labels(m)[key])
    input.add(option)
  }
  input.addEventListener('change', () => change(input.value as T))
  field.append(text(label), input)
  return { field, input }
}

function toggle(label: Pick, change: (enabled: boolean) => void) {
  const field = document.createElement('label')
  field.className = 'setting-toggle'
  const input = document.createElement('input')
  input.type = 'checkbox'
  input.addEventListener('change', () => change(input.checked))
  field.append(input, text(label))
  return { field, input }
}

export function createSettingsDialog(
  settings: SettingsState,
  onChange: () => void,
) {
  const content = document.createElement('div')
  content.className = 'settings-content'
  const general = section((m) => m.settings.general)
  const language = choice(
    (m) => m.settings.language,
    LOCALES,
    (m) => m.settings.languages,
    (value) => {
      settings.setGeneral({ language: value })
      update()
    },
  )
  // Autonyms help a reader find their own language whatever the UI language.
  for (const option of language.input.options) option.lang = option.value
  const notation = choice(
    (m) => m.settings.coordinateNotation,
    COORDINATE_NOTATIONS,
    (m) => m.settings.notation,
    (value) => {
      settings.setGeneral({ notation: value })
      update()
    },
  )
  const perimeter = toggle(
    (m) => m.settings.showCoordinates,
    (showCoordinates) => {
      settings.setGeneral({ showCoordinates })
      update()
    },
  )
  const theme = choice(
    (m) => m.settings.theme,
    THEMES,
    (m) => m.settings.themes,
    (value) => {
      settings.setGeneral({ theme: value })
      update()
    },
  )
  general.append(language.field, notation.field, perimeter.field, theme.field)

  const assist = section((m) => m.settings.assist)
  const preset = choice<AssistPreset | 'custom'>(
    (m) => m.settings.preset,
    ASSIST_PRESETS,
    (m) => m.settings.presets,
    (value) => {
      if (value === 'custom') return
      settings.setPreset(value)
      update()
    },
  )
  const custom = bindText(
    new Option('', 'custom'),
    (m) => m.settings.presets.custom,
  )
  custom.disabled = true
  preset.input.add(custom)
  const options = ASSIST_OPTIONS.map((option) => ({
    option,
    ...toggle(
      (m) => m.settings.options[option],
      (enabled) => {
        settings.setAssist(option, enabled)
        update()
      },
    ),
  }))
  assist.append(preset.field, ...options.map(({ field }) => field))
  content.append(general, assist)

  const dialog = createDialog(
    'settings-dialog',
    (m) => m.settings.title,
    content,
  )

  function sync(): void {
    const value = settings.current
    // Shows the language in use, including one detected from the browser.
    language.input.value = value.language ?? currentLocale()
    notation.input.value = value.notation
    perimeter.input.checked = value.showCoordinates
    theme.input.value = value.theme
    const selected = matchingPreset(value.assist)
    custom.hidden = selected !== 'custom'
    preset.input.value = selected
    for (const { option, input } of options)
      input.checked = value.assist[option]
  }

  function update(): void {
    sync()
    onChange()
  }

  return {
    element: dialog.element,
    open(focus: HTMLElement): void {
      sync()
      dialog.open(focus)
    },
  }
}
