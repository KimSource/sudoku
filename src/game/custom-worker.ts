import type { Board } from '../domain/board'
import type { Difficulty } from '../solver/evaluation'

export type CustomValidation =
  | { status: 'invalid' | 'no-solution' | 'multiple' }
  | { status: 'unique'; solution: Board; difficulty: Difficulty }

export async function validateInWorker(
  givens: Board,
  signal: AbortSignal,
): Promise<CustomValidation> {
  signal.throwIfAborted()
  const worker = new Worker(
    new URL('./custom-validation.worker.ts', import.meta.url),
    { type: 'module' },
  )
  return new Promise((resolve, reject) => {
    let finished = false

    function finish(complete: () => void): void {
      if (finished) return
      finished = true
      signal.removeEventListener('abort', abort)
      worker.terminate()
      complete()
    }

    function abort(): void {
      finish(() => reject(signal.reason))
    }

    function fail(): void {
      finish(() => reject(new Error('Puzzle validation worker failed')))
    }

    worker.onmessage = ({ data }: MessageEvent<CustomValidation>) =>
      finish(() => resolve(data))
    worker.onerror = (event) => {
      event.preventDefault()
      fail()
    }
    worker.onmessageerror = fail
    signal.addEventListener('abort', abort, { once: true })
    try {
      worker.postMessage(givens)
    } catch (error) {
      finish(() => reject(error))
    }
  })
}
