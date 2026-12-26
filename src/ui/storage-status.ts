import type { SaveState } from '../persistence/autosave'
import type { PuzzleSnapshot } from '../game/state'
import { button } from './button'
import { en } from './en'
import { exportSaveFile } from './export-save'

/**
 * Reports device storage problems without claiming progress is saved.
 * A failed or conflicting save offers Export JSON to keep the tab's progress.
 */
export function mountStorageStatus(
  root: HTMLElement,
  activeSnapshot: () => PuzzleSnapshot | undefined,
) {
  const message = document.createElement('p')
  message.id = 'storage-status'
  message.setAttribute('role', 'status')
  const exportButton = button(en.exportJson, () => {
    const snapshot = activeSnapshot()
    if (snapshot) exportSaveFile(snapshot)
  })
  exportButton.hidden = true
  root.append(message, exportButton)
  let notice = ''
  let state: SaveState | 'loading' = 'loading'

  function render(): void {
    const problem =
      state === 'failed' || state === 'conflict' ? en.storage[state] : ''
    const text = problem || (state === 'loading' ? en.storage.loading : notice)
    if (message.textContent !== text) message.textContent = text
    exportButton.hidden = !problem || activeSnapshot() === undefined
    document.documentElement.dataset.storage = state
  }

  render()
  return {
    /** A lasting startup notice, shown while saving works. */
    setNotice(text: string): void {
      notice = text
      render()
    },
    setState(next: SaveState): void {
      state = next
      render()
    },
  }
}
