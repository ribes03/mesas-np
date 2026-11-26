import { createContext, useContext } from 'react'
import { en, type MessageKey, type Messages } from './en'
import { es } from './es'
import { LOCALES, type Language } from './languages'

export * from './languages'
export type { MessageKey }

export type Params = Record<string, string | number>

const DICTIONARIES: Record<Language, Messages> = { en, es }

/** Looks up a text in a language and fills `{name}` placeholders. Unknown keys are returned as-is. */
export function translate(language: Language, key: string, params?: Params): string {
  const template = (DICTIONARIES[language] as Record<string, string>)[key] ?? key
  return params ? template.replace(/\{(\w+)\}/g, (all, name: string) => String(params[name] ?? all)) : template
}

export function hasMessage(key: string): boolean {
  return key in en
}

export interface I18n {
  language: Language
  locale: string
  t: (key: MessageKey | string, params?: Params) => string
  /** Grouped digits in the language's style: 1,204,551 (en) or 1.204.551 (es). */
  formatNumber: (value: number | bigint, fractionDigits?: number) => string
}

export function createI18n(language: Language): I18n {
  const locale = LOCALES[language]
  const formatters = new Map<number, Intl.NumberFormat>()
  return {
    language,
    locale,
    t: (key, params) => translate(language, key, params),
    formatNumber: (value, fractionDigits = 0) => {
      let formatter = formatters.get(fractionDigits)
      if (!formatter) {
        formatter = new Intl.NumberFormat(locale, {
          useGrouping: 'always',
          minimumFractionDigits: fractionDigits,
          maximumFractionDigits: fractionDigits,
        })
        formatters.set(fractionDigits, formatter)
      }
      return formatter.format(value)
    },
  }
}

export const I18nContext = createContext<I18n>(createI18n('en'))

/** Current language, translation and number formatting for components. */
export function useI18n(): I18n {
  return useContext(I18nContext)
}
