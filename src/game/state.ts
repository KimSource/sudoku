import {
  CELL_COUNT,
  DIGITS,
  digitMask,
  FULL_MASK,
  isDigit,
  PEERS,
  rowOf,
  UNIT_CELLS,
  computeBaseCandidates,
  createBoard,
  cellId,
  type CellId,
  type Digit,
  type UnitId,
} from '../domain/board'
import {
  analyzeSolutions,
  findConflicts,
  isComplete,
  type Conflict,
} from '../domain/validation'
import type { Elimination, SolverView } from '../domain/solver-types'
import { verifyElimination } from '../solver/engine'
import type { Difficulty } from '../solver/evaluation'
import { packCell, unpackCell, unpackBoard } from './cell'
import { validateInWorker } from './custom-worker'
import {
  immutableElimination,
  plainElimination,
  removeAcceptedCandidates,
} from './eliminations'
import { HISTORY_LIMIT } from './history-limit'
import type { HistoryRecord, ProofRecord } from './history-record'
import type { SavedProgress } from './save-file'

export { HISTORY_LIMIT }
const NO_ELIMINATIONS: readonly Elimination[] = Object.freeze([])
const CHECKED_IN_WORKER = Symbol('checked in local worker')

interface WorkerAnswer {
  readonly token: typeof CHECKED_IN_WORKER
  readonly solution: Uint8Array
}

interface Snapshot {
  readonly cells: Uint16Array
  readonly eliminations: readonly Elimination[]
}

export interface PuzzleSnapshot extends Snapshot {
  readonly givens: Uint8Array
}

export interface BoardView extends SolverView {
  readonly baseCandidates: Uint16Array
  readonly manualNotes: Uint16Array
  readonly conflictingNotes: Uint16Array
  readonly conflicts: Conflict[]
}

export type HintReadiness =
  | { kind: 'conflict'; conflicts: Conflict[] }
  | { kind: 'empty-candidate'; cell: CellId }
  | { kind: 'missing-digit'; unit: UnitId; digit: Digit }
  | { kind: 'no-solution' }
  | { kind: 'complete' }
  | { kind: 'ready'; view: SolverView }

/** A device-local history that is malformed or cannot be proved. */
export class HistoryRestoreError extends Error {
  constructor(reason: string) {
    super(`Saved game history is invalid: ${reason}`)
    this.name = 'HistoryRestoreError'
  }
}

export class PuzzleValidationError extends Error {
  constructor(readonly status: 'invalid' | 'no-solution' | 'multiple') {
    super(`Puzzle is not uniquely solvable: ${status}`)
    this.name = 'PuzzleValidationError'
  }
}

/**
 * Owns the puzzle, private unique answer and immutable-by-ownership snapshots.
 * Domain actions are synchronous and have no UI, persistence or settings side effects.
 */
export class GameState {
  readonly #givens: Uint8Array
  readonly #answer: Uint8Array
  #present: Snapshot
  #past: Snapshot[] = []
  #future: Snapshot[] = []
  #changes = 0
  /** Private provenance: numbers on the board when each record was accepted. */
  readonly #witness = new WeakMap<Elimination, Uint8Array>()

  constructor(givens: ArrayLike<number>, verified?: WorkerAnswer) {
    this.#givens = createBoard(givens)
    if (verified?.token === CHECKED_IN_WORKER) {
      const answer = createBoard(verified.solution)
      if (
        !isComplete(answer) ||
        !this.#givens.every(
          (given, cell) => given === 0 || given === answer[cell],
        )
      ) {
        throw new Error('Invalid answer from puzzle validation')
      }
      this.#answer = answer
    } else {
      const result = analyzeSolutions(this.#givens)
      if (result.status !== 'unique')
        throw new PuzzleValidationError(result.status)
      this.#answer = result.solution
    }
    this.#present = {
      cells: Uint16Array.from(this.#givens),
      eliminations: NO_ELIMINATIONS,
    }
  }

  /** Only the app-owned worker can supply the private constructor capability. */
  static async prepareCustomPuzzle(
    givens: ArrayLike<number>,
    signal: AbortSignal,
  ): Promise<{ game: GameState; difficulty: Difficulty }> {
    const original = createBoard(givens)
    const result = await validateInWorker(original, signal)
    signal.throwIfAborted()
    if (
      result.status === 'invalid' ||
      result.status === 'no-solution' ||
      result.status === 'multiple'
    ) {
      throw new PuzzleValidationError(result.status)
    }
    if (result.status !== 'unique')
      throw new Error('Invalid response from puzzle validation')
    const { difficulty, solution } = result
    if (
      !['easy', 'normal', 'hard', 'unclassified'].includes(difficulty) ||
      !(solution instanceof Uint8Array)
    ) {
      throw new Error('Invalid response from puzzle validation')
    }
    return {
      game: new GameState(original, { token: CHECKED_IN_WORKER, solution }),
      difficulty,
    }
  }

