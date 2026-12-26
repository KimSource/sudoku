import { SIZE, type CellId, type UnitId } from '../domain/board'
import type { Effect, Evidence } from '../domain/solver-types'
import type { HintDisclosure, HintRequest } from '../game/hint'
import type { CoordinateNotation } from '../settings/state'
import { axisLabel, cellCoordinate } from './coordinates'
import { en } from './en'

const listFormat = new Intl.ListFormat('en', { type: 'conjunction' })

export function hintList(values: readonly (string | number)[]): string {
  return listFormat.format(values.map(String))
}

function coordinateFor(notation: CoordinateNotation) {
  return (cell: CellId) => cellCoordinate(cell, notation, en.hint.coordinate)
}

function unitNameFor(notation: CoordinateNotation) {
  return (unit: UnitId): string => {
    if (unit >= 2 * SIZE) return en.hint.block(unit - 2 * SIZE + 1)
    const row = unit < SIZE
    const label = axisLabel(row ? 'row' : 'column', unit % SIZE, notation)
    if (notation === 'r1c1') return label
    return row ? en.hint.row(label) : en.hint.column(label)
  }
}

function reasonText(
  reason: Evidence,
  coordinate: (cell: CellId) => string,
  unitName: (unit: UnitId) => string,
): string {
  switch (reason.kind) {
    case 'full-house':
      return en.hint.fullHouse(
        unitName(reason.unit),
        coordinate(reason.cell),
        reason.digit,
      )
    case 'hidden-single':
      return en.hint.hiddenSingle(
        unitName(reason.unit),
        coordinate(reason.cell),
        reason.digit,
      )
    case 'naked-single':
      return en.hint.nakedSingle(coordinate(reason.cell), reason.digit)
    case 'locked-candidate':
      return en.hint.lockedCandidate(
        unitName(reason.source),
        unitName(reason.target),
        reason.digit,
      )
    case 'naked-pair':
      return en.hint.nakedPair(
        unitName(reason.unit),
        hintList(reason.cells.map(coordinate)),
        hintList(reason.digits),
      )
  }
}

function effectText(
  effects: readonly Effect[],
  coordinate: (cell: CellId) => string,
): string[] {
  const placements: string[] = []
  const removals = new Map<number, string[]>()
  for (const { kind, cell, digit } of effects) {
    if (kind === 'place') {
      placements.push(en.hint.place(digit, coordinate(cell)))
    } else {
      const cells = removals.get(digit) ?? []
      cells.push(coordinate(cell))
      removals.set(digit, cells)
    }
  }
  return [
    ...placements,
    ...Array.from(removals, ([digit, cells]) =>
      en.hint.remove(digit, hintList(cells)),
    ),
  ]
}

export function hintDetails(
  hint: HintDisclosure,
  notation: CoordinateNotation,
): string[] {
  const parts: string[] = []
  const coordinate = coordinateFor(notation)
  const unitName = unitNameFor(notation)
  if ('units' in hint)
    parts.push(en.hint.look(hintList(hint.units.map(unitName))))
  if ('cells' in hint) {
    parts.push(
      en.hint.evidence(
        hintList(hint.digits),
        hintList(hint.cells.map(coordinate)),
      ),
    )
  }
  if ('effects' in hint)
    parts.push(
      reasonText(hint.reason, coordinate, unitName),
      ...effectText(hint.effects, coordinate),
    )
  return parts
}

export function hintMessage(
  result: Exclude<HintRequest, { kind: 'hint' }>,
  notation: CoordinateNotation,
): string {
  const coordinate = coordinateFor(notation)
  const unitName = unitNameFor(notation)
  switch (result.kind) {
    case 'conflict': {
      const [{ unit, digit, cells }] = result.conflicts
      return en.hint.conflict(
        unitName(unit),
        digit,
        hintList(cells.map(coordinate)),
      )
    }
    case 'empty-candidate':
      return en.hint.emptyCandidate(coordinate(result.cell))
    case 'missing-digit':
      return en.hint.missingDigit(unitName(result.unit), result.digit)
    case 'no-solution':
      return en.hint.noSolution
    case 'complete':
      return en.hint.complete
    case 'unsupported':
      return en.hint.unsupported
  }
}
