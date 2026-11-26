import type { I18n } from '../i18n'

/**
 * Display name of a guest. Names from the fixed list are the same in every language; generated
 * names beyond it ("Guest 31") are shown through the translated `guest.numbered` text. The data keeps "Guest 31".
 */
export function displayGuestName(name: string, t: I18n['t']): string {
  const match = /^Guest (\d+)$/.exec(name)
  return match ? t('guest.numbered', { number: match[1] }) : name
}