  /**
   * Portable import: validate the original in the trusted worker, then restore
   * the exact entries and notes with empty history. Records are re-proved in
   * order; if any fails, none are kept and the caller must offer a reset.
   */
  static async prepareSavedGame(
    progress: SavedProgress,
    signal: AbortSignal,
  ): Promise<{
    game: GameState
    difficulty: Difficulty
    eliminations: 'verified' | 'reset'
  }> {
    const { game, difficulty } = await GameState.prepareCustomPuzzle(
      progress.givens,
      signal,
    )
    signal.throwIfAborted()
    const verified = game.#restore(progress.cells, progress.eliminations)
    return { game, difficulty, eliminations: verified ? 'verified' : 'reset' }
  }

  /** Only for a game that has not been played; leaves history empty. */
  #restore(
    packed: ArrayLike<number>,
    records: SavedProgress['eliminations'],
  ): boolean {
    if (this.#past.length || this.#future.length)
      throw new Error('Cannot restore over existing history')
    const { values } = unpackBoard(packed)
    if (
      !this.#givens.every(
        (given, cell) => given === 0 || values[cell] === given,
      )
    )
      throw new RangeError('Saved cells do not match the givens')
    const cells = Uint16Array.from(packed)
    // Re-prove each record against current numbers and the candidates left by
    // previously accepted records, exactly as Apply would, without editing notes.
    let accepted = NO_ELIMINATIONS
    let verified = records !== 'unsupported'
    for (const record of records === 'unsupported' ? [] : records) {
      this.#present = { cells, eliminations: accepted }
      const readiness = this.hintReadiness()
      if (
        readiness.kind !== 'ready' ||
        !verifyElimination(readiness.view, record)
      ) {
        verified = false
        break
      }
      const immutable = immutableElimination(record)
      this.#witness.set(immutable, readiness.view.values)
      accepted = Object.freeze([...accepted, immutable])
    }
    this.#present = {
      cells,
      eliminations: verified ? accepted : NO_ELIMINATIONS,
    }
    return verified
  }

  /** Copies mutable arrays; shared proof data is deeply frozen. No answer included. */
  snapshot(): PuzzleSnapshot {
    return {
      givens: this.#givens.slice(),
      cells: this.#present.cells.slice(),
      eliminations: this.#present.eliminations,
    }
  }

  historyCounts(): { past: number; future: number } {
    return { past: this.#past.length, future: this.#future.length }
  }

  #commit(cells: Uint16Array, eliminations = this.#present.eliminations): void {
    this.#past.push(this.#present)
    if (this.#past.length > HISTORY_LIMIT) this.#past.shift()
    this.#present = { cells, eliminations }
    this.#future = []
    this.#changes++
  }

  /** Increments on every effective edit, undo or redo; for autosave. */
  get changeCount(): number {
    return this.#changes
  }

  undo(): boolean {
    const previous = this.#past.pop()
    if (!previous) return false
    this.#future.push(this.#present)
    this.#present = previous
    this.#changes++
    return true
  }

  redo(): boolean {
    const next = this.#future.pop()
    if (!next) return false
    this.#past.push(this.#present)
    this.#present = next
    this.#changes++
    return true
  }

  setNumber(
    cell: CellId,
    digit: Digit,
    autoCleanConflictingNotes = false,
  ): boolean {
    rowOf(cell)
    if (!isDigit(digit)) throw new RangeError('Invalid digit')
    if (this.#givens[cell] !== 0) return false
    const previous = unpackCell(this.#present.cells[cell])
    if (previous.value === digit) return false

    const cells = this.#present.cells.slice()
    cells[cell] = packCell(digit)
    const directConflict = PEERS[cell].some(
      (peer) => unpackCell(cells[peer]).value === digit,
    )
    if (autoCleanConflictingNotes && !directConflict) {
      const bit = digitMask(digit)
      for (const peer of PEERS[cell]) {
        const { value, notes } = unpackCell(cells[peer])
        if (value === 0 && (notes & bit) !== 0)
          cells[peer] = packCell(0, notes & ~bit)
      }
    }
    // Additional digits only restrict the original proof; keep records even if
    // an addition is contradictory. Hint readiness blocks reasoning in that state.
    // Removing/replacing a digit can invalidate earlier deductions, so reset all.
    this.#commit(
      cells,
      previous.value === 0 ? this.#present.eliminations : NO_ELIMINATIONS,
    )
    return true
  }

  toggleNote(cell: CellId, digit: Digit): boolean {
    rowOf(cell)
    if (!isDigit(digit)) throw new RangeError('Invalid digit')
    if (this.#givens[cell] !== 0) return false
    const { value, notes } = unpackCell(this.#present.cells[cell])
    if (value !== 0) return false
    const cells = this.#present.cells.slice()
    cells[cell] = packCell(0, notes ^ digitMask(digit))
    this.#commit(cells)
    return true
  }

  clearCell(cell: CellId): boolean {
    rowOf(cell)
    if (this.#givens[cell] !== 0 || this.#present.cells[cell] === 0)
      return false
    const { value } = unpackCell(this.#present.cells[cell])
    const cells = this.#present.cells.slice()
    cells[cell] = 0
    this.#commit(
      cells,
      value === 0 ? this.#present.eliminations : NO_ELIMINATIONS,
    )
    return true
  }

  boardView(): BoardView {
    const { values, notes } = unpackBoard(this.#present.cells)
    const baseCandidates = computeBaseCandidates(values)
    const candidates = removeAcceptedCandidates(
      baseCandidates,
      this.#present.eliminations,
    )
    const conflictingNotes = new Uint16Array(CELL_COUNT)
    for (let cell = 0; cell < CELL_COUNT; cell++) {
      // Direct collisions only; a logically removed candidate is not necessarily
      // a direct rule conflict in the player's notes.
      conflictingNotes[cell] = notes[cell] & ~baseCandidates[cell] & FULL_MASK
    }
    return {
      values,
      candidates,
      baseCandidates,
      manualNotes: notes,
      conflictingNotes,
      conflicts: findConflicts(values),
    }
  }

  /** For optional answer-assist UI only; never supplied to the logical solver. */
  wrongCells(): CellId[] {
    const { values } = unpackBoard(this.#present.cells)
    return this.#wrongCells(values)
  }

  #wrongCells(values: Uint8Array): CellId[] {
    const wrong: CellId[] = []
    for (let cell = 0; cell < CELL_COUNT; cell++) {
      if (values[cell] !== 0 && values[cell] !== this.#answer[cell])
        wrong.push(cell)
    }
    return wrong
  }

  /** Check contradictions in the agreed order, without revealing wrong entries or solutions. */
  hintReadiness(): HintReadiness {
    const { values, candidates } = this.boardView()
    return this.#readiness(values, candidates)
  }

  #readiness(values: Uint8Array, candidates: Uint16Array): HintReadiness {
    const conflicts = findConflicts(values)
    if (conflicts.length) return { kind: 'conflict', conflicts }

    for (let cell = 0; cell < CELL_COUNT; cell++) {
      if (values[cell] === 0 && candidates[cell] === 0)
        return { kind: 'empty-candidate', cell }
    }
    for (let unit = 0; unit < UNIT_CELLS.length; unit++) {
      let placed = 0
      let possible = 0
      for (const cell of UNIT_CELLS[unit]) {
        const value = values[cell]
        if (isDigit(value)) placed |= digitMask(value)
        else possible |= candidates[cell]
      }
      const missing = FULL_MASK & ~(placed | possible)
      const digit = DIGITS.find((n) => (missing & digitMask(n)) !== 0)
      if (digit !== undefined) return { kind: 'missing-digit', unit, digit }
    }
    if (this.#wrongCells(values).length !== 0) return { kind: 'no-solution' }
    if (values.every((number) => number !== 0)) return { kind: 'complete' }
    // Deliberately return only the numeric and candidate arrays, not BoardView,
    // notes, answers, or settings. Arrays were copied from the owned snapshot.
    return { kind: 'ready', view: { values, candidates } }
  }

  /** Explicit Apply: rederive the exact proof with the real logical engine. */
  applyElimination(record: Elimination): boolean {
    const readiness = this.hintReadiness()
    if (
      readiness.kind !== 'ready' ||
      !verifyElimination(readiness.view, record)
    )
      return false
    const immutable = immutableElimination(record)
    this.#witness.set(immutable, readiness.view.values.slice())
    const targets = immutable.targets.map(({ cell, digit }) => ({
      cell: cellId(cell.row, cell.col),
      digit,
    }))
    const cells = this.#present.cells.slice()
    for (const { cell, digit } of targets) {
      const { value, notes } = unpackCell(cells[cell])
      cells[cell] = packCell(value, notes & ~digitMask(digit))
    }
    this.#commit(
      cells,
      Object.freeze([...this.#present.eliminations, immutable]),
    )
    return true
  }

  /**
   * Device-local history with private provenance. Proof records are shared
   * once in a table; each snapshot references the last record in its list.
   */
  localHistory(): HistoryRecord {
    const snapshots = [...this.#past, this.#present, ...this.#future]
    const ids = new Map<Elimination, number>()
    const proofs: ProofRecord[] = []
    const cells = new Uint16Array(snapshots.length * CELL_COUNT)
    const leaves = new Int16Array(snapshots.length)
    snapshots.forEach((snapshot, index) => {
      cells.set(snapshot.cells, index * CELL_COUNT)
      let parent = -1
      for (const record of snapshot.eliminations) {
        let id = ids.get(record)
        if (id === undefined) {
          const witness = this.#witness.get(record)
          if (!witness) throw new Error('Missing proof provenance')
          id = proofs.length
          ids.set(record, id)
          proofs.push({
            record: plainElimination(record),
            parent,
            witness: witness.slice(),
          })
        }
        parent = id
      }
      leaves[index] = parent
    })
    return {
      givens: this.#givens.slice(),
      past: this.#past.length,
      future: this.#future.length,
      cells,
      leaves,
      proofs,
    }
  }

  /**
   * Trusted device-local restore: validate the original in the worker, then
   * rebuild the exact snapshots. Each proof is re-proved against its own
   * witness and parent proofs, so later contradictory entries are allowed.
   */
  static async restoreLocalHistory(
    history: HistoryRecord,
    signal: AbortSignal,
  ): Promise<{ game: GameState; difficulty: Difficulty }> {
    const prepared = await GameState.prepareCustomPuzzle(history.givens, signal)
    signal.throwIfAborted()
    prepared.game.#restoreHistory(history)
    return prepared
  }

  #restoreHistory(history: HistoryRecord): void {
    const { past, future, cells, leaves, proofs } = history
    const snapshots = past + 1 + future
    if (
      past + future > HISTORY_LIMIT ||
      cells.length !== snapshots * CELL_COUNT ||
      leaves.length !== snapshots
    )
      throw new HistoryRestoreError('shape')

    const extends_ = (values: Uint8Array, base: Uint8Array) =>
      base.every((digit, cell) => digit === 0 || values[cell] === digit)
    const lists: (readonly Elimination[])[] = []
    proofs.forEach((proof, index) => {
      if (proof.parent < -1 || proof.parent >= index)
        throw new HistoryRestoreError('proof order')
      const witness = createBoard(proof.witness)
      const parentList =
        proof.parent < 0 ? NO_ELIMINATIONS : lists[proof.parent]
      const parentWitness =
        proof.parent < 0 ? this.#givens : proofs[proof.parent].witness
      if (!extends_(witness, parentWitness) || !extends_(witness, this.#givens))
        throw new HistoryRestoreError('proof provenance')
      // Exactly what Apply checked when the record was accepted.
      const candidates = removeAcceptedCandidates(
        computeBaseCandidates(witness),
        parentList,
      )
      const readiness = this.#readiness(witness, candidates)
      if (
        readiness.kind !== 'ready' ||
        !verifyElimination(readiness.view, proof.record)
      )
        throw new HistoryRestoreError('proof')
      const immutable = immutableElimination(proof.record)
      this.#witness.set(immutable, witness)
      lists.push(Object.freeze([...parentList, immutable]))
    })

    const restored: Snapshot[] = []
    for (let index = 0; index < snapshots; index++) {
      const board = cells.slice(index * CELL_COUNT, (index + 1) * CELL_COUNT)
      let values: Uint8Array
      try {
        values = unpackBoard(board).values
      } catch {
        throw new HistoryRestoreError('cells')
      }
      if (!extends_(values, this.#givens) || !this.#givensExact(board))
        throw new HistoryRestoreError('givens')
      const leaf = leaves[index]
      if (leaf < -1 || leaf >= proofs.length)
        throw new HistoryRestoreError('proof reference')
      if (leaf >= 0 && !extends_(values, proofs[leaf].witness))
        throw new HistoryRestoreError('proof provenance')
      restored.push({
        cells: board,
        eliminations: leaf < 0 ? NO_ELIMINATIONS : lists[leaf],
      })
    }
    this.#past = restored.slice(0, past)
    this.#present = restored[past]
    this.#future = restored.slice(past + 1)
  }

  #givensExact(board: Uint16Array): boolean {
    return this.#givens.every(
      (given, cell) => given === 0 || board[cell] === given,
    )
  }
}
