# Play board

The play screen opens the fixed puzzle at `/sudoku/`. `GameState` validates its uniqueness at startup. The board reads placed values and manual memos from game snapshots. Givens are read-only, and automatic assists are off.

Select a cell with touch, mouse, or keyboard focus before entering a digit. The grid has one tab stop. Arrow keys and WASD move within the board, and entry keeps the selection in place. The number row, numeric keypad, and screen keypad use the current Number or Memo mode. Use M to switch modes, Backspace or Delete to erase, and U or Y to undo or redo. Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, and Ctrl+Y also work inside the game controls. The board is square and stays above the controls on narrow screens.

Board state and undo/redo history live in memory. The PWA defers a waiting update or a reload after another tab updates whenever either history stack is populated. Undoing to the starting puzzle still preserves redo history. A clean tab can update through the existing prompt.
