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
import { bindText, onLocaleChange, type Messages, type Pick } from '../i18n'
import { createPuzzleEditor } from './puzzle-editor'

type Screen = 'examples' | 'direct' | 'paste' | 'import'
type Stage = 'choose' | 'prepare' | 'recover' | 'confirm'

export function createNewGameDialog(
  controller: NewGameController,
  settings: SettingsState,
  onStart: () => void,
) {
  /** A picker from the New Game catalog section. */
  const ng =
    (pick: (text: Messages['newGame']) => string): Pick =>
    (m) =>
      pick(m.newGame)
  let screen: Screen = 'examples'
  let stage: Stage = 'choose'
  let editor: ReturnType<typeof createPuzzleEditor> | undefined
  const content = document.createElement('div')
  content.className = 'new-game-content'

  const choices = document.createElement('div')
  choices.className = 'new-game-choices'
  const difficulty = document.createElement('select')
  for (const tier of EXAMPLE_DIFFICULTIES) {
    difficulty.add(
      bindText(
        new Option('', tier),
        ng((text) => text.difficulties[tier]),
      ),
    )
  }
  const example = document.createElement('select')
  const start = button(
    ng((text) => text.start),
    () => {
      const selection = {
        difficulty: difficulty.value as ExampleDifficulty,
        index: Number(example.value),
      }
      void prepare(() => controller.request(selection))
    },
  )
  start.className = 'new-game-primary'
  const enterPuzzle = button(
    ng((text) => text.direct),
    () => openEditor('direct'),
  )
  const pastePuzzle = button(
    ng((text) => text.paste),
    () => openEditor('paste'),
  )
  const importSave = button(
    ng((text) => text.importSave),
    () => openEditor('import'),
  )
  const methods = document.createElement('div')
  methods.className = 'new-game-actions'
  methods.append(enterPuzzle, pastePuzzle, importSave)
  choices.append(
    labeled(
      ng((text) => text.difficulty),
      difficulty,
    ),
    labeled(
      ng((text) => text.example),
      example,
    ),
    start,
    methods,
  )

  const direct = pane(ng((text) => text.direct))

  const pasted = pane(ng((text) => text.paste))
  const pasteHelp = document.createElement('p')
  pasteHelp.id = 'paste-puzzle-help'
  bindText(
    pasteHelp,
    ng((text) => text.pasteInstruction),
  )
  const pasteInput = document.createElement('textarea')
  pasteInput.rows = 5
  pasteInput.spellcheck = false
  pasteInput.setAttribute('autocapitalize', 'off')
  pasteInput.setAttribute('autocomplete', 'off')
  pasteInput.setAttribute('aria-describedby', pasteHelp.id)
  pasteInput.addEventListener('input', clearError)
  pasted.element.append(
    pasteHelp,
    labeled(
      ng((text) => text.pasteInput),
      pasteInput,
    ),
  )

  const imported = pane(ng((text) => text.importSave))
  const importHelp = document.createElement('p')
  importHelp.id = 'import-save-help'
  bindText(
    importHelp,
    ng((text) => text.importInstruction),
  )
  const fileInput = document.createElement('input')
  fileInput.type = 'file'
  fileInput.accept = '.json,application/json'
  fileInput.setAttribute('aria-describedby', importHelp.id)
  fileInput.addEventListener('change', clearError)
  imported.element.append(
    importHelp,
    labeled(
      ng((text) => text.saveFile),
      fileInput,
    ),
  )

  const editActions = document.createElement('div')
  editActions.className = 'new-game-actions'
  const validate = button(
    ng((text) => (screen === 'import' ? text.importFile : text.validate)),
    validatePuzzle,
  )
  validate.className = 'new-game-primary'
  editActions.append(
    button(
      ng((text) => text.back),
      goBack,
    ),
    validate,
  )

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
  bindText(
    question,
    ng((text) => text.confirm),
  )
  const replace = button(
    ng((text) => text.replace),
    () => {
      if (controller.confirm()) finish()
    },
  )
  replace.className = 'new-game-primary'
  const confirmActions = document.createElement('div')
  confirmActions.className = 'new-game-actions'
  confirmActions.append(
    button(
      ng((text) => text.back),
      goBack,
    ),
    replace,
  )
  confirmation.append(question, confirmActions)

  const recovery = document.createElement('div')
  recovery.className = 'new-game-confirmation'
  const recoveryReason = document.createElement('p')
  bindText(
    recoveryReason,
    ng((text) => text.recover),
  )
  const recoveryQuestion = document.createElement('p')
  bindText(
    recoveryQuestion,
    ng((text) => text.recoverQuestion),
  )
  const resetRecords = button(
    ng((text) => text.resetRecords),
    () => {
      const result = controller.acceptRecovery()
      if (result === 'started') finish()
      else if (result === 'confirm') {
        show('confirm')
        dialog.focusTitle()
      }
    },
  )
  resetRecords.className = 'new-game-primary'
  const recoveryActions = document.createElement('div')
  recoveryActions.className = 'new-game-actions'
  recoveryActions.append(
    button(
      ng((text) => text.back),
      goBack,
    ),
    resetRecords,
  )
  recovery.append(recoveryReason, recoveryQuestion, recoveryActions)
  content.append(
    choices,
    direct.element,
    pasted.element,
    imported.element,
    progress,
    error,
    editActions,
    recovery,
    confirmation,
  )

  const dialog = createDialog(
    'new-game-dialog',
    ng((text) => text.title),
    content,
    {
      dismissLabel: ng((text) => text.cancel),
      onDismiss: () => {
        controller.cancel()
        releaseEditor()
      },
    },
  )

  function refreshExamples(): void {
    const count = exampleCount(difficulty.value as ExampleDifficulty)
    example.replaceChildren()
    for (let index = 0; index < count; index++) {
      example.add(
        bindText(
          new Option('', String(index)),
          ng((text) => text.exampleName(index + 1)),
        ),
      )
    }
  }

  function show(next: Stage): void {
    stage = next
    const editing = stage === 'choose' || stage === 'prepare'
    const busy = stage === 'prepare'
    const directVisible = editing && screen === 'direct'
    choices.hidden = !editing || screen !== 'examples'
    direct.element.hidden = !directVisible
    pasted.element.hidden = !editing || screen !== 'paste'
    imported.element.hidden = !editing || screen !== 'import'
    editActions.hidden = !editing || screen === 'examples'
    // Re-evaluates the bound label for the current screen.
    bindText(
      validate,
      ng((text) => (screen === 'import' ? text.importFile : text.validate)),
    )
    progress.hidden = !busy
    if (!busy) bindText(progressText, () => '')
    recovery.hidden = stage !== 'recover'
    confirmation.hidden = stage !== 'confirm'
    start.disabled = difficulty.disabled = example.disabled = busy
    enterPuzzle.disabled = pastePuzzle.disabled = validate.disabled = busy
    importSave.disabled = busy
    pasteInput.disabled = fileInput.disabled = busy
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
    bindText(error, () => '')
    pasteInput.removeAttribute('aria-invalid')
    fileInput.removeAttribute('aria-invalid')
  }

  function showError(message: Pick, invalidInput = true): void {
    error.hidden = false
    bindText(error, message)
    if (screen === 'paste' && invalidInput)
      pasteInput.setAttribute('aria-invalid', 'true')
    if (screen === 'import' && invalidInput)
      fileInput.setAttribute('aria-invalid', 'true')
  }

  function openEditor(mode: Exclude<Screen, 'examples'>): void {
    if (mode === 'direct' && !editor) {
      editor = createPuzzleEditor(settings, clearError)
      editor.reset()
    }
    screen = mode
    clearError()
    show('choose')
    const { heading } = { direct, paste: pasted, import: imported }[mode]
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

    const opener = {
      direct: enterPuzzle,
      paste: pastePuzzle,
      import: importSave,
      examples: start,
    }[screen]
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
          ng((text) =>
            parsed.kind === 'character'
              ? text.invalidCharacter
              : text.invalidLength(parsed.count),
          ),
        )
        pasteInput.focus()
      }
    } else if (screen === 'import') {
      const file = fileInput.files?.[0]
      if (file) void prepare(() => controller.requestSaveFile(file))
      else {
        showError(ng((text) => text.chooseFile))
        fileInput.focus()
      }
    }
  }

  async function prepare(
    begin: () => Promise<PreparationResult>,
  ): Promise<void> {
    if (stage !== 'choose') return
    clearError()
    show('prepare')
    const busyScreen = screen
    bindText(
      progressText,
      ng(
        (text) =>
          ({
            examples: text.preparing,
            direct: text.validating,
            paste: text.validating,
            import: text.checkingFile,
          })[busyScreen],
      ),
    )
    dialog.focusTitle()
    const result = await begin()
    switch (result) {
      case 'started':
        finish()
        break
      case 'confirm':
      case 'recover':
        show(result)
        dialog.focusTitle()
        break
      case 'too-large':
      case 'syntax':
      case 'format':
      case 'version':
      case 'structure':
      case 'givens-mismatch':
        show('choose')
        showError(ng((text) => text.saveProblems[result]))
        validate.focus()
        break
      case 'failed':
        show('choose')
        {
          const failedScreen = screen
          showError(
            ng(
              (text) =>
                ({
                  examples: text.failure,
                  direct: text.validationFailure,
                  paste: text.validationFailure,
                  import: text.importFailure,
                })[failedScreen],
            ),
            false,
          )
        }
        if (screen === 'examples') start.focus()
        else validate.focus()
        break
      case 'invalid':
      case 'no-solution':
      case 'multiple':
        show('choose')
        if (screen === 'direct' && result === 'invalid')
          editor?.showDuplicates()
        {
          const imported = screen === 'import'
          showError(
            ng((text) =>
              imported
                ? {
                    invalid: text.importInvalid,
                    'no-solution': text.importNoSolution,
                    multiple: text.importMultiple,
                  }[result]
                : {
                    invalid: text.invalid,
                    'no-solution': text.noSolution,
                    multiple: text.multiple,
                  }[result],
            ),
          )
        }
        if (screen === 'examples') start.focus()
        else validate.focus()
        break
    }
  }

  difficulty.addEventListener('change', refreshExamples)
  // Static labels follow bindings; the grid editor renders its own labels.
  onLocaleChange(() => editor?.refresh())

  return {
    element: dialog.element,
    open(opener: HTMLElement): void {
      if (dialog.element.open) return
      difficulty.value = controller.current?.example?.difficulty ?? 'easy'
      refreshExamples()
      screen = 'examples'
      pasteInput.value = ''
      fileInput.value = ''
      clearError()
      show('choose')
      dialog.open(opener)
    },
  }
}

function pane(title: Pick) {
  const element = document.createElement('section')
  element.className = 'new-game-pane'
  const heading = bindText(document.createElement('h3'), title)
  heading.tabIndex = -1
  element.append(heading)
  return { element, heading }
}

function labeled(
  text: Pick,
  input: HTMLSelectElement | HTMLTextAreaElement | HTMLInputElement,
): HTMLLabelElement {
  const label = document.createElement('label')
  label.className = 'setting-choice'
  label.append(bindText(document.createElement('span'), text), input)
  return label
}
