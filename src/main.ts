import './style.css'
import { createPlayPuzzle } from './game/play-puzzle'
import { GameState } from './game/state'
import { setupPwa } from './pwa'
import { SettingsState } from './settings/state'
import { en } from './ui/en'
import { mountPlayBoard } from './ui/play-board'
import { mountPlayMenu } from './ui/play-menu'

document.documentElement.dataset.build =
  import.meta.env.VITE_BUILD_LABEL ?? 'production'

const title = document.getElementById('app-title')
const play = document.getElementById('play')
const menu = document.getElementById('play-menu')
if (!title || !play || !menu) throw new Error('Missing play view')
title.textContent = en.title
document.title = en.title

const game = new GameState(createPlayPuzzle())
const settings = new SettingsState()
const overlays = mountPlayMenu(menu, settings, () => board.refreshSettings())
const board = mountPlayBoard(play, game, settings, overlays)
void setupPwa(() => {
  const { past, future } = game.historyCounts()
  return past > 0 || future > 0
})
