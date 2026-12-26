import { isDigit, type Digit } from '../domain/board'

type Shortcut =
  | { kind: 'move'; row: number; column: number }
  | { kind: 'digit'; digit: Digit }
  | { kind: 'mode' | 'erase' | 'undo' | 'redo' | 'hint' | 'help' }

export function playShortcut(
  event: Pick<
    KeyboardEvent,
    | 'key'
    | 'isComposing'
    | 'defaultPrevented'
    | 'altKey'
    | 'ctrlKey'
    | 'metaKey'
    | 'shiftKey'
  >,
): Shortcut | undefined {
  if (event.isComposing || event.defaultPrevented || event.altKey) return

  const key = event.key.toLowerCase()
  if (event.ctrlKey || event.metaKey) {
    if (event.ctrlKey && event.metaKey) return
    if (key === 'z') return { kind: event.shiftKey ? 'redo' : 'undo' }
    if (key === 'y' && event.ctrlKey && !event.shiftKey) return { kind: 'redo' }
    return
  }

  const digit = Number(key)
  if (key.length === 1 && isDigit(digit)) return { kind: 'digit', digit }

  switch (key) {
    case 'arrowup':
    case 'w':
      return { kind: 'move', row: -1, column: 0 }
    case 'arrowdown':
    case 's':
      return { kind: 'move', row: 1, column: 0 }
    case 'arrowleft':
    case 'a':
      return { kind: 'move', row: 0, column: -1 }
    case 'arrowright':
    case 'd':
      return { kind: 'move', row: 0, column: 1 }
    case 'm':
      return { kind: 'mode' }
    case 'h':
      return { kind: 'hint' }
    case '?':
      return { kind: 'help' }
    case 'backspace':
    case 'delete':
      return { kind: 'erase' }
    case 'u':
      return { kind: 'undo' }
    case 'y':
      return { kind: 'redo' }
  }
}
