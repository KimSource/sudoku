import './style.css'
import { createPlayPuzzle } from './game/play-puzzle'
import { GameState } from './game/state'
import { setupPwa } from './pwa'
import { en } from './ui/en'
import { mountPlayBoard } from './ui/play-board'

document.documentElement.dataset.build =
  import.meta.env.VITE_BUILD_LABEL ?? 'production'

const title = document.getElementById('app-title')
const play = document.getElementById('play')
if (!title || !play) throw new Error('Missing play view')
title.textContent = en.title
document.title = en.title

const game = new GameState(createPlayPuzzle())
mountPlayBoard(play, game)
void setupPwa(() => {
  const { past, future } = game.historyCounts()
  return past > 0 || future > 0
})
