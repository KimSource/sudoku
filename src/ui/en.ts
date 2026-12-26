import type { TechniqueId } from '../domain/solver-types'

export const en = {
  title: 'Sudoku',
  board: 'Sudoku board',
  instructions: 'Select a cell, then enter a number or memo.',
  keypad: 'Digit keypad',
  mode: 'Entry mode',
  number: 'Number',
  memo: 'Memo',
  erase: 'Erase',
  undo: 'Undo',
  redo: 'Redo',
  cell: {
    at: (row: number, column: number, content: string) =>
      `Row ${row}, column ${column}, ${content}`,
    given: (digit: number) => `given ${digit}`,
    number: (digit: number) => `entered ${digit}`,
    notes: (digits: readonly number[]) => `memos ${digits.join(', ')}`,
    empty: 'empty',
    withHint: (content: string, details: readonly string[]) =>
      `${content}. ${details.join('. ')}`,
  },
  hint: {
    title: 'Hint',
    next: 'Next hint',
    apply: 'Apply',
    directPlay: 'Direct play',
    directPlayDescription: 'Keep the revealed marks on the board.',
    close: 'Close hint',
    technique: {
      'full-house': 'Full House',
      'hidden-single': 'Hidden Single',
      'naked-single': 'Naked Single',
      pointing: 'Pointing',
      claiming: 'Claiming',
      'naked-pair': 'Naked Pair',
    } satisfies Record<TechniqueId, string>,
    coordinate: (row: number, column: number) => `R${row}C${column}`,
    row: (number: number) => `row ${number}`,
    column: (number: number) => `column ${number}`,
    block: (number: number) => `block ${number}`,
    look: (units: string) => `Look in ${units}.`,
    evidence: (digits: string, cells: string) =>
      `Look for ${digits} in ${cells}.`,
    fullHouse: (unit: string, cell: string, digit: number) =>
      `${cell} is the only empty cell in ${unit}, and ${digit} is the only missing digit.`,
    hiddenSingle: (unit: string, cell: string, digit: number) =>
      `${cell} is the only cell in ${unit} that can contain ${digit}.`,
    nakedSingle: (cell: string, digit: number) =>
      `${digit} is the only candidate left in ${cell}.`,
    lockedCandidate: (source: string, target: string, digit: number) =>
      `Every position for ${digit} in ${source} is in ${target}. One of those cells must contain ${digit}, so ${digit} can be removed from the rest of ${target}.`,
    nakedPair: (unit: string, cells: string, digits: string) =>
      `${cells} in ${unit} can only contain ${digits}. These digits occupy those two cells, so they can be removed from the other cells in ${unit}.`,
    place: (digit: number, cell: string) => `Place ${digit} in ${cell}.`,
    remove: (digit: number, cells: string) => `Remove ${digit} from ${cells}.`,
    evidenceCandidate: (digits: string) => `Hint evidence for ${digits}`,
    placeCandidate: (digits: string) => `Hint proposes placing ${digits}`,
    removeCandidate: (digits: string) => `Hint proposes removing ${digits}`,
    readyToApply: 'Apply is available.',
    conflict: (unit: string, digit: number, cells: string) =>
      `${digit} appears more than once in ${unit}, at ${cells}. Clear the duplicate to get a hint.`,
    emptyCandidate: (cell: string) =>
      `${cell} has no possible digit. Review the entries in its row, column, and block.`,
    missingDigit: (unit: string, digit: number) =>
      `There is no possible position for ${digit} in ${unit}. Review the entries around this area.`,
    noSolution: 'The current entries leave no solution. Review your entries.',
    complete: 'The board is complete.',
    unsupported:
      'The available techniques found no logical hint for this board.',
    stale: 'The board changed. Close this hint and open Hint for a fresh step.',
  },
  update: {
    check: 'Check for updates',
    prompt: 'App update',
    available: 'A new version is available.',
    apply: 'Update now',
    later: 'Later',
    ready: 'Update ready.',
    offlineUnavailable: 'Offline setup unavailable. Try again online.',
    offlineReady: 'Ready for offline use.',
    checking: 'Checking for updates…',
    noUpdate: 'No update found.',
    checkFailed: 'Could not check for updates. Try again online.',
    postponed: 'Update postponed. Check for updates to apply it later.',
    applying: 'Applying update…',
    deferred:
      'Update deferred to protect your current game and undo/redo history.',
  },
}
