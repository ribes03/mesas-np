/** Supported UI languages. URL values, file contents and codes are never translated. */
export type Language = 'en' | 'es'

export const LANGUAGES: Language[] = ['en', 'es']

/** Locale used for number formatting in each language. */
export const LOCALES: Record<Language, string> = { en: 'en-US', es: 'es-ES' }

export const LANGUAGE_STORAGE_KEY = 'wedding-tables.language'

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (LANGUAGES as string[]).includes(value)
}

/** Initial language: the `lang` URL parameter, then the saved choice, then the browser language. */
export function detectLanguage(sources: {
  urlLang: string | null
  stored: string | null
  browser: string | null | undefined
}): Language {
  if (isLanguage(sources.urlLang)) return sources.urlLang
  if (isLanguage(sources.stored)) return sources.stored
  return sources.browser?.toLowerCase().startsWith('es') ? 'es' : 'en'
}

/** The saved choice, or null when there is none or storage is unavailable (e.g. blocked cookies). */
export function readStoredLanguage(): string | null {
  try {
    return window.localStorage.getItem(LANGUAGE_STORAGE_KEY)
  } catch {
    return null
  }
}

export function storeLanguage(language: Language): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language)
  } catch {
    // Storage unavailable: the choice simply is not remembered.
  }
}
