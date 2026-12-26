/** Supported UI languages. Add a locale here only with a complete catalog. */
export const LOCALES = ['en', 'ko', 'ja'] as const
export type Locale = (typeof LOCALES)[number]
export const DEFAULT_LOCALE: Locale = 'en'

export function isLocale(value: unknown): value is Locale {
  return LOCALES.some((locale) => locale === value)
}

/** Map a BCP 47 tag such as "ko-KR" or "ja_JP" to a supported locale. */
export function normalizeLocale(tag: string): Locale | undefined {
  const language = tag.trim().toLowerCase().split(/[-_]/)[0]
  return isLocale(language) ? language : undefined
}

/** First supported browser language, otherwise English. */
export function detectLocale(languages: readonly string[]): Locale {
  for (const tag of languages) {
    const locale = normalizeLocale(tag)
    if (locale) return locale
  }
  return DEFAULT_LOCALE
}
