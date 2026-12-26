import {
  DIGITS,
  SIZE,
  cellId,
  columnOf,
  rowOf,
  type CellId,
  type Digit,
} from '../domain/board'
import { isComplete } from '../domain/validation'
import type { GameState } from '../game/state'
import type { SettingsState } from '../settings/state'
import { createBoardFrame } from './board-frame'
import { renderBoard } from './board-view'
import { button, setAvailable } from './button'
import { en } from './en'
import { createHintPanel } from './hint-panel'
import { playShortcut } from './keyboard'

type Mode = 'number' | 'memo'

interface PlayContext {
  readonly selected: CellId | undefined
  readonly mode: Mode
  readonly focus: HTMLElement
  readonly scroll: ScrollToOptions
}

export function mountPlayBoard(
  root: HTMLElement,
  game: GameState,
  settings: SettingsState,
  overlays: { readonly modalOpen: boolean; openHelp(focus: HTMLElement): void },
  onCompletion: (complete: boolean) => void,
) {
  const { givens } = game.snapshot()
  const cells: HTMLElement[] = []
  let selected: CellId | undefined
  let tabStop = 0
  let mode: Mode = 'number'
  let beforeHint: PlayContext | undefined
  const listeners = new AbortController()

  const grid = document.createElement('div')
  grid.className = 'board'
  grid.setAttribute('role', 'grid')
  grid.setAttribute('aria-label', en.board)
  const board = createBoardFrame(grid)

  for (let row = 0; row < SIZE; row++) {
    const gridRow = document.createElement('div')
    gridRow.className = 'board-row'
    gridRow.setAttribute('role', 'row')
    for (let column = 0; column < SIZE; column++) {
      const id = cellId(row, column)
      const cell = document.createElement('div')
      cell.className = 'board-cell'
      cell.setAttribute('role', 'gridcell')
      cell.setAttribute('aria-selected', 'false')
      cell.tabIndex = id === tabStop ? 0 : -1
      if (givens[id] !== 0) cell.setAttribute('aria-readonly', 'true')
      cell.addEventListener('focus', () => selectCell(id))
      cell.addEventListener('click', () => cell.focus({ preventScroll: true }))
      cells.push(cell)
      gridRow.append(cell)
    }
    grid.append(gridRow)
  }

  const controls = document.createElement('div')
  controls.className = 'play-controls'
  const instructions = document.createElement('p')
  instructions.className = 'play-instructions'
  instructions.textContent = en.instructions
  const keypad = document.createElement('div')
  keypad.className = 'keypad'
  keypad.setAttribute('role', 'group')
  keypad.setAttribute('aria-label', en.keypad)
  const digitButtons = DIGITS.map((digit) =>
    button(String(digit), () => enterDigit(digit)),
  )
  keypad.append(...digitButtons)

  const modes = document.createElement('div')
  modes.className = 'entry-mode'
  modes.setAttribute('role', 'group')
  modes.setAttribute('aria-label', en.mode)
  const number = button(en.number, () => setMode('number'))
  const memo = button(en.memo, () => setMode('memo'))
  modes.append(number, memo)

  const actions = document.createElement('div')
  actions.className = 'play-actions'
  const erase = button(en.erase, eraseCell)
  const undo = button(en.undo, () => edit(game.undo()))
  const redo = button(en.redo, () => edit(game.redo()))
  actions.append(erase, undo, redo)
  const hintButton = button(en.hint.title, () => openHint(hintButton))
  hintButton.className = 'open-hint'
  hintButton.setAttribute('aria-expanded', 'false')
  hintButton.setAttribute('aria-keyshortcuts', 'H')
  const hint = createHintPanel(game, settings, render, restorePlay)
  hintButton.setAttribute('aria-controls', hint.element.id)
  controls.append(instructions, keypad, modes, actions, hintButton)

  const side = document.createElement('div')
  side.className = 'play-side'
  side.append(hint.element, controls)
  root.append(board.element, side)

  function selectCell(id: CellId | undefined): void {
    if (selected === id) return
    cells[tabStop].tabIndex = -1
    cells[tabStop].setAttribute('aria-selected', 'false')
    selected = id
    tabStop = id ?? 0
    cells[tabStop].tabIndex = 0
    cells[tabStop].setAttribute('aria-selected', String(id !== undefined))
    const editable = id !== undefined && givens[id] === 0
    for (const control of digitButtons) setAvailable(control, editable)
    setAvailable(erase, editable)
    render()
  }

  function setMode(next: Mode): void {
    mode = next
    number.setAttribute('aria-pressed', String(mode === 'number'))
    memo.setAttribute('aria-pressed', String(mode === 'memo'))
  }

  function enterDigit(digit: Digit): void {
    if (selected === undefined) return
    edit(
      mode === 'number'
        ? game.setNumber(
            selected,
            digit,
            settings.current.assist.autoCleanNotes,
          )
        : game.toggleNote(selected, digit),
    )
  }

  function eraseCell(): void {
    if (selected !== undefined) edit(game.clearCell(selected))
  }

  function edit(changed: boolean): void {
    if (!changed) return
    hint.validate()
    render()
  }

  function render(): void {
    const current = settings.current
    const view = game.boardView()
    renderBoard(cells, givens, view, {
      settings: current,
      selected,
      mismatches: current.assist.wrongAnswer
        ? new Set(game.wrongCells())
        : undefined,
      hint: hint.disclosure,
    })
    const { past, future } = game.historyCounts()
    setAvailable(undo, past > 0)
    setAvailable(redo, future > 0)
    onCompletion(isComplete(view.values))
  }

  function refreshSettings(): void {
    const { notation, showCoordinates } = settings.current
    board.setCoordinates(notation, showCoordinates)
    hint.refreshNotation()
    render()
  }

  function openHint(focus: HTMLElement): void {
    if (beforeHint) {
      hint.focus()
      return
    }
    beforeHint = {
      selected,
      mode,
      focus,
      scroll: {
        left: window.scrollX,
        top: window.scrollY,
        behavior: 'instant',
      },
    }
    hintButton.setAttribute('aria-expanded', 'true')
    hint.open()
  }

  function restorePlay(): void {
    if (!beforeHint) return
    const saved = beforeHint
    beforeHint = undefined
    hintButton.setAttribute('aria-expanded', 'false')
    selectCell(saved.selected)
    setMode(saved.mode)
    saved.focus.focus({ preventScroll: true })
    // A long reveal can scroll the page below the board on a narrow screen.
    window.scrollTo(saved.scroll)
  }

  root.addEventListener(
    'keydown',
    (event) => {
      const target = event.target
      if (
        overlays.modalOpen ||
        !(target instanceof HTMLElement) ||
        target.isContentEditable ||
        target.closest('input, textarea, select, [role="textbox"]')
      ) {
        return
      }
      const shortcut = playShortcut(event)
      if (
        !shortcut ||
        (hint.element.contains(target) &&
          shortcut.kind !== 'hint' &&
          shortcut.kind !== 'help')
      )
        return
      event.preventDefault()
      switch (shortcut.kind) {
        case 'help':
          overlays.openHelp(target)
          break
        case 'hint':
          if (beforeHint) hint.advance()
          else openHint(target)
          break
        case 'move': {
          const row = Math.max(
            0,
            Math.min(SIZE - 1, rowOf(tabStop) + shortcut.row),
          )
          const column = Math.max(
            0,
            Math.min(SIZE - 1, columnOf(tabStop) + shortcut.column),
          )
          cells[cellId(row, column)].focus()
          break
        }
        case 'digit':
          enterDigit(shortcut.digit)
          break
        case 'mode':
          setMode(mode === 'number' ? 'memo' : 'number')
          break
        case 'erase':
          eraseCell()
          break
        case 'undo':
          edit(game.undo())
          break
        case 'redo':
          edit(game.redo())
          break
      }
    },
    { signal: listeners.signal },
  )

  for (const control of digitButtons) setAvailable(control, false)
  setAvailable(erase, false)
  setMode(mode)
  refreshSettings()
  return {
    refreshSettings,
    dispose(): void {
      listeners.abort()
      hint.dispose()
      root.replaceChildren()
    },
  }
}
