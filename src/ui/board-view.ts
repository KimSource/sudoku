import {
  CELL_COUNT,
  PEERS,
  UNIT_CELLS,
  digitMask,
  isDigit,
  maskToDigits,
  type CellId,
} from '../domain/board'
import type { HintDisclosure } from '../game/hint'
import type { BoardView } from '../game/state'
import type { Settings } from '../settings/state'
import { cellCoordinate } from './coordinates'
import { en } from './en'
import { hintList } from './hint-text'

export function renderBoard(
  cells: readonly HTMLElement[],
  givens: Uint8Array,
  view: BoardView,
  display: {
    settings: Settings
    selected: CellId | undefined
    mismatches: ReadonlySet<CellId> | undefined
    hint: HintDisclosure | undefined
  },
): void {
  const { values, manualNotes } = view
  const { settings, selected, mismatches, hint } = display
  const { assist } = settings
  const peers =
    assist.selectedPeers && selected !== undefined ? PEERS[selected] : []
  const selectedValue = selected === undefined ? 0 : values[selected]
  const selectedCandidates =
    selected === undefined || !assist.automaticCandidates
      ? 0
      : view.candidates[selected]
  const matchingMarks = isDigit(selectedValue)
    ? digitMask(selectedValue)
    : selected === undefined
      ? 0
      : manualNotes[selected] | selectedCandidates
  const duplicates = assist.duplicateNumbers
    ? new Set(view.conflicts.flatMap(({ cells }) => cells))
    : undefined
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
    const value = values[id]
    const isEvidence = evidence?.cells.includes(id) ?? false
    const duplicate = givens[id] === 0 && (duplicates?.has(id) ?? false)
    const mismatch = mismatches?.has(id) ?? false
    cell.classList.toggle('assist-peer', peers.includes(id))
    cell.classList.toggle(
      'assist-number',
      assist.sameNumber &&
        id !== selected &&
        value !== 0 &&
        value === selectedValue,
    )
    cell.classList.toggle('number-conflict', duplicate)
    cell.classList.toggle('answer-mismatch', mismatch)
    cell.classList.toggle('hint-area', area.has(id))
    cell.classList.toggle('hint-evidence', isEvidence)
    const details: string[] = []
    let content = en.cell.empty
    if (value !== 0) {
      cell.textContent = String(value)
      content = givens[id] ? en.cell.given(value) : en.cell.number(value)
      if (duplicate) details.push(en.cell.duplicate)
      if (mismatch) details.push(en.cell.answerMismatch)
    } else {
      const notesMask = manualNotes[id]
      const automatic = assist.automaticCandidates ? view.candidates[id] : 0
      const conflicts = assist.conflictingNotes ? view.conflictingNotes[id] : 0
      const matching =
        assist.sameCandidate && id !== selected
          ? (notesMask | automatic) & matchingMarks
          : 0
      const clues = isEvidence ? evidenceMask : 0
      const place = places[id]
      const remove = removals[id]
      const visible = notesMask | automatic | clues | place | remove
      const autoOnly = automatic & ~notesMask
      if (visible) {
        cell.replaceChildren(
          pencilMarks(visible, {
            autoOnly,
            conflicts,
            matching,
            clues,
            place,
            remove,
          }),
        )
      } else {
        cell.textContent = ''
      }
      if (notesMask) content = en.cell.notes(maskToDigits(notesMask))
      if (autoOnly)
        details.push(en.cell.automatic(hintList(maskToDigits(autoOnly))))
      if (conflicts)
        details.push(
          en.cell.conflictingNotes(hintList(maskToDigits(conflicts))),
        )
      if (clues)
        details.push(en.hint.evidenceCandidate(hintList(maskToDigits(clues))))
      if (place)
        details.push(en.hint.placeCandidate(hintList(maskToDigits(place))))
      if (remove)
        details.push(en.hint.removeCandidate(hintList(maskToDigits(remove))))
    }
    if (details.length) content = en.cell.withDetails(content, details)
    cell.setAttribute(
      'aria-label',
      en.cell.at(
        cellCoordinate(id, settings.notation, en.cell.coordinate),
        content,
      ),
    )
  }
}

function pencilMarks(
  visible: number,
  masks: {
    autoOnly: number
    conflicts: number
    matching: number
    clues: number
    place: number
    remove: number
  },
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
    if (masks.autoOnly & bit) mark.classList.add('auto-candidate')
    if (masks.matching & bit) mark.classList.add('assist-candidate')
    if (masks.conflicts & bit) mark.classList.add('memo-conflict')
    if (masks.place & bit) mark.classList.add('hint-place')
    else if (masks.remove & bit) mark.classList.add('hint-remove')
    else if (masks.clues & bit) mark.classList.add('hint-candidate')
    marks.append(mark)
  }
  return marks
}
