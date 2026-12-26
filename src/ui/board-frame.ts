import { DIGITS } from '../domain/board'
import type { CoordinateNotation } from '../settings/state'
import { axisLabel } from './coordinates'

function perimeter(axis: 'row' | 'column') {
  const element = document.createElement('div')
  element.className = `board-axis board-${axis}-axis`
  element.setAttribute('aria-hidden', 'true')
  const labels = DIGITS.map(() => document.createElement('span'))
  element.append(...labels)
  return { axis, element, labels }
}

export function createBoardFrame(grid: HTMLElement) {
  const element = document.createElement('div')
  element.className = 'board-frame'
  const axes = [perimeter('row'), perimeter('column')]
  element.append(...axes.map(({ element }) => element), grid)

  return {
    element,
    setCoordinates(notation: CoordinateNotation, show: boolean): void {
      for (const { axis, element, labels } of axes) {
        element.hidden = !show
        for (const [index, label] of labels.entries()) {
          label.textContent = axisLabel(axis, index, notation)
        }
      }
    },
  }
}
