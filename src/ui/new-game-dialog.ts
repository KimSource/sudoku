import {
  EXAMPLE_DIFFICULTIES,
  exampleCount,
  type ExampleDifficulty,
} from '../game/examples'
import type { NewGameController, PreparationResult } from '../game/new-game'
import { parsePuzzleText } from '../game/puzzle-text'
import type { SettingsState } from '../settings/state'
import { button } from './button'
import { createDialog } from './dialog'
import { en } from './en'
import { createPuzzleEditor } from './puzzle-editor'

type Screen = 'examples' | 'direct' | 'paste'
type Stage = 'choose' | 'prepare' | 'confirm'

export function createNewGameDialog(
  controller: NewGameController,
  settings: SettingsState,
  onStart: () => void,
) {
  const text = en.newGame
  let screen: Screen = 'examples'
  let stage: Stage = 'choose'
  let editor: ReturnType<typeof createPuzzleEditor> | undefined
  const content = document.createElement('div')
  content.className = 'new-game-content'

  const choices = document.createElement('div')
  choices.className = 'new-game-choices'
  const difficulty = document.createElement('select')
  for (const tier of EXAMPLE_DIFFICULTIES) {
    difficulty.add(new Option(text.difficulties[tier], tier))
  }
  const example = document.createElement('select')
  const start = button(text.start, () => {
    const selection = {
      difficulty: difficulty.value as ExampleDifficulty,
      index: Number(example.value),
    }
    void prepare(() => controller.request(selection))
  })
  start.className = 'new-game-primary'
  const enterPuzzle = button(text.direct, () => openEditor('direct'))
  const pastePuzzle = button(text.paste, () => openEditor('paste'))
  const methods = document.createElement('div')
  methods.className = 'new-game-actions'
  methods.append(enterPuzzle, pastePuzzle)
  choices.append(
    labeled(text.difficulty, difficulty),
    labeled(text.example, example),
    start,
    methods,
  )

  const direct = pane(text.direct)

  const pasted = pane(text.paste)
  const pasteHelp = document.createElement('p')
  pasteHelp.id = 'paste-puzzle-help'
  pasteHelp.textContent = text.pasteInstruction
  const pasteInput = document.createElement('textarea')
  pasteInput.rows = 5
  pasteInput.spellcheck = false
  pasteInput.setAttribute('autocapitalize', 'off')
  pasteInput.setAttribute('autocomplete', 'off')
  pasteInput.setAttribute('aria-describedby', pasteHelp.id)
  pasteInput.addEventListener('input', clearError)
  pasted.element.append(pasteHelp, labeled(text.pasteInput, pasteInput))

  const editActions = document.createElement('div')
  editActions.className = 'new-game-actions'
  const validate = button(text.validate, validatePuzzle)
  validate.className = 'new-game-primary'
  editActions.append(button(text.back, goBack), validate)

  const progress = document.createElement('div')
  progress.className = 'new-game-progress'
  progress.setAttribute('role', 'status')
  const spinner = document.createElement('span')
  spinner.className = 'new-game-spinner'
  spinner.setAttribute('aria-hidden', 'true')
  const progressText = document.createElement('span')
  progress.append(spinner, progressText)
  const error = document.createElement('p')
  error.className = 'new-game-error'
  error.setAttribute('role', 'alert')
  error.hidden = true

  const confirmation = document.createElement('div')
  confirmation.className = 'new-game-confirmation'
  const question = document.createElement('p')
  question.textContent = text.confirm
  const replace = button(text.replace, () => {
    if (controller.confirm()) finish()
  })
  replace.className = 'new-game-primary'
  const confirmActions = document.createElement('div')
  confirmActions.className = 'new-game-actions'
  confirmActions.append(button(text.back, goBack), replace)
  confirmation.append(question, confirmActions)
  content.append(
    choices,
    direct.element,
    pasted.element,
    progress,
    error,
    editActions,
    confirmation,
  )

  const dialog = createDialog('new-game-dialog', text.title, content, {
    dismissLabel: text.cancel,
    onDismiss: () => {
      controller.cancel()
      releaseEditor()
    },
  })

  function refreshExamples(): void {
    const count = exampleCount(difficulty.value as ExampleDifficulty)
    example.replaceChildren()
    for (let index = 0; index < count; index++) {
      example.add(new Option(text.exampleName(index + 1), String(index)))
    }
  }

  function show(next: Stage): void {
    stage = next
    const editing = stage !== 'confirm'
    const busy = stage === 'prepare'
    const directVisible = editing && screen === 'direct'
    choices.hidden = !editing || screen !== 'examples'
    direct.element.hidden = !directVisible
    pasted.element.hidden = !editing || screen !== 'paste'
    editActions.hidden = !editing || screen === 'examples'
    progress.hidden = !busy
    if (!busy) progressText.textContent = ''
    confirmation.hidden = editing
    start.disabled = difficulty.disabled = example.disabled = busy
    enterPuzzle.disabled = pastePuzzle.disabled = validate.disabled = busy
    pasteInput.disabled = busy
    if (editor) {
      editor.element.inert = busy
      if (!directVisible) editor.element.remove()
      else if (editor.element.parentElement !== direct.element)
        direct.element.append(editor.element)
    }
    choices.setAttribute('aria-busy', String(busy))
    dialog.element.classList.toggle('new-game-editor-dialog', directVisible)
  }

  function clearError(): void {
    error.hidden = true
    error.textContent = ''
    pasteInput.removeAttribute('aria-invalid')
  }

  function showError(message: string, invalidInput = true): void {
    error.hidden = false
    error.textContent = message
    if (screen === 'paste' && invalidInput)
      pasteInput.setAttribute('aria-invalid', 'true')
  }

  function openEditor(mode: 'direct' | 'paste'): void {
    if (mode === 'direct' && !editor) {
      editor = createPuzzleEditor(settings, clearError)
      editor.reset()
    }
    screen = mode
    clearError()
    show('choose')
    const { heading } = mode === 'direct' ? direct : pasted
    heading.focus()
  }

  function goBack(): void {
    clearError()
    if (stage !== 'choose') {
      controller.cancel()
      show('choose')
      if (screen === 'examples') start.focus()
      else validate.focus()
      return
    }

    const opener = screen === 'direct' ? enterPuzzle : pastePuzzle
    screen = 'examples'
    show('choose')
    opener.focus()
  }

  function finish(): void {
    releaseEditor()
    dialog.close()
    onStart()
  }

  function releaseEditor(): void {
    editor?.element.remove()
    editor = undefined
  }

  function validatePuzzle(): void {
    if (screen === 'direct' && editor) {
      const { givens } = editor
      void prepare(() => controller.requestCustom(givens))
    } else if (screen === 'paste') {
      const parsed = parsePuzzleText(pasteInput.value)
      if (parsed.kind === 'valid') {
        void prepare(() => controller.requestCustom(parsed.givens))
      } else {
        showError(
          parsed.kind === 'character'
            ? text.invalidCharacter
            : text.invalidLength(parsed.count),
        )
        pasteInput.focus()
      }
    }
  }

  async function prepare(
    begin: () => Promise<PreparationResult>,
  ): Promise<void> {
    if (stage !== 'choose') return
    clearError()
    show('prepare')
    progressText.textContent =
      screen === 'examples' ? text.preparing : text.validating
    dialog.focusTitle()
    const result = await begin()
    switch (result) {
      case 'started':
        finish()
        break
      case 'confirm':
        show('confirm')
        dialog.focusTitle()
        break
      case 'failed':
        show('choose')
        showError(
          screen === 'examples' ? text.failure : text.validationFailure,
          false,
        )
        if (screen === 'examples') start.focus()
        else validate.focus()
        break
      case 'invalid':
      case 'no-solution':
      case 'multiple':
        show('choose')
        if (screen === 'direct' && result === 'invalid')
          editor?.showDuplicates()
        showError(
          {
            invalid: text.invalid,
            'no-solution': text.noSolution,
            multiple: text.multiple,
          }[result],
        )
        if (screen === 'examples') start.focus()
        else validate.focus()
        break
    }
  }

  difficulty.addEventListener('change', refreshExamples)

  return {
    element: dialog.element,
    open(opener: HTMLElement): void {
      if (dialog.element.open) return
      difficulty.value = controller.current?.example?.difficulty ?? 'easy'
      refreshExamples()
      screen = 'examples'
      pasteInput.value = ''
      clearError()
      show('choose')
      dialog.open(opener)
    },
  }
}

function pane(title: string) {
  const element = document.createElement('section')
  element.className = 'new-game-pane'
  const heading = document.createElement('h3')
  heading.textContent = title
  heading.tabIndex = -1
  element.append(heading)
  return { element, heading }
}

function labeled(
  text: string,
  input: HTMLSelectElement | HTMLTextAreaElement,
): HTMLLabelElement {
  const label = document.createElement('label')
  label.className = 'setting-choice'
  label.append(text, input)
  return label
}
