import { createBoard } from '../domain/board'

export function createPlayPuzzle(): Uint8Array {
  return createBoard(
    Array.from(
      '004608012000190048108342067809001423400800791713924856001000284287419635345286179',
      Number,
    ),
  )
}
