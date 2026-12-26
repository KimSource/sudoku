import './style.css'
import { prepareExample } from './game/examples'
import { NewGameController } from './game/new-game'
import { GameState } from './game/state'
import { AutoSave } from './persistence/autosave'
import { openDeviceStorage, type StoredRecords } from './persistence/idb'
import {
  decodeGame,
  decodeSettings,
  encodeGame,
  encodeSettings,
  storedRevision,
} from './persistence/records'
import { setupPwa } from './pwa'
import { SettingsState } from './settings/state'
import { button } from './ui/button'
import {
  bindText,
  currentLocale,
  detectLocale,
  onLocaleChange,
  setLocale,
  t,
} from './i18n'
import { createNewGameDialog } from './ui/new-game-dialog'
import { mountPlayBoard } from './ui/play-board'
import { mountPlayMenu } from './ui/play-menu'
import { mountStorageStatus } from './ui/storage-status'

document.documentElement.dataset.build =
  import.meta.env.VITE_BUILD_LABEL ?? 'production'

function view(id: string): HTMLElement {
  const element = document.getElementById(id)
  if (!element) throw new Error(`Missing app element: ${id}`)
  return element
}

const play = view('play')
const difficulty = view('game-difficulty')
const completion = view('game-completion')
// First paint follows the browser language; a saved choice applies on load.
setLocale(detectLocale(navigator.languages ?? [navigator.language]))
bindText(view('app-title'), (m) => m.title)

const settings = new SettingsState()
const games = new NewGameController(async (example, signal) => {
  // Give the modal a paint before running the small, synchronous local validation.
  await new Promise<void>((resolve) => {
    if (document.hidden) window.setTimeout(resolve, 0)
    else requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  })
  signal.throwIfAborted()
  return prepareExample(example)
})
let board: ReturnType<typeof mountPlayBoard> | undefined
const activeSnapshot = () => games.current?.game.snapshot()
const storageStatus = mountStorageStatus(view('storage'), activeSnapshot)
const storage = openDeviceStorage()
const autosave = new AutoSave({
  storage,
  encodeGame: (revision) =>
    games.current ? encodeGame(games.current, revision) : undefined,
  encodeSettings: () => encodeSettings(settings.current),
  onState: storageStatus.setState,
})
/** The game change count last handed to autosave. */
let savedChanges = -1

const menu = mountPlayMenu(
  view('play-menu'),
  settings,
  () => {
    refreshSettings()
    autosave.settingsChanged()
  },
  activeSnapshot,
)
const newGame = createNewGameDialog(games, settings, () => {
  showGame()
  // Only a confirmed new game or import replaces the stored game.
  autosave.gameReplaced()
})
const newGameButton = button(
  (m) => m.newGame.title,
  () => newGame.open(newGameButton),
)
newGameButton.setAttribute('aria-haspopup', 'dialog')
newGameButton.setAttribute('aria-controls', newGame.element.id)
view('new-game-action').append(newGameButton)
view('new-game-overlay').append(newGame.element)

function refreshSettings(): void {
  document.documentElement.dataset.theme = settings.current.theme
  const locale =
    settings.current.language ??
    detectLocale(navigator.languages ?? [navigator.language])
  // A locale change re-renders the board through the listener below.
  if (locale !== currentLocale()) setLocale(locale)
  else board?.refreshSettings()
}

// Re-render dynamic text in place: board labels, the open hint stage and the
// completion message. Game state, selection and entry mode are untouched.
onLocaleChange(() => board?.refreshSettings())

function showCompletion(complete: boolean): void {
  const text = complete ? t().newGame.complete : ''
  if (completion.textContent !== text) completion.textContent = text
  // Rendering also follows selection and hint previews; save real changes only.
  const changes = games.current?.game.changeCount
  if (changes !== undefined && changes !== savedChanges) {
    savedChanges = changes
    autosave.gameChanged()
  }
}

function showGame(): void {
  const current = games.current
  if (!current) return
  if (board) board.dispose()
  else play.replaceChildren()
  bindText(difficulty, (m) => m.newGame.difficulties[current.difficulty])
  difficulty.hidden = false
  savedChanges = current.game.changeCount
  board = mountPlayBoard(
    play,
    current.game,
    settings,
    {
      openHelp: menu.openHelp,
      get modalOpen() {
        return menu.modalOpen || newGame.element.open
      },
    },
    showCompletion,
  )
}

/** Load settings and the saved game before offering New Game. */
async function restore(): Promise<void> {
  let records: StoredRecords | undefined
  try {
    records = await storage.load()
  } catch {
    storageStatus.setNotice((m) => m.storage.unavailable)
  }
  if (records?.settings !== undefined) {
    try {
      settings.replace(decodeSettings(records.settings))
    } catch {
      // Keep the unreadable record until the player changes a setting.
      storageStatus.setNotice((m) => m.storage.settingsFailed)
    }
  }
  refreshSettings()

  let locked = false
  if (records?.game !== undefined) {
    try {
      const saved = decodeGame(records.game)
      const { game } = await GameState.restoreLocalHistory(
        saved.history,
        new AbortController().signal,
      )
      games.adopt({
        game,
        difficulty: saved.difficulty,
        example: saved.example,
      })
    } catch {
      // Never overwrite it silently; only a confirmed new game or import does.
      locked = true
      storageStatus.setNotice((m) => m.storage.restoreFailed)
    }
  }
  storageStatus.setState('saved')
  autosave.begin(storedRevision(records?.game), locked)
  newGameButton.disabled = false
  if (games.current) showGame()
  else newGame.open(newGameButton)
}

const empty = document.createElement('p')
empty.className = 'play-empty'
bindText(empty, (m) => m.newGame.noPuzzle)
play.append(empty)
refreshSettings()
newGameButton.disabled = true
void restore()

void setupPwa(() => autosave.flush())
