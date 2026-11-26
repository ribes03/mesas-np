/**
 * An error meant for the user. It carries a translation key and its parameters instead of
 * text, so the core stays free of UI language; the UI translates it when showing it.
 */
export class LocalizedError extends Error {
  readonly key: string
  readonly params: Record<string, string | number>

  constructor(key: string, params: Record<string, string | number> = {}) {
    super(`${key} ${JSON.stringify(params)}`)
    this.name = 'LocalizedError'
    this.key = key
    this.params = params
  }
}
