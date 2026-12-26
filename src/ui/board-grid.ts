import { SIZE, cellId, columnOf, rowOf, type CellId } from '../domain/board'
import { bindAttr, type Pick } from '../i18n'

export function createBoardGrid(
  label: Pick,
  onSelect: (selected: CellId | undefined) => void,
  givens?: Uint8Array,
) {
  const element = document.createElement('div')
  element.className = 'board'
  element.setAttribute('role', 'grid')
  bindAttr(element, 'aria-label', label)
  const cells: HTMLElement[] = []
  let selected: CellId | undefined
  let tabStop = 0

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
      if (givens?.[id]) cell.setAttribute('aria-readonly', 'true')
      cell.addEventListener('focus', () => select(id))
      cell.addEventListener('click', () => cell.focus({ preventScroll: true }))
      cells.push(cell)
      gridRow.append(cell)
    }
    element.append(gridRow)
  }

  function select(id: CellId | undefined): void {
    if (selected === id) return
    cells[tabStop].tabIndex = -1
    cells[tabStop].setAttribute('aria-selected', 'false')
    selected = id
    tabStop = id ?? 0
    cells[tabStop].tabIndex = 0
    cells[tabStop].setAttribute('aria-selected', String(id !== undefined))
    onSelect(id)
  }

  return {
    element,
    cells,
    get selected() {
      return selected
    },
    select,
    move(rowOffset: number, columnOffset: number): void {
      const row = Math.max(0, Math.min(SIZE - 1, rowOf(tabStop) + rowOffset))
      const column = Math.max(
        0,
        Math.min(SIZE - 1, columnOf(tabStop) + columnOffset),
      )
      cells[cellId(row, column)].focus()
    },
  }
}
