import {
  EXAMPLE_DIFFICULTIES,
  exampleCount,
  type ExampleDifficulty,
} from '../game/examples'
import type { NewGameController } from '../game/new-game'
import { button } from './button'
import { createDialog } from './dialog'
import { en } from './en'

export function createNewGameDialog(
  controller: NewGameController,
  onStart: () => void,
) {
  const text = en.newGame
  const content = document.createElement('div')
  content.className = 'new-game-content'
  const choices = document.createElement('div')
  choices.className = 'new-game-choices'
  const difficulty = document.createElement('select')
  for (const tier of EXAMPLE_DIFFICULTIES) {
    difficulty.add(new Option(text.difficulties[tier], tier))
  }
  const example = document.createElement('select')
  const start = button(text.start, () => void startPuzzle())
  start.className = 'new-game-primary'
  choices.append(
    labeled(text.difficulty, difficulty),
    labeled(text.example, example),
    start,
  )

  const progress = document.createElement('div')
  progress.className = 'new-game-progress'
  progress.setAttribute('role', 'status')
  progress.hidden = true
  const spinner = document.createElement('span')
  spinner.className = 'new-game-spinner'
  spinner.setAttribute('aria-hidden', 'true')
  progress.append(spinner, text.preparing)

  const error = document.createElement('p')
  error.className = 'new-game-error'
  error.setAttribute('role', 'alert')
  error.hidden = true
  error.textContent = text.failure

  const confirmation = document.createElement('div')
  confirmation.className = 'new-game-confirmation'
  confirmation.hidden = true
  const question = document.createElement('p')
  question.textContent = text.confirm
  const replace = button(text.replace, () => {
    if (controller.confirm()) finish()
  })
  replace.className = 'new-game-primary'
  confirmation.append(question, replace)
  content.append(error, choices, progress, confirmation)

  const dialog = createDialog('new-game-dialog', text.title, content, {
    dismissLabel: text.cancel,
    onDismiss: () => controller.cancel(),
  })

  function refreshExamples(): void {
    const count = exampleCount(difficulty.value as ExampleDifficulty)
    example.replaceChildren()
    for (let index = 0; index < count; index++) {
      example.add(new Option(text.exampleName(index + 1), String(index)))
    }
  }

  function show(stage: 'choose' | 'prepare' | 'confirm'): void {
    choices.hidden = stage === 'confirm'
    progress.hidden = stage !== 'prepare'
    confirmation.hidden = stage !== 'confirm'
    start.disabled = difficulty.disabled = example.disabled = stage !== 'choose'
    choices.setAttribute('aria-busy', String(stage === 'prepare'))
  }

  function finish(): void {
    dialog.close()
    onStart()
  }

  async function startPuzzle(): Promise<void> {
    if (start.disabled) return
    const selection = {
      difficulty: difficulty.value as ExampleDifficulty,
      index: Number(example.value),
    }
    error.hidden = true
    show('prepare')
    dialog.focusTitle()
    const result = await controller.request(selection)
    if (result === 'started') finish()
    else if (result === 'confirm') {
      show('confirm')
      dialog.focusTitle()
    } else if (result === 'failed') {
      show('choose')
      error.hidden = false
      start.focus()
    }
  }

  difficulty.addEventListener('change', refreshExamples)

  return {
    element: dialog.element,
    open(opener: HTMLElement): void {
      if (dialog.element.open) return
      difficulty.value = controller.current?.example.difficulty ?? 'easy'
      refreshExamples()
      error.hidden = true
      show('choose')
      dialog.open(opener)
    },
  }
}

function labeled(text: string, select: HTMLSelectElement): HTMLLabelElement {
  const label = document.createElement('label')
  label.className = 'setting-choice'
  label.append(text, select)
  return label
}
