import type { SaveState } from '../persistence/autosave'
import type { PuzzleSnapshot } from '../game/state'
import { button } from './button'
import { onLocaleChange, t, type Pick } from '../i18n'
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
  const exportButton = button(
    (m) => m.exportJson,
    () => {
      const snapshot = activeSnapshot()
      if (snapshot) exportSaveFile(snapshot)
    },
  )
  exportButton.hidden = true
  root.append(message, exportButton)
  let notice: Pick | undefined
  let state: SaveState | 'loading' = 'loading'

  function render(): void {
    const m = t()
    const problem =
      state === 'failed' || state === 'conflict' ? m.storage[state] : ''
    const text =
      problem || (state === 'loading' ? m.storage.loading : (notice?.(m) ?? ''))
    if (message.textContent !== text) message.textContent = text
    exportButton.hidden = !problem || activeSnapshot() === undefined
    document.documentElement.dataset.storage = state
  }

  render()
  onLocaleChange(render)
  return {
    /** A lasting startup notice, shown while saving works. */
    setNotice(pick: Pick): void {
      notice = pick
      render()
    },
    setState(next: SaveState): void {
      state = next
      render()
    },
  }
}
