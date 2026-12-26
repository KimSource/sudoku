import {
  ASSIST_OPTIONS,
  ASSIST_PRESETS,
  COORDINATE_NOTATIONS,
  THEMES,
  matchingPreset,
  type AssistPreset,
  type SettingsState,
} from '../settings/state'
import { createDialog } from './dialog'
import { en } from './en'

function section(title: string): HTMLFieldSetElement {
  const fieldset = document.createElement('fieldset')
  const legend = document.createElement('legend')
  legend.textContent = title
  fieldset.append(legend)
  return fieldset
}

function choice<T extends string>(
  label: string,
  keys: readonly T[],
  labels: Readonly<Record<T, string>>,
  change: (value: T) => void,
) {
  const field = document.createElement('label')
  field.className = 'setting-choice'
  const input = document.createElement('select')
  for (const key of keys) input.add(new Option(labels[key], key))
  input.addEventListener('change', () => change(input.value as T))
  field.append(label, input)
  return { field, input }
}

function toggle(label: string, change: (enabled: boolean) => void) {
  const field = document.createElement('label')
  field.className = 'setting-toggle'
  const input = document.createElement('input')
  input.type = 'checkbox'
  input.addEventListener('change', () => change(input.checked))
  field.append(input, label)
  return { field, input }
}

export function createSettingsDialog(
  settings: SettingsState,
  onChange: () => void,
) {
  const content = document.createElement('div')
  content.className = 'settings-content'
  const general = section(en.settings.general)
  const notation = choice(
    en.settings.coordinateNotation,
    COORDINATE_NOTATIONS,
    en.settings.notation,
    (value) => {
      settings.setGeneral({ notation: value })
      update()
    },
  )
  const perimeter = toggle(en.settings.showCoordinates, (showCoordinates) => {
    settings.setGeneral({ showCoordinates })
    update()
  })
  const theme = choice(
    en.settings.theme,
    THEMES,
    en.settings.themes,
    (value) => {
      settings.setGeneral({ theme: value })
      update()
    },
  )
  general.append(notation.field, perimeter.field, theme.field)

  const assist = section(en.settings.assist)
  const preset = choice<AssistPreset | 'custom'>(
    en.settings.preset,
    ASSIST_PRESETS,
    en.settings.presets,
    (value) => {
      if (value === 'custom') return
      settings.setPreset(value)
      update()
    },
  )
  const custom = new Option(en.settings.presets.custom, 'custom')
  custom.disabled = true
  preset.input.add(custom)
  const options = ASSIST_OPTIONS.map((option) => ({
    option,
    ...toggle(en.settings.options[option], (enabled) => {
      settings.setAssist(option, enabled)
      update()
    }),
  }))
  assist.append(preset.field, ...options.map(({ field }) => field))
  content.append(general, assist)

  const dialog = createDialog('settings-dialog', en.settings.title, content)

  function sync(): void {
    const value = settings.current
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
