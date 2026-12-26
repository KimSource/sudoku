import {
  CELL_COUNT,
  UNIT_CELLS,
  columnOf,
  digitMask,
  maskToDigits,
  rowOf,
} from '../domain/board'
import { unpackBoard } from '../game/cell'
import type { HintDisclosure } from '../game/hint'
import type { PuzzleSnapshot } from '../game/state'
import { en } from './en'
import { hintList } from './hint-text'

export function renderBoard(
  cells: readonly HTMLElement[],
  snapshot: PuzzleSnapshot,
  hint: HintDisclosure | undefined,
): void {
  const { values, notes } = unpackBoard(snapshot.cells)
  const area = new Set(
    hint && 'units' in hint
      ? hint.units.flatMap((unit) => UNIT_CELLS[unit])
      : [],
  )
  const evidence = hint && 'cells' in hint ? hint : undefined
  const evidenceMask =
    evidence?.digits.reduce((mask, digit) => mask | digitMask(digit), 0) ?? 0
  const places = new Uint16Array(CELL_COUNT)
  const removals = new Uint16Array(CELL_COUNT)
  if (hint && 'effects' in hint) {
    for (const { kind, cell, digit } of hint.effects) {
      const targets = kind === 'place' ? places : removals
      targets[cell] |= digitMask(digit)
    }
  }

  for (const [id, cell] of cells.entries()) {
    const isEvidence = evidence?.cells.includes(id) ?? false
    cell.classList.toggle('hint-area', area.has(id))
    cell.classList.toggle('hint-evidence', isEvidence)
    const value = values[id]
    let content = en.cell.empty
    if (value !== 0) {
      cell.textContent = String(value)
      content = snapshot.givens[id]
        ? en.cell.given(value)
        : en.cell.number(value)
    } else {
      const notesMask = notes[id]
      const clues = isEvidence ? evidenceMask : 0
      const place = places[id]
      const remove = removals[id]
      const visible = notesMask | clues | place | remove
      if (visible) {
        cell.replaceChildren(pencilMarks(visible, clues, place, remove))
      } else {
        cell.textContent = ''
      }
      if (notesMask) content = en.cell.notes(maskToDigits(notesMask))
      const details: string[] = []
      if (clues)
        details.push(en.hint.evidenceCandidate(hintList(maskToDigits(clues))))
      if (place)
        details.push(en.hint.placeCandidate(hintList(maskToDigits(place))))
      if (remove)
        details.push(en.hint.removeCandidate(hintList(maskToDigits(remove))))
      if (details.length) content = en.cell.withHint(content, details)
    }
    cell.setAttribute(
      'aria-label',
      en.cell.at(rowOf(id) + 1, columnOf(id) + 1, content),
    )
  }
}

function pencilMarks(
  visible: number,
  clues: number,
  place: number,
  remove: number,
): HTMLElement {
  const marks = document.createElement('span')
  marks.className = 'cell-memos'
  marks.setAttribute('aria-hidden', 'true')
  for (const digit of maskToDigits(visible)) {
    const mark = document.createElement('span')
    const index = digit - 1
    mark.style.gridArea = `${Math.floor(index / 3) + 1} / ${(index % 3) + 1}`
    mark.textContent = String(digit)
    const bit = digitMask(digit)
    if (place & bit) mark.className = 'hint-place'
    else if (remove & bit) mark.className = 'hint-remove'
    else if (clues & bit) mark.className = 'hint-candidate'
    marks.append(mark)
  }
  return marks
}
