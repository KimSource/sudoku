# Play board

The app opens New Game at `/sudoku/` when there is no active game. Choose an Easy, Normal, or Hard local example. Each tier has two fixed examples, and Normal Example 1 is the Pointing puzzle. Preparation checks uniqueness and verifies the requested difficulty using the logical evaluator before starting a game.

You can cancel while a puzzle is preparing. When a game is active, a validated puzzle waits for confirmation before replacing it. Cancellation and preparation failure preserve the current board, history, settings, and hint. Starting another puzzle gives it a fresh board and history while keeping the app's settings. If the first dialog is dismissed, use the header's New Game button to open it again.

Use **Enter puzzle** to define givens in an empty board. The editor uses the same coordinates and selection controls as play, and each digit or erase applies to the selected cell. Use **Paste puzzle** to enter exactly 81 cells. Digits 1–9 are givens, and 0 and dot mean blank. Whitespace between cells or lines is allowed.

Use **Import save file** to load a JSON save exported with More → Export JSON; see [Save file](save-file.md).

Custom puzzles are checked in a local worker. Duplicate givens, puzzles with no solution, and puzzles with multiple solutions leave the draft open for correction. A unique puzzle that the logical evaluator cannot finish starts as Unclassified. Back during validation cancels the check and keeps the draft. Back from confirmation returns to editing, and Cancel closes New Game without replacing the active puzzle.

The board renders the current game view, and givens are read-only. The header shows the puzzle's difficulty and indicates when the board is complete. Undo and redo update the completion message.

Select a cell with touch, mouse, or keyboard focus before entering a digit. The grid has one tab stop. Arrow keys and WASD move within the board, and entry keeps the selection in place. The number row, numeric keypad, and screen keypad use the current Number or Memo mode. Use M to switch modes, Backspace or Delete to erase, and U or Y to undo or redo. Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, and Ctrl+Y also work inside the game controls. Keys pressed during IME composition are ignored. When a Hangul or kana input source reports another character (for example ㅗ or a full-width 5) on a board cell, the shortcut follows the physical key. The board is square and stays above the controls on narrow screens.

## Hints

Use Hint or H to reveal the technique, area, evidence candidates, and then the reason and exact targets. H and Next hint stop at the final stage. Apply records one undoable action, including removal of affected manual memos. Purple marks identify evidence, and orange marks show the proposed changes. Hint candidates are visible during the preview even with automatic candidates turned off.

The hint sits beside the board on desktop and replaces the input controls on narrow screens. Direct play restores the starting selection, input mode, focus, and scroll position while keeping the revealed marks available on the board. Close hint returns to the same controls and clears the marks. A board change that affects the proof clears the preview, and opening Hint again computes a fresh step. Memo-only edits keep the current reveal.

## Settings

Open More → Settings for language, coordinate notation, perimeter labels, theme, and assists. The language follows the browser until one is chosen; see [Languages and translation](i18n.md). Natural notation, hidden perimeter labels, and the system theme are the defaults. R1C1 and Excel notation apply to grid cell names and hint descriptions. The board reserves the same space for axes whether they are visible or hidden. More → Keyboard shortcuts or Shift+/ opens shortcut help. Esc dismisses either dialog and returns focus to its opener.

None is the default preset. Weak highlights peers and matching numbers and pencil marks. Medium adds automatic candidates and memo cleanup. Strong also marks duplicate entries, directly conflicting memos, and entries that differ from the solution. All eight options can be adjusted individually. Custom appears when the options differ from all presets.

Shared manual and automatic digits use one memo glyph. Auto-only digits use muted text. Red identifies rule conflicts, and a dotted marker identifies an answer mismatch. A logical elimination alone leaves a manual memo in its normal style. Cleanup uses the current option for a number entry or hint placement and is part of that action's undo and redo. Changing settings leaves the puzzle and history intact. The app owns one in-memory settings state independent of the game.

## App updates

The game, its undo/redo history, and settings are saved on the device automatically; see [Device persistence](persistence.md). **Update now** saves before activating the new version or reloading. If saving fails, the update waits, and other tabs are never reloaded automatically. The local examples and custom puzzle validation are available offline once the app is cached.
