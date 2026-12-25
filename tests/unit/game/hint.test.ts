import { describe, expect, it } from 'vitest'
import { createBoard, digitMask } from '../../../src/domain/board'
import { GameState } from '../../../src/game/state'
import { requestHint, type HintSession } from '../../../src/game/hint'

const solution =
  '534678912672195348198342567859761423426853791713924856961537284287419635345286179'
const original =
  '530070000600195000098000060800060003400803001700020006060000280000419005000080079'
const pointing =
  '004608012000190048108342067809001423400800791713924856001000284287419635345286179'

function makeGame(text: string): GameState {
  return new GameState(createBoard([...text].map(Number)))
}

function session(game: GameState): HintSession {
  const result = requestHint(game)
  if (result.kind !== 'hint')
    throw new Error(`Expected a hint, found ${result.kind}`)
  return result.session
}

describe('progressive hint sessions', () => {
  it('reveals only each stage and does not apply on repeated Next', () => {
    const game = makeGame('0' + solution.slice(1))
    const before = game.snapshot()
    const hint = session(game)
    expect(hint.current()).toEqual({ stage: 1, technique: 'full-house' })
    expect(hint.apply()).toBe('not-revealed')
    expect(hint.advance()).toEqual({
      stage: 2,
      technique: 'full-house',
      units: [0],
    })
    expect(hint.advance()).toEqual({
      stage: 3,
      technique: 'full-house',
      units: [0],
      cells: [0],
      digits: [5],
    })
    expect(hint.advance()).toMatchObject({
      stage: 4,
      canApply: false,
      effects: [{ kind: 'place', cell: 0, digit: 5 }],
    })
    expect(hint.apply()).toBe('not-revealed')
    expect(hint.advance()).toMatchObject({ stage: 5, canApply: true })
    expect(hint.advance()).toMatchObject({ stage: 5, canApply: true })
    expect(game.snapshot()).toEqual(before)
    expect(game.historyCounts()).toEqual({ past: 0, future: 0 })
    expect(hint.apply()).toBe('applied')
    expect(game.hintReadiness()).toEqual({ kind: 'complete' })
    expect(hint.current()).toBeUndefined()
    expect(hint.apply()).toBe('stale')
    expect(game.historyCounts()).toEqual({ past: 1, future: 0 })
    expect(game.undo()).toBe(true)
    expect(game.snapshot()).toEqual(before)
  })

  it('keeps the deterministic clue after note-only changes and reopens the same hint', () => {
    const game = makeGame(pointing)
    const hint = session(game)
    expect(hint.current()).toEqual({ stage: 1, technique: 'pointing' })
    game.toggleNote(1, 5)
    game.toggleNote(10, 5)
    game.toggleNote(19, 5)
    expect(hint.advance()).toEqual({
      stage: 2,
      technique: 'pointing',
      units: [21, 10],
    })
    const another = session(game)
    expect(another.advance()).toEqual(hint.current())
    expect(hint.advance()).toMatchObject({
      stage: 3,
      cells: [28, 37],
      digits: [5],
    })
    const before = game.snapshot()
    hint.advance()
    hint.advance()
    expect(hint.apply()).toBe('applied')
    for (const cell of [1, 10, 19]) {
      expect(game.boardView().candidates[cell] & digitMask(5)).toBe(0)
      expect(game.boardView().manualNotes[cell] & digitMask(5)).toBe(0)
    }
    expect(game.snapshot().eliminations).toHaveLength(1)
    expect(session(game).current()).toMatchObject({
      technique: 'hidden-single',
    })
    expect(game.undo()).toBe(true)
    expect(game.snapshot()).toEqual(before)
    expect(session(game).current()).toMatchObject({ technique: 'pointing' })
  })

  it('invalidates after numeric changes and closing or reading cannot change the board', () => {
    const game = makeGame(original)
    const hint = session(game)
    hint.advance()
    game.setNumber(2, 4)
    const changed = game.snapshot()
    expect(hint.current()).toBeUndefined()
    expect(hint.advance()).toBeUndefined()
    expect(hint.apply()).toBe('stale')
    expect(game.snapshot()).toEqual(changed)
    const next = session(game)
    next.close()
    expect(next.apply()).toBe('stale')
    expect(game.snapshot()).toEqual(changed)
  })

  it('reports conflicts and no-solution without revealing the answer or an incorrect entry', () => {
    const game = makeGame(original)
    game.setNumber(2, 2)
    expect(requestHint(game)).toEqual({ kind: 'no-solution' })
    game.setNumber(2, 5)
    expect(requestHint(game).kind).toBe('conflict')
    expect(requestHint(makeGame(solution))).toEqual({ kind: 'complete' })
  })
})
