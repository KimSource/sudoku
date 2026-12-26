import { createBoard, type Board } from '../domain/board'
import { evaluatePuzzle, type Difficulty } from '../solver/evaluation'
import { GameState } from './state'

export const EXAMPLE_DIFFICULTIES = [
  'easy',
  'normal',
  'hard',
] as const satisfies readonly Exclude<Difficulty, 'unclassified'>[]
export type ExampleDifficulty = (typeof EXAMPLE_DIFFICULTIES)[number]

export interface ExampleSelection {
  readonly difficulty: ExampleDifficulty
  readonly index: number
}

// Ordered, verified local examples. Normal's first example preserves the Pointing lesson.
const catalog: Readonly<Record<ExampleDifficulty, readonly string[]>> = {
  easy: [
    '003002070091005602000631500050047300310250007070813000007069100009308400630100790',
    '610080000700326000029000070900070001500901003800040007070000490000532006000090082',
  ],
  normal: [
    '004608012000190048108342067809001423400800791713924856001000284287419635345286179',
    '506402090000910000002000000000009000600050300390180004140003806800000000000020001',
  ],
  hard: [
    '000890200095020000000670309030000050700000004946000000200009007010002063070508000',
    '000680102002010000300450008070000020500000003834000000100008005090001047050206000',
  ],
}

export function exampleCount(difficulty: ExampleDifficulty): number {
  return catalog[difficulty].length
}

export function exampleGivens({ difficulty, index }: ExampleSelection): Board {
  const text = catalog[difficulty]?.[index]
  if (!text) throw new RangeError('Unknown puzzle example')
  return createBoard(Array.from(text, Number))
}

export function prepareExample(selection: ExampleSelection): GameState {
  const givens = exampleGivens(selection)
  const evaluation = evaluatePuzzle(givens)
  if (
    evaluation.status !== 'solved' ||
    evaluation.difficulty !== selection.difficulty
  ) {
    throw new Error('Puzzle example did not match its difficulty')
  }
  return new GameState(givens)
}
