import { vi } from 'vitest'
import type { Board } from '../../../src/domain/board'
import { analyzeSolutions } from '../../../src/domain/validation'
import { evaluateUniquePuzzle } from '../../../src/solver/evaluation'

/** Runs the same checks as the app worker, asynchronously, without a browser. */
export class LocalWorker {
  static instances: LocalWorker[] = []
  onmessage: ((event: MessageEvent<unknown>) => void) | null = null
  terminate = vi.fn()

  constructor() {
    LocalWorker.instances.push(this)
  }

  postMessage(givens: Board): void {
    const analysis = analyzeSolutions(givens)
    const data =
      analysis.status === 'unique'
        ? {
            status: 'unique',
            solution: analysis.solution,
            difficulty: evaluateUniquePuzzle(givens).difficulty,
          }
        : { status: analysis.status }
    queueMicrotask(() =>
      this.onmessage?.(new MessageEvent('message', { data })),
    )
  }
}

/** Stub the browser Worker with the same checks; undo with vi.unstubAllGlobals. */
export function useLocalWorker(): void {
  LocalWorker.instances = []
  vi.stubGlobal('Worker', LocalWorker)
}
