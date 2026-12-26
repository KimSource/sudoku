import {
  SIZE,
  columnOf,
  rowOf,
  type CellId,
  type UnitId,
} from '../domain/board'
import type { Effect, Evidence } from '../domain/solver-types'
import type { HintDisclosure, HintRequest } from '../game/hint'
import { en } from './en'

const listFormat = new Intl.ListFormat('en', { type: 'conjunction' })

export function hintList(values: readonly (string | number)[]): string {
  return listFormat.format(values.map(String))
}

function coordinate(cell: CellId): string {
  return en.hint.coordinate(rowOf(cell) + 1, columnOf(cell) + 1)
}

function unitName(unit: UnitId): string {
  if (unit < SIZE) return en.hint.row(unit + 1)
  if (unit < 2 * SIZE) return en.hint.column(unit - SIZE + 1)
  return en.hint.block(unit - 2 * SIZE + 1)
}

function reasonText(reason: Evidence): string {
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

function effectText(effects: readonly Effect[]): string[] {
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

export function hintDetails(hint: HintDisclosure): string[] {
  const parts: string[] = []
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
    parts.push(reasonText(hint.reason), ...effectText(hint.effects))
  return parts
}

export function hintMessage(
  result: Exclude<HintRequest, { kind: 'hint' }>,
): string {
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
