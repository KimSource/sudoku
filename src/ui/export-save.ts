import { createSaveFile, serializeSaveFile } from '../game/save-file'
import type { PuzzleSnapshot } from '../game/state'
import { downloadText } from './download'

/** Download the portable JSON v1 save of a game snapshot. */
export function exportSaveFile(snapshot: PuzzleSnapshot): void {
  downloadText(
    'sudoku-save.json',
    serializeSaveFile(createSaveFile(snapshot)),
    'application/json',
  )
}
