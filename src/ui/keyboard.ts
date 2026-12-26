import { isDigit, type Digit } from '../domain/board'

type Shortcut =
  | { kind: 'move'; row: number; column: number }
  | { kind: 'digit'; digit: Digit }
  | { kind: 'mode' | 'erase' | 'undo' | 'redo' | 'hint' | 'help' }

/**
 * A Hangul or kana input source can report the character it would type (for
 * example "ㅗ" for H, or a full-width "５") even on a non-editable cell.
 * For such keys (Hangul, kana, full-width), use the physical key instead.
 */
function shortcutKey(key: string, code: string | undefined): string {
  // Beyond Latin-1, so accented Latin layouts keep their own meaning.
  if (key.length !== 1 || key.charCodeAt(0) < 0x100 || !code) return key
  const letter = /^Key([A-Z])$/.exec(code)
  if (letter) return letter[1]
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(code)
  return digit ? digit[1] : key
}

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
  > &
    Partial<Pick<KeyboardEvent, 'code'>>,
): Shortcut | undefined {
  if (event.isComposing || event.defaultPrevented || event.altKey) return

  const key = shortcutKey(event.key, event.code).toLowerCase()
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
