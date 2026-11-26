/**
 * Fill colour per table, as design variables from src/index.css (see DESIGN.md).
 * Index 0 = unseated. They stay apart from the green ruling ink and the red clash signal,
 * and every node also shows its number, so colour is never the only signal.
 */
const TABLE_FILLS = 6

export function tableColor(table: number): string {
  if (table <= 0) return 'var(--table-unseated)'
  return `var(--table-${((table - 1) % TABLE_FILLS) + 1})`
}

/** Numeral colour that keeps contrast on each fill: ink on the light fills, white on the dark ones. */
export function tableTextColor(table: number): string {
  return table === 0 || (table - 1) % TABLE_FILLS === 0 ? 'var(--ink)' : 'var(--field)'
}
