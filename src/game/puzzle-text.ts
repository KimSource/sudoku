import { CELL_COUNT, createBoard, type Board } from '../domain/board'

type PuzzleText =
  | { kind: 'valid'; givens: Board }
  | { kind: 'character' }
  | { kind: 'length'; count: number }

export function parsePuzzleText(input: string): PuzzleText {
  const cells = input.replace(/\s/g, '')
  if (/[^0-9.]/.test(cells)) return { kind: 'character' }
  if (cells.length !== CELL_COUNT)
    return { kind: 'length', count: cells.length }
  return {
    kind: 'valid',
    givens: createBoard(
      Array.from(cells, (cell) => (cell === '.' ? 0 : Number(cell))),
    ),
  }
}
