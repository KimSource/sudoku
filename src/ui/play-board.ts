import {
  DIGITS,
  SIZE,
  cellId,
  columnOf,
  maskToDigits,
  rowOf,
  type CellId,
  type Digit,
} from '../domain/board'
import { unpackBoard } from '../game/cell'
import type { GameState } from '../game/state'
import { en } from './en'
import { playShortcut } from './keyboard'

type Mode = 'number' | 'memo'

function button(label: string, action: () => void): HTMLButtonElement {
  const control = document.createElement('button')
  control.type = 'button'
  control.textContent = label
  control.addEventListener('click', () => {
    if (control.getAttribute('aria-disabled') !== 'true') action()
  })
  return control
}

function setAvailable(control: HTMLButtonElement, available: boolean): void {
  // Keep focus on history controls when an action exhausts undo or redo.
  control.setAttribute('aria-disabled', String(!available))
}

export function mountPlayBoard(root: HTMLElement, game: GameState): void {
  const { givens } = game.snapshot()
  const cells: HTMLElement[] = []
  let selected: CellId | undefined
  let tabStop = 0
  let mode: Mode = 'number'

  const grid = document.createElement('div')
  grid.className = 'board'
  grid.setAttribute('role', 'grid')
  grid.setAttribute('aria-label', en.board)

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
  controls.append(instructions, keypad, modes, actions)
  root.append(grid, controls)

  function selectCell(id: CellId): void {
    if (selected === id) return
    cells[tabStop].tabIndex = -1
    cells[tabStop].setAttribute('aria-selected', 'false')
    selected = tabStop = id
    cells[id].tabIndex = 0
    cells[id].setAttribute('aria-selected', 'true')
    const editable = givens[id] === 0
    for (const control of digitButtons) setAvailable(control, editable)
    setAvailable(erase, editable)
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
        ? game.setNumber(selected, digit)
        : game.toggleNote(selected, digit),
    )
  }

  function eraseCell(): void {
    if (selected !== undefined) edit(game.clearCell(selected))
  }

  function edit(changed: boolean): void {
    if (changed) render()
  }

  function render(): void {
    const { values, notes } = unpackBoard(game.snapshot().cells)
    for (const [id, cell] of cells.entries()) {
      const value = values[id]
      const digits = maskToDigits(notes[id])
      let content = en.cell.empty
      if (value !== 0) {
        cell.textContent = String(value)
        content = givens[id] ? en.cell.given(value) : en.cell.number(value)
      } else if (digits.length > 0) {
        const memos = document.createElement('span')
        memos.className = 'cell-memos'
        memos.setAttribute('aria-hidden', 'true')
        for (const digit of digits) {
          const note = document.createElement('span')
          const index = digit - 1
          note.style.gridArea = `${Math.floor(index / 3) + 1} / ${(index % 3) + 1}`
          note.textContent = String(digit)
          memos.append(note)
        }
        cell.replaceChildren(memos)
        content = en.cell.notes(digits)
      } else {
        cell.textContent = ''
      }
      cell.setAttribute(
        'aria-label',
        en.cell.at(rowOf(id) + 1, columnOf(id) + 1, content),
      )
    }
    const { past, future } = game.historyCounts()
    setAvailable(undo, past > 0)
    setAvailable(redo, future > 0)
  }

  root.addEventListener('keydown', (event) => {
    const target = event.target
    if (
      !(target instanceof HTMLElement) ||
      target.isContentEditable ||
      target.closest('input, textarea, select, [role="textbox"]')
    ) {
      return
    }
    const shortcut = playShortcut(event)
    if (!shortcut) return
    event.preventDefault()
    switch (shortcut.kind) {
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
  })

  for (const control of digitButtons) setAvailable(control, false)
  setAvailable(erase, false)
  setMode(mode)
  render()
}
