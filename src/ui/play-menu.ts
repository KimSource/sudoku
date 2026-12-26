import type { SettingsState } from '../settings/state'
import { button } from './button'
import { createDialog } from './dialog'
import { en } from './en'
import { playShortcut } from './keyboard'
import { createSettingsDialog } from './settings-dialog'

export function mountPlayMenu(
  root: HTMLElement,
  settings: SettingsState,
  onSettings: () => void,
) {
  const list = document.createElement('dl')
  list.className = 'shortcut-list'
  for (const [keys, action] of en.shortcuts.bindings) {
    const key = document.createElement('dt')
    key.textContent = keys
    const description = document.createElement('dd')
    description.textContent = action
    const entry = document.createElement('div')
    entry.append(key, description)
    list.append(entry)
  }
  const help = createDialog('shortcut-dialog', en.shortcuts.title, list)
  const preferences = createSettingsDialog(settings, onSettings)

  const options = document.createElement('div')
  options.className = 'more-options'
  options.id = 'more-options'
  options.hidden = true
  const more = button(en.more, () =>
    showOptions(options.hasAttribute('hidden')),
  )
  more.setAttribute('aria-expanded', 'false')
  more.setAttribute('aria-controls', options.id)
  const settingsButton = button(en.settings.title, () => {
    showOptions(false)
    preferences.open(more)
  })
  const helpButton = button(en.shortcuts.title, () => openHelp(more))
  settingsButton.setAttribute('aria-haspopup', 'dialog')
  helpButton.setAttribute('aria-haspopup', 'dialog')
  helpButton.setAttribute('aria-keyshortcuts', 'Shift+/')
  options.append(settingsButton, helpButton)
  root.append(more, options, preferences.element, help.element)

  function showOptions(show: boolean): void {
    options.hidden = !show
    more.setAttribute('aria-expanded', String(show))
  }

  function openHelp(focus: HTMLElement): void {
    showOptions(false)
    help.open(focus)
  }

  document.addEventListener('click', (event) => {
    if (event.target instanceof Node && !root.contains(event.target))
      showOptions(false)
  })
  root.addEventListener('focusout', (event) => {
    if (
      event.relatedTarget instanceof Node &&
      !root.contains(event.relatedTarget)
    )
      showOptions(false)
  })
  root.addEventListener('keydown', (event) => {
    const target = event.target
    if (target !== more && target !== settingsButton && target !== helpButton)
      return
    if (event.key === 'Escape' && !event.isComposing && !options.hidden) {
      event.preventDefault()
      showOptions(false)
      more.focus()
    } else if (playShortcut(event)?.kind === 'help') {
      event.preventDefault()
      openHelp(more)
    }
  })

  return {
    openHelp,
    get modalOpen() {
      return preferences.element.open || help.element.open
    },
  }
}
