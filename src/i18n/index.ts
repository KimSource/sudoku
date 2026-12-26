import { en } from './en'
import { ja } from './ja'
import { ko } from './ko'
import { DEFAULT_LOCALE, type Locale } from './locales'
import type { Messages, Pick } from './messages'

export { detectLocale, isLocale, LOCALES, normalizeLocale } from './locales'
export type { Locale } from './locales'
export type { Messages, Pick } from './messages'

/** All catalogs are bundled; nothing is fetched at runtime. */
export const catalogs: Readonly<Record<Locale, Messages>> = { en, ko, ja }

let locale: Locale = DEFAULT_LOCALE
const listeners = new Set<() => void>()

export function currentLocale(): Locale {
  return locale
}

/** The current catalog. Read it at render time, not once at startup. */
export function t(): Messages {
  return catalogs[locale]
}

const listFormats = new Map<Locale, Intl.ListFormat>()

/** "3, 7, and 9" / "3, 7 및 9" / "3、7、9" */
export function formatList(values: readonly (string | number)[]): string {
  let format = listFormats.get(locale)
  if (!format) {
    format = new Intl.ListFormat(locale, { type: 'conjunction' })
    listFormats.set(locale, format)
  }
  return format.format(values.map(String))
}

// Static labels: one picker per element and target, weakly held, so removed
// elements are collected and re-binding replaces instead of duplicating.
type Target = 'text' | `attr:${string}`
const pickers = new WeakMap<Element, Map<Target, Pick>>()
const bound = new Set<WeakRef<Element>>()

function write(element: Element, target: Target, pick: Pick): void {
  const value = pick(t())
  if (target === 'text') {
    if (element.textContent !== value) element.textContent = value
  } else {
    const name = target.slice(5)
    if (element.getAttribute(name) !== value) element.setAttribute(name, value)
  }
}

function bind(element: Element, target: Target, pick: Pick): void {
  let map = pickers.get(element)
  if (!map) {
    map = new Map()
    pickers.set(element, map)
    bound.add(new WeakRef(element))
  }
  map.set(target, pick)
  write(element, target, pick)
}

/** Set text now and again whenever the locale changes. */
export function bindText<E extends Element>(element: E, pick: Pick): E {
  bind(element, 'text', pick)
  return element
}

/** Set an attribute now and again whenever the locale changes. */
export function bindAttr<E extends Element>(
  element: E,
  name: string,
  pick: Pick,
): E {
  bind(element, `attr:${name}`, pick)
  return element
}

/**
 * For long-lived owners that render dynamic text (board, hint, dialogs).
 * Returns an unsubscribe function.
 */
export function onLocaleChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Switch language in place: labels, document language/title and listeners. */
export function setLocale(next: Locale): void {
  const changed = next !== locale
  locale = next
  if (typeof document !== 'undefined') {
    document.documentElement.lang = next
    document.title = t().title
  }
  if (!changed) return
  for (const reference of bound) {
    const element = reference.deref()
    if (!element) {
      bound.delete(reference)
      continue
    }
    for (const [target, pick] of pickers.get(element) ?? [])
      write(element, target, pick)
  }
  for (const listener of [...listeners]) listener()
}
