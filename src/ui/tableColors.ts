/**
 * Fill colour per table, index 0 = unseated. Chosen to stay apart from the green ruling ink and
 * the red clash signal, and to read for colour-blind visitors (each node also shows its number).
 */
export const TABLE_COLORS = ['#dcded9', '#e3a33a', '#2b5fb4', '#2f8f6a', '#8a4f9e', '#b5652b', '#4f6d7a']

/** Numeral colour that keeps contrast on each fill. */
const TABLE_TEXT = ['#16181b', '#16181b', '#ffffff', '#ffffff', '#ffffff', '#ffffff', '#ffffff']

function index(table: number): number {
  return table < TABLE_COLORS.length ? table : (table % (TABLE_COLORS.length - 1)) + 1
}

export function tableColor(table: number): string {
  return TABLE_COLORS[index(table)]
}

export function tableTextColor(table: number): string {
  return TABLE_TEXT[index(table)]
}
