import type { Board } from '../domain/board'
import { analyzeSolutions } from '../domain/validation'
import { evaluateUniquePuzzle } from '../solver/evaluation'
import type { CustomValidation } from './custom-worker'

const scope = self as unknown as {
  onmessage: (event: MessageEvent<Board>) => void
  postMessage(result: CustomValidation): void
}

scope.onmessage = ({ data: givens }) => {
  const analysis = analyzeSolutions(givens)
  if (analysis.status !== 'unique') {
    scope.postMessage({ status: analysis.status })
    return
  }

  const { difficulty } = evaluateUniquePuzzle(givens)
  scope.postMessage({
    status: 'unique',
    solution: analysis.solution,
    difficulty,
  })
}
