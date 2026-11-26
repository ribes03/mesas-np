/** Fill colour per table (Okabe-Ito palette, readable with colour blindness). Index 0 = unseated. */
export const TABLE_COLORS = ['#d4d4d8', '#e69f00', '#56b4e9', '#009e73', '#cc79a7', '#f0e442', '#0072b2']

export function tableColor(table: number): string {
  return TABLE_COLORS[table] ?? TABLE_COLORS[(table % (TABLE_COLORS.length - 1)) + 1]
}
