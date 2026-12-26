import type { TechniqueId } from '../domain/solver-types'
import type { SaveFileProblem } from '../game/save-file'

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
  more: 'More',
  exportJson: 'Export JSON',
  close: 'Close',
  newGame: {
    title: 'New Game',
    cancel: 'Cancel',
    noPuzzle: 'Choose New Game to start a Sudoku puzzle.',
    difficulty: 'Difficulty',
    difficulties: {
      easy: 'Easy',
      normal: 'Normal',
      hard: 'Hard',
      unclassified: 'Unclassified',
    },
    example: 'Example puzzle',
    exampleName: (number: number) => `Example ${number}`,
    start: 'Start puzzle',
    preparing: 'Preparing puzzle',
    validating: 'Checking puzzle',
    failure:
      'This puzzle could not be prepared. Choose another example or try again.',
    validationFailure: 'The puzzle could not be checked. Try again.',
    direct: 'Enter puzzle',
    paste: 'Paste puzzle',
    back: 'Back',
    validate: 'Validate puzzle',
    editorGrid: 'Puzzle entry board',
    editorInstruction: 'Select a cell, then enter or erase a given.',
    pasteInput: 'Puzzle text',
    pasteInstruction:
      'Enter 81 cells using digits 1–9. Use 0 or a dot for blanks. Spaces and line breaks are allowed.',
    invalidCharacter: 'Use only digits 1–9, 0, dots, and whitespace.',
    invalidLength: (count: number) => `Enter exactly 81 cells. Found ${count}.`,
    invalid: 'The puzzle has duplicate digits in a row, column, or block.',
    noSolution: 'This puzzle has no solution. Check the givens and try again.',
    multiple:
      'This puzzle has more than one solution. Add or correct the givens and try again.',
    importSave: 'Import save file',
    importInstruction:
      'Choose a JSON save file exported from this app. The file is read on this device and is not uploaded.',
    saveFile: 'Save file',
    importFile: 'Import file',
    checkingFile: 'Checking save file',
    chooseFile: 'Choose a save file to import.',
    saveProblems: {
      'too-large': 'This file is too large to be a Sudoku save file.',
      syntax: 'This file is not valid JSON.',
      format: 'This file is not a Sudoku save file.',
      version: 'This save file version is not supported.',
      structure:
        'This save file is damaged or contains values outside the allowed ranges.',
      'givens-mismatch':
        'The numbers in this save file do not match its original givens.',
    } satisfies Record<SaveFileProblem, string>,
    importInvalid:
      "The save file's original puzzle has duplicate digits in a row, column, or block.",
    importNoSolution: "The save file's original puzzle has no solution.",
    importMultiple:
      "The save file's original puzzle has more than one solution.",
    importFailure: 'The save file could not be checked. Try again.',
    recover:
      'The puzzle, numbers, and memos in this file are valid, but its logical elimination records could not be verified against the board.',
    recoverQuestion:
      'Import with all elimination records reset? Numbers and memos stay exactly as saved.',
    resetRecords: 'Reset records and import',
    confirm: 'Replace the current puzzle and its undo and redo history?',
    replace: 'Replace game',
    complete: 'Puzzle complete!',
  },
  settings: {
    title: 'Settings',
    general: 'General',
    assist: 'Assist',
    coordinateNotation: 'Coordinate notation',
    notation: {
      natural: 'Natural (row 4 column 2)',
      r1c1: 'R1C1 (R4C2)',
      excel: 'Excel (B4)',
    },
    showCoordinates: 'Show board coordinates',
    theme: 'Theme',
    themes: { light: 'Light', dark: 'Dark', system: 'System' },
    preset: 'Assist preset',
    presets: {
      none: 'None',
      weak: 'Weak',
      medium: 'Medium',
      strong: 'Strong',
      custom: 'Custom',
    },
    options: {
      selectedPeers: 'Highlight selected row, column, and block',
      sameNumber: 'Highlight matching numbers',
      sameCandidate: 'Highlight matching candidates and memos',
      duplicateNumbers: 'Highlight duplicate numbers',
      conflictingNotes: 'Highlight directly conflicting memos',
      automaticCandidates: 'Show automatic candidates',
      autoCleanNotes: 'Remove conflicting memos when entering a number',
      wrongAnswer: 'Mark entries that differ from the solution',
    },
  },
  shortcuts: {
    title: 'Keyboard shortcuts',
    bindings: [
      ['Arrow keys or WASD', 'Move selection'],
      ['1–9 or numeric keypad', 'Enter a number or memo'],
      ['Backspace or Delete', 'Erase selected cell'],
      ['M', 'Switch Number or Memo mode'],
      ['U or Ctrl/Cmd+Z', 'Undo'],
      ['Y, Ctrl/Cmd+Shift+Z, or Ctrl+Y', 'Redo'],
      ['H', 'Open or advance a hint'],
      ['Shift+/ (?)', 'Open keyboard shortcuts'],
      ['Esc', 'Close the dialog'],
    ],
  },
  cell: {
    coordinate: (row: number, column: number) => `Row ${row}, column ${column}`,
    at: (coordinate: string, content: string) => `${coordinate}, ${content}`,
    given: (digit: number) => `given ${digit}`,
    number: (digit: number) => `entered ${digit}`,
    notes: (digits: readonly number[]) => `memos ${digits.join(', ')}`,
    empty: 'empty',
    automatic: (digits: string) => `Automatic candidates ${digits}`,
    conflictingNotes: (digits: string) =>
      `Directly conflicting memos ${digits}`,
    duplicate: 'Duplicate number',
    answerMismatch: 'Does not match the solution',
    withDetails: (content: string, details: readonly string[]) =>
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
    coordinate: (row: number, column: number) => `row ${row} column ${column}`,
    row: (label: string) => `row ${label}`,
    column: (label: string) => `column ${label}`,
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
  storage: {
    loading: 'Loading saved game…',
    unavailable:
      'Device storage is unavailable. Progress in this tab will not be saved.',
    restoreFailed:
      'The saved game on this device could not be restored. It is kept until you start or import a new game.',
    settingsFailed:
      'Saved settings could not be read, so defaults are in use. Changing a setting replaces them.',
    failed:
      'Progress could not be saved on this device. It is kept in this tab and saving will be retried. Use Export JSON to keep a copy.',
    conflict:
      'This game was changed in another tab, so changes in this tab are no longer saved. Use Export JSON to keep them, then reload to continue the saved game.',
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
    saving: 'Saving your game before updating…',
    saveFailed:
      'The update was not applied because your game could not be saved on this device. Try again.',
  },
}
