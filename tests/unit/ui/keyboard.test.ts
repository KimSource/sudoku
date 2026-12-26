import { describe, expect, it } from 'vitest'
import { playShortcut } from '../../../src/ui/keyboard'

function key(key: string, options: KeyboardEventInit = {}) {
  return playShortcut({
    key,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    isComposing: false,
    defaultPrevented: false,
    ...options,
  })
}

describe('play keyboard shortcuts', () => {
  it('maps movement, digit, and mode keys', () => {
    expect(key('ArrowLeft')).toEqual({ kind: 'move', row: 0, column: -1 })
    expect(key('W')).toEqual({ kind: 'move', row: -1, column: 0 })
    expect(key('9')).toEqual({ kind: 'digit', digit: 9 })
    expect(key('M')).toEqual({ kind: 'mode' })
    expect(key('H')).toEqual({ kind: 'hint' })
    expect(key('?', { shiftKey: true })).toEqual({ kind: 'help' })
  })

  it('recognizes the supported history modifiers', () => {
    expect(key('z', { ctrlKey: true })).toEqual({ kind: 'undo' })
    expect(key('Z', { metaKey: true, shiftKey: true })).toEqual({
      kind: 'redo',
    })
    expect(key('y', { ctrlKey: true })).toEqual({ kind: 'redo' })
    expect(key('y', { metaKey: true })).toBeUndefined()
  })

  it('leaves composition, unrelated modified keys, and zero alone', () => {
    expect(key('h', { isComposing: true })).toBeUndefined()
    expect(key('h', { ctrlKey: true })).toBeUndefined()
    expect(key('?', { shiftKey: true, isComposing: true })).toBeUndefined()
    expect(key('ArrowLeft', { altKey: true })).toBeUndefined()
    expect(key('1', { metaKey: true })).toBeUndefined()
    expect(key('z', { ctrlKey: true, metaKey: true })).toBeUndefined()
    expect(key('0')).toBeUndefined()
  })
})
