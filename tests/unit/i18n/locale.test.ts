import { afterEach, describe, expect, it } from 'vitest'
import {
  bindAttr,
  bindText,
  currentLocale,
  detectLocale,
  formatList,
  normalizeLocale,
  onLocaleChange,
  setLocale,
  t,
} from '../../../src/i18n'

afterEach(() => setLocale('en'))

describe('locale normalization', () => {
  it.each([
    ['en', 'en'],
    ['en-US', 'en'],
    ['EN-gb', 'en'],
    ['ko', 'ko'],
    ['ko-KR', 'ko'],
    ['ko_KR', 'ko'],
    ['ja', 'ja'],
    ['ja-JP', 'ja'],
    [' ja-Hira-JP ', 'ja'],
    ['fr-FR', undefined],
    ['zh-Hant', undefined],
    ['', undefined],
    ['kor', undefined],
  ])('maps %j to %j', (tag, locale) => {
    expect(normalizeLocale(tag)).toBe(locale)
  })

  it('uses the first supported browser language, otherwise English', () => {
    expect(detectLocale(['ko-KR', 'en-US'])).toBe('ko')
    expect(detectLocale(['fr-FR', 'ja-JP', 'ko'])).toBe('ja')
    expect(detectLocale(['de', 'fr'])).toBe('en')
    expect(detectLocale([])).toBe('en')
  })
})

describe('current locale', () => {
  it('defaults to English and formats lists per locale', () => {
    expect(currentLocale()).toBe('en')
    expect(formatList([3, 7, 9])).toBe('3, 7, and 9')
    setLocale('ko')
    expect(t().title).toBe('스도쿠')
    expect(formatList([3, 7, 9])).toBe('3, 7 및 9')
    setLocale('ja')
    expect(t().title).toBe('数独')
    expect(formatList([3, 7, 9])).toBe('3、7、9')
  })

  it('updates bound labels in place, re-binding replaces, and notifies listeners', () => {
    const attributes = new Map<string, string>()
    const element = {
      textContent: '',
      getAttribute: (name: string) => attributes.get(name) ?? null,
      setAttribute: (name: string, value: string) =>
        attributes.set(name, value),
    } as unknown as Element
    bindText(element, (m) => m.undo)
    bindAttr(element, 'aria-label', (m) => m.keypad)
    expect(element.textContent).toBe('Undo')
    let calls = 0
    const stop = onLocaleChange(() => calls++)
    setLocale('ja')
    expect(element.textContent).toBe('元に戻す')
    expect(element.getAttribute('aria-label')).toBe('数字キーパッド')
    bindText(element, (m) => m.redo)
    expect(element.textContent).toBe('やり直す')
    setLocale('ko')
    expect(element.textContent).toBe('다시 실행')
    // Setting the same locale is not a change.
    setLocale('ko')
    expect(calls).toBe(2)
    stop()
    setLocale('en')
    expect(calls).toBe(2)
    expect(element.textContent).toBe('Redo')
  })
})

describe('Korean particles', () => {
  it('chooses 을/를 and 이/가 from the final sound of digits and words', () => {
    setLocale('ko')
    const { hint } = t()
    expect(hint.place(5, '1행 2열')).toBe('1행 2열에 5를 놓으세요.')
    expect(hint.place(3, 'B4')).toBe('B4에 3을 놓으세요.')
    expect(hint.remove(1, 'R1C2')).toBe('R1C2에서 1을 제거하세요.')
    expect(hint.remove(9, 'R1C2')).toBe('R1C2에서 9를 제거하세요.')
    expect(hint.hiddenSingle('1행', 'R1C1', 2)).toBe(
      '1행에서 2가 들어갈 수 있는 칸은 R1C1뿐입니다.',
    )
    expect(hint.hiddenSingle('1행', 'R1C1', 7)).toBe(
      '1행에서 7이 들어갈 수 있는 칸은 R1C1뿐입니다.',
    )
    expect(hint.look('4번 블록 및 2열')).toBe('4번 블록 및 2열을 살펴보세요.')
    expect(hint.look('4번 블록 및 C2')).toBe('4번 블록 및 C2를 살펴보세요.')
    expect(hint.look('4번 블록')).toBe('4번 블록을 살펴보세요.')
  })
})
