/** Letter naming group i of a split: A, B, … Z, then G27, G28, … */
export function groupLetter(index: number): string {
  return index < 26 ? String.fromCharCode(65 + index) : `G${index + 1}`
}
