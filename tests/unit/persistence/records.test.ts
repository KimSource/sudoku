import { describe, expect, it } from 'vitest'
import { prepareExample } from '../../../src/game/examples'
import {
  decodeGame,
  decodeSettings,
  encodeGame,
  encodeSettings,
  MALFORMED_REVISION,
  nextRevision,
  storedRevision,
} from '../../../src/persistence/records'
import { SettingsState } from '../../../src/settings/state'

const normal = { difficulty: 'normal', index: 0 } as const

function record() {
  const game = prepareExample(normal)
  game.toggleNote(0, 3)
  return encodeGame({ game, difficulty: 'normal', example: normal }, 7)
}

describe('local game records', () => {
  it('stores versioned metadata and history, never the answer or view state', () => {
    const stored = record()
    expect(Object.keys(stored).sort()).toEqual([
      'difficulty',
      'example',
      'history',
      'kind',
      'revision',
      'version',
    ])
    expect(stored).toMatchObject({
      kind: 'sudoku-local-game',
      version: 1,
      revision: 7,
      difficulty: 'normal',
      example: normal,
    })
    const clone = structuredClone(stored)
    const decoded = decodeGame(clone)
    expect(decoded.revision).toBe(7)
    expect(decoded.example).toEqual(normal)
    expect(decoded.history).toEqual(stored.history)
    expect(storedRevision(clone)).toBe(7)
    expect(storedRevision(undefined)).toBeUndefined()
    expect(JSON.stringify(stored)).not.toMatch(
      /answer|solution|candidates|selected|mode|hint/i,
    )
  })

  it('accepts a custom game without example metadata', () => {
    const game = prepareExample(normal)
    const stored = encodeGame({ game, difficulty: 'unclassified' }, 1)
    expect(stored.example).toBeNull()
    expect(decodeGame(structuredClone(stored)).example).toBeUndefined()
  })

  it.each([
    ['a different kind', { kind: 'sudoku-save' }],
    ['a newer version', { version: 3 }],
    ['an unsupported language', { language: 'fr' }],
    ['a language tag', { language: 'ko-KR' }],
    ['a missing language', { language: undefined }],
    ['revision 0', { revision: 0 }],
    ['an unknown difficulty', { difficulty: 'expert' }],
    [
      'a mismatched example tier',
      { example: { difficulty: 'easy', index: 0 } },
    ],
    ['an unknown example', { example: { difficulty: 'normal', index: 9 } }],
    ['other example givens', { example: { difficulty: 'normal', index: 1 } }],
    ['malformed history', { history: { givens: [] } }],
  ])('rejects %s', (_name, change) => {
    expect(() =>
      decodeGame({ ...structuredClone(record()), ...change }),
    ).toThrow(RangeError)
  })

  it.each([null, 'game', [], { ...record(), extra: true }])(
    'rejects a non-record %#',
    (value) => {
      expect(() => decodeGame(value)).toThrow(RangeError)
    },
  )
})

describe('stored revisions for compare-and-swap', () => {
  it.each([
    ['an object revision', { revision: { nested: 1 } }],
    ['an array revision', { revision: [4] }],
    ['a string revision', { revision: '4' }],
    ['revision 0', { revision: 0 }],
    ['a negative revision', { revision: -2 }],
    ['a fractional revision', { revision: 1.5 }],
    ['an unsafe revision', { revision: Number.MAX_SAFE_INTEGER + 1 }],
    ['NaN', { revision: Number.NaN }],
    ['a missing revision', {}],
    ['a non-object record', 'corrupt'],
    ['a null record', null],
    ['an array record', [1]],
  ])('maps a present record with %s to a stable sentinel', (_name, raw) => {
    const revision = storedRevision(raw)
    expect(revision).toBe(MALFORMED_REVISION)
    // Each IndexedDB read is a fresh structured clone; the result must match.
    expect(Object.is(storedRevision(structuredClone(raw)), revision)).toBe(true)
    expect(nextRevision(revision)).toBe(1)
  })

  it('keeps no record and valid revisions distinct from the sentinel', () => {
    expect(storedRevision(undefined)).toBeUndefined()
    expect(storedRevision({ revision: 1 })).toBe(1)
    expect(storedRevision({ revision: Number.MAX_SAFE_INTEGER })).toBe(
      Number.MAX_SAFE_INTEGER,
    )
    expect(storedRevision({ revision: 'malformed' })).toBe(MALFORMED_REVISION)
    expect(MALFORMED_REVISION).not.toBeTypeOf('number')
    // A newer valid write still fails a compare against the sentinel.
    expect(Object.is(storedRevision({ revision: 5 }), MALFORMED_REVISION)).toBe(
      false,
    )
  })

  it('increments valid revisions and restarts safely', () => {
    expect(nextRevision(undefined)).toBe(1)
    expect(nextRevision(1)).toBe(2)
    expect(nextRevision(Number.MAX_SAFE_INTEGER - 1)).toBe(
      Number.MAX_SAFE_INTEGER,
    )
    expect(nextRevision(Number.MAX_SAFE_INTEGER)).toBe(1)
  })
})

describe('local settings records', () => {
  it('round-trips every option separately from game history', () => {
    const settings = new SettingsState()
    settings.setGeneral({
      language: 'ja',
      notation: 'excel',
      showCoordinates: true,
      theme: 'dark',
    })
    settings.setPreset('medium')
    settings.setAssist('wrongAnswer', true)
    const stored = structuredClone(encodeSettings(settings.current))
    expect(stored).toMatchObject({
      kind: 'sudoku-settings',
      version: 2,
      language: 'ja',
    })
    const restored = new SettingsState()
    restored.replace(decodeSettings(stored))
    expect(restored.current).toEqual(settings.current)
  })

  it.each([
    ['a newer version', { version: 3 }],
    ['an unsupported language', { language: 'fr' }],
    ['a language tag', { language: 'ko-KR' }],
    ['a missing language', { language: undefined }],
    ['an unknown theme', { theme: 'sepia' }],
    ['a string toggle', { showCoordinates: 'yes' }],
    ['a missing assist option', { assist: { selectedPeers: true } }],
  ])('rejects %s', (_name, change) => {
    const stored = encodeSettings(new SettingsState().current)
    expect(() => decodeSettings({ ...stored, ...change })).toThrow(RangeError)
  })

  it('keeps "follow the browser" as null', () => {
    const stored = structuredClone(encodeSettings(new SettingsState().current))
    expect(stored.language).toBeNull()
    expect(decodeSettings(stored).language).toBeNull()
  })

  it('migrates a v1 record without a language, keeping every other option', () => {
    const v1 = {
      kind: 'sudoku-settings',
      version: 1,
      notation: 'r1c1',
      showCoordinates: true,
      theme: 'dark',
      assist: {
        selectedPeers: true,
        sameNumber: false,
        sameCandidate: true,
        duplicateNumbers: true,
        conflictingNotes: false,
        automaticCandidates: true,
        autoCleanNotes: false,
        wrongAnswer: true,
      },
    }
    const settings = decodeSettings(structuredClone(v1))
    expect(settings).toEqual({
      language: null,
      notation: 'r1c1',
      showCoordinates: true,
      theme: 'dark',
      assist: v1.assist,
    })
    // A v1 record with a language field is not a valid v1 record.
    expect(() => decodeSettings({ ...v1, language: 'ko' })).toThrow(RangeError)
    // Writing it back produces a v2 record with the same options.
    expect(encodeSettings(settings)).toEqual({
      ...v1,
      version: 2,
      language: null,
    })
  })
})
