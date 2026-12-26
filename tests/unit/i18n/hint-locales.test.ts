import { afterEach, describe, expect, it } from 'vitest'
import { exampleGivens } from '../../../src/game/examples'
import { requestHint, type HintDisclosure } from '../../../src/game/hint'
import { GameState } from '../../../src/game/state'
import { setLocale } from '../../../src/i18n'
import { cellCoordinate } from '../../../src/ui/coordinates'
import { catalogs } from '../../../src/i18n'
import { hintDetails, hintMessage } from '../../../src/ui/hint-text'

afterEach(() => setLocale('en'))

/** The structured Pointing step on Normal Example 1, at its final stage. */
function pointingReason(): HintDisclosure {
  const result = requestHint(
    new GameState(exampleGivens({ difficulty: 'normal', index: 0 })),
  )
  if (result.kind !== 'hint') throw new Error('Expected a hint')
  result.session.advance()
  result.session.advance()
  return result.session.advance()!
}

describe('localized hint explanations from the same structured step', () => {
  const reason = pointingReason()

  it('writes Korean in each coordinate notation', () => {
    setLocale('ko')
    expect(hintDetails(reason, 'natural')).toEqual([
      '4번 블록 및 2열을 살펴보세요.',
      '4행 2열 및 5행 2열에 있는 후보 5에 주목하세요.',
      '4번 블록에서 5가 들어갈 수 있는 칸은 모두 2열에 있습니다. 그중 한 칸에 반드시 5가 들어가므로 2열의 나머지 칸에서 5를 제거할 수 있습니다.',
      '1행 2열, 2행 2열 및 3행 2열에서 5를 제거하세요.',
    ])
    expect(hintDetails(reason, 'r1c1')).toEqual([
      '4번 블록 및 C2를 살펴보세요.',
      'R4C2 및 R5C2에 있는 후보 5에 주목하세요.',
      expect.stringContaining('모두 C2에 있습니다'),
      'R1C2, R2C2 및 R3C2에서 5를 제거하세요.',
    ])
    expect(hintDetails(reason, 'excel')).toEqual([
      '4번 블록 및 B열을 살펴보세요.',
      'B4 및 B5에 있는 후보 5에 주목하세요.',
      expect.stringContaining('모두 B열에 있습니다'),
      'B1, B2 및 B3에서 5를 제거하세요.',
    ])
  })

  it('writes Japanese in each coordinate notation', () => {
    setLocale('ja')
    expect(hintDetails(reason, 'natural')).toEqual([
      'ブロック4、2列に注目してください。',
      '4行2列、5行2列の候補5に注目してください。',
      'ブロック4で5が入るマスはすべて2列にあります。そのどれかに必ず5が入るので、2列の残りのマスから5を除外できます。',
      '1行2列、2行2列、3行2列から5を除外します。',
    ])
    expect(hintDetails(reason, 'r1c1')[3]).toBe(
      'R1C2、R2C2、R3C2から5を除外します。',
    )
    expect(hintDetails(reason, 'excel')[3]).toBe(
      'B1、B2、B3から5を除外します。',
    )
  })

  it('localizes readiness messages', () => {
    setLocale('ja')
    expect(
      hintMessage(
        {
          kind: 'conflict',
          conflicts: [{ unit: 6, digit: 8, cells: [54, 61] }],
        },
        'natural',
      ),
    ).toBe(
      '7行に8が複数あります（7行1列、7行8列）。重複を消すとヒントを表示できます。',
    )
    setLocale('ko')
    expect(hintMessage({ kind: 'no-solution' }, 'natural')).toBe(
      catalogs.ko.hint.noSolution,
    )
  })

  it('keeps R1C1 and Excel cell names identical in every language', () => {
    for (const locale of ['en', 'ko', 'ja'] as const) {
      const natural = catalogs[locale].cell.coordinate
      expect(cellCoordinate(28, 'r1c1', natural)).toBe('R4C2')
      expect(cellCoordinate(28, 'excel', natural)).toBe('B4')
    }
    expect(cellCoordinate(28, 'natural', catalogs.ko.cell.coordinate)).toBe(
      '4행 2열',
    )
    expect(cellCoordinate(28, 'natural', catalogs.ja.cell.coordinate)).toBe(
      '4行2列',
    )
  })
})

describe('no prose outside the UI boundary', () => {
  const sources = import.meta.glob(
    [
      '../../../src/domain/**/*.ts',
      '../../../src/solver/**/*.ts',
      '../../../src/game/**/*.ts',
      '../../../src/persistence/**/*.ts',
    ],
    { query: '?raw', import: 'default', eager: true },
  )

  it('keeps solver, game and persistence code free of catalogs', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(20)
    for (const [path, source] of Object.entries(sources)) {
      // The supported-locale list is data; catalogs and UI are not allowed.
      expect(source as string, path).not.toMatch(
        /from '[^']*\/(i18n(\/(index|en|ko|ja|messages))?|ui\/[^']*)'/,
      )
      expect(source as string, path).not.toMatch(/[가-힣ぁ-んァ-ン一-龯]/)
    }
  })
})
