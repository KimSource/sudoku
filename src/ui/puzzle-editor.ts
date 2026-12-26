import { DIGITS, createBoard, type CellId } from '../domain/board'
import { findConflicts } from '../domain/validation'
import type { SettingsState } from '../settings/state'
import { createBoardFrame } from './board-frame'
import { createBoardGrid } from './board-grid'
import { button, setAvailable } from './button'
import { cellCoordinate } from './coordinates'
import { bindAttr, bindText, t } from '../i18n'
import { playShortcut } from './keyboard'

export function createPuzzleEditor(
  settings: SettingsState,
  onEdit: () => void,
) {
  const givens = createBoard()
  let duplicates = new Set<CellId>()
  const grid = createBoardGrid((m) => m.newGame.editorGrid, updateControls)
  const frame = createBoardFrame(grid.element)
  const element = document.createElement('div')
  element.className = 'puzzle-editor'
  const controls = document.createElement('div')
  controls.className = 'puzzle-editor-controls'
  const instruction = document.createElement('p')
  instruction.className = 'play-instructions'
  bindText(instruction, (m) => m.newGame.editorInstruction)
  const keypad = document.createElement('div')
  keypad.className = 'keypad'
  keypad.setAttribute('role', 'group')
  bindAttr(keypad, 'aria-label', (m) => m.keypad)
  const digits = DIGITS.map((digit) => button(String(digit), () => edit(digit)))
  keypad.append(...digits)
  const erase = button(
    (m) => m.erase,
    () => edit(0),
  )
  controls.append(instruction, keypad, erase)
  element.append(frame.element, controls)

  function updateControls(): void {
    const { selected } = grid
    for (const key of digits) setAvailable(key, selected !== undefined)
    setAvailable(erase, selected !== undefined && givens[selected] !== 0)
  }

  function renderCell(id: CellId): void {
    const cell = grid.cells[id]
    const value = givens[id]
    const duplicate = duplicates.has(id)
    cell.classList.toggle('number-conflict', duplicate)
    cell.textContent = value === 0 ? '' : String(value)
    const m = t()
    const content = value === 0 ? m.cell.empty : m.cell.number(value)
    const coordinate = cellCoordinate(
      id,
      settings.current.notation,
      m.cell.coordinate,
    )
    cell.setAttribute(
      'aria-label',
      m.cell.at(
        coordinate,
        duplicate ? m.cell.withDetails(content, [m.cell.duplicate]) : content,
      ),
    )
  }

  function edit(value: number): void {
    const { selected } = grid
    if (selected === undefined || givens[selected] === value) return
    givens[selected] = value
    clearDuplicates()
    renderCell(selected)
    updateControls()
    onEdit()
  }

  function clearDuplicates(): void {
    const previous = duplicates
    duplicates = new Set()
    for (const id of previous) renderCell(id)
  }

  element.addEventListener('keydown', (event) => {
    if (element.inert) return
    const shortcut = playShortcut(event)
    if (shortcut?.kind === 'move') grid.move(shortcut.row, shortcut.column)
    else if (shortcut?.kind === 'digit') edit(shortcut.digit)
    else if (shortcut?.kind === 'erase') edit(0)
    else return
    event.preventDefault()
  })

  return {
    element,
    get givens() {
      return givens
    },
    reset(): void {
      givens.fill(0)
      duplicates.clear()
      grid.select(undefined)
      frame.setCoordinates(
        settings.current.notation,
        settings.current.showCoordinates,
      )
      for (const id of grid.cells.keys()) renderCell(id)
      updateControls()
    },
    /** Re-render labels for a new locale or notation without editing. */
    refresh(): void {
      frame.setCoordinates(
        settings.current.notation,
        settings.current.showCoordinates,
      )
      for (const id of grid.cells.keys()) renderCell(id)
    },
    showDuplicates(): void {
      duplicates = new Set(findConflicts(givens).flatMap(({ cells }) => cells))
      for (const id of duplicates) renderCell(id)
    },
  }
}
