import { describe, expect, it } from 'vitest'
import { catalogs, LOCALES, type Messages } from '../../../src/i18n'

type Node = Messages | Messages[keyof Messages] | unknown

/** Flattens a catalog into path → leaf (string, function or tuple). */
function leaves(node: Node, path = ''): Map<string, unknown> {
  const result = new Map<string, unknown>()
  if (typeof node === 'object' && node !== null && !Array.isArray(node)) {
    for (const [key, value] of Object.entries(node))
      for (const [inner, leaf] of leaves(value, path ? `${path}.${key}` : key))
        result.set(inner, leaf)
  } else result.set(path, node)
  return result
}

const reference = leaves(catalogs.en)

/** Sample arguments; most formatters interpolate their values directly. */
function sampleArgs(path: string, arity: number): unknown[] {
  if (path === 'cell.notes') return [[7, 8]]
  if (path === 'cell.withDetails') return ['ARGA', ['ARGB', 'ARGC']]
  return Array.from({ length: arity }, (_, index) => `ARG${'ABCDEF'[index]}`)
}

function expected(path: string, args: unknown[]): string[] {
  if (path === 'cell.notes') return ['7', '8']
  return args.flat().map(String)
}

describe('locale catalogs', () => {
  it('supports exactly English, Korean and Japanese', () => {
    expect([...LOCALES]).toEqual(['en', 'ko', 'ja'])
    expect(Object.keys(catalogs).sort()).toEqual(['en', 'ja', 'ko'])
  })

  it.each(LOCALES)('%s has every key with the same kind of value', (locale) => {
    const catalog = leaves(catalogs[locale])
    expect([...catalog.keys()].sort()).toEqual([...reference.keys()].sort())
    for (const [path, value] of reference) {
      const translated = catalog.get(path)
      expect(typeof translated, path).toBe(typeof value)
      if (typeof value === 'string')
        expect((translated as string).trim(), path).not.toBe('')
      if (Array.isArray(value)) {
        expect(translated, path).toHaveLength(value.length)
        for (const pair of translated as string[][]) {
          expect(pair, path).toHaveLength(2)
          expect(
            pair.every((part) => part.trim() !== ''),
            path,
          ).toBe(true)
        }
      }
    }
  })

  it.each(LOCALES)(
    '%s formatters keep the signature and use every interpolated value',
    (locale) => {
      const catalog = leaves(catalogs[locale])
      for (const [path, value] of reference) {
        if (typeof value !== 'function') continue
        const formatter = catalog.get(path) as (...args: unknown[]) => string
        expect(formatter.length, path).toBe(value.length)
        const args = sampleArgs(path, value.length)
        const text = formatter(...args)
        expect(typeof text, path).toBe('string')
        for (const part of expected(path, args))
          expect(text, `${locale} ${path}`).toContain(part)
      }
    },
  )

  it('names each language by its autonym in every catalog', () => {
    for (const locale of LOCALES)
      expect(catalogs[locale].settings.languages).toEqual({
        en: 'English',
        ko: '한국어',
        ja: '日本語',
      })
  })

  it('keeps R1C1 and Excel symbols identical across languages', () => {
    for (const locale of LOCALES) {
      const { notation } = catalogs[locale].settings
      expect(notation.r1c1).toContain('R4C2')
      expect(notation.excel).toContain('B4')
    }
  })

  it('uses the agreed Japanese and Korean terminology', () => {
    const { ja, ko } = catalogs
    expect(ja.title).toBe('数独')
    expect(ja.cell.coordinate(4, 2)).toBe('4行2列')
    expect(ja.hint.block(4)).toBe('ブロック4')
    expect(ja.memo).toBe('メモ')
    expect(ja.hint.title).toBe('ヒント')
    expect(ja.instructions).toContain('マス')
    expect(ja.settings.options.sameCandidate).toContain('候補')
    expect(ko.cell.coordinate(4, 2)).toBe('4행 2열')
    expect(ko.hint.block(4)).toBe('4번 블록')
    for (const locale of LOCALES)
      expect(catalogs[locale].hint.technique.pointing).toContain('Pointing')
  })
})
