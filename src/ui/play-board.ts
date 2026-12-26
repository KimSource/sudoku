import { DIGITS, type CellId, type Digit } from '../domain/board'
import { isComplete } from '../domain/validation'
import type { GameState } from '../game/state'
import type { SettingsState } from '../settings/state'
import { createBoardFrame } from './board-frame'
import { createBoardGrid } from './board-grid'
import { renderBoard } from './board-view'
import { button, setAvailable } from './button'
import { bindAttr, bindText } from '../i18n'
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
  let mode: Mode = 'number'
  let beforeHint: PlayContext | undefined
  const listeners = new AbortController()

  const grid = createBoardGrid((m) => m.board, selectCell, givens)
  const board = createBoardFrame(grid.element)

  const controls = document.createElement('div')
  controls.className = 'play-controls'
  const instructions = document.createElement('p')
  instructions.className = 'play-instructions'
  bindText(instructions, (m) => m.instructions)
  const keypad = document.createElement('div')
  keypad.className = 'keypad'
  keypad.setAttribute('role', 'group')
  bindAttr(keypad, 'aria-label', (m) => m.keypad)
  const digitButtons = DIGITS.map((digit) =>
    button(String(digit), () => enterDigit(digit)),
  )
  keypad.append(...digitButtons)

  const modes = document.createElement('div')
  modes.className = 'entry-mode'
  modes.setAttribute('role', 'group')
  bindAttr(modes, 'aria-label', (m) => m.mode)
  const number = button(
    (m) => m.number,
    () => setMode('number'),
  )
  const memo = button(
    (m) => m.memo,
    () => setMode('memo'),
  )
  modes.append(number, memo)

  const actions = document.createElement('div')
  actions.className = 'play-actions'
  const erase = button((m) => m.erase, eraseCell)
  const undo = button(
    (m) => m.undo,
    () => edit(game.undo()),
  )
  const redo = button(
    (m) => m.redo,
    () => edit(game.redo()),
  )
  actions.append(erase, undo, redo)
  const hintButton = button(
    (m) => m.hint.title,
    () => openHint(hintButton),
  )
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
    const { selected } = grid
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
    const { selected } = grid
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
    renderBoard(grid.cells, givens, view, {
      settings: current,
      selected: grid.selected,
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
    hint.refreshText()
    render()
  }

  function openHint(focus: HTMLElement): void {
    if (beforeHint) {
      hint.focus()
      return
    }
    beforeHint = {
      selected: grid.selected,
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
    grid.select(saved.selected)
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
        case 'move':
          grid.move(shortcut.row, shortcut.column)
          break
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
