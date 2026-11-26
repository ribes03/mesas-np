import { en, type MessageKey } from './en'

export type Params = Record<string, string | number>

/** Looks up a text and fills `{name}` placeholders. Unknown keys are returned as-is. */
export function t(key: MessageKey | string, params?: Params): string {
  const template = (en as Record<string, string>)[key] ?? key
  return params ? template.replace(/\{(\w+)\}/g, (all, name: string) => String(params[name] ?? all)) : template
}

export function hasMessage(key: string): boolean {
  return key in en
}
